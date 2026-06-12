// lib/api/mock/stores/documentStore.ts
//
// Slice 9 / Phase 0 — Polymorphic document store. Slice 9 UI wires
// `parentType: 'bid'` only; the union covers 9 future parent surfaces
// (project / company / contact / ironworker / equipment / safety /
// contract / handoff) per PRD §6.2 + plan §2.3.2.
//
// METADATA-ONLY (PM decision #1 — Lite mode):
//   The store persists `fileName / mimeType / sizeBytes /
//   uploadedByUserId / uploadedAt` only. The actual file blob is
//   discarded by the M2 upload dialog before this store is ever
//   reached.
//
// SUPERSEDE (PRD §17.4B):
//   `supersede({ oldDocumentId, newDocumentInput, actorUserId })` is
//   the atomic helper: archives the old doc as `'superseded'` (sets
//   `archivedAt: now`) and inserts the new doc with `supersedesDocumentId`
//   pointing at the old. Phase 0 ships the helper; Phase 6 wires the UI.
//
// Phase 0 ships the store ONLY (no seeded fixtures — those land in
// Phase 4+ alongside the demo bids). Reset wipes back to empty.

import type { BucketType, Document, DocumentParentType } from "@/lib/api/types";
import { seedDocuments } from "@/lib/api/mock/fixtures/bidDemoFixtures";

// Slice 9 / Phase 6 — Seed the store from `bidDemoFixtures.seedDocuments`
// so the Documents panel renders meaningful cold-start state across the
// 3 seeded bids. Each row cloned defensively so /debug reset produces
// identical seed state.
let docs: Document[] = seedDocuments.map((d) => ({ ...d }));
let nextSeq = 1;

function makeDocId(): string {
  const id = `doc-u-${String(nextSeq).padStart(3, "0")}`;
  nextSeq += 1;
  return id;
}

const ORG_ID = "org-001";

export interface AddDocumentInput {
  id?: string;
  organizationId?: string;
  parentType: DocumentParentType;
  parentId: string;
  bucket: BucketType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedByUserId: string;
  supersedesDocumentId?: string;
  /** Optional explicit createdAt for fixture seed paths. */
  createdAt?: string;
}

export type UpdateDocumentPatch = Partial<
  Pick<Document, "bucket" | "fileName" | "mimeType" | "sizeBytes">
>;

export const documentStore = {
  getAll(): Document[] {
    return docs;
  },
  list(): Document[] {
    return docs;
  },
  getById(id: string): Document | undefined {
    return docs.find((d) => d.id === id);
  },
  /**
   * Polymorphic primary query — returns all documents whose parent
   * matches. Defaults exclude archived and superseded; opt-in via
   * options.
   */
  getByParent(args: {
    parentType: DocumentParentType;
    parentId: string;
    includeArchived?: boolean;
    includeSuperseded?: boolean;
  }): Document[] {
    return docs.filter((d) => {
      if (d.parentType !== args.parentType) return false;
      if (d.parentId !== args.parentId) return false;
      if (d.status === "archived" && !args.includeArchived) return false;
      if (d.status === "superseded" && !args.includeSuperseded) return false;
      return true;
    });
  },
  add(input: AddDocumentInput): Document {
    const now = input.createdAt ?? new Date().toISOString();
    const doc: Document = {
      id: input.id ?? makeDocId(),
      organizationId: input.organizationId ?? ORG_ID,
      parentType: input.parentType,
      parentId: input.parentId,
      bucket: input.bucket,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      uploadedByUserId: input.uploadedByUserId,
      uploadedAt: now,
      status: "active",
      supersedesDocumentId: input.supersedesDocumentId,
      createdAt: now,
      updatedAt: now,
    };
    docs = [...docs, doc];
    return doc;
  },
  update(id: string, patch: UpdateDocumentPatch): Document | undefined {
    const idx = docs.findIndex((d) => d.id === id);
    if (idx === -1) return undefined;
    const next: Document = {
      ...docs[idx],
      ...patch,
      id: docs[idx].id,
      updatedAt: new Date().toISOString(),
    };
    docs = [...docs.slice(0, idx), next, ...docs.slice(idx + 1)];
    return next;
  },
  setStatus(
    id: string,
    status: Document["status"],
  ): Document | undefined {
    const idx = docs.findIndex((d) => d.id === id);
    if (idx === -1) return undefined;
    const next: Document = {
      ...docs[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    docs = [...docs.slice(0, idx), next, ...docs.slice(idx + 1)];
    return next;
  },
  archive(
    id: string,
    archivedByUserId: string,
    reason?: string,
  ): Document | undefined {
    const idx = docs.findIndex((d) => d.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const next: Document = {
      ...docs[idx],
      status: "archived",
      archivedAt: now,
      archivedByUserId,
      archiveReason: reason,
      updatedAt: now,
    };
    docs = [...docs.slice(0, idx), next, ...docs.slice(idx + 1)];
    return next;
  },
  restore(id: string): Document | undefined {
    const idx = docs.findIndex((d) => d.id === id);
    if (idx === -1) return undefined;
    const next: Document = {
      ...docs[idx],
      status: "active",
      archivedAt: undefined,
      archivedByUserId: undefined,
      archiveReason: undefined,
      updatedAt: new Date().toISOString(),
    };
    docs = [...docs.slice(0, idx), next, ...docs.slice(idx + 1)];
    return next;
  },
  /**
   * Mark an existing document as superseded by another (no archive
   * mutation — superseded is a distinct status). Used by the supersede
   * helper below. Standalone export for tests.
   */
  markSuperseded(id: string, supersedingDocumentId: string): Document | undefined {
    const idx = docs.findIndex((d) => d.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const next: Document = {
      ...docs[idx],
      status: "superseded",
      archivedAt: now,
      updatedAt: now,
    };
    docs = [...docs.slice(0, idx), next, ...docs.slice(idx + 1)];
    void supersedingDocumentId;
    return next;
  },
  /**
   * Atomic supersede: archives the old doc as `'superseded'` AND
   * inserts the new doc with `supersedesDocumentId` link. Used by the
   * M2 upload dialog when "Replaces existing document" is set.
   *
   * Returns both records. The Phase 6 handler emits TWO audit events
   * (document.uploaded + document.superseded) from one call.
   */
  supersede(args: {
    oldDocumentId: string;
    newDocumentInput: Omit<AddDocumentInput, "supersedesDocumentId">;
  }): { oldDocument: Document | undefined; newDocument: Document } {
    const newDocument = this.add({
      ...args.newDocumentInput,
      supersedesDocumentId: args.oldDocumentId,
    });
    const oldDocument = this.markSuperseded(
      args.oldDocumentId,
      newDocument.id,
    );
    return { oldDocument, newDocument };
  },
  __reset(): void {
    docs = seedDocuments.map((d) => ({ ...d }));
    nextSeq = 1;
  },
};
