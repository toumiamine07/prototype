// lib/hooks/useCompanyTypes.ts
//
// Slice 7 / Phase 0 — Company type registry read hooks.
// Slice 7 / Phase 9 — Add / Rename / Archive / Restore mutation hooks.
//
// Cache invalidation discipline mirrors `useContactTypes`: rename
// propagation is "resolve at render" (no denormalized `typeName` on
// Company), so every mutation invalidates BOTH `companyTypeKeys.all`
// AND `companyKeys.all` to keep the directory + detail surfaces fresh.

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import { companyKeys } from "@/lib/hooks/useCompanies";

export const companyTypeKeys = {
  all: ["companyTypes"] as const,
  list: (includeArchived: boolean = true) =>
    [...companyTypeKeys.all, "list", { includeArchived }] as const,
  detail: (id: string) => [...companyTypeKeys.all, "detail", id] as const,
};

export function useCompanyTypes(options?: { includeArchived?: boolean }) {
  const includeArchived = options?.includeArchived ?? true;
  return useQuery({
    queryKey: companyTypeKeys.list(includeArchived),
    queryFn: () => mockClient.listCompanyTypes({ includeArchived }),
  });
}

function invalidateCompanyTypeCaches(
  qc: ReturnType<typeof useQueryClient>,
) {
  qc.invalidateQueries({ queryKey: companyTypeKeys.all });
  qc.invalidateQueries({ queryKey: companyKeys.all });
}

export function useAddCompanyType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      name: string;
      actorUserId?: string | null;
    }) =>
      mockClient.addCompanyType(
        { name: args.name },
        args.actorUserId ?? null,
      ),
    onSuccess: () => {
      invalidateCompanyTypeCaches(qc);
    },
  });
}

export function useRenameCompanyType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      name: string;
      actorUserId?: string | null;
    }) =>
      mockClient.renameCompanyType(args.id, args.name, args.actorUserId ?? null),
    onSuccess: () => {
      invalidateCompanyTypeCaches(qc);
    },
  });
}

export function useArchiveCompanyType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; actorUserId?: string | null }) =>
      mockClient.archiveCompanyType(args.id, args.actorUserId ?? null),
    onSuccess: () => {
      invalidateCompanyTypeCaches(qc);
    },
  });
}

export function useRestoreCompanyType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; actorUserId?: string | null }) =>
      mockClient.restoreCompanyType(args.id, args.actorUserId ?? null),
    onSuccess: () => {
      invalidateCompanyTypeCaches(qc);
    },
  });
}
