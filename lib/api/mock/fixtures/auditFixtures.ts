// lib/api/mock/fixtures/auditFixtures.ts
//
// Slice 6 / Phase 0 — ~12 seeded historical audit events per PRD §3.5.
//
// All events carry `metadata.seeded: true` (PRD §11 Q7) for future
// distinguishability. The viewer does NOT visually badge seeded events
// in Slice 6; the detail page raw-metadata block surfaces the flag.
//
// MARKER BASELINE PRESERVATION (PRD §13 #13):
//   Slice 6 introduces NO new comment-marker kinds in `handlers.ts`.
//   Every seeded event below reuses a kind that ALREADY exists in the
//   44-kind baseline:
//
//     - `onboarding.completed`        — substitutes for the PRD §3.5
//                                       `organization.created` row;
//                                       conceptually the org-onboarded
//                                       trigger lives at onboarding finish.
//     - `user.state_transition`       — substitutes for the PRD §3.5
//                                       `user.seeded` rows; the 3 admins
//                                       seeded in Slice 1 fixtures are
//                                       modeled as system-emitted
//                                       transitions ('null → seeded')
//                                       carrying metadata.note describing
//                                       the seed origin.
//     - `permission_template.created` — 5 events for the 5 seeded
//                                       templates.
//     - `user_permission.direct_override_set` — Ahmed's demo deny on
//                                       Cassandra's `office.archive_staff`.
//                                       Only event carrying the
//                                       `metadata.changedPermissions`
//                                       diff shape (PRD §3.6).
//     - `invitation.created`          — Sarah's pre-seeded invitation.
//     - `staff.created`               — Marcus Reed seeded.
//
// TIMESTAMP SPREAD (PRD §3.5):
//   Anchored relative to the demo date `2026-05-28`. Older events are
//   further back; the demo override is recent enough to remain inside
//   the default "Last 7 days" filter when tested via "Last 7 days" path.
//
// SEED-ORDER NOTE:
//   These fixtures reference `staff-005-marcus-reed`, `user-sarah-chen`,
//   `user-org-admin`, etc. — all stable fixture ids from prior slices.
//   The audit store seed runs AFTER all entity stores per the reset
//   orchestration in `handlers.ts:resetOnboarding`.

import type { AuditEvent } from "@/lib/api/types";
import {
  PERMISSION_TEMPLATE_ORG_ADMIN_ID,
  PERMISSION_TEMPLATE_ESTIMATING_MGR_ID,
  PERMISSION_TEMPLATE_SALES_REP_ID,
  PERMISSION_TEMPLATE_ESTIMATOR_ID,
  PERMISSION_TEMPLATE_LINKED_USER_ID,
} from "@/lib/api/permissions";

const ORG_ID = "org-001";

// Demo anchor — keep deterministic so the viewer's default "Last 30 days"
// filter consistently includes the 30-days-back items at cold start.
// `DEMO_NOW` is the reference "now"; deltas walk backwards from it.
const DEMO_NOW = Date.parse("2026-05-28T12:00:00.000Z");

function daysAgo(n: number): string {
  return new Date(DEMO_NOW - n * 24 * 60 * 60 * 1000).toISOString();
}

const SEEDED_META = { seeded: true } as const;

export const seedAuditEvents: AuditEvent[] = [
  // 1. Org onboarded — substitutes for PRD §3.5 `organization.created`.
  {
    id: "audit-seed-001",
    timestamp: daysAgo(30),
    kind: "onboarding.completed",
    actorUserId: "user-org-admin",
    actorStaffContactId: "staff-001-jeff-hartman",
    entityType: "organization",
    entityId: ORG_ID,
    organizationId: ORG_ID,
    officeContextId: null,
    source: "onboarding",
    metadata: {
      ...SEEDED_META,
      note: "Initial org onboarding completed by Cassandra.",
      organizationName: "Red Cedar",
    },
    sessionId: null,
    ipAddress: null,
    deviceInfo: null,
  },

  // 2-4. Three seeded users (substitutes for PRD §3.5 `user.seeded`).
  // Modeled as system-emitted state transitions (null → seeded).
  {
    id: "audit-seed-002",
    timestamp: daysAgo(30),
    kind: "user.state_transition",
    actorUserId: null,
    actorStaffContactId: null,
    entityType: "user",
    entityId: "user-org-admin",
    organizationId: ORG_ID,
    officeContextId: null,
    source: "system",
    metadata: {
      ...SEEDED_META,
      note: "Seeded Slice 1 admin (Cassandra Butzler).",
      from: null,
      to: "seeded",
    },
    sessionId: null,
    ipAddress: null,
    deviceInfo: null,
  },
  {
    id: "audit-seed-003",
    timestamp: daysAgo(30),
    kind: "user.state_transition",
    actorUserId: null,
    actorStaffContactId: null,
    entityType: "user",
    entityId: "user-myte-admin",
    organizationId: ORG_ID,
    officeContextId: null,
    source: "system",
    metadata: {
      ...SEEDED_META,
      note: "Seeded Slice 1 Internal Myte Admin (Ahmed Meklach).",
      from: null,
      to: "seeded",
    },
    sessionId: null,
    ipAddress: null,
    deviceInfo: null,
  },
  {
    id: "audit-seed-004",
    timestamp: daysAgo(30),
    kind: "user.state_transition",
    actorUserId: null,
    actorStaffContactId: null,
    entityType: "user",
    entityId: "user-internal-test",
    organizationId: ORG_ID,
    officeContextId: null,
    source: "system",
    metadata: {
      ...SEEDED_META,
      note: "Seeded Slice 1 Internal Test User (Toumi Test).",
      from: null,
      to: "seeded",
    },
    sessionId: null,
    ipAddress: null,
    deviceInfo: null,
  },

  // 5-9. Five seeded permission templates (PRD §3.5 #5-9).
  {
    id: "audit-seed-005",
    timestamp: daysAgo(30),
    kind: "permission_template.created",
    actorUserId: null,
    actorStaffContactId: null,
    entityType: "permission_template",
    entityId: PERMISSION_TEMPLATE_ORG_ADMIN_ID,
    organizationId: ORG_ID,
    officeContextId: null,
    source: "permissions",
    metadata: {
      ...SEEDED_META,
      templateName: "Org Admin default",
      isSeeded: true,
    },
    sessionId: null,
    ipAddress: null,
    deviceInfo: null,
  },
  {
    id: "audit-seed-006",
    timestamp: daysAgo(30),
    kind: "permission_template.created",
    actorUserId: null,
    actorStaffContactId: null,
    entityType: "permission_template",
    entityId: PERMISSION_TEMPLATE_ESTIMATING_MGR_ID,
    organizationId: ORG_ID,
    officeContextId: null,
    source: "permissions",
    metadata: {
      ...SEEDED_META,
      templateName: "Estimating Manager default",
      isSeeded: true,
    },
    sessionId: null,
    ipAddress: null,
    deviceInfo: null,
  },
  {
    id: "audit-seed-007",
    timestamp: daysAgo(30),
    kind: "permission_template.created",
    actorUserId: null,
    actorStaffContactId: null,
    entityType: "permission_template",
    entityId: PERMISSION_TEMPLATE_SALES_REP_ID,
    organizationId: ORG_ID,
    officeContextId: null,
    source: "permissions",
    metadata: {
      ...SEEDED_META,
      templateName: "Sales Rep default",
      isSeeded: true,
    },
    sessionId: null,
    ipAddress: null,
    deviceInfo: null,
  },
  {
    id: "audit-seed-008",
    timestamp: daysAgo(30),
    kind: "permission_template.created",
    actorUserId: null,
    actorStaffContactId: null,
    entityType: "permission_template",
    entityId: PERMISSION_TEMPLATE_ESTIMATOR_ID,
    organizationId: ORG_ID,
    officeContextId: null,
    source: "permissions",
    metadata: {
      ...SEEDED_META,
      templateName: "Estimator default",
      isSeeded: true,
    },
    sessionId: null,
    ipAddress: null,
    deviceInfo: null,
  },
  {
    id: "audit-seed-009",
    timestamp: daysAgo(30),
    kind: "permission_template.created",
    actorUserId: null,
    actorStaffContactId: null,
    entityType: "permission_template",
    entityId: PERMISSION_TEMPLATE_LINKED_USER_ID,
    organizationId: ORG_ID,
    officeContextId: null,
    source: "permissions",
    metadata: {
      ...SEEDED_META,
      templateName: "Linked User default",
      isSeeded: true,
    },
    sessionId: null,
    ipAddress: null,
    deviceInfo: null,
  },

  // 10. Marcus Reed staff seeded ~10 days ago. Demonstrates the
  // `staff.created` kind in the viewer.
  {
    id: "audit-seed-010",
    timestamp: daysAgo(10),
    kind: "staff.created",
    actorUserId: "user-org-admin",
    actorStaffContactId: "staff-001-jeff-hartman",
    entityType: "staff",
    entityId: "staff-005-marcus-reed",
    organizationId: ORG_ID,
    officeContextId: "office-001",
    source: "staff",
    metadata: {
      ...SEEDED_META,
      staffName: "Marcus Reed",
      roleName: "Estimator",
    },
    sessionId: null,
    ipAddress: null,
    deviceInfo: null,
  },

  // 11. Sarah Chen invitation created by Cassandra ~7 days ago.
  {
    id: "audit-seed-011",
    timestamp: daysAgo(7),
    kind: "invitation.created",
    actorUserId: "user-org-admin",
    actorStaffContactId: "staff-001-jeff-hartman",
    entityType: "invitation",
    entityId: "invite-sarah-chen-pre-seed",
    organizationId: ORG_ID,
    officeContextId: "office-001",
    source: "invitations",
    metadata: {
      ...SEEDED_META,
      invitedToEmail: "sarah.chen@redcedar.example",
      staffContactId: "staff-004-sarah-chen",
      userId: "user-sarah-chen",
      permissionTemplateId: PERMISSION_TEMPLATE_LINKED_USER_ID,
    },
    sessionId: null,
    ipAddress: null,
    deviceInfo: null,
  },

  // 12. Cassandra's direct deny on `office.archive_staff`, set by Ahmed
  // ~3 days ago. Only event carrying the `metadata.changedPermissions`
  // diff shape (PRD §3.6). Visible inside the default "Last 7 days"
  // filter for the Phase 1 viewer demo.
  {
    id: "audit-seed-012",
    timestamp: daysAgo(3),
    kind: "user_permission.direct_override_set",
    actorUserId: "user-myte-admin",
    actorStaffContactId: "staff-002-ahmed-daoud",
    entityType: "user",
    entityId: "user-org-admin",
    organizationId: ORG_ID,
    officeContextId: "office-001",
    source: "permissions",
    metadata: {
      ...SEEDED_META,
      targetUserName: "Cassandra Butzler",
      changedPermissions: [
        {
          permissionId: "office.archive_staff",
          before: { state: "allowed", source: "template" },
          after: { state: "denied", source: "direct-deny" },
        },
      ],
    },
    sessionId: null,
    ipAddress: null,
    deviceInfo: null,
  },
];
