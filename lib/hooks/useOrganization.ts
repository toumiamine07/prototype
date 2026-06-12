// lib/hooks/useOrganization.ts
//
// Organization domain hooks. Single-org prototype — no id parameter.

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import type { Organization } from "@/lib/api/types";

export const organizationKeys = {
  all: ["organization"] as const,
  current: () => [...organizationKeys.all, "current"] as const,
};

export function useOrganization() {
  return useQuery({
    queryKey: organizationKeys.current(),
    queryFn: () => mockClient.getOrganization(),
  });
}

export function useUpsertOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Organization>) =>
      mockClient.upsertOrganization(patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: organizationKeys.current() });
    },
  });
}
