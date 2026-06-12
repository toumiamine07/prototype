// lib/hooks/useContactTypes.ts
//
// Slice 7 / Phase 0 — Contact type registry read hooks.
// Slice 7 / Phase 8 — Add / Rename / Archive / Restore mutation hooks.
//
// Cache invalidation discipline: every mutation invalidates BOTH
// `contactTypeKeys.all` AND `contactKeys.all` because Contact directory +
// detail surfaces resolve type names fresh per render via
// `contactTypeStore.getById(...)` (rename propagation is "resolve at
// render" per PRD §5.9 + plan §2.3 Q-impl-F). Re-fetching contacts after
// a type rename/archive/restore keeps every open surface coherent.

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import { contactKeys } from "@/lib/hooks/useContacts";

export const contactTypeKeys = {
  all: ["contactTypes"] as const,
  list: (includeArchived: boolean = true) =>
    [...contactTypeKeys.all, "list", { includeArchived }] as const,
  detail: (id: string) => [...contactTypeKeys.all, "detail", id] as const,
};

export function useContactTypes(options?: { includeArchived?: boolean }) {
  const includeArchived = options?.includeArchived ?? true;
  return useQuery({
    queryKey: contactTypeKeys.list(includeArchived),
    queryFn: () => mockClient.listContactTypes({ includeArchived }),
  });
}

function invalidateContactTypeCaches(
  qc: ReturnType<typeof useQueryClient>,
) {
  qc.invalidateQueries({ queryKey: contactTypeKeys.all });
  // Contacts display the type name resolved fresh per render — refresh
  // the directory/detail caches so the new label / archived state is
  // reflected on every consumer.
  qc.invalidateQueries({ queryKey: contactKeys.all });
}

export function useAddContactType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      name: string;
      actorUserId?: string | null;
    }) =>
      mockClient.addContactType(
        { name: args.name },
        args.actorUserId ?? null,
      ),
    onSuccess: () => {
      invalidateContactTypeCaches(qc);
    },
  });
}

export function useRenameContactType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      name: string;
      actorUserId?: string | null;
    }) =>
      mockClient.renameContactType(args.id, args.name, args.actorUserId ?? null),
    onSuccess: () => {
      invalidateContactTypeCaches(qc);
    },
  });
}

export function useArchiveContactType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; actorUserId?: string | null }) =>
      mockClient.archiveContactType(args.id, args.actorUserId ?? null),
    onSuccess: () => {
      invalidateContactTypeCaches(qc);
    },
  });
}

export function useRestoreContactType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; actorUserId?: string | null }) =>
      mockClient.restoreContactType(args.id, args.actorUserId ?? null),
    onSuccess: () => {
      invalidateContactTypeCaches(qc);
    },
  });
}
