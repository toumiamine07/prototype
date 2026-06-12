// lib/api/mock/stores/companyTypeStore.ts
//
// Slice 7 / Phase 0 — Configurable company-type picklist registry.
// Mirrors `contactTypeStore` 1:1.

import type { CompanyType } from "@/lib/api/types";
import { seedCompanyTypes } from "@/lib/api/mock/fixtures/companyTypeFixtures";

let types: CompanyType[] = seedCompanyTypes.map((t) => ({ ...t }));
let nextUserAddedSeq = 1;

function makeUserAddedId(): string {
  const id = `company-type-u-${String(nextUserAddedSeq).padStart(3, "0")}`;
  nextUserAddedSeq += 1;
  return id;
}

const ORG_ID = "org-001";

export interface AddCompanyTypeInput {
  name: string;
}

export interface UpdateCompanyTypePatch {
  name?: string;
}

export const companyTypeStore = {
  getAll(options?: { includeArchived?: boolean }): CompanyType[] {
    const includeArchived = options?.includeArchived ?? true;
    if (includeArchived) return types;
    return types.filter((t) => t.status === "active");
  },
  getById(id: string): CompanyType | undefined {
    return types.find((t) => t.id === id);
  },
  getByName(name: string): CompanyType | undefined {
    const needle = name.trim().toLowerCase();
    return types.find((t) => t.name.toLowerCase() === needle);
  },
  add(input: AddCompanyTypeInput): CompanyType {
    const now = new Date().toISOString();
    const type: CompanyType = {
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
  update(id: string, patch: UpdateCompanyTypePatch): CompanyType | undefined {
    const idx = types.findIndex((t) => t.id === id);
    if (idx === -1) return undefined;
    const next: CompanyType = {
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
  ): CompanyType | undefined {
    const idx = types.findIndex((t) => t.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const next: CompanyType = {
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
    types = seedCompanyTypes.map((t) => ({ ...t }));
    nextUserAddedSeq = 1;
  },
};
