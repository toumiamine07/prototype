// lib/api/mock/stores/orgStore.ts
//
// Single Organization record. Per per-slice PRD §7.2 the prototype has
// exactly one org and it starts empty (only id + createdAt) with
// onboardingComplete = false.

import type { Organization } from "@/lib/api/types";
import { seedOrganization } from "@/lib/api/mock/fixtures/orgFixtures";

let organization: Organization = { ...seedOrganization };

export const orgStore = {
  get(): Organization {
    return organization;
  },
  upsert(patch: Partial<Organization>): Organization {
    organization = {
      ...organization,
      ...patch,
      id: organization.id,
      onboardingComplete:
        patch.onboardingComplete ?? organization.onboardingComplete,
      updatedAt: new Date().toISOString(),
    };
    return organization;
  },
  __reset(): void {
    organization = { ...seedOrganization };
  },
};
