// lib/api/mock/stores/onboardingStore.ts
//
// Single in-flight OrgOnboardingDraft. The prototype only ever has one
// organization, so it follows that there's at most one onboarding draft
// active at a time. Cleared on S7 Finish (completeOnboarding).

import type { OrgOnboardingDraft } from "@/lib/api/types";

let draft: OrgOnboardingDraft | null = null;

export const onboardingStore = {
  get(): OrgOnboardingDraft | null {
    return draft;
  },
  upsert(patch: Partial<OrgOnboardingDraft>): OrgOnboardingDraft {
    const now = new Date().toISOString();
    if (!draft) {
      // Must have ownerUserId on first create; callers are expected to pass it.
      draft = {
        ownerUserId: patch.ownerUserId ?? "",
        currentStep: patch.currentStep ?? 1,
        completedSteps: patch.completedSteps ?? [],
        organizationPatch: patch.organizationPatch ?? {},
        pendingOffice: patch.pendingOffice,
        createdAt: now,
        updatedAt: now,
      };
      return draft;
    }
    draft = {
      ...draft,
      ...patch,
      organizationPatch: {
        ...draft.organizationPatch,
        ...(patch.organizationPatch ?? {}),
      },
      completedSteps: patch.completedSteps ?? draft.completedSteps,
      updatedAt: now,
    };
    return draft;
  },
  clear(): void {
    draft = null;
  },
  __reset(): void {
    draft = null;
  },
};
