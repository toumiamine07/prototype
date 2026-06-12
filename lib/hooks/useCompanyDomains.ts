// lib/hooks/useCompanyDomains.ts
//
// Slice 7 — Company email-domain read + mutation hooks.
//   - Phase 0 shipped the read hook.
//   - Phase 7 adds Add + Remove mutation hooks.

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  mockClient,
  type AddCompanyDomainHandlerInput,
} from "@/lib/api/mock/handlers";
import { companyKeys } from "@/lib/hooks/useCompanies";

export const companyDomainKeys = {
  all: ["companyDomains"] as const,
  byCompany: (companyId: string) =>
    [...companyDomainKeys.all, "byCompany", companyId] as const,
};

export function useCompanyDomains(companyId: string | undefined) {
  return useQuery({
    queryKey: companyId
      ? companyDomainKeys.byCompany(companyId)
      : [...companyDomainKeys.all, "byCompany", "none"],
    queryFn: () => mockClient.listCompanyDomains(companyId as string),
    enabled: !!companyId,
  });
}

function invalidateDomainCaches(
  qc: ReturnType<typeof useQueryClient>,
  companyId?: string,
) {
  qc.invalidateQueries({ queryKey: companyDomainKeys.all });
  if (companyId) {
    qc.invalidateQueries({ queryKey: companyDomainKeys.byCompany(companyId) });
    qc.invalidateQueries({ queryKey: companyKeys.detail(companyId) });
  }
}

export function useAddCompanyDomain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AddCompanyDomainHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.addCompanyDomain(rest, actorUserId ?? null);
    },
    onSuccess: (data, vars) => {
      invalidateDomainCaches(qc, vars.companyId ?? data?.companyId);
    },
  });
}

export function useRemoveCompanyDomain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      companyId?: string;
      actorUserId?: string | null;
    }) =>
      mockClient.removeCompanyDomain(args.id, args.actorUserId ?? null),
    onSuccess: (_data, vars) => {
      invalidateDomainCaches(qc, vars.companyId);
    },
  });
}
