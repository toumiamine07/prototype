// lib/api/mock/stores/officeNoteStore.ts
//
// Append-only memory log per office. First instance of the "memory log"
// doctrine from PRD v0.1 §1 (immutable past entries; no edit, no delete).
//
// `listByOfficeId` returns newest-first per Slice 2 plan §7 Q4
// recommendation — the UI doesn't need to re-sort.

import type { OfficeNote } from "@/lib/api/types";

let notes: OfficeNote[] = [];
let nextNoteSeq = 1;

function makeNoteId(): string {
  const id = `office-note-${String(nextNoteSeq).padStart(3, "0")}`;
  nextNoteSeq += 1;
  return id;
}

export interface AddOfficeNoteInput {
  officeId: string;
  authorUserId: string;
  body: string;
}

export const officeNoteStore = {
  /** Newest-first by createdAt. */
  listByOfficeId(officeId: string): OfficeNote[] {
    return notes
      .filter((n) => n.officeId === officeId)
      .slice()
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  add(input: AddOfficeNoteInput): OfficeNote {
    const note: OfficeNote = {
      id: makeNoteId(),
      officeId: input.officeId,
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
