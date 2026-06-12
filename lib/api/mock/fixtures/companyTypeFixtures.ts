// lib/api/mock/fixtures/companyTypeFixtures.ts
//
// Slice 7 / Phase 0 — 10 seeded CompanyType records per PRD §10.2 / §7.2.

import type { CompanyType } from "@/lib/api/types";

const ORG_ID = "org-001";
const SEED_TS = "2026-05-29T00:00:00.000Z";

export const COMPANY_TYPE_GENERAL_CONTRACTOR_ID =
  "company-type-general-contractor";
export const COMPANY_TYPE_STEEL_MANUFACTURER_ID =
  "company-type-steel-manufacturer";
export const COMPANY_TYPE_PROJECT_OWNER_INVESTOR_ID =
  "company-type-project-owner-investor";
export const COMPANY_TYPE_SUPPLIER_ID = "company-type-supplier";
export const COMPANY_TYPE_EQUIPMENT_RENTAL_ID =
  "company-type-equipment-rental-provider";
export const COMPANY_TYPE_CRANE_SUPPLIER_ID = "company-type-crane-supplier";
export const COMPANY_TYPE_TRANSPORTER_ID = "company-type-transporter";
export const COMPANY_TYPE_SUBCONTRACTOR_ID = "company-type-subcontractor";
export const COMPANY_TYPE_CONSULTANT_ID = "company-type-consultant";
export const COMPANY_TYPE_OTHER_ID = "company-type-other";

function seed(id: string, name: string): CompanyType {
  return {
    id,
    organizationId: ORG_ID,
    name,
    status: "active",
    isSeeded: true,
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  };
}

export const seedCompanyTypes: CompanyType[] = [
  seed(COMPANY_TYPE_GENERAL_CONTRACTOR_ID, "General Contractor"),
  seed(COMPANY_TYPE_STEEL_MANUFACTURER_ID, "Steel Manufacturer"),
  seed(COMPANY_TYPE_PROJECT_OWNER_INVESTOR_ID, "Project Owner / Investor"),
  seed(COMPANY_TYPE_SUPPLIER_ID, "Supplier"),
  seed(COMPANY_TYPE_EQUIPMENT_RENTAL_ID, "Equipment Rental Provider"),
  seed(COMPANY_TYPE_CRANE_SUPPLIER_ID, "Crane Supplier"),
  seed(COMPANY_TYPE_TRANSPORTER_ID, "Transporter"),
  seed(COMPANY_TYPE_SUBCONTRACTOR_ID, "Subcontractor"),
  seed(COMPANY_TYPE_CONSULTANT_ID, "Consultant"),
  seed(COMPANY_TYPE_OTHER_ID, "Other"),
];

export function seedCompanyTypeNameById(id: string): string {
  const match = seedCompanyTypes.find((t) => t.id === id);
  return match ? match.name : "";
}
