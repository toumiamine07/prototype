// lib/api/mock/fixtures/staffMigrationFixtures.ts
//
// Slice 7 / Phase 0 — Hybrid migration fixture.
//
// Re-creates the 7 Slice 3 staff records (Jeff, Ahmed, Toumi, Sarah,
// Marcus, Diego, Hank) as Contact + StaffProfile pairs. The original
// Slice 3 ids (`staff-001-jeff-hartman` etc.) are PRESERVED — they are
// reused as BOTH Contact.id AND StaffProfile.id (R6 invariant: the two
// share an id space; `/staff/[id]` and `/crm/contacts/[id]` resolve the
// same record from different projections).
//
// Each staff Contact carries `contactTypeIds: [CONTACT_TYPE_STAFF_ID]`.
// StaffProfile carries the office / role / linked-user / userAccountState
// / profilePictureUrl fields verbatim from the prior Slice 3 fixture.

import type { Contact, StaffProfile } from "@/lib/api/types";
import { CONTACT_TYPE_STAFF_ID } from "@/lib/api/mock/fixtures/contactTypeFixtures";
import {
  STAFF_ROLE_ESTIMATING_MANAGER_ID,
  STAFF_ROLE_ESTIMATOR_ID,
  STAFF_ROLE_FIELD_ENGINEER_ID,
  STAFF_ROLE_ORG_ADMIN_ID,
  STAFF_ROLE_PROJECT_MANAGER_ID,
  STAFF_ROLE_SUPERINTENDENT_ID,
  seedRoleNameById,
} from "@/lib/api/mock/fixtures/staffRoleFixtures";

const MAIN_OFFICE_ID = "office-001";
const ORG_ID = "org-001";

// Timestamps mirror the Slice 3 fixture ordering (alphabetical-by-last-
// name with createdAt tiebreaker is preserved post-migration).
const T = (offset: number) =>
  new Date(Date.parse("2026-05-27T08:00:00.000Z") + offset * 60_000).toISOString();

// Backdated demo archive — preserved from Slice 3.
const ARCHIVED_AT = "2026-04-25T00:00:00.000Z";

// Stable Slice 3 staff ids — reused verbatim post-migration.
export const STAFF_CONTACT_JEFF_ID = "staff-001-jeff-hartman";
export const STAFF_CONTACT_AHMED_ID = "staff-002-ahmed-daoud";
export const STAFF_CONTACT_TOUMI_ID = "staff-003-toumi-test";
export const STAFF_CONTACT_SARAH_ID = "staff-004-sarah-chen";
export const STAFF_CONTACT_MARCUS_ID = "staff-005-marcus-reed";
export const STAFF_CONTACT_DIEGO_ID = "staff-006-diego-alvarez";
export const STAFF_CONTACT_HANK_ID = "staff-007-hank-marshall";

// ---------- Migrated Contacts (7) ----------------------------------------

export const seedStaffContactRecords: Contact[] = [
  {
    id: STAFF_CONTACT_JEFF_ID,
    organizationId: ORG_ID,
    firstName: "Cassandra",
    lastName: "Butzler",
    email: "cassandra.butzler@redcedar.example",
    phone: "+1 (403) 555-0101",
    contactTypeIds: [CONTACT_TYPE_STAFF_ID],
    status: "active",
    createdAt: T(0),
    updatedAt: T(0),
  },
  {
    id: STAFF_CONTACT_AHMED_ID,
    organizationId: ORG_ID,
    firstName: "Ahmed",
    lastName: "Meklach",
    email: "ahmed.meklach@redcedar.example",
    phone: "+1 (403) 555-0102",
    contactTypeIds: [CONTACT_TYPE_STAFF_ID],
    status: "active",
    createdAt: T(1),
    updatedAt: T(1),
  },
  {
    id: STAFF_CONTACT_TOUMI_ID,
    organizationId: ORG_ID,
    firstName: "Toumi",
    lastName: "Test",
    email: "toumi.test@redcedar.example",
    phone: "+1 (403) 555-0103",
    contactTypeIds: [CONTACT_TYPE_STAFF_ID],
    status: "active",
    createdAt: T(2),
    updatedAt: T(2),
  },
  {
    id: STAFF_CONTACT_SARAH_ID,
    organizationId: ORG_ID,
    firstName: "Sarah",
    lastName: "Chen",
    email: "sarah.chen@redcedar.example",
    phone: "+1 (403) 555-0104",
    contactTypeIds: [CONTACT_TYPE_STAFF_ID],
    status: "active",
    createdAt: T(3),
    updatedAt: T(3),
  },
  {
    id: STAFF_CONTACT_MARCUS_ID,
    organizationId: ORG_ID,
    firstName: "Marcus",
    lastName: "Reed",
    email: "marcus.reed@redcedar.example",
    phone: "+1 (403) 555-0105",
    contactTypeIds: [CONTACT_TYPE_STAFF_ID],
    status: "active",
    createdAt: T(4),
    updatedAt: T(4),
  },
  {
    id: STAFF_CONTACT_DIEGO_ID,
    organizationId: ORG_ID,
    firstName: "Diego",
    lastName: "Alvarez",
    email: "diego.alvarez@redcedar.example",
    phone: "+1 (403) 555-0106",
    contactTypeIds: [CONTACT_TYPE_STAFF_ID],
    status: "active",
    createdAt: T(5),
    updatedAt: T(5),
  },
  // Archived — Hank.
  {
    id: STAFF_CONTACT_HANK_ID,
    organizationId: ORG_ID,
    firstName: "Hank",
    lastName: "Marshall",
    email: "hank.marshall@redcedar.example",
    phone: "+1 (403) 555-0107",
    contactTypeIds: [CONTACT_TYPE_STAFF_ID],
    status: "archived",
    archivedAt: ARCHIVED_AT,
    archivedByUserId: "user-org-admin",
    createdAt: T(6),
    updatedAt: ARCHIVED_AT,
  },
];

// ---------- Migrated StaffProfiles (7 — id == Contact.id) ----------------

export const seedStaffProfiles: StaffProfile[] = [
  {
    id: STAFF_CONTACT_JEFF_ID,
    contactId: STAFF_CONTACT_JEFF_ID,
    organizationId: ORG_ID,
    officeId: MAIN_OFFICE_ID,
    roleId: STAFF_ROLE_ORG_ADMIN_ID,
    roleName: seedRoleNameById(STAFF_ROLE_ORG_ADMIN_ID),
    linkedUserId: "user-org-admin",
    userAccountState: "active",
    createdAt: T(0),
    updatedAt: T(0),
  },
  {
    id: STAFF_CONTACT_AHMED_ID,
    contactId: STAFF_CONTACT_AHMED_ID,
    organizationId: ORG_ID,
    officeId: MAIN_OFFICE_ID,
    roleId: STAFF_ROLE_ESTIMATING_MANAGER_ID,
    roleName: seedRoleNameById(STAFF_ROLE_ESTIMATING_MANAGER_ID),
    linkedUserId: "user-myte-admin",
    userAccountState: "active",
    createdAt: T(1),
    updatedAt: T(1),
  },
  {
    id: STAFF_CONTACT_TOUMI_ID,
    contactId: STAFF_CONTACT_TOUMI_ID,
    organizationId: ORG_ID,
    officeId: MAIN_OFFICE_ID,
    roleId: STAFF_ROLE_PROJECT_MANAGER_ID,
    roleName: seedRoleNameById(STAFF_ROLE_PROJECT_MANAGER_ID),
    linkedUserId: "user-internal-test",
    userAccountState: "active",
    createdAt: T(2),
    updatedAt: T(2),
  },
  {
    id: STAFF_CONTACT_SARAH_ID,
    contactId: STAFF_CONTACT_SARAH_ID,
    organizationId: ORG_ID,
    officeId: MAIN_OFFICE_ID,
    roleId: STAFF_ROLE_PROJECT_MANAGER_ID,
    roleName: seedRoleNameById(STAFF_ROLE_PROJECT_MANAGER_ID),
    linkedUserId: "user-sarah-chen",
    userAccountState: "invited",
    createdAt: T(3),
    updatedAt: T(3),
  },
  {
    id: STAFF_CONTACT_MARCUS_ID,
    contactId: STAFF_CONTACT_MARCUS_ID,
    organizationId: ORG_ID,
    officeId: MAIN_OFFICE_ID,
    roleId: STAFF_ROLE_ESTIMATOR_ID,
    roleName: seedRoleNameById(STAFF_ROLE_ESTIMATOR_ID),
    linkedUserId: undefined,
    userAccountState: "no_user",
    createdAt: T(4),
    updatedAt: T(4),
  },
  {
    id: STAFF_CONTACT_DIEGO_ID,
    contactId: STAFF_CONTACT_DIEGO_ID,
    organizationId: ORG_ID,
    officeId: MAIN_OFFICE_ID,
    roleId: STAFF_ROLE_SUPERINTENDENT_ID,
    roleName: seedRoleNameById(STAFF_ROLE_SUPERINTENDENT_ID),
    linkedUserId: undefined,
    userAccountState: "no_user",
    createdAt: T(5),
    updatedAt: T(5),
  },
  {
    id: STAFF_CONTACT_HANK_ID,
    contactId: STAFF_CONTACT_HANK_ID,
    organizationId: ORG_ID,
    officeId: MAIN_OFFICE_ID,
    roleId: STAFF_ROLE_FIELD_ENGINEER_ID,
    roleName: seedRoleNameById(STAFF_ROLE_FIELD_ENGINEER_ID),
    linkedUserId: undefined,
    userAccountState: "no_user",
    createdAt: T(6),
    updatedAt: ARCHIVED_AT,
  },
];
