// lib/api/mock/stores/officeTypeStore.ts
//
// Office-type registry — the first instance of the configurable system
// registry pattern from PRD v0.1 §3.1. Seeded with 6 active records at
// boot (+ 1 archived demo), see `officeTypeFixtures.ts`.
//
// Doctrine reminders:
//   - Archive-only. No hard delete. `setStatus(id, 'archived' | 'active')`.
//   - Rename-reflects-everywhere. The handler `renameOfficeType` is the
//     one place that propagates the new name into every linked office's
//     denormalized `Office.typeName` (R2). This store only mutates the
//     OfficeType record itself; cross-store propagation lives in the
//     handler.
//   - `isSeeded` is provenance only — seeded types may be renamed and
//     archived freely.

import type { OfficeType } from "@/lib/api/types";
import { seedOfficeTypes } from "@/lib/api/mock/fixtures/officeTypeFixtures";
import { officeStore } from "@/lib/api/mock/stores/officeStore";

let types: OfficeType[] = seedOfficeTypes.map((t) => ({ ...t }));

let nextUserAddedSeq = 1;

function makeUserAddedId(): string {
  // User-added ids look like `office-type-u-001` so they're visibly
  // distinct from the seeded `office-type-<slug>` ids when debugging.
  const id = `office-type-u-${String(nextUserAddedSeq).padStart(3, "0")}`;
  nextUserAddedSeq += 1;
  return id;
}

export interface AddOfficeTypeInput {
  name: string;
}

export interface UpdateOfficeTypePatch {
  name?: string;
}

export const officeTypeStore = {
  getAll(): OfficeType[] {
    return types;
  },
  getById(id: string): OfficeType | undefined {
    return types.find((t) => t.id === id);
  },
  getByName(name: string): OfficeType | undefined {
    // Case-insensitive lookup — duplicate-name validation lives at the
    // handler/UI; this is just a finder.
    const needle = name.trim().toLowerCase();
    return types.find((t) => t.name.toLowerCase() === needle);
  },
  add(input: AddOfficeTypeInput): OfficeType {
    const now = new Date().toISOString();
    const type: OfficeType = {
      id: makeUserAddedId(),
      name: input.name.trim(),
      status: "active",
      isSeeded: false,
      createdAt: now,
    };
    types = [...types, type];
    return type;
  },
  update(id: string, patch: UpdateOfficeTypePatch): OfficeType | undefined {
    const idx = types.findIndex((t) => t.id === id);
    if (idx === -1) return undefined;
    const next: OfficeType = {
      ...types[idx],
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
    };
    types = [...types.slice(0, idx), next, ...types.slice(idx + 1)];
    return next;
  },
  setStatus(
    id: string,
    status: "active" | "archived",
  ): OfficeType | undefined {
    const idx = types.findIndex((t) => t.id === id);
    if (idx === -1) return undefined;
    const next: OfficeType = { ...types[idx], status };
    types = [...types.slice(0, idx), next, ...types.slice(idx + 1)];
    return next;
  },
  /** Count of offices currently linked to this type. Used by the S3
   * picklist UI's per-row "Used by N office(s)" chip and by the M6
   * archive modal copy. */
  countOfficesUsingType(
    id: string,
    options?: { activeOnly?: boolean },
  ): number {
    return officeStore.countByTypeId(id, options);
  },
  /** Helper for the last-active-type guard (handler-side R3). */
  countActive(): number {
    return types.filter((t) => t.status === "active").length;
  },
  __reset(): void {
    types = seedOfficeTypes.map((t) => ({ ...t }));
    nextUserAddedSeq = 1;
  },
};
