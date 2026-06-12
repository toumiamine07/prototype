// lib/api/mock/stores/addendumStore.ts
//
// Slice 10 / Phase C — In-memory stores for Addendum + AddendumFile.
//
// Mirrors the Slice 9 documentStore pattern: immutable rows (every
// update splices a new row), module-scope mutable array, `__reset()`
// rehydrates from the seeded fixture set.
//
// METADATA-ONLY (R11 carryover from Slice 9):
//   `AddendumFile` rows store only metadata (filename, planRoomUrl,
//   size, notes, uploader). No file blob is persisted — the prototype
//   never auto-downloads from plan rooms. Same doctrine as the Slice 9
//   Documents store.
//
// VERSIONING (per-addendumId, monotonic):
//   `addendumFileStore.add()` computes the next version as
//   `max(existing versions for that addendumId) + 1`, falling back to
//   `1` when no prior version exists. Version compute lives INSIDE the
//   store (not the handler / component) per plan §6 Risk 3 — keeps the
//   increment race-free.

import type {
  Addendum,
  AddendumFile,
  AddendumSourceEmail,
  AddendumStatus,
} from "@/lib/api/types";
import {
  seedAddenda,
  seedAddendumFiles,
} from "@/lib/api/mock/fixtures/addendumDemoFixtures";

const ORG_ID = "org-001";

// ---------- Addendum store ------------------------------------------------

let addenda: Addendum[] = seedAddenda.map((a) => ({
  ...a,
  sourceEmail: { ...a.sourceEmail },
}));
let nextAddendumSeq = 1;

function makeAddendumId(): string {
  const id = `add-u-${String(nextAddendumSeq).padStart(3, "0")}`;
  nextAddendumSeq += 1;
  return id;
}

export interface AddAddendumInput {
  id?: string;
  organizationId?: string;
  sourceEmail: AddendumSourceEmail;
  status?: AddendumStatus;
  matchedBidId?: string;
  confirmedByUserId?: string;
  confirmedAt?: string;
}

export type UpdateAddendumPatch = Partial<
  Pick<
    Addendum,
    "status" | "matchedBidId" | "confirmedByUserId" | "confirmedAt"
  >
>;

function replaceAddendumAt(idx: number, next: Addendum): void {
  addenda = [...addenda.slice(0, idx), next, ...addenda.slice(idx + 1)];
}

export const addendumStore = {
  getAll(): Addendum[] {
    return addenda;
  },
  /** Org-scoped list. Single-org prototype, but the filter keeps the API
   *  parallel to other Slice 7+ stores. */
  list(organizationId: string = ORG_ID): Addendum[] {
    return addenda.filter((a) => a.organizationId === organizationId);
  },
  getById(id: string): Addendum | undefined {
    return addenda.find((a) => a.id === id);
  },
  add(input: AddAddendumInput): Addendum {
    const now = new Date().toISOString();
    const addendum: Addendum = {
      id: input.id ?? makeAddendumId(),
      organizationId: input.organizationId ?? ORG_ID,
      sourceEmail: { ...input.sourceEmail },
      status: input.status ?? "unmatched",
      matchedBidId: input.matchedBidId,
      confirmedByUserId: input.confirmedByUserId,
      confirmedAt: input.confirmedAt,
      createdAt: now,
      updatedAt: now,
    };
    addenda = [...addenda, addendum];
    return addendum;
  },
  update(id: string, patch: UpdateAddendumPatch): Addendum | undefined {
    const idx = addenda.findIndex((a) => a.id === id);
    if (idx === -1) return undefined;
    const next: Addendum = {
      ...addenda[idx],
      ...patch,
      id: addenda[idx].id,
      organizationId: addenda[idx].organizationId,
      updatedAt: new Date().toISOString(),
    };
    replaceAddendumAt(idx, next);
    return next;
  },
  __reset(): void {
    addenda = seedAddenda.map((a) => ({
      ...a,
      sourceEmail: { ...a.sourceEmail },
    }));
    nextAddendumSeq = 1;
  },
};

// ---------- AddendumFile store -------------------------------------------

let addendumFiles: AddendumFile[] = seedAddendumFiles.map((f) => ({ ...f }));
let nextAddendumFileSeq = 1;

function makeAddendumFileId(): string {
  const id = `addfile-u-${String(nextAddendumFileSeq).padStart(3, "0")}`;
  nextAddendumFileSeq += 1;
  return id;
}

export interface AddAddendumFileInput {
  id?: string;
  addendumId: string;
  bidId: string;
  filename: string;
  fileSizeBytes?: number;
  uploadedByUserId: string;
  uploadedAt?: string;
  planRoomUrl?: string;
  notes?: string;
}

export const addendumFileStore = {
  getAll(): AddendumFile[] {
    return addendumFiles;
  },
  listByAddendum(addendumId: string): AddendumFile[] {
    return addendumFiles.filter((f) => f.addendumId === addendumId);
  },
  listByBid(bidId: string): AddendumFile[] {
    return addendumFiles.filter((f) => f.bidId === bidId);
  },
  getById(id: string): AddendumFile | undefined {
    return addendumFiles.find((f) => f.id === id);
  },
  /**
   * Append a new version. `version` is auto-computed inside the store
   * (max existing for that addendumId, +1; floor 1) — this keeps the
   * increment race-free and prevents component-level double-writes from
   * colliding on the same version number (plan §6 Risk 3).
   */
  add(input: AddAddendumFileInput): AddendumFile {
    const now = input.uploadedAt ?? new Date().toISOString();
    const existing = addendumFiles.filter(
      (f) => f.addendumId === input.addendumId,
    );
    const nextVersion =
      existing.length === 0
        ? 1
        : Math.max(...existing.map((f) => f.version)) + 1;
    const file: AddendumFile = {
      id: input.id ?? makeAddendumFileId(),
      addendumId: input.addendumId,
      bidId: input.bidId,
      version: nextVersion,
      filename: input.filename,
      fileSizeBytes: input.fileSizeBytes,
      uploadedByUserId: input.uploadedByUserId,
      uploadedAt: now,
      planRoomUrl: input.planRoomUrl,
      notes: input.notes,
    };
    addendumFiles = [...addendumFiles, file];
    return file;
  },
  __reset(): void {
    addendumFiles = seedAddendumFiles.map((f) => ({ ...f }));
    nextAddendumFileSeq = 1;
  },
};
