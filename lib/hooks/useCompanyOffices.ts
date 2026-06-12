// lib/hooks/useCompanyOffices.ts
//
// Slice 7 — Company office read + mutation hooks.
//   - Phase 0 shipped the read hooks.
//   - Phase 7 adds CRUD mutation hooks.
//
// Cache invalidation: office mutations invalidate the office namespace
// (per-company + listAll keys) plus the parent company key so detail-card
// counts ("(N active, M archived)") re-render.

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  mockClient,
  type AddCompanyOfficeHandlerInput,
  type UpdateCompanyOfficeHandlerPatch,
} from "@/lib/api/mock/handlers";
import { companyKeys } from "@/lib/hooks/useCompanies";
import { contactRelationshipKeys } from "@/lib/hooks/useContactRelationships";

export const companyOfficeKeys = {
  all: ["companyOffices"] as const,
  byCompany: (companyId: string, includeArchived: boolean = true) =>
    [...companyOfficeKeys.all, "byCompany", companyId, { includeArchived }] as const,
  /** All-rows key (Phase 3). Used by the Contact directory to resolve
   *  per-row current office without N parallel queries. */
  listAll: () => [...companyOfficeKeys.all, "listAll"] as const,
};

/** Phase 3 — Fetch all company-office rows in one query. Used by the
 *  Contact directory's per-row current-office resolution. */
export function useAllCompanyOffices() {
  return useQuery({
    queryKey: companyOfficeKeys.listAll(),
    queryFn: () => mockClient.listAllCompanyOffices(),
  });
}

export function useCompanyOffices(
  companyId: string | undefined,
  options?: { includeArchived?: boolean },
) {
  const includeArchived = options?.includeArchived ?? true;
  return useQuery({
    queryKey: companyId
      ? companyOfficeKeys.byCompany(companyId, includeArchived)
      : [...companyOfficeKeys.all, "byCompany", "none"],
    queryFn: () =>
      mockClient.listCompanyOffices(companyId as string, { includeArchived }),
    enabled: !!companyId,
  });
}

function invalidateOfficeCaches(
  qc: ReturnType<typeof useQueryClient>,
  companyId?: string,
) {
  qc.invalidateQueries({ queryKey: companyOfficeKeys.all });
  if (companyId) {
    // Company detail card counts depend on offices; refresh the parent.
    qc.invalidateQueries({ queryKey: companyKeys.detail(companyId) });
    qc.invalidateQueries({ queryKey: companyKeys.all });
  }
  // Contact relationships may reference companyOfficeId — repaint
  // current-company cards if an archived/restored office is referenced.
  qc.invalidateQueries({ queryKey: contactRelationshipKeys.all });
}

export function useAddCompanyOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AddCompanyOfficeHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.addCompanyOffice(rest, actorUserId ?? null);
    },
    onSuccess: (data, vars) => {
      invalidateOfficeCaches(qc, vars.companyId ?? data?.companyId);
    },
  });
}

export function useUpdateCompanyOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      patch: UpdateCompanyOfficeHandlerPatch;
      companyId?: string;
      actorUserId?: string | null;
    }) =>
      mockClient.updateCompanyOffice(
        args.id,
        args.patch,
        args.actorUserId ?? null,
      ),
    onSuccess: (data, vars) => {
      invalidateOfficeCaches(qc, vars.companyId ?? data?.companyId);
    },
  });
}

export function useArchiveCompanyOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      companyId?: string;
      actorUserId?: string | null;
    }) =>
      mockClient.archiveCompanyOffice(args.id, args.actorUserId ?? null),
    onSuccess: (data, vars) => {
      invalidateOfficeCaches(qc, vars.companyId ?? data?.companyId);
    },
  });
}

export function useRestoreCompanyOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      companyId?: string;
      actorUserId?: string | null;
    }) =>
      mockClient.restoreCompanyOffice(args.id, args.actorUserId ?? null),
    onSuccess: (data, vars) => {
      invalidateOfficeCaches(qc, vars.companyId ?? data?.companyId);
    },
  });
}
