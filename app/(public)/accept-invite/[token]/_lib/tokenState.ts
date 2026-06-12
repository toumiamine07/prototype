// app/(public)/accept-invite/[token]/_lib/tokenState.ts
//
// Slice 4 / Phase 3 — Acceptance preview page token state machine.
//
// Plan R4 (Risk register, medium): "Acceptance preview page token-state
// branching. 3 token states + admin-preview banner overlay + invitee-
// direct-entry vs admin-from-Send entry distinction. Easy to render the
// wrong surface."
//
// Mitigation: a single explicit discriminated-union `TokenState` driven
// by a single pure helper. The page calls `computeTokenState(...)` once,
// switches on `state.kind`, and never inspects raw invitation flags
// inline. Test paths flow through this single state machine; each render
// branch is a separate component.
//
// The helper is intentionally pure (no side effects, no React, no
// router) so it can be unit-tested or invoked from any caller — current
// callers are the acceptance page's render branch only.
//
// Branch order matters:
//   1. `loading`   — the invitation query is in-flight (mock is fast but
//                    cold-start hydration takes a tick).
//   2. `invalid`   — token query resolved, but no invitation found.
//   3. `cancelled` — invitation.cancelledAt set. Distinct from invalid
//                    so the copy can be accurate ("cancelled" vs "not
//                    found"). PRD §5.6 collapses this onto the same
//                    visual surface as invalid; we keep them distinct in
//                    the state machine so a future PM can split copy
//                    without rewriting the branching.
//   4. `already-accepted` — invitation.acceptedAt set. Distinct from
//                    cancelled (different surface).
//   5. `pending`   — the live-acceptance happy path. Carries the fully-
//                    resolved invitation + linked records so the view
//                    component does not re-resolve.
//
// `pending` carries `office: Office | undefined` because staff.officeId
// is optional in storage (Slice 3 docs the defense). For Sarah/Marcus/
// Diego the value is always set; we still guard.

import type {
  Invitation,
  Office,
  Organization,
  StaffContact,
  User,
} from "@/lib/api/types";

export type TokenState =
  | { kind: "loading" }
  | { kind: "invalid" }
  | { kind: "cancelled"; invitation: Invitation }
  | { kind: "already-accepted"; invitation: Invitation }
  | {
      kind: "pending";
      invitation: Invitation;
      staff: StaffContact;
      inviter: User | undefined;
      org: Organization | undefined;
      office: Office | undefined;
    };

interface ComputeTokenStateInput {
  /** True while ANY required query is still pending. */
  isLoading: boolean;
  invitation: Invitation | undefined;
  staff: StaffContact | undefined;
  inviter: User | undefined;
  org: Organization | undefined;
  office: Office | undefined;
}

/**
 * Pure state-machine resolver — single source of truth for the
 * acceptance page's branch selection. Order of checks is intentional;
 * the early returns enforce the precedence documented at the top of
 * this file.
 */
export function computeTokenState(input: ComputeTokenStateInput): TokenState {
  if (input.isLoading) return { kind: "loading" };

  if (!input.invitation) return { kind: "invalid" };

  if (input.invitation.cancelledAt) {
    return { kind: "cancelled", invitation: input.invitation };
  }

  if (input.invitation.acceptedAt) {
    return { kind: "already-accepted", invitation: input.invitation };
  }

  // Pending branch — defensive: if the linked staff record cannot be
  // resolved we treat the token as invalid rather than crash. This is a
  // data-drift safety net (Lite mode mocks don't enforce referential
  // integrity at write time).
  if (!input.staff) return { kind: "invalid" };

  return {
    kind: "pending",
    invitation: input.invitation,
    staff: input.staff,
    inviter: input.inviter,
    org: input.org,
    office: input.office,
  };
}
