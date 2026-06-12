// lib/api/mock/fixtures/userFixtures.ts
//
// Seeded users per per-slice PRD §7.1 + Slice 4 §7.3:
//   1) Red Cedar Org Admin (client)             — state: "seeded"
//   2) Internal Myte Admin                      — state: "seeded"
//   3) Internal Test User                       — state: "seeded"
//   4) Sarah Chen (Slice 4 pre-seeded invitee)  — state: "invited"
//
// The first three Slice 1 admins start at "seeded" (graduate to
// "activated" on completing the onboarding wizard). Sarah is the
// Slice 4 pre-seeded "Invited" demo per PRD §7.3 RECOMMEND-YES — she
// ships in `state: 'invited'` with `role: 'linked_user'` so the pick-a-
// user landing renders her invited card on cold install, the Staff
// detail page renders her linked-user card in the `invited` state with
// Resend + Cancel actions, and the `/accept-invite/{token}` preview is
// demoable immediately. Marcus Reed + Diego Alvarez stay without User
// records so the Invite-from-scratch flow is demoable on them.

import type { User } from "@/lib/api/types";
import {
  PERMISSION_TEMPLATE_ORG_ADMIN_ID,
  PERMISSION_TEMPLATE_LINKED_USER_ID,
} from "@/lib/api/permissions";

const SEED_TS = "2026-05-26T00:00:00.000Z";

// Sarah's pre-seed invitation was sent two days before the demo date.
const SARAH_INVITED_AT = "2026-05-26T15:00:00.000Z";

/** Stable Slice 4 pre-seed user id for Sarah Chen. */
export const SARAH_USER_ID = "user-sarah-chen";

export const seedUsers: User[] = [
  {
    id: "user-org-admin",
    firstName: "Cassandra",
    lastName: "Butzler",
    email: "admin@redcedar.example",
    phone: "",
    organizationId: "org-001",
    officeId: "office-001",
    role: "org_admin",
    state: "seeded",
    isInternalMyte: false,
    // Slice 5 Phase 0 — Org Admin default template.
    permissionTemplateId: PERMISSION_TEMPLATE_ORG_ADMIN_ID,
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    id: "user-myte-admin",
    firstName: "Ahmed",
    lastName: "Meklach",
    email: "myte-admin@myte.example",
    phone: "",
    role: "internal_myte_admin",
    state: "seeded",
    isInternalMyte: true,
    // Slice 5 Phase 0 — Internal Myte Admin reuses Org Admin powers.
    permissionTemplateId: PERMISSION_TEMPLATE_ORG_ADMIN_ID,
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    id: "user-internal-test",
    firstName: "Toumi",
    lastName: "Test",
    email: "test@myte.example",
    phone: "",
    role: "internal_test",
    state: "seeded",
    isInternalMyte: true,
    // Slice 5 Phase 0 — Internal Test User on the fallback "Linked User
    // default" template. Most permissions denied; only self.* allowed.
    permissionTemplateId: PERMISSION_TEMPLATE_LINKED_USER_ID,
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  // ----- Slice 4: pre-seeded "Invited" demo (Sarah Chen) ------------------
  {
    id: SARAH_USER_ID,
    firstName: "Sarah",
    lastName: "Chen",
    email: "sarah.chen@redcedar.example",
    phone: "",
    role: "linked_user",
    state: "invited",
    isInternalMyte: false,
    // Slice 5 Phase 0 — Sarah's staff role is Project Manager
    // (`staff-role-project-manager`); there is NO seeded "Project Manager
    // default" template among the 5. Per the Phase 0 brief, fall back to
    // the "Linked User default" template (the fallback for any staff
    // role without a template-default mapping per PRD §5.8 #2). When a
    // future slice adds a PM template OR an admin links a template to
    // PM via M4, Sarah's record can be re-pointed.
    permissionTemplateId: PERMISSION_TEMPLATE_LINKED_USER_ID,
    createdAt: SARAH_INVITED_AT,
    updatedAt: SARAH_INVITED_AT,
  },
];
