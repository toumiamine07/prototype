// lib/session/routeForUser.ts
//
// Single source of truth for "where should this user be right now?"
// Used by three call sites (plan §5 R5 mitigation: centralize one-org
// routing to prevent drift):
//   - `/onboarding` index page redirect
//   - HomeGuard (wraps `/home`)
//   - OnboardingGuard (wraps `/onboarding/*` step pages)
//
// Also consulted by the public landing (S0) and the Cmd+K palette so that
// picking / switching a user routes them to the same place these guards
// would land them — no surprise bounces.
//
// Lite mode: this is a pure function over the inputs we have. No async,
// no side effects. Loading states are the caller's responsibility (return
// `loading` and the caller waits).
//
// SLICE 4 EXTENSION (R2 mitigation): the decision matrix now branches
// on `User.state` for invited / suspended / archived users in addition
// to the Slice 1 seeded / activated branches. The matrix below is the
// single source of truth — keep call sites aligned to it to avoid
// routing loops (Slice 1 Phase 6 history).
//
//   currentUser.state    | invitation context        | decision
//   ---------------------|---------------------------|---------------------
//   null / undefined     | n/a                       | no-session → /
//   archived             | n/a                       | no-session → / (filter)
//   suspended            | n/a                       | suspended-blocked → /
//   invited              | no active invitation      | invited-no-invitation → /
//   invited              | acceptedAt === null       | invited-pending-acceptance → /accept-invite/{token}
//   invited              | acceptedAt set, no User.acceptedAt | invited-accepted-pending-profile → /onboard-profile
//   activated / seeded   | n/a                       | (Slice 1 org-onboarding branches below)
//
// The invitation-context input is OPTIONAL — call sites that don't have
// invitation data (and don't need to differentiate the invited substates)
// can omit it and routeForUser will land at `invited-no-invitation`,
// which the pick-a-user landing renders as "stay on /".

import type {
  Invitation,
  Organization,
  OrgOnboardingDraft,
  User,
} from "@/lib/api/types";
import { canOnboardOrganization } from "@/lib/roles";
import { routeForStep } from "@/app/(app)/onboarding/_lib/steps";

export interface RouteForUserInput {
  currentUser: User | null | undefined;
  organization: Organization | null | undefined;
  onboardingDraft: OrgOnboardingDraft | null | undefined;
  /**
   * Slice 4 — the user's most-recent non-cancelled invitation, if any.
   * Optional so existing call sites that don't fetch invitations still
   * compile; routing for an `invited` user without an invitation falls
   * back to landing.
   */
  invitation?: Invitation | null;
}

export type RouteDecisionKind =
  // No session at all — go to the public landing.
  | "no-session"
  // Org onboarding is complete — everyone lands on home.
  | "home-complete"
  // Org incomplete, user can onboard, no draft yet — start the wizard.
  | "wizard-start"
  // Org incomplete, user can onboard, draft is theirs — resume their step.
  | "wizard-resume"
  // Org incomplete, user can onboard, draft is owned by someone else —
  // route to home and show the "in progress by X" banner.
  | "home-other-owner"
  // Org incomplete, user cannot onboard — land on home and show the
  // friendly "onboarding hasn't started yet" panel.
  | "home-cannot-onboard"
  // Slice 4 — invited user, no acceptance yet. Route to the acceptance
  // preview page. Requires a valid invitation in the input.
  | "invited-pending-acceptance"
  // Slice 4 — invited user, acceptance click landed but profile form
  // is not yet complete. Route to the profile onboarding form.
  | "invited-accepted-pending-profile"
  // Slice 4 — invited user but no invitation in context. Defensive
  // fallback: route to landing.
  | "invited-no-invitation"
  // Slice 4 — suspended user. Landing renders the muted suspended card
  // with the "contact your admin" message; routing keeps them at /.
  | "suspended-blocked";

export interface RouteDecision {
  kind: RouteDecisionKind;
  route: string;
  /** When relevant: the userId that owns the in-flight draft. */
  draftOwnerUserId?: string;
  /** Slice 4 — when routing to /accept-invite/{token}. */
  token?: string;
}

/**
 * Decide where `currentUser` should be right now given the org + draft state.
 * Pure — no router calls, no React. Caller is responsible for `router.replace`
 * and for waiting on loading queries.
 */
export function routeForUser({
  currentUser,
  organization,
  onboardingDraft,
  invitation,
}: RouteForUserInput): RouteDecision {
  if (!currentUser) {
    return { kind: "no-session", route: "/" };
  }

  // Slice 4 — non-active user states are handled before any org-
  // onboarding routing. Suspended / archived / invited users have
  // their own decision matrix that does not consult the org draft.

  if (currentUser.state === "archived") {
    // Archived users are filtered from the landing entirely; route to
    // landing where the absence is silent. Lite-mode safe fallback.
    return { kind: "no-session", route: "/" };
  }

  if (currentUser.state === "suspended") {
    // Per Slice 4 PRD §5.8: landing renders the muted suspended card +
    // "Contact your admin" message. We send them to /.
    return { kind: "suspended-blocked", route: "/" };
  }

  if (currentUser.state === "invited") {
    if (!invitation) {
      // No invitation context available; defensive route to landing.
      return { kind: "invited-no-invitation", route: "/" };
    }
    if (invitation.acceptedAt && !currentUser.acceptedAt) {
      // Mid-flow: invitee clicked Accept but hasn't completed the
      // profile form yet.
      return {
        kind: "invited-accepted-pending-profile",
        route: "/onboard-profile",
      };
    }
    // Pre-acceptance: route to the acceptance preview page.
    return {
      kind: "invited-pending-acceptance",
      route: `/accept-invite/${invitation.token}`,
      token: invitation.token,
    };
  }

  // Org onboarding done? Everyone goes to /home regardless of role.
  if (organization?.onboardingComplete) {
    return { kind: "home-complete", route: "/home" };
  }

  // Org incomplete from here on.
  const canOnboard = canOnboardOrganization(currentUser);

  if (!canOnboard) {
    // Internal Test User (or any future role without the capability):
    // they can sit on /home and see a friendly "onboarding hasn't
    // started yet — switch users with Cmd+K" panel. We don't redirect
    // them to `/` because that would be a confusing identity flip.
    return { kind: "home-cannot-onboard", route: "/home" };
  }

  // Capability OK and org incomplete. Look at the draft.
  if (!onboardingDraft) {
    // Cold start — no one has touched the wizard yet. Start at step 1.
    return { kind: "wizard-start", route: routeForStep(1) };
  }

  if (onboardingDraft.ownerUserId === currentUser.id) {
    // Resuming their own draft.
    return {
      kind: "wizard-resume",
      route: routeForStep(onboardingDraft.currentStep ?? 1),
      draftOwnerUserId: currentUser.id,
    };
  }

  // Draft exists but belongs to someone else. Per PRD §9.1 + the brief's
  // Lite-mode call: route to /home and surface a "in progress by [Owner]"
  // banner. We do not let the second admin walk a half-filled wizard
  // they didn't start — single-tenant prototype only has one draft slot.
  return {
    kind: "home-other-owner",
    route: "/home",
    draftOwnerUserId: onboardingDraft.ownerUserId,
  };
}
