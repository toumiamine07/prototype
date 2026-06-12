// lib/api/mock/stores/companyOfficeStore.ts
//
// Slice 7 / Phase 0 — Per-company office store.

import type { CompanyOffice } from "@/lib/api/types";
import { seedCompanyOffices } from "@/lib/api/mock/fixtures/crmDemoFixtures";

let offices: CompanyOffice[] = seedCompanyOffices.map((o) => ({ ...o }));
let nextUserAddedSeq = 1;

function makeOfficeId(): string {
  const id = `company-office-u-${String(nextUserAddedSeq).padStart(3, "0")}`;
  nextUserAddedSeq += 1;
  return id;
}

export interface AddCompanyOfficeInput {
  companyId: string;
  name: string;
  address?: string;
}

export type UpdateCompanyOfficePatch = Partial<
  Pick<CompanyOffice, "name" | "address">
>;

export const companyOfficeStore = {
  getAll(): CompanyOffice[] {
    return offices;
  },
  getById(id: string): CompanyOffice | undefined {
    return offices.find((o) => o.id === id);
  },
  listByCompanyId(
    companyId: string,
    options?: { includeArchived?: boolean },
  ): CompanyOffice[] {
    const includeArchived = options?.includeArchived ?? true;
    return offices.filter(
      (o) =>
        o.companyId === companyId &&
        (includeArchived || o.status !== "archived"),
    );
  },
  add(input: AddCompanyOfficeInput): CompanyOffice {
    const now = new Date().toISOString();
    const office: CompanyOffice = {
      id: makeOfficeId(),
      companyId: input.companyId,
      name: input.name.trim(),
      address: input.address,
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    offices = [...offices, office];
    return office;
  },
  update(
    id: string,
    patch: UpdateCompanyOfficePatch,
  ): CompanyOffice | undefined {
    const idx = offices.findIndex((o) => o.id === id);
    if (idx === -1) return undefined;
    const next: CompanyOffice = {
      ...offices[idx],
      ...patch,
      id: offices[idx].id,
      companyId: offices[idx].companyId,
      updatedAt: new Date().toISOString(),
    };
    offices = [...offices.slice(0, idx), next, ...offices.slice(idx + 1)];
    return next;
  },
  setStatus(
    id: string,
    status: "active" | "archived",
  ): CompanyOffice | undefined {
    const idx = offices.findIndex((o) => o.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const prev = offices[idx];
    const next: CompanyOffice = {
      ...prev,
      status,
      updatedAt: now,
      ...(status === "archived"
        ? { archivedAt: now }
        : prev.status === "archived"
          ? { archivedAt: undefined, archivedByUserId: undefined }
          : {}),
    };
    offices = [...offices.slice(0, idx), next, ...offices.slice(idx + 1)];
    return next;
  },
  /** Sets archivedAt + archivedByUserId together (Phase 7 office archive). */
  archive(id: string, actorUserId: string): CompanyOffice | undefined {
    const idx = offices.findIndex((o) => o.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const next: CompanyOffice = {
      ...offices[idx],
      status: "archived",
      archivedAt: now,
      archivedByUserId: actorUserId,
      updatedAt: now,
    };
    offices = [...offices.slice(0, idx), next, ...offices.slice(idx + 1)];
    return next;
  },
  __reset(): void {
    offices = seedCompanyOffices.map((o) => ({ ...o }));
    nextUserAddedSeq = 1;
  },
};
