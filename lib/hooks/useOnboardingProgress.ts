// lib/hooks/useOnboardingProgress.ts
//
// Derives the "current" / "last incomplete" wizard step from the
// OrgOnboardingDraft + Organization records. Used by:
//   - the /onboarding entry redirect (Phase 3)
//   - the wizard shell (currentStep highlight + progress)
//   - the future HomeGuard / OnboardingGuard (Phase 6)
//
// Lite mode: no persistence — if the draft is missing we treat the wizard
// as not-yet-started and return step 1.

"use client";

import { useOnboardingDraft } from "@/lib/hooks/useOnboarding";
import { useOrganization } from "@/lib/hooks/useOrganization";
import type { OnboardingStep } from "@/lib/api/types";

export interface OnboardingProgress {
  /** True once a draft row exists (user has touched the wizard). */
  hasDraft: boolean;
  /** Mirrors org.onboardingComplete; true after S7 Finish. */
  isComplete: boolean;
  /** The step the user should land on when entering /onboarding cold. */
  resumeStep: OnboardingStep;
  /** True while any underlying query is loading. */
  isLoading: boolean;
}

export function useOnboardingProgress(): OnboardingProgress {
  const draftQuery = useOnboardingDraft();
  const orgQuery = useOrganization();

  const draft = draftQuery.data ?? null;
  const org = orgQuery.data;

  const hasDraft = !!draft;
  const isComplete = !!org?.onboardingComplete;
  const resumeStep: OnboardingStep = draft?.currentStep ?? 1;

  return {
    hasDraft,
    isComplete,
    resumeStep,
    isLoading: draftQuery.isPending || orgQuery.isPending,
  };
}
