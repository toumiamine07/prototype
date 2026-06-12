// lib/hooks/useOfficeNotes.ts
//
// Append-only notes log per office. Read is per-office; add invalidates
// only that office's notes query (other offices are unaffected).

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import type { AddOfficeNoteInput } from "@/lib/api/mock/stores/officeNoteStore";

export const officeNoteKeys = {
  all: ["officeNotes"] as const,
  byOffice: (officeId: string) =>
    [...officeNoteKeys.all, "byOffice", officeId] as const,
};

export function useOfficeNotes(officeId: string | undefined) {
  return useQuery({
    queryKey: officeId
      ? officeNoteKeys.byOffice(officeId)
      : [...officeNoteKeys.all, "byOffice", "none"],
    queryFn: () => mockClient.listOfficeNotes(officeId as string),
    enabled: !!officeId,
  });
}

export function useAddOfficeNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AddOfficeNoteInput) =>
      mockClient.addOfficeNote(input),
    onSuccess: (note) => {
      qc.invalidateQueries({
        queryKey: officeNoteKeys.byOffice(note.officeId),
      });
    },
  });
}
