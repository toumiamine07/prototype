// lib/api/mock/stores/crmNoteStore.ts
//
// Slice 7 / Phase 0 — Polymorphic append-only notes store keyed by
// (entityType, entityId) per plan §2.3 Q-impl-A recommendation. Replaces
// the per-entity contactNoteStore / companyNoteStore / companyOfficeNoteStore
// triple. Saves ~150 LOC of duplication and pairs naturally with the
// shared `<EntityNotesLog>` component the plan recommends (deferred to
// Phase 3+ — Phase 0 only ships the store).
//
// `entityType` is constrained to a tight union — widened in Slice 8 from
// the Slice 7 triple to also accept `'rfq' | 'opportunity'` (the 6th + 7th
// instance of the polymorphic notes-log pattern). The store throws on
// unknown values defensively.

import type { CrmNote, CrmNoteEntityType } from "@/lib/api/types";
import { seedCrmNotes } from "@/lib/api/mock/fixtures/crmDemoFixtures";

let notes: CrmNote[] = seedCrmNotes.map((n) => ({ ...n }));
let nextSeq = 1;

function makeNoteId(): string {
  const id = `crm-note-u-${String(nextSeq).padStart(3, "0")}`;
  nextSeq += 1;
  return id;
}

const VALID_ENTITY_TYPES: ReadonlySet<CrmNoteEntityType> = new Set([
  "contact",
  "company",
  "company_office",
  // Slice 8 — RFQ + Opportunity notes logs share this polymorphic store.
  "rfq",
  "opportunity",
  // Slice 9 — Bid notes log is the 8th instance. No parallel store.
  "bid",
]);

export const CRM_NOTE_UNKNOWN_ENTITY_TYPE_ERROR =
  "crm_note.unknown_entity_type";

export interface AddCrmNoteInput {
  entityType: CrmNoteEntityType;
  entityId: string;
  authorUserId: string;
  body: string;
}

export const crmNoteStore = {
  getAll(): CrmNote[] {
    return notes;
  },
  /** Newest-first by createdAt. */
  listByEntity(args: {
    entityType: CrmNoteEntityType;
    entityId: string;
  }): CrmNote[] {
    if (!VALID_ENTITY_TYPES.has(args.entityType)) {
      throw new Error(CRM_NOTE_UNKNOWN_ENTITY_TYPE_ERROR);
    }
    return notes
      .filter(
        (n) =>
          n.entityType === args.entityType && n.entityId === args.entityId,
      )
      .slice()
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  countByEntityType(entityType: CrmNoteEntityType): number {
    return notes.filter((n) => n.entityType === entityType).length;
  },
  add(input: AddCrmNoteInput): CrmNote {
    if (!VALID_ENTITY_TYPES.has(input.entityType)) {
      throw new Error(CRM_NOTE_UNKNOWN_ENTITY_TYPE_ERROR);
    }
    const note: CrmNote = {
      id: makeNoteId(),
      entityType: input.entityType,
      entityId: input.entityId,
      authorUserId: input.authorUserId,
      body: input.body,
      createdAt: new Date().toISOString(),
    };
    notes = [...notes, note];
    return note;
  },
  __reset(): void {
    notes = seedCrmNotes.map((n) => ({ ...n }));
    nextSeq = 1;
  },
};
