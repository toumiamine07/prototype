// lib/api/mock/stores/companyDomainStore.ts
//
// Slice 7 / Phase 0 — Company email-domain store. Storage only; matching
// logic is Slice 8.

import type { CompanyDomain } from "@/lib/api/types";
import { seedCompanyDomains } from "@/lib/api/mock/fixtures/crmDemoFixtures";

let domains: CompanyDomain[] = seedCompanyDomains.map((d) => ({ ...d }));
let nextUserAddedSeq = 1;

function makeDomainId(): string {
  const id = `company-domain-u-${String(nextUserAddedSeq).padStart(3, "0")}`;
  nextUserAddedSeq += 1;
  return id;
}

function normalize(domain: string): string {
  return domain.trim().toLowerCase().replace(/^@+/, "");
}

export interface AddCompanyDomainInput {
  companyId: string;
  domain: string;
}

export const companyDomainStore = {
  getAll(): CompanyDomain[] {
    return domains;
  },
  listByCompanyId(companyId: string): CompanyDomain[] {
    return domains.filter((d) => d.companyId === companyId);
  },
  existsOnCompany(companyId: string, domain: string): boolean {
    const needle = normalize(domain);
    return domains.some(
      (d) => d.companyId === companyId && d.domain === needle,
    );
  },
  add(input: AddCompanyDomainInput): CompanyDomain {
    const record: CompanyDomain = {
      id: makeDomainId(),
      companyId: input.companyId,
      domain: normalize(input.domain),
      createdAt: new Date().toISOString(),
    };
    domains = [...domains, record];
    return record;
  },
  remove(id: string): boolean {
    const before = domains.length;
    domains = domains.filter((d) => d.id !== id);
    return domains.length < before;
  },
  __reset(): void {
    domains = seedCompanyDomains.map((d) => ({ ...d }));
    nextUserAddedSeq = 1;
  },
};
