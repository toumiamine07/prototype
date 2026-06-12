// app/(app)/staff/[id]/_components/LinkedUserAccountCard.tsx
//
// Slice 4 / Phase 1 — Linked User Account Card (shape only, no behavior).
// Slice 4 / Phase 2 — "Invite to system" CTA wired to the real
// InviteStaffDialog (M1).
// Slice 4 / Phase 6 — "Cancel invitation" wired to useCancelInvitation via
// an inline morph confirm (mirrors Slice 2 OfficeFormDialog's StatusSection
// pattern); "Resend invitation" wired to useResendInvitation with toast-only
// feedback (no routing — see decision note below).
// Slice 4 / Phase 7 — "Suspend access" (active state) + "Reactivate user"
// (suspended state) wired via the same inline morph confirm pattern. Closes
// Slice 4.
//
// Per phase-7 brief:
//
//   Phase 2 → "Invite to system"        (M1 InviteStaffDialog)               ← LIVE
//   Phase 6 → "Cancel invitation"       (useCancelInvitation + inline morph) ← LIVE
//   Phase 6 → "Resend invitation"       (useResendInvitation, toast-only)    ← LIVE
//   Phase 7 → "Suspend access"          (useSuspendUser + inline morph)      ← LIVE
//   Phase 7 → "Reactivate user"         (useReactivateUser + inline morph)   ← LIVE
//
// Phase 7 pattern picks (documented per Lite-mode UX call):
//
//   - Suspend = INLINE MORPH (mirrors Phase 6 Cancel + Slice 2 archive
//     pattern). The "Suspend access" destructive-outline button morphs
//     into a "Suspend this user? [Keep active] [Yes, suspend]" inline
//     strip with helper text "They won't be able to sign in until
//     reactivated." Same visual rhythm as Phase 6 Cancel — destructive
//     intent reads identically across the card.
//
//   - Reactivate = INLINE MORPH (not fire-immediately). Per the Phase-7
//     brief's Q4 recommendation: reactivation grants access (more
//     destructive than a benign Restore), so don't fire on first click.
//     "Reactivate user" primary button morphs into "Reactivate this
//     user? [Cancel] [Yes, reactivate]" with helper "They'll regain
//     full access to the platform." Visual rhythm matches Suspend, but
//     buttons use the default (primary) variant on the confirm — this
//     is a grant action, not a destructive one.
//
//   - Toast copy: "User access suspended." / "User reactivated." Per
//     plan §3 Phase 7 DoD. The plan also mentioned an optional "[Undo]"
//     action on the suspend toast (Sonner action button). Decided
//     AGAINST: a toast Undo races with the inline confirm UX we just
//     standardized on; the confirm strip already eliminates "I clicked
//     by accident" risk, so an additional Undo affordance is redundant
//     noise. The card itself flips to the `suspended` state with a
//     visible "Reactivate user" button, which is the natural undo
//     path. Documented for QA — AC-10 says "two markers fire across
//     the flow"; both still fire via the suspend + reactivate handlers.
//
// Phase 6 pattern picks (documented per Lite-mode UX call):
//
//   - Cancel = INLINE MORPH (the prior stub Dialog is REMOVED). The
//     "Cancel invitation" destructive-outline button morphs into a
//     "Confirm cancel? [Keep invitation] [Yes, cancel]" inline strip.
//     Mirrors Slice 2 `OfficeFormDialog` `StatusSection` archive/restore
//     confirm pattern verbatim — same visual rhythm, same hierarchy
//     (helper question on the left, two buttons on the right). Reads
//     more contextually than a modal because the action target (the
//     invitee + their email) is already visible above the strip.
//
//   - Resend = toast-only, NO router push. The brief flagged the option
//     to route admin to `/accept-invite/{token}?preview=true` post-resend
//     so they can re-view the preview. Decided AGAINST routing: the
//     admin already has the linked-user card open with the dev token
//     preview block (gated on the dev switcher); re-opening the preview
//     page would feel jumpy and steal focus from the contact page they
//     deliberately navigated to. Toast feedback "Invitation resent." +
//     the "Resent {time}" line that lands underneath the invitation
//     details (already rendered when `invitation.resentAt` is set) is
//     sufficient signal.
//
//   - Resent-indicator placement: kept INSIDE the invitation-details
//     block (italic muted, under the inviter line) rather than as a
//     separate row. Phase 1 already shipped this; Phase 6 just makes it
//     populate via real `setResent` writes. Reads as a footnote to the
//     existing context.
//
// PROPS contract
// --------------
// The component takes the parent's resolved `staff` (the parent
// `/staff/[id]/page.tsx` already has it) and resolves `linkedUser` +
// `latestInvitation` internally via hooks. This matches the Slice 3
// detail-page sub-component pattern: page resolves the spine, cards
// own their own subscriptions for related data. Acceptable here
// because the parent's `useUsers()` query already loads everything;
// our `useInvitationByUserId` is an additional read keyed off the
// linked user id (no-op when unlinked).
//
// canManage gating
// ----------------
// All actions hidden (not disabled) when `canManageStaff(permissions)`
// returns false (Slice 5 / Phase 1: permissions-based check, not
// role-based). The card itself still renders the status + helper
// copy so a non-admin viewer can see the state honestly — they just
// can't act on it. Mirrors the StaffAccessGuard pattern (the guard
// hides the entire /staff/* subtree from Internal Test User, so in
// practice this branch only kicks in for hypothetical future roles).
//
// Visual goals (per task brief)
// -----------------------------
//  1. Each state is visually distinct enough for an Ahmed-style scroll
//     review to grok "what state is this, what can I do here."
//  2. Helper text is PM-friendly, no jargon. Explicit verbs.
//  3. CTAs are honest about which phase they're coming in — small
//     muted "Coming in Phase N" hint near every action.
//
// Card chrome decision
// --------------------
// The component renders its own Card chrome (CardHeader title +
// description). The parent page no longer wraps it. Reasoning: the
// "Linked user account" title is invariant across all 5 states, so
// pinning it to the component keeps the page's render list cleaner
// and makes the component self-contained for future moves (e.g. into
// a tabbed sidebar, into a future user-detail page).

"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LinkedUserBadge } from "@/app/(app)/staff/_components/LinkedUserBadge";
import { InviteStaffDialog } from "@/app/(app)/staff/[id]/_components/InviteStaffDialog";
import {
  useUsers,
  useSuspendUser,
  useReactivateUser,
} from "@/lib/hooks/useUsers";
import {
  useCancelInvitation,
  useInvitationByUserId,
  useResendInvitation,
} from "@/lib/hooks/useInvitations";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canManageStaff } from "@/lib/roles";
import { roleLabelFor } from "@/lib/roles";
import { formatRelativeTime } from "@/lib/format/relativeTime";
import type { StaffContact, User, Invitation } from "@/lib/api/types";

interface LinkedUserAccountCardProps {
  staff: StaffContact;
}

// Dev-only signal — gates the "Preview acceptance page" affordance + the
// token URL display. Mirrors the same env gate Slice 1 / 2 / 3 used for
// the Cmd+K dev switcher.
const DEV_TOOLS_ENABLED =
  process.env.NEXT_PUBLIC_DEV_ROLE_SWITCHER === "true";

export function LinkedUserAccountCard({ staff }: LinkedUserAccountCardProps) {
  const usersQuery = useUsers();
  const invitationQuery = useInvitationByUserId(staff.linkedUserId);
  // Slice 5 / Phase 1: canManage now derives from effective permissions
  // (any office.add_staff / office.edit_staff / office.invite_users
  // allowed). The hook returns `permissions: undefined` while loading
  // — canManageStaff handles that defensively and returns false, which
  // hides actions until perms resolve. Same UX as pre-refactor for the
  // seeded users. `useSession()` is no longer needed here; the per-user
  // matrix in Phase 6 will re-introduce it for self-view detection.
  const { permissions } = useEffectivePermissions();

  const linkedUser = staff.linkedUserId
    ? (usersQuery.data ?? []).find((u) => u.id === staff.linkedUserId)
    : undefined;

  const latestInvitation = invitationQuery.data ?? undefined;

  // Resolve the inviter's display name for the `invited` state copy.
  // Falls back to the email-ish id if the User record has somehow
  // gone missing — defensive, no crash.
  const inviter = latestInvitation
    ? (usersQuery.data ?? []).find(
        (u) => u.id === latestInvitation.invitedByUserId,
      )
    : undefined;

  const canManage = canManageStaff(permissions);

  // Phase 2: real M1 invite dialog state.
  const [inviteOpen, setInviteOpen] = useState(false);

  // Visual contract (per PRD §5.1 + Phase-1 brief): the card body
  // changes per state, but the chrome is invariant.
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Linked user account</CardTitle>
          <CardDescription>
            A staff contact is company directory data. A user account is a
            system actor. The two are tracked separately.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Status row — always renders the badge so the state is
              legible at a glance regardless of canManage. */}
          <div className="flex flex-wrap items-center gap-2">
            <LinkedUserBadge state={staff.userAccountState} />
          </div>

          {/* State-specific body. One branch per state. */}
          {staff.userAccountState === "no_user" ? (
            <NoUserBody
              canManage={canManage}
              onInvite={() => setInviteOpen(true)}
            />
          ) : null}

          {staff.userAccountState === "invited" ? (
            <InvitedBody
              linkedUser={linkedUser}
              invitation={latestInvitation}
              inviter={inviter}
              canManage={canManage}
            />
          ) : null}

          {staff.userAccountState === "active" ? (
            <ActiveBody linkedUser={linkedUser} canManage={canManage} />
          ) : null}

          {staff.userAccountState === "suspended" ? (
            <SuspendedBody
              linkedUser={linkedUser}
              staff={staff}
              canManage={canManage}
            />
          ) : null}

          {staff.userAccountState === "archived" ? (
            <ArchivedBody linkedUser={linkedUser} />
          ) : null}
        </CardContent>
      </Card>

      {/* Phase 2 — real M1 invite dialog (wired to useCreateInvitation,
          routes admin to /accept-invite/{token}?preview=true on success).
          Only mounted for the no_user state path; the dialog itself is
          state-agnostic so safe to leave mounted regardless. */}
      <InviteStaffDialog
        staff={staff}
        open={inviteOpen}
        onOpenChange={setInviteOpen}
      />
    </>
  );
}

// -------------------- State bodies --------------------

function NoUserBody({
  canManage,
  onInvite,
}: {
  canManage: boolean;
  onInvite: () => void;
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        No user account linked. Invite this staff contact to give them
        system access.
      </p>
      {canManage ? (
        <ActionRow>
          <Button type="button" size="sm" onClick={onInvite}>
            Invite to system
          </Button>
        </ActionRow>
      ) : null}
    </div>
  );
}

function InvitedBody({
  linkedUser,
  invitation,
  inviter,
  canManage,
}: {
  linkedUser: User | undefined;
  invitation: Invitation | undefined;
  inviter: User | undefined;
  canManage: boolean;
}) {
  // Phase 6 — Cancel + Resend hooks. Both mutations are owned here
  // because the InvitedBody is the only state branch that surfaces
  // them. Both invalidate caches per the Phase-0 hook wiring:
  //   - useCancelInvitation → invitations + users + staff (R2 cascade,
  //     so the card re-renders straight into the `no_user` state with
  //     the "Invite to system" CTA).
  //   - useResendInvitation → invitations only (token + records unchanged;
  //     only `resentAt` bumps for audit display).
  const cancelInvitation = useCancelInvitation();
  const resendInvitation = useResendInvitation();

  // Inline morph confirm — mirrors Slice 2 OfficeFormDialog's
  // StatusSection pattern: helper question on the left of the strip,
  // [Keep invitation] [Yes, cancel] buttons on the right. When false,
  // the action row shows the default Resend + Cancel buttons.
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  // Phase-6 error surface — defensive (Lite mode handlers don't fail
  // in practice). Renders inline in the card body just above the
  // action row. Cleared on next successful mutation or user action.
  const [actionError, setActionError] = useState<string | null>(null);

  // Defensive: if the linked user is missing (data drift), still render
  // a useful surface — the badge is already up top, and the body just
  // explains the gap.
  if (!linkedUser) {
    return (
      <p className="text-sm text-muted-foreground">
        An invitation is pending, but the linked user record could not be
        found. Refresh the page, or contact support if this persists.
      </p>
    );
  }

  // Defensive: an invited staff should always have an invitation row,
  // but the data layer doesn't enforce that as a hard invariant — be
  // honest if it's missing.
  if (!invitation) {
    return (
      <div className="space-y-2 text-sm">
        <p className="text-muted-foreground">
          Invitation pending for{" "}
          <span className="font-medium text-foreground">
            {linkedUser.email}
          </span>
          .
        </p>
        <p className="text-xs text-muted-foreground italic">
          Invitation details are not available. The acceptance link may
          have been generated outside the normal flow.
        </p>
      </div>
    );
  }

  const inviterLabel = inviter
    ? `${inviter.firstName} ${inviter.lastName}`
    : "an admin";

  const isResending = resendInvitation.isPending;
  const isCancelling = cancelInvitation.isPending;
  // Either mutation in-flight disables BOTH buttons — prevents
  // double-clicking Cancel while Resend is mid-flight (or vice versa)
  // from racing the cache invalidation.
  const isBusy = isResending || isCancelling;

  async function handleResend() {
    setActionError(null);
    try {
      await resendInvitation.mutateAsync(invitation!.id);
      // Toast-only feedback per Phase-6 decision (see header comment).
      // The "Resent {time}" line under the invitation details will
      // populate on the next render via the invalidated query.
      toast.success("Invitation resent.");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not resend the invitation. Please try again.";
      setActionError(message);
      toast.error(message);
    }
  }

  async function handleConfirmCancel() {
    setActionError(null);
    try {
      await cancelInvitation.mutateAsync(invitation!.id);
      // Toast first — the parent's `useUsers` + `useStaff` invalidation
      // will swap the card body to the `no_user` branch on the next
      // render (staff.userAccountState reverts via R2 cascade).
      toast.success("Invitation cancelled.");
      // Defensive: clear the confirm strip even though this body is
      // about to unmount — handles the edge case where the cascade
      // somehow doesn't flip the badge.
      setConfirmingCancel(false);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not cancel the invitation. Please try again.";
      setActionError(message);
      toast.error(message);
      // Leave the confirm strip open so the admin can retry or back out.
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5 text-sm">
        <p>
          <span className="text-muted-foreground">Invited </span>
          <span className="font-medium text-foreground">
            {formatRelativeTime(invitation.createdAt)}
          </span>
          <span className="text-muted-foreground"> by </span>
          <span className="font-medium text-foreground">{inviterLabel}</span>
          <span className="text-muted-foreground">.</span>
        </p>
        <p>
          <span className="text-muted-foreground">Sent to: </span>
          <span className="font-medium text-foreground">
            {invitation.invitedToEmail}
          </span>
        </p>
        {invitation.resentAt ? (
          <p className="text-xs text-muted-foreground italic">
            Resent {formatRelativeTime(invitation.resentAt)}.
          </p>
        ) : null}
      </div>

      {/* Dev-only token preview block. Gives a PM something to click
          on to re-view the acceptance preview, which Phase 3 wired up. */}
      {DEV_TOOLS_ENABLED ? (
        <TokenPreviewBlock token={invitation.token} />
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {actionError}
        </div>
      ) : null}

      {canManage ? (
        confirmingCancel ? (
          // ---- Inline morph confirm strip ----
          // Mirrors Slice 2 OfficeFormDialog StatusSection: helper
          // question on the left, [Keep invitation] [Yes, cancel] on
          // the right. Single visual rhythm across the prototype's
          // destructive-confirm pattern.
          <ActionRow>
            <span className="text-xs text-muted-foreground">
              Cancel this invitation?
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setConfirmingCancel(false);
                setActionError(null);
              }}
              disabled={isBusy}
            >
              Keep invitation
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={handleConfirmCancel}
              disabled={isBusy}
            >
              {isCancelling ? "Cancelling..." : "Yes, cancel"}
            </Button>
          </ActionRow>
        ) : (
          // ---- Default action row ----
          <ActionRow>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleResend}
              disabled={isBusy}
            >
              {isResending ? "Resending..." : "Resend invitation"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setConfirmingCancel(true);
                setActionError(null);
              }}
              disabled={isBusy}
              className="text-destructive hover:text-destructive"
            >
              Cancel invitation
            </Button>
          </ActionRow>
        )
      ) : null}
    </div>
  );
}

function ActiveBody({
  linkedUser,
  canManage,
}: {
  linkedUser: User | undefined;
  canManage: boolean;
}) {
  // Phase 7 — Suspend wired via inline morph confirm. Mirrors the Phase 6
  // Cancel pattern (and Slice 2 OfficeFormDialog StatusSection archive
  // pattern) verbatim: helper question on the left of the strip,
  // [Keep active] [Yes, suspend] on the right.
  const suspendUser = useSuspendUser();
  const [confirmingSuspend, setConfirmingSuspend] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Defensive: if no user record resolves but state says active, render
  // a minimal surface rather than crashing.
  if (!linkedUser) {
    return (
      <p className="text-sm text-muted-foreground">
        This staff contact is marked as having an active user account, but
        the linked user record could not be found.
      </p>
    );
  }

  const isSuspending = suspendUser.isPending;

  async function handleConfirmSuspend() {
    setActionError(null);
    try {
      await suspendUser.mutateAsync(linkedUser!.id);
      // Toast first — the parent's `useUsers` + `useStaff` invalidation
      // will swap the card body to the `SuspendedBody` branch on the
      // next render (R7 fix: `suspendUser` now denormalizes
      // staff.userAccountState to 'suspended', so the state-branch
      // switch in the parent component is automatic).
      toast.success("User access suspended.");
      // Defensive: clear the confirm strip even though this body is
      // about to unmount — covers the edge case where the cascade
      // somehow doesn't flip the badge.
      setConfirmingSuspend(false);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not suspend the user. Please try again.";
      setActionError(message);
      toast.error(message);
      // Leave the confirm strip open so the admin can retry or back out.
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5 text-sm">
        <p>
          <span className="text-muted-foreground">Email: </span>
          <span className="font-medium text-foreground">
            {linkedUser.email}
          </span>
        </p>
        <p>
          <span className="text-muted-foreground">System role: </span>
          <span className="font-medium text-foreground">
            {roleLabelFor(linkedUser.role)}
          </span>
        </p>
        {linkedUser.acceptedAt ? (
          <p className="text-xs text-muted-foreground">
            Activated {formatRelativeTime(linkedUser.acceptedAt)}.
          </p>
        ) : null}
      </div>

      <p className="text-sm text-muted-foreground">
        This user can sign in and act in the system.
      </p>

      {actionError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {actionError}
        </div>
      ) : null}

      {canManage ? (
        confirmingSuspend ? (
          // ---- Inline morph confirm strip ----
          // Mirrors Phase 6 Cancel + Slice 2 archive pattern. Helper
          // question on the left, [Keep active] [Yes, suspend] on the
          // right. Destructive intent — confirm button uses
          // `variant="destructive"`.
          <ActionRow>
            <span className="text-xs text-muted-foreground">
              Suspend this user? They won&apos;t be able to sign in until
              reactivated.
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setConfirmingSuspend(false);
                setActionError(null);
              }}
              disabled={isSuspending}
            >
              Keep active
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={handleConfirmSuspend}
              disabled={isSuspending}
            >
              {isSuspending ? "Suspending..." : "Yes, suspend"}
            </Button>
          </ActionRow>
        ) : (
          // ---- Default action row ----
          <ActionRow>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setConfirmingSuspend(true);
                setActionError(null);
              }}
              disabled={isSuspending}
              className="text-destructive hover:text-destructive"
            >
              Suspend access
            </Button>
          </ActionRow>
        )
      ) : null}
    </div>
  );
}

function SuspendedBody({
  linkedUser,
  staff,
  canManage,
}: {
  linkedUser: User | undefined;
  staff: StaffContact;
  canManage: boolean;
}) {
  // Phase 7 — Reactivate wired via inline morph confirm. Per the
  // Phase-7 brief Q4 recommendation: don't fire immediately on click
  // (reactivation grants access — more consequential than a benign
  // Restore). Same inline morph pattern as Suspend / Cancel, but the
  // confirm button uses the default (primary) variant — this is a
  // grant action, not destructive.
  const reactivateUser = useReactivateUser();
  const [confirmingReactivate, setConfirmingReactivate] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const emailDisplay = linkedUser?.email ?? "—";
  const linkedStaffIsArchived = staff.status === "archived";

  const isReactivating = reactivateUser.isPending;

  async function handleConfirmReactivate() {
    // Defensive: if linkedUser somehow drifted, surface gracefully.
    if (!linkedUser) {
      const message = "Linked user record not found. Refresh and try again.";
      setActionError(message);
      toast.error(message);
      return;
    }
    setActionError(null);
    try {
      await reactivateUser.mutateAsync(linkedUser.id);
      // Toast first — the parent's `useUsers` + `useStaff` invalidation
      // will swap the card body to the `ActiveBody` branch on the next
      // render. Per AC-19, staff.status remains `archived` if it was
      // archived before — the reactivate handler does NOT touch
      // staff.status, only userAccountState (R9 decoupling).
      toast.success("User reactivated.");
      setConfirmingReactivate(false);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not reactivate the user. Please try again.";
      setActionError(message);
      toast.error(message);
      // Leave the confirm strip open so the admin can retry or back out.
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5 text-sm">
        <p>
          <span className="text-muted-foreground">Email: </span>
          <span className="font-medium text-foreground">{emailDisplay}</span>
        </p>
      </div>

      <p className="text-sm text-muted-foreground">
        This user&apos;s access has been suspended. They cannot sign in.
      </p>

      {linkedStaffIsArchived ? (
        <p className="text-xs italic text-muted-foreground">
          Note: the linked staff contact is archived. Restore the contact
          separately if needed.
        </p>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {actionError}
        </div>
      ) : null}

      {canManage ? (
        confirmingReactivate ? (
          // ---- Inline morph confirm strip ----
          // Same visual rhythm as Suspend, but the confirm is a grant
          // action — default (primary) variant on the confirm button.
          <ActionRow>
            <span className="text-xs text-muted-foreground">
              Reactivate this user? They&apos;ll regain full access to the
              platform.
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setConfirmingReactivate(false);
                setActionError(null);
              }}
              disabled={isReactivating}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirmReactivate}
              disabled={isReactivating}
            >
              {isReactivating ? "Reactivating..." : "Yes, reactivate"}
            </Button>
          </ActionRow>
        ) : (
          // ---- Default action row ----
          <ActionRow>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setConfirmingReactivate(true);
                setActionError(null);
              }}
              disabled={isReactivating}
            >
              Reactivate user
            </Button>
          </ActionRow>
        )
      ) : null}
    </div>
  );
}

function ArchivedBody({ linkedUser }: { linkedUser: User | undefined }) {
  const emailDisplay = linkedUser?.email ?? "—";
  return (
    <div className="space-y-4">
      <div className="space-y-1.5 text-sm">
        <p>
          <span className="text-muted-foreground">Email: </span>
          <span className="font-medium text-foreground">{emailDisplay}</span>
        </p>
      </div>
      <p className="text-sm text-muted-foreground">
        This user account is archived. No further actions available.
      </p>
    </div>
  );
}

// -------------------- Helpers --------------------

function ActionRow({ children }: { children: React.ReactNode }) {
  // Bottom-right action row — mirrors the header card's action slot
  // alignment (right-justified) so the eye flow across the page stays
  // consistent: every card's actions live on the right.
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
      {children}
    </div>
  );
}

function TokenPreviewBlock({ token }: { token: string }) {
  const acceptUrl = `/accept-invite/${token}`;
  return (
    <div className="rounded-md border border-dashed border-muted-foreground/30 bg-muted/30 px-3 py-2.5">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
        Dev preview
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Acceptance link (token reused on resend):
      </p>
      <code className="mt-1 block break-all text-xs text-foreground">
        {acceptUrl}
      </code>
      <div className="mt-2 flex flex-wrap gap-3">
        <a
          href={acceptUrl}
          className="text-xs font-medium underline-offset-4 hover:underline"
          // Phase 1 note: this link will 404 until Phase 3 builds the
          // /accept-invite/[token] route. Behavior is intentional and
          // documented in the changelog.
        >
          Preview acceptance page →
        </a>
      </div>
    </div>
  );
}
