// app/(public)/accept-invite/[token]/page.tsx
//
// Slice 4 / Phase 3 — Acceptance preview page.
//
// First non-landing route in the `(public)` group. Reads the token from
// the dynamic segment and renders one of five surfaces driven by a
// single explicit state machine (see `_lib/tokenState.ts`):
//
//   loading          → spinner / "Loading invitation…"
//   invalid          → "Invitation not found" card + sign-in CTA
//   cancelled        → "Invitation cancelled" card + sign-in CTA
//   already-accepted → "Invitation already accepted" card + sign-in CTA
//   pending          → "Welcome to {org}" card + Accept CTA
//
// Plan R4 mitigation: token-state branching lives in one pure helper
// (`computeTokenState`). The page never inspects raw invitation flags
// inline; it just switches on `state.kind`. Adding a branch later (e.g.
// "expired") means adding it to the union + the switch — no scattered
// flag checks to find.
//
// Admin preview overlay (Phase 2 ↔ Phase 3 contract):
//   - When `searchParams.preview === 'true'` AND
//     `NEXT_PUBLIC_DEV_ROLE_SWITCHER === 'true'`, the PreviewBanner
//     renders at the top.
//   - In preview mode the Accept CTA is disabled with a tooltip
//     "Switch to {firstName}'s view via Cmd+K to accept." Q12-locked
//     resolution per task brief — the banner is honest about what
//     it's previewing; the dismiss-link lets the admin act anyway.
//
// Acceptance side-effect (forward-looking — Phase 4 owns the
// destination):
//   - Click Accept → `useAcceptInvitation(token)` mutation fires →
//     on success `router.push('/onboard-profile')`. The destination
//     route does NOT exist yet; until Phase 4 ships, this 404s. The
//     handler still mutates correctly (Invitation.acceptedAt is set,
//     verifiable via /debug). Phase 4 lands the destination.
//
// Layout decision (documented per brief):
//   - NO new `app/(public)/layout.tsx`. The Slice 1 pick-a-user
//     landing builds its own page-level chrome and has zero shared
//     parent layout in `(public)`. Adding a shared layout now would
//     either (a) inherit Slice 1's chrome onto every public route
//     (regression risk on the landing), or (b) require Slice 1 to
//     give up its current chrome (out-of-scope refactor). We instead
//     ship this page with its own minimal chrome — the centered
//     card pattern reads cleanly without an outer shell.

"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useParams,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useInvitationByToken, useAcceptInvitation } from "@/lib/hooks/useInvitations";
import { useUsers } from "@/lib/hooks/useUsers";
import { useStaff } from "@/lib/hooks/useStaff";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { useOffices } from "@/lib/hooks/useOffices";
import { computeTokenState, type TokenState } from "./_lib/tokenState";
import { PreviewBanner } from "./_components/PreviewBanner";

// Mirrors Slice 1 / Phase 1's dev-tools env gate. Resolved at module
// scope so the value is stable across renders for the same build.
const DEV_TOOLS_ENABLED =
  process.env.NEXT_PUBLIC_DEV_ROLE_SWITCHER === "true";

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const searchParams = useSearchParams();
  const token = params?.token;
  const isPreviewMode =
    DEV_TOOLS_ENABLED && searchParams.get("preview") === "true";

  // Resolve invitation + related records. We list users/staff/offices
  // unconditionally — they're small fixtures, cheap to read, and the
  // lookups below pick the right records by id.
  const invitationQuery = useInvitationByToken(token);
  const usersQuery = useUsers();
  const staffQuery = useStaff({ includeArchived: true });
  const orgQuery = useOrganization();
  const officesQuery = useOffices();

  // Derive related records.
  const invitation = invitationQuery.data ?? undefined;
  const staff = invitation
    ? (staffQuery.data ?? []).find(
        (s) => s.id === invitation.staffContactId,
      )
    : undefined;
  const inviter = invitation
    ? (usersQuery.data ?? []).find(
        (u) => u.id === invitation.invitedByUserId,
      )
    : undefined;
  const office = staff?.officeId
    ? (officesQuery.data ?? []).find((o) => o.id === staff.officeId)
    : undefined;

  const isLoading =
    invitationQuery.isPending ||
    // Only block on related queries when the invitation HAS resolved to
    // a record — otherwise the invalid surface should render
    // immediately. This avoids a perpetual loading state when the token
    // is bogus and the related stores haven't been read yet.
    (!!invitation &&
      (usersQuery.isPending ||
        staffQuery.isPending ||
        orgQuery.isPending ||
        officesQuery.isPending));

  const tokenState: TokenState = computeTokenState({
    isLoading,
    invitation,
    staff,
    inviter,
    org: orgQuery.data,
    office,
  });

  // Resolve the invitee's first name (drives preview banner copy).
  // Used in PreviewBanner regardless of token state — for invalid /
  // cancelled / already-accepted branches we fall back to "this user"
  // since we may not have a user record to name.
  const inviteeUser =
    invitation && (usersQuery.data ?? []).find((u) => u.id === invitation.userId);
  const inviteeFirstName = inviteeUser?.firstName ?? "this user";

  return (
    <main className="min-h-screen bg-background flex flex-col">
      {/* Admin preview banner — gated on env + ?preview=true. Only
          renders when the invitation resolves to something we can
          contextualize; the banner is meaningless for invalid tokens. */}
      {isPreviewMode && invitation ? (
        <PreviewBanner
          inviteeFirstName={inviteeFirstName}
          staffContactId={invitation.staffContactId}
        />
      ) : null}

      <PublicHeader />

      <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6 py-12">
        <Branch
          state={tokenState}
          token={token ?? ""}
          isPreviewMode={isPreviewMode}
        />
      </section>
    </main>
  );
}

// -------------------- Header --------------------

function PublicHeader() {
  // Minimal public-route chrome: brand wordmark only, no nav, no
  // AppHeader. Lite-mode equivalent of the (deferred) `(public)/layout`.
  return (
    <header className="border-b">
      <div className="mx-auto max-w-5xl px-6 py-4">
        <Link
          href="/"
          className="text-sm font-semibold tracking-tight text-foreground"
        >
          Red Cedar
        </Link>
      </div>
    </header>
  );
}

// -------------------- Branching --------------------

interface BranchProps {
  state: TokenState;
  token: string;
  isPreviewMode: boolean;
}

function Branch({ state, token, isPreviewMode }: BranchProps) {
  switch (state.kind) {
    case "loading":
      return <LoadingView />;
    case "invalid":
      return <InvalidView />;
    case "cancelled":
      return <CancelledView />;
    case "already-accepted":
      return <AlreadyAcceptedView />;
    case "pending":
      return (
        <PendingView
          token={token}
          inviterFullName={
            state.inviter
              ? `${state.inviter.firstName} ${state.inviter.lastName}`
              : "An admin"
          }
          orgName={state.org?.name ?? "Red Cedar"}
          orgLogoUrl={state.org?.logoUrl}
          jobTitle={state.staff.roleName}
          officeName={state.office?.name ?? "your office"}
          inviteeFirstName={state.staff.firstName}
          isPreviewMode={isPreviewMode}
        />
      );
  }
}

// -------------------- Loading --------------------

function LoadingView() {
  return (
    <p className="text-sm text-muted-foreground">Loading invitation…</p>
  );
}

// -------------------- Invalid --------------------

function InvalidView() {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Invitation not found</CardTitle>
        <CardDescription>
          This invitation link is invalid or has expired. Contact the
          person who invited you for a new link, or sign in if you
          already have an account.
        </CardDescription>
      </CardHeader>
      <CardFooter>
        <Link href="/" className="w-full">
          <Button type="button" variant="outline" className="w-full">
            Go to sign-in
          </Button>
        </Link>
      </CardFooter>
    </Card>
  );
}

// -------------------- Cancelled --------------------

function CancelledView() {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Invitation cancelled</CardTitle>
        <CardDescription>
          This invitation was cancelled. Contact your admin for a new
          one if you&apos;d like access.
        </CardDescription>
      </CardHeader>
      <CardFooter>
        <Link href="/" className="w-full">
          <Button type="button" variant="outline" className="w-full">
            Go to sign-in
          </Button>
        </Link>
      </CardFooter>
    </Card>
  );
}

// -------------------- Already accepted --------------------

function AlreadyAcceptedView() {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Invitation already accepted</CardTitle>
        <CardDescription>
          This invitation has already been accepted. Sign in to
          continue.
        </CardDescription>
      </CardHeader>
      <CardFooter>
        <Link href="/" className="w-full">
          <Button type="button" className="w-full">
            Sign in
          </Button>
        </Link>
      </CardFooter>
    </Card>
  );
}

// -------------------- Pending (happy path) --------------------

interface PendingViewProps {
  token: string;
  inviterFullName: string;
  orgName: string;
  orgLogoUrl?: string;
  jobTitle: string;
  officeName: string;
  /** Resolved from the linked StaffContact firstName. */
  inviteeFirstName: string;
  isPreviewMode: boolean;
}

function PendingView({
  token,
  inviterFullName,
  orgName,
  orgLogoUrl,
  jobTitle,
  officeName,
  inviteeFirstName,
  isPreviewMode,
}: PendingViewProps) {
  const router = useRouter();
  const acceptInvitation = useAcceptInvitation();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isPending = acceptInvitation.isPending;

  async function handleAccept() {
    if (isPreviewMode) return; // belt-and-braces; button is disabled.
    setSubmitError(null);
    try {
      await acceptInvitation.mutateAsync(token);
      // Phase-4 destination — does not yet exist. The mutation has
      // already succeeded (verifiable in /debug); the 404 is the
      // expected temporary UX until Phase 4 lands /onboard-profile.
      router.push("/onboard-profile");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not accept this invitation. Please try again.";
      setSubmitError(message);
      // Toast as well so the failure is honest even if the inline
      // panel scrolls out of view on small screens.
      toast.error(message);
    }
  }

  // Preview-mode tooltip copy per Q12.
  const previewTooltip = `Switch to ${inviteeFirstName}'s view via Cmd+K to accept.`;

  return (
    <Card className="w-full">
      <CardHeader className="space-y-3">
        {/* Org logo + welcome. Logo is optional — falls back to text. */}
        <div className="flex flex-col items-center gap-3 text-center">
          {orgLogoUrl ? (
            // Using a plain <img> tag — the prototype stores logos as
            // data URLs / object URLs (per Organization.logoUrl
            // contract in lib/api/types.ts), which Next/Image's
            // optimizer doesn't process. Keeps it simple, no
            // remotePatterns config needed.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={orgLogoUrl}
              alt={`${orgName} logo`}
              className="h-12 w-12 rounded-md object-contain"
            />
          ) : null}
          <CardTitle className="text-2xl">Welcome to {orgName}</CardTitle>
          <Badge variant="secondary" className="capitalize">
            Invitation pending
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-center">
        <p className="text-base text-foreground">
          Hello {inviteeFirstName},
        </p>
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{inviterFullName}</span>{" "}
          invited you to the platform as a{" "}
          <span className="font-medium text-foreground">{jobTitle}</span> in
          the <span className="font-medium text-foreground">{officeName}</span>{" "}
          office.
        </p>
        <p className="text-xs text-muted-foreground">
          By accepting, you&apos;ll set up your profile and gain access.
        </p>

        {submitError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-left text-sm text-destructive"
          >
            {submitError}
          </div>
        ) : null}
      </CardContent>
      <CardFooter className="flex-col gap-3">
        <Button
          type="button"
          className="w-full"
          onClick={handleAccept}
          disabled={isPending || isPreviewMode}
          title={isPreviewMode ? previewTooltip : undefined}
        >
          {isPending ? "Accepting…" : "Accept invitation"}
        </Button>
        {isPreviewMode ? (
          <p className="text-xs italic text-muted-foreground">
            {previewTooltip}
          </p>
        ) : null}
      </CardFooter>
    </Card>
  );
}
