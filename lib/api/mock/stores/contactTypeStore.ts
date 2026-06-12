// lib/api/mock/stores/contactTypeStore.ts
//
// Slice 7 / Phase 0 — Configurable contact-type picklist registry.
// Mirrors `staffRoleStore` (Slice 3) / `officeTypeStore` (Slice 2).
//
// Doctrine reminders (same as siblings):
//   - Archive-only. No hard delete.
//   - Rename-reflects-everywhere — but Slice 7 §5.9 + §11 Q-impl-F chose
//     "resolve at render" (no denormalization onto Contact.contactTypeIds).
//     The store's update() simply mutates the type record; consumers
//     re-render with the new name via `getById` lookup.
//   - `isSeeded` is provenance only — seeded types may be renamed and
//     archived freely.

import type { ContactType } from "@/lib/api/types";
import { seedContactTypes } from "@/lib/api/mock/fixtures/contactTypeFixtures";

let types: ContactType[] = seedContactTypes.map((t) => ({ ...t }));
let nextUserAddedSeq = 1;

function makeUserAddedId(): string {
  const id = `contact-type-u-${String(nextUserAddedSeq).padStart(3, "0")}`;
  nextUserAddedSeq += 1;
  return id;
}

const ORG_ID = "org-001";

export interface AddContactTypeInput {
  name: string;
}

export interface UpdateContactTypePatch {
  name?: string;
}

export const contactTypeStore = {
  getAll(options?: { includeArchived?: boolean }): ContactType[] {
    const includeArchived = options?.includeArchived ?? true;
    if (includeArchived) return types;
    return types.filter((t) => t.status === "active");
  },
  getById(id: string): ContactType | undefined {
    return types.find((t) => t.id === id);
  },
  getByName(name: string): ContactType | undefined {
    const needle = name.trim().toLowerCase();
    return types.find((t) => t.name.toLowerCase() === needle);
  },
  add(input: AddContactTypeInput): ContactType {
    const now = new Date().toISOString();
    const type: ContactType = {
      id: makeUserAddedId(),
      organizationId: ORG_ID,
      name: input.name.trim(),
      status: "active",
      isSeeded: false,
      createdAt: now,
      updatedAt: now,
    };
    types = [...types, type];
    return type;
  },
  update(id: string, patch: UpdateContactTypePatch): ContactType | undefined {
    const idx = types.findIndex((t) => t.id === id);
    if (idx === -1) return undefined;
    const next: ContactType = {
      ...types[idx],
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      updatedAt: new Date().toISOString(),
    };
    types = [...types.slice(0, idx), next, ...types.slice(idx + 1)];
    return next;
  },
  setStatus(
    id: string,
    status: "active" | "archived",
  ): ContactType | undefined {
    const idx = types.findIndex((t) => t.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const next: ContactType = {
      ...types[idx],
      status,
      updatedAt: now,
      ...(status === "archived"
        ? { archivedAt: now }
        : { archivedAt: undefined, archivedByUserId: undefined }),
    };
    types = [...types.slice(0, idx), next, ...types.slice(idx + 1)];
    return next;
  },
  countActive(): number {
    return types.filter((t) => t.status === "active").length;
  },
  __reset(): void {
    types = seedContactTypes.map((t) => ({ ...t }));
    nextUserAddedSeq = 1;
  },
};
