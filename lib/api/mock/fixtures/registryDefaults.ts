// lib/api/mock/fixtures/registryDefaults.ts
//
// Seeded default registries surfaced on the Defaults Review step
// (`/onboarding/defaults`) and on the Review screen (`/onboarding/review`).
// Read-only in Slice 1 per per-slice PRD §4.2 step 7 + locked decision #4.
//
// MOCK: Slice 2 / 3 / 7 will own real management UIs for these registries
// (office types — Slice 2; staff roles / job titles — Slice 3; company types
// + notification defaults — Slice 7). For now these are seeded constants
// shown in a read-only summary; "Manage these later in Settings." is the
// locked copy line per PRD §4.2 step 7.
//
// Source: per-slice PRD §3.1 (Configurable System Registry) + §7.3
// (registry defaults shown on S6).

export interface NotificationDefault {
  channel: string;
  /** Short policy description (e.g. "On (default)"). */
  policy: string;
  /** True when the default is "on". Used to drive a visual chip. */
  on: boolean;
}

/** Office types — Slice 2 makes these editable. */
export const OFFICE_TYPE_DEFAULTS: readonly string[] = [
  "Main Office",
  "Branch Office",
  "Satellite Office",
  "Site Office",
  "Off-site Yard",
  "Remote",
];

/** Staff roles / job titles — Slice 3 makes these editable. */
export const STAFF_ROLE_DEFAULTS: readonly string[] = [
  "Executive",
  "Estimating Manager",
  "Sales Representative",
  "Estimator",
  "Project Manager",
  "Clerk / Coordinator",
  "Ironworker",
  "Office Admin",
];

/** Company types (for the CRM / company directory) — Slice 7 makes these editable. */
export const COMPANY_TYPE_DEFAULTS: readonly string[] = [
  "General Contractor",
  "Construction Manager",
  "Owner / Developer",
  "Architect / Engineer",
  "Subcontractor",
  "Supplier / Vendor",
];

/** Notification defaults — Slice 7 makes these editable. */
export const NOTIFICATION_DEFAULTS: readonly NotificationDefault[] = [
  { channel: "In-app", policy: "On (default)", on: true },
  { channel: "Email", policy: "On (default)", on: true },
  { channel: "SMS", policy: "Off (default)", on: false },
];

/** Shared copy line for every section — locked per PRD §4.2 step 7. */
export const MANAGE_LATER_COPY = "Manage these later in Settings.";
