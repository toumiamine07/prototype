// lib/api/mock/fixtures/officeTypeFixtures.ts
//
// Seeded OfficeType records for the registry store. Same names as the
// read-only list shown on Slice 1's `/onboarding/defaults` step
// (see `registryDefaults.ts` — OFFICE_TYPE_DEFAULTS); now first-class
// records owned by the org, freely renameable / archivable per PRD §10
// Q8/Q9 (isSeeded is provenance only, not write-protection).
//
// Stable ids let the office-store migration shim hard-link Slice 1
// offices to `office-type-main` without doing a name lookup at boot.
//
// Optional demo archived type ("Trailer Office") is included so that
// the S3 list has a visible archived row to demo Restore against
// without a manual archive step. Implementor judgment per the plan's
// "Optional demo fixtures" call.

import type { OfficeType } from "@/lib/api/types";

const SEED_TS = "2026-05-26T00:00:00.000Z";
// Backdated demo archive so the row reads as a historical artifact,
// not something the reviewer just did.
const DEMO_ARCHIVED_TS = "2026-04-20T00:00:00.000Z";

export const seedOfficeTypes: OfficeType[] = [
  {
    id: "office-type-main",
    name: "Main Office",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: "office-type-branch",
    name: "Branch Office",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: "office-type-satellite",
    name: "Satellite Office",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: "office-type-site",
    name: "Site Office",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: "office-type-yard",
    name: "Off-site Yard",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: "office-type-remote",
    name: "Remote",
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
  },
  {
    id: "office-type-trailer",
    name: "Trailer Office",
    status: "archived",
    isSeeded: false,
    createdAt: DEMO_ARCHIVED_TS,
  },
];

/** Stable id of the "Main Office" seed — used by the officeStore default
 * + migration shim so Slice 1 offices link cleanly to a real type. */
export const MAIN_OFFICE_TYPE_ID = "office-type-main";
export const MAIN_OFFICE_TYPE_NAME = "Main Office";
