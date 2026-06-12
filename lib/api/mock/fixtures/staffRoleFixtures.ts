// lib/api/mock/fixtures/staffRoleFixtures.ts
//
// Seeded StaffRole records for the staff-role registry store. The 13
// default roles from per-slice PRD §6.3 (verbatim), plus 1 archived
// demo ("Foreman") so the Show-archived toggle on `/settings/staff-roles`
// has a row to demo without manual setup — mirrors the Slice 2 office-
// types "Trailer Office" demo seed.
//
// Stable slug-style ids (e.g. `staff-role-project-manager`) let
// `staffFixtures` reference them at fixture-creation time without a
// name lookup, and let any future migration code hard-link reliably.
// Per PRD §10 Q9 / Slice 2 parity: `isSeeded` is provenance only, not
// write-protection — orgs may rename / archive seeded roles freely.

import type { StaffRole } from "@/lib/api/types";

const SEED_TS = "2026-05-27T00:00:00.000Z";
// Backdated demo archive so the row reads as a historical artifact,
// not something a reviewer just did.
const DEMO_ARCHIVED_TS = "2026-04-15T00:00:00.000Z";

// Stable id constants — exported so `staffFixtures` (and future code)
// can reference roles by id without a name lookup.
export const STAFF_ROLE_SALES_REP_ID = "staff-role-sales-rep";
export const STAFF_ROLE_SALES_MANAGER_ID = "staff-role-sales-manager";
export const STAFF_ROLE_ESTIMATOR_ID = "staff-role-estimator";
export const STAFF_ROLE_ESTIMATING_MANAGER_ID = "staff-role-estimating-manager";
export const STAFF_ROLE_PROJECT_MANAGER_ID = "staff-role-project-manager";
export const STAFF_ROLE_FIELD_ENGINEER_ID = "staff-role-field-engineer";
export const STAFF_ROLE_SUPERINTENDENT_ID = "staff-role-superintendent";
export const STAFF_ROLE_GENERAL_SUPERINTENDENT_ID =
  "staff-role-general-superintendent";
export const STAFF_ROLE_ENGINEER_ID = "staff-role-engineer";
export const STAFF_ROLE_OFFICE_ADMIN_ID = "staff-role-office-admin";
export const STAFF_ROLE_ORG_ADMIN_ID = "staff-role-org-admin";
export const STAFF_ROLE_CLERK_COORDINATOR_ID = "staff-role-clerk-coordinator";
export const STAFF_ROLE_EXECUTIVE_ID = "staff-role-executive";

export const STAFF_ROLE_FOREMAN_ARCHIVED_ID = "staff-role-foreman";

export const seedStaffRoles: StaffRole[] = [
  {
    id: STAFF_ROLE_SALES_REP_ID,
    name: "Sales Representative",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: STAFF_ROLE_SALES_MANAGER_ID,
    name: "Sales Manager",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: STAFF_ROLE_ESTIMATOR_ID,
    name: "Estimator",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: STAFF_ROLE_ESTIMATING_MANAGER_ID,
    name: "Estimating Manager",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: STAFF_ROLE_PROJECT_MANAGER_ID,
    name: "Project Manager",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: STAFF_ROLE_FIELD_ENGINEER_ID,
    name: "Field Engineer",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: STAFF_ROLE_SUPERINTENDENT_ID,
    name: "Superintendent",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: STAFF_ROLE_GENERAL_SUPERINTENDENT_ID,
    name: "General Superintendent",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: STAFF_ROLE_ENGINEER_ID,
    name: "Engineer",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: STAFF_ROLE_OFFICE_ADMIN_ID,
    name: "Office Admin",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: STAFF_ROLE_ORG_ADMIN_ID,
    name: "Org Admin",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: STAFF_ROLE_CLERK_COORDINATOR_ID,
    name: "Clerk / Coordinator",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: STAFF_ROLE_EXECUTIVE_ID,
    name: "Executive",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  // Demo archived role — Foreman. `isSeeded: true` because it's still
  // a Myte-shipped fixture, just archived. The Show-archived toggle on
  // `/settings/staff-roles` will reveal it.
  {
    id: STAFF_ROLE_FOREMAN_ARCHIVED_ID,
    name: "Foreman",
    status: "archived",
    isSeeded: true,
    createdAt: DEMO_ARCHIVED_TS,
  },
];

/** Quick lookup helper used by `staffFixtures` so the seed list stays
 * declarative + the denormalized `roleName` always tracks the seed
 * record's name. Never call this from runtime code. */
export function seedRoleNameById(id: string): string {
  const match = seedStaffRoles.find((r) => r.id === id);
  return match ? match.name : "";
}
