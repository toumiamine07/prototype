// lib/hooks/useOfficeTypes.ts
//
// Office-type registry hooks. Mutations invalidate BOTH the office-types
// list AND the offices list — `renameOfficeType` propagates the new name
// into every linked office's denormalized `typeName`, so the offices list
// must be re-read to pick up the change. Archive/restore likewise affects
// what the S2 list shows beside linked offices.

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";

export const officeTypeKeys = {
  all: ["officeTypes"] as const,
  list: (includeArchived: boolean = true) =>
    [...officeTypeKeys.all, "list", { includeArchived }] as const,
};

export function useOfficeTypes(options?: { includeArchived?: boolean }) {
  const includeArchived = options?.includeArchived ?? true;
  return useQuery({
    queryKey: officeTypeKeys.list(includeArchived),
    queryFn: () => mockClient.listOfficeTypes({ includeArchived }),
  });
}

// Local key — avoids importing officeKeys from useOffices (which would
// create a circular dependency, since useOffices imports officeTypeKeys
// from this file).
const OFFICES_LIST_KEY = ["offices", "list"] as const;

export function useAddOfficeType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string }) => mockClient.addOfficeType(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: officeTypeKeys.all });
    },
  });
}

export function useRenameOfficeType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; name: string }) =>
      mockClient.renameOfficeType(args.id, args.name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: officeTypeKeys.all });
      // Rename propagation updates Office.typeName everywhere — refresh
      // the offices list so S2 + open dialogs re-render the new label.
      qc.invalidateQueries({ queryKey: OFFICES_LIST_KEY });
    },
  });
}

export function useArchiveOfficeType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mockClient.archiveOfficeType(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: officeTypeKeys.all });
      // Linked offices may show an "(Archived)" indicator beside the
      // type label — re-render them too.
      qc.invalidateQueries({ queryKey: OFFICES_LIST_KEY });
    },
  });
}

export function useRestoreOfficeType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mockClient.restoreOfficeType(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: officeTypeKeys.all });
      qc.invalidateQueries({ queryKey: OFFICES_LIST_KEY });
    },
  });
}
