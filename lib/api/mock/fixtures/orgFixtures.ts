// lib/api/mock/fixtures/orgFixtures.ts
//
// Demo seed: Red Cedar Steel as a fully onboarded organization.
// `onboardingComplete: true` so signing in lands directly in the app
// (no wizard detour). The onboarding wizard remains reachable via the
// sidebar "Onboarding" link for demos that want to walk through setup
// from scratch.

import type { Organization } from "@/lib/api/types";

const SEED_TS = "2026-05-26T00:00:00.000Z";

export const seedOrganization: Organization = {
  id: "org-001",
  name: "Red Cedar Steel",
  onboardingComplete: true,
  createdAt: SEED_TS,
  updatedAt: SEED_TS,
};
