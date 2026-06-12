// lib/hooks/useCompanies.ts
//
// Slice 7 — Company read + mutation hooks.
//   - Phase 0 / Phase 6 shipped the read hooks (`useCompanies`, `useCompany`).
//   - Phase 7 adds the CRUD mutation hooks (`useAddCompany`,
//     `useUpdateCompany`, `useArchiveCompany`, `useRestoreCompany`).
//
// Cache invalidation discipline: every company mutation invalidates the
// full `companyKeys.all` namespace (so list + detail queries refresh)
// plus the contact relationships namespace (archived companies still
// hold contact relationships — the per-contact current-company card
// renders an "(Archived)" suffix off the company status, so the
// relationship list must re-resolve).

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  mockClient,
  type AddCompanyHandlerInput,
  type UpdateCompanyHandlerPatch,
} from "@/lib/api/mock/handlers";
import { contactRelationshipKeys } from "@/lib/hooks/useContactRelationships";

export interface CompanyListFilters {
  includeArchived?: boolean;
  companyTypeId?: string;
}

export const companyKeys = {
  all: ["companies"] as const,
  list: (filters: CompanyListFilters = {}) =>
    [...companyKeys.all, "list", filters] as const,
  detail: (id: string) => [...companyKeys.all, "detail", id] as const,
};

export function useCompanies(filters: CompanyListFilters = {}) {
  return useQuery({
    queryKey: companyKeys.list(filters),
    queryFn: () => mockClient.listCompanies(filters),
  });
}

export function useCompany(id: string | undefined) {
  return useQuery({
    queryKey: id
      ? companyKeys.detail(id)
      : [...companyKeys.all, "detail", "none"],
    queryFn: () => mockClient.getCompany(id as string),
    enabled: !!id,
  });
}

function invalidateCompanyCaches(
  qc: ReturnType<typeof useQueryClient>,
  companyId?: string,
) {
  qc.invalidateQueries({ queryKey: companyKeys.all });
  if (companyId) {
    qc.invalidateQueries({ queryKey: companyKeys.detail(companyId) });
  }
  // Archived companies still surface on contact pages via the current
  // relationship → company resolve; re-fetch keeps those views truthful.
  qc.invalidateQueries({ queryKey: contactRelationshipKeys.all });
}

export function useAddCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AddCompanyHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.addCompany(rest, actorUserId ?? null);
    },
    onSuccess: (data) => {
      invalidateCompanyCaches(qc, data?.id);
    },
  });
}

export function useUpdateCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      patch: UpdateCompanyHandlerPatch;
      actorUserId?: string | null;
    }) =>
      mockClient.updateCompany(
        args.id,
        args.patch,
        args.actorUserId ?? null,
      ),
    onSuccess: (_data, vars) => {
      invalidateCompanyCaches(qc, vars.id);
    },
  });
}

export function useArchiveCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; actorUserId?: string | null }) =>
      mockClient.archiveCompany(args.id, args.actorUserId ?? null),
    onSuccess: (_data, vars) => {
      invalidateCompanyCaches(qc, vars.id);
    },
  });
}

export function useRestoreCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; actorUserId?: string | null }) =>
      mockClient.restoreCompany(args.id, args.actorUserId ?? null),
    onSuccess: (_data, vars) => {
      invalidateCompanyCaches(qc, vars.id);
    },
  });
}
