// lib/hooks/useOffices.ts
//
// Offices domain hooks. Extended in Slice 2 Phase 0 with archive/restore
// mutations + the refactored add/update input shapes (typeId + typeName).

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import type {
  AddOfficeInput,
  UpdateOfficePatch,
} from "@/lib/api/mock/stores/officeStore";
import { userKeys } from "@/lib/hooks/useUsers";
import { officeTypeKeys } from "@/lib/hooks/useOfficeTypes";

export const officeKeys = {
  all: ["offices"] as const,
  list: () => [...officeKeys.all, "list"] as const,
};

export function useOffices() {
  return useQuery({
    queryKey: officeKeys.list(),
    queryFn: () => mockClient.listOffices(),
  });
}

export function useAddOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AddOfficeInput) => mockClient.addOffice(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: officeKeys.list() });
      // Refresh the per-type count chip on the S3 list.
      qc.invalidateQueries({ queryKey: officeTypeKeys.list() });
    },
  });
}

export function useUpdateOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; patch: UpdateOfficePatch }) =>
      mockClient.updateOffice(args.id, args.patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: officeKeys.list() });
      // Swapping an office's typeId changes per-type counts.
      qc.invalidateQueries({ queryKey: officeTypeKeys.list() });
    },
  });
}

/**
 * Slice 6 / Phase 6 — `useArchiveOffice` mutation signature now accepts
 * an optional `actorUserId` so the underlying handler can thread it into
 * the real `emitAudit({ kind: 'office.archived', ... })` call (opportunistic
 * Slice 1–5 activation per PRD §3.1 / plan R9). Existing callers that
 * pass a plain string id still compile (defensive overload). Recommended
 * usage from a client component:
 *
 *   const { currentUser } = useSession();
 *   const archive = useArchiveOffice();
 *   archive.mutate({ id: office.id, actorUserId: currentUser?.id });
 *
 * The `office.archived` AUDIT kind is REUSED (not new) — 44-marker
 * baseline preserved.
 */
export function useArchiveOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: string | { id: string; actorUserId?: string | null },
    ) => {
      if (typeof input === "string") {
        return mockClient.archiveOffice(input);
      }
      return mockClient.archiveOffice(input.id, input.actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: officeKeys.list() });
      qc.invalidateQueries({ queryKey: officeTypeKeys.list() });
    },
  });
}

export function useRestoreOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mockClient.restoreOffice(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: officeKeys.list() });
      qc.invalidateQueries({ queryKey: officeTypeKeys.list() });
    },
  });
}

export function useAssignAdminToOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { userId: string; officeId: string }) =>
      mockClient.assignAdminToOffice(args.userId, args.officeId),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: userKeys.list() });
      qc.invalidateQueries({ queryKey: userKeys.byId(vars.userId) });
      qc.invalidateQueries({ queryKey: officeKeys.list() });
    },
  });
}
