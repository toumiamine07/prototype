// lib/hooks/useCrmNotes.ts
//
// Slice 7 — Polymorphic CRM notes read + mutation hooks.
//   - Phase 0 shipped `useCrmNotes` (read).
//   - Phase 4 adds `useAddCrmNote` (mutation) for the notes composer.
//
// Keyed by (entityType, entityId). The mutation invalidates the specific
// entity's notes query so the list re-renders without a manual refresh.

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mockClient, type AddCrmNoteInput } from "@/lib/api/mock/handlers";
import type { CrmNoteEntityType } from "@/lib/api/types";

export const crmNoteKeys = {
  all: ["crmNotes"] as const,
  byEntity: (entityType: CrmNoteEntityType, entityId: string) =>
    [...crmNoteKeys.all, "byEntity", entityType, entityId] as const,
};

export function useCrmNotes(args: {
  entityType: CrmNoteEntityType;
  entityId: string | undefined;
}) {
  return useQuery({
    queryKey: args.entityId
      ? crmNoteKeys.byEntity(args.entityType, args.entityId)
      : [...crmNoteKeys.all, "byEntity", args.entityType, "none"],
    queryFn: () =>
      mockClient.listCrmNotes({
        entityType: args.entityType,
        entityId: args.entityId as string,
      }),
    enabled: !!args.entityId,
  });
}

export function useAddCrmNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AddCrmNoteInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.addCrmNote(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({
        queryKey: crmNoteKeys.byEntity(vars.entityType, vars.entityId),
      });
    },
  });
}
