// lib/api/mock/stores/companyStore.ts
//
// Slice 7 / Phase 0 — Company CRM entity store.
// Name uniqueness is case-insensitive across active + archived (handler).

import type { Company } from "@/lib/api/types";
import { seedCrmCompanies } from "@/lib/api/mock/fixtures/crmDemoFixtures";

let companies: Company[] = seedCrmCompanies.map((c) => ({ ...c }));
let nextUserAddedSeq = 1;

function makeCompanyId(): string {
  const id = `company-u-${String(nextUserAddedSeq).padStart(3, "0")}`;
  nextUserAddedSeq += 1;
  return id;
}

const ORG_ID = "org-001";

export interface ListCompaniesOptions {
  includeArchived?: boolean;
  companyTypeId?: string;
}

export interface AddCompanyInput {
  id?: string;
  organizationId?: string;
  name: string;
  companyTypeIds: string[];
  mainAddress?: string;
  mainPhone?: string;
  mainEmail?: string;
  website?: string;
}

export type UpdateCompanyPatch = Partial<
  Pick<
    Company,
    | "name"
    | "companyTypeIds"
    | "mainAddress"
    | "mainPhone"
    | "mainEmail"
    | "website"
  >
>;

export const companyStore = {
  getAll(options?: ListCompaniesOptions): Company[] {
    const includeArchived = options?.includeArchived ?? true;
    let rows = companies;
    if (!includeArchived) rows = rows.filter((c) => c.status !== "archived");
    if (options?.companyTypeId) {
      rows = rows.filter((c) =>
        c.companyTypeIds.includes(options.companyTypeId as string),
      );
    }
    return rows;
  },
  getById(id: string): Company | undefined {
    return companies.find((c) => c.id === id);
  },
  getByName(name: string): Company | undefined {
    const needle = name.trim().toLowerCase();
    return companies.find((c) => c.name.toLowerCase() === needle);
  },
  add(input: AddCompanyInput): Company {
    const now = new Date().toISOString();
    const company: Company = {
      id: input.id ?? makeCompanyId(),
      organizationId: input.organizationId ?? ORG_ID,
      name: input.name.trim(),
      companyTypeIds: [...input.companyTypeIds],
      mainAddress: input.mainAddress,
      mainPhone: input.mainPhone,
      mainEmail: input.mainEmail,
      website: input.website,
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    companies = [...companies, company];
    return company;
  },
  update(id: string, patch: UpdateCompanyPatch): Company | undefined {
    const idx = companies.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;
    const next: Company = {
      ...companies[idx],
      ...patch,
      id: companies[idx].id,
      organizationId: companies[idx].organizationId,
      updatedAt: new Date().toISOString(),
    };
    companies = [...companies.slice(0, idx), next, ...companies.slice(idx + 1)];
    return next;
  },
  setStatus(
    id: string,
    status: "active" | "archived",
  ): Company | undefined {
    const idx = companies.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const prev = companies[idx];
    const next: Company = {
      ...prev,
      status,
      updatedAt: now,
      ...(status === "archived"
        ? { archivedAt: now }
        : prev.status === "archived"
          ? { archivedAt: undefined, archivedByUserId: undefined }
          : {}),
    };
    companies = [...companies.slice(0, idx), next, ...companies.slice(idx + 1)];
    return next;
  },
  /** Sets archivedAt + archivedByUserId together (M9 path — Phase 7). */
  archive(id: string, actorUserId: string): Company | undefined {
    const idx = companies.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const next: Company = {
      ...companies[idx],
      status: "archived",
      archivedAt: now,
      archivedByUserId: actorUserId,
      updatedAt: now,
    };
    companies = [...companies.slice(0, idx), next, ...companies.slice(idx + 1)];
    return next;
  },
  countActiveUsingType(typeId: string): number {
    return companies.filter(
      (c) => c.status === "active" && c.companyTypeIds.includes(typeId),
    ).length;
  },
  __reset(): void {
    companies = seedCrmCompanies.map((c) => ({ ...c }));
    nextUserAddedSeq = 1;
  },
};
