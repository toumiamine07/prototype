// lib/hooks/useOnboarding.ts
//
// Onboarding draft + completion hooks. completeOnboarding is the
// "Finish" mutation on S7 — it flips the org's onboardingComplete flag
// and transitions the owner user seeded → activated in one shot.

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import type { OrgOnboardingDraft } from "@/lib/api/types";
import { organizationKeys } from "@/lib/hooks/useOrganization";
import { userKeys } from "@/lib/hooks/useUsers";

export const onboardingKeys = {
  all: ["onboarding"] as const,
  draft: () => [...onboardingKeys.all, "draft"] as const,
};

export function useOnboardingDraft() {
  return useQuery({
    queryKey: onboardingKeys.draft(),
    queryFn: () => mockClient.getOnboardingDraft(),
  });
}

export function useUpsertOnboardingDraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<OrgOnboardingDraft>) =>
      mockClient.upsertOnboardingDraft(patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: onboardingKeys.draft() });
    },
  });
}

export function useCompleteOnboarding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { ownerUserId: string }) =>
      mockClient.completeOnboarding(args),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: organizationKeys.current() });
      qc.invalidateQueries({ queryKey: userKeys.all });
      qc.invalidateQueries({ queryKey: onboardingKeys.draft() });
    },
  });
}
