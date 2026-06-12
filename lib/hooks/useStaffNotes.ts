// lib/hooks/useStaffNotes.ts
//
// Append-only notes log per staff contact. Read is per-staff; add
// invalidates only that staff's notes query (other staff are unaffected).
// Lifted from `useOfficeNotes` 1:1 — second instance of the notes-log
// pattern. When the third instance lands (Slice 4 user-account notes
// or Slice 12 project notes), refactor toward a generic `<NotesLog<T>>`
// per R7.

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import type { AddStaffNoteInput } from "@/lib/api/mock/stores/staffNoteStore";

export const staffNoteKeys = {
  all: ["staffNotes"] as const,
  byStaff: (staffContactId: string) =>
    [...staffNoteKeys.all, "byStaff", staffContactId] as const,
};

export function useStaffNotes(staffContactId: string | undefined) {
  return useQuery({
    queryKey: staffContactId
      ? staffNoteKeys.byStaff(staffContactId)
      : [...staffNoteKeys.all, "byStaff", "none"],
    queryFn: () => mockClient.listStaffNotes(staffContactId as string),
    enabled: !!staffContactId,
  });
}

export function useAddStaffNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AddStaffNoteInput) => mockClient.addStaffNote(input),
    onSuccess: (note) => {
      qc.invalidateQueries({
        queryKey: staffNoteKeys.byStaff(note.staffContactId),
      });
    },
  });
}
