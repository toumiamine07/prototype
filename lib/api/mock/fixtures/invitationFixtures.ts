// lib/api/mock/fixtures/invitationFixtures.ts
//
// Slice 4 — Invitation fixtures.
//
// Ships ONE pre-seeded invitation for Sarah Chen per per-slice PRD §7.3
// RECOMMEND-YES, so a reviewer hitting `/` on cold install (or after a
// `/debug` Reset) sees the invited treatment without having to walk
// the invite flow first. Marcus Reed + Diego Alvarez remain unlinked
// so the Invite-from-scratch flow is also demoable on them.
//
// Token format is deterministic: `invite-{userIdOrSlug}-{timestamp}`.
// Not cryptographic. Real build will use a signed JWT or hashed random
// token. Sarah's token is fixed so the URL is stable across reloads /
// resets — reviewers can bookmark `/accept-invite/invite-user-sarah-chen-2026-05-26`.
//
// Linked user record + staff record are pre-set in their respective
// fixture files (`userFixtures.ts` adds the Sarah User row; the staff
// fixture pre-links + sets `userAccountState: 'invited'`). The
// invitation, user, and staff fixtures are co-dependent — keep them
// in sync if you adjust one.

import type { Invitation } from "@/lib/api/types";
import { SARAH_USER_ID } from "@/lib/api/mock/fixtures/userFixtures";

const SARAH_INVITED_AT = "2026-05-26T15:00:00.000Z";

/** Stable Slice 4 pre-seed invitation token for Sarah Chen. */
export const SARAH_INVITATION_TOKEN = "invite-user-sarah-chen-2026-05-26";

/** Stable Slice 4 pre-seed invitation id. */
export const SARAH_INVITATION_ID = "invitation-001-sarah-chen";

export const seedInvitations: Invitation[] = [
  {
    id: SARAH_INVITATION_ID,
    token: SARAH_INVITATION_TOKEN,
    userId: SARAH_USER_ID,
    staffContactId: "staff-004-sarah-chen",
    invitedByUserId: "user-org-admin",
    invitedToEmail: "sarah.chen@redcedar.example",
    createdAt: SARAH_INVITED_AT,
  },
];
