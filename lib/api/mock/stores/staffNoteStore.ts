// lib/api/mock/stores/staffNoteStore.ts
//
// Append-only memory log per staff contact. Second instance of the
// "memory log" doctrine from PRD v0.1 §1 (immutable past entries; no
// edit, no delete). Lifted directly from `officeNoteStore` — when the
// third instance lands (likely Slice 4 or Slice 12), refactor toward a
// shared `<NotesStore<T>>` generic per R7.
//
// `listByStaffContactId` returns newest-first; the UI doesn't need to
// re-sort.

import type { StaffNote } from "@/lib/api/types";

let notes: StaffNote[] = [];
let nextNoteSeq = 1;

function makeNoteId(): string {
  const id = `staff-note-${String(nextNoteSeq).padStart(3, "0")}`;
  nextNoteSeq += 1;
  return id;
}

export interface AddStaffNoteInput {
  staffContactId: string;
  authorUserId: string;
  body: string;
}

export const staffNoteStore = {
  /** Newest-first by createdAt. */
  listByStaffContactId(staffContactId: string): StaffNote[] {
    return notes
      .filter((n) => n.staffContactId === staffContactId)
      .slice()
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  add(input: AddStaffNoteInput): StaffNote {
    const note: StaffNote = {
      id: makeNoteId(),
      staffContactId: input.staffContactId,
      authorUserId: input.authorUserId,
      body: input.body,
      createdAt: new Date().toISOString(),
    };
    notes = [...notes, note];
    return note;
  },
  __reset(): void {
    notes = [];
    nextNoteSeq = 1;
  },
};
