// lib/api/mock/fixtures/userPermissionOverrideFixtures.ts
//
// Slice 5 / Phase 0 — Optional demo override per PRD §7.4 (RECOMMENDED YES).
//
// One override: Cassandra Butzler (Org Admin) has a direct DENY on
// `office.archive_staff`. Template "Org Admin default" has that
// permission allowed — so Cassandra's effective state for the permission
// resolves to `{ state: 'denied', source: 'direct-deny' }`, demoing
// the asymmetric override mechanic on cold start without any user
// action.
//
// The override is set by Ahmed (Internal Myte Admin), illustrating
// PRD §8.2's admin authority model: another admin can override an
// Org Admin's template defaults.
//
// To skip the demo override entirely, change `seedUserPermissionOverrides`
// to an empty array.

import type { UserPermissionOverride } from "@/lib/api/types";

const SEED_TS = "2026-05-28T00:00:00.000Z";

export const seedUserPermissionOverrides: UserPermissionOverride[] = [
  {
    id: "override-001-jeff-archive-deny",
    userId: "user-org-admin",
    permissionId: "office.archive_staff",
    state: "denied",
    setByUserId: "user-myte-admin",
    setAt: SEED_TS,
  },
];
