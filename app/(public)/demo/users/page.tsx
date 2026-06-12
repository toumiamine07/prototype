// app/(public)/demo/users/page.tsx
//
// Slice 12 — Demo Pick-a-User. Relocated from `/` to `/demo/users` to make
// room for the OAuth-shaped login form. The body is the previous
// PickAUserLandingPage verbatim (sectioned: Sign in / Pending invitations /
// Suspended) — kept here as a fast walkthrough/testing entry point.
//
// Header copy is reframed to make it clear this is the demo bypass rather
// than the main entry point, and a small "← Back to sign in" link points
// to `/`.
//
// All routing, sign-in, invitation, and suspended behavior is unchanged
// from the original landing — only the URL and the header copy moved.

"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import {
  PickAUserCard,
  variantForUser,
} from "@/app/(public)/_components/PickAUserCard";
import { useUsers } from "@/lib/hooks/useUsers";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { useOnboardingDraft } from "@/lib/hooks/useOnboarding";
import { useInvitations } from "@/lib/hooks/useInvitations";
import { useSession } from "@/components/app/session/SessionProvider";
import { routeForUser } from "@/lib/session/routeForUser";
import type { Invitation, User } from "@/lib/api/types";

export default function DemoUsersPage() {
  const usersQuery = useUsers();
  const orgQuery = useOrganization();
  const draftQuery = useOnboardingDraft();
  const invitationsQuery = useInvitations();
  const { signInAs } = useSession();
  const router = useRouter();

  const groups = useMemo(() => {
    const users = usersQuery.data ?? [];
    const invitations = invitationsQuery.data ?? [];

    const visible = users.filter((u) => u.state !== "archived");
    const sortFn = (a: User, b: User) =>
      (a.lastName ?? "").localeCompare(b.lastName ?? "") ||
      (a.firstName ?? "").localeCompare(b.firstName ?? "");

    const signIn = visible
      .filter((u) => u.state === "seeded" || u.state === "activated")
      .sort(sortFn);
    const invited = visible.filter((u) => u.state === "invited").sort(sortFn);
    const suspended = visible
      .filter((u) => u.state === "suspended")
      .sort(sortFn);

    const invitationFor = (userId: string): Invitation | undefined => {
      const candidates = invitations
        .filter((inv) => inv.userId === userId && inv.cancelledAt == null)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return candidates[0];
    };

    return { signIn, invited, suspended, invitationFor };
  }, [usersQuery.data, invitationsQuery.data]);

  function handlePick(user: User) {
    if (user.state === "suspended") return;

    // Decide the route BEFORE signing in — signInAs clears the cache, so
    // queries would refetch and the decision wouldn't be ready in time.
    const invitation =
      user.state === "invited" ? groups.invitationFor(user.id) : undefined;
    const decision = routeForUser({
      currentUser: user,
      organization: orgQuery.data,
      onboardingDraft: draftQuery.data,
      invitation,
    });
    signInAs(user.id);
    router.push(decision.route);
  }

  const isPending = usersQuery.isPending || invitationsQuery.isPending;
  const hasAnyUsers =
    groups.signIn.length + groups.invited.length + groups.suspended.length > 0;

  return (
    <main className="min-h-screen bg-background flex flex-col">
      <header className="border-b">
        <div className="mx-auto max-w-5xl px-6 py-6">
          <Link
            href="/"
            className="text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
          >
            ← Back to sign in
          </Link>
          <h1 className="mt-3 text-xl font-semibold tracking-tight">
            Demo: Pick a user
          </h1>
          <p className="mt-1 text-sm text-muted-foreground max-w-2xl">
            Demo: pick any seeded user to sign in as them. For walkthroughs
            and testing. Press{" "}
            <kbd className="px-1.5 py-0.5 text-xs rounded border bg-muted">
              {"⌘"}K
            </kbd>{" "}
            (or{" "}
            <kbd className="px-1.5 py-0.5 text-xs rounded border bg-muted">
              Ctrl+K
            </kbd>
            ) anywhere in the app to switch users.
          </p>
        </div>
      </header>

      <section className="mx-auto w-full max-w-5xl px-6 py-10 flex-1 space-y-10">
        {isPending ? (
          <LoadingState />
        ) : !hasAnyUsers ? (
          <EmptyState />
        ) : (
          <>
            <UserGroup
              heading="Sign in"
              description="Pick a user to enter the app."
              users={groups.signIn}
              onPick={handlePick}
            />
            <UserGroup
              heading="Pending invitations"
              description="Users with an open invitation. Click to view and accept."
              users={groups.invited}
              onPick={handlePick}
              countBadge
            />
            <UserGroup
              heading="Suspended access"
              description="Suspended accounts. Sign-in is unavailable until restored."
              users={groups.suspended}
              onPick={handlePick}
              countBadge
            />
          </>
        )}
      </section>
    </main>
  );
}

// ----- Section --------------------------------------------------------

function UserGroup({
  heading,
  description,
  users,
  onPick,
  countBadge = false,
}: {
  heading: string;
  description: string;
  users: User[];
  onPick: (user: User) => void;
  countBadge?: boolean;
}) {
  if (users.length === 0) return null;
  return (
    <div>
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {heading}
        </h2>
        {countBadge ? (
          <Badge variant="secondary" className="text-[10px]">
            {users.length}
          </Badge>
        ) : null}
      </div>
      <p className="mb-4 text-xs text-muted-foreground">{description}</p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {users.map((u) => (
          <PickAUserCard
            key={u.id}
            user={u}
            variant={variantForUser(u)}
            onPick={onPick}
          />
        ))}
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="text-sm text-muted-foreground">Loading users...</div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-xl border border-dashed p-8 text-center">
      <p className="text-sm font-medium">No users found.</p>
      <p className="mt-1 text-xs text-muted-foreground">
        The mock store appears empty. Reload the page to re-seed.
      </p>
    </div>
  );
}
