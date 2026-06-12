// lib/api/mock/fixtures/crmDemoFixtures.ts
//
// Slice 7 / Phase 0 — Demo CRM data per PRD §7.4 / §7.5 / §7.6.
//
//   3 demo companies (Apex / Stone Steel / Northwest Cranes)
// + 1 archived demo company (Western Build Co — for Maria's historical
//   relationship + the Show-archived toggle on `/crm/companies`)
// + 1 demo CompanyOffice per company (4 total — one of which is archived
//   because its company is archived)
// + 1 demo CompanyDomain per company (4 total)
// + 3 demo non-staff contacts (Maria / Tom / Jamie)
// + 4 demo ContactCompanyRelationships:
//     - Maria @ Western Build Co  (PAST: 3y ago → 6mo ago)  ← AC-31 anchor
//     - Maria @ Apex Construction (CURRENT: started 6mo ago)
//     - Tom   @ Stone Steel       (CURRENT: started 14mo ago)
//     - Jamie @ Apex Construction (CURRENT: started 2mo ago)
// + 1–2 seeded CrmNotes per demo entity (showcases the notes log)
//
// All ids are stable slugs so debug dumps stay grep-able.

import type {
  Company,
  CompanyDomain,
  CompanyOffice,
  Contact,
  ContactCompanyRelationship,
  CrmNote,
} from "@/lib/api/types";
import {
  CONTACT_TYPE_CLIENT_ID,
  CONTACT_TYPE_GENERAL_CONTRACTOR_ID,
  CONTACT_TYPE_STEEL_MANUFACTURER_ID,
  CONTACT_TYPE_SUPPLIER_ID,
} from "@/lib/api/mock/fixtures/contactTypeFixtures";
import {
  COMPANY_TYPE_GENERAL_CONTRACTOR_ID,
  COMPANY_TYPE_STEEL_MANUFACTURER_ID,
  COMPANY_TYPE_SUPPLIER_ID,
  COMPANY_TYPE_CRANE_SUPPLIER_ID,
  COMPANY_TYPE_EQUIPMENT_RENTAL_ID,
} from "@/lib/api/mock/fixtures/companyTypeFixtures";

const ORG_ID = "org-001";

// Demo "now" anchor — matches the audit fixture anchor so timestamps
// stay coherent across the cold-start demo.
const DEMO_NOW = Date.parse("2026-05-29T00:00:00.000Z");
function daysAgo(n: number): string {
  return new Date(DEMO_NOW - n * 24 * 60 * 60 * 1000).toISOString();
}
function monthsAgo(n: number): string {
  return daysAgo(n * 30);
}

// ---------- Stable ids ---------------------------------------------------

export const COMPANY_APEX_ID = "company-apex-construction";
export const COMPANY_STONE_STEEL_ID = "company-stone-steel-inc";
export const COMPANY_NW_CRANES_ID = "company-northwest-cranes";
export const COMPANY_WESTERN_BUILD_ID = "company-western-build-co";

export const COMPANY_OFFICE_APEX_HQ_ID = "company-office-apex-hq";
export const COMPANY_OFFICE_STONE_STEEL_TACOMA_ID =
  "company-office-stone-steel-tacoma";
export const COMPANY_OFFICE_NW_CRANES_PORTLAND_ID =
  "company-office-nw-cranes-portland";
export const COMPANY_OFFICE_WESTERN_BUILD_HQ_ID =
  "company-office-western-build-hq";

export const CONTACT_MARIA_ID = "contact-maria-rodriguez";
export const CONTACT_TOM_ID = "contact-tom-chen";
export const CONTACT_JAMIE_ID = "contact-jamie-patel";

// ---------- Companies ----------------------------------------------------

export const seedCrmCompanies: Company[] = [
  {
    id: COMPANY_APEX_ID,
    organizationId: ORG_ID,
    name: "Apex Construction",
    companyTypeIds: [COMPANY_TYPE_GENERAL_CONTRACTOR_ID],
    mainAddress: "1200 1st Ave, Seattle, WA 98101",
    mainPhone: "+1 (206) 555-0100",
    mainEmail: "info@apexconstruction.com",
    website: "https://apexconstruction.com",
    status: "active",
    createdAt: monthsAgo(36),
    updatedAt: monthsAgo(36),
  },
  {
    id: COMPANY_STONE_STEEL_ID,
    organizationId: ORG_ID,
    name: "Stone Steel Inc",
    companyTypeIds: [
      COMPANY_TYPE_STEEL_MANUFACTURER_ID,
      COMPANY_TYPE_SUPPLIER_ID,
    ],
    mainAddress: "455 Industrial Way, Tacoma, WA 98421",
    mainPhone: "+1 (253) 555-0200",
    mainEmail: "sales@stonesteel.com",
    website: "https://stonesteel.com",
    status: "active",
    createdAt: monthsAgo(30),
    updatedAt: monthsAgo(30),
  },
  {
    id: COMPANY_NW_CRANES_ID,
    organizationId: ORG_ID,
    name: "Northwest Cranes",
    companyTypeIds: [
      COMPANY_TYPE_CRANE_SUPPLIER_ID,
      COMPANY_TYPE_EQUIPMENT_RENTAL_ID,
    ],
    mainAddress: "8800 NE Marine Dr, Portland, OR 97211",
    mainPhone: "+1 (503) 555-0300",
    mainEmail: "dispatch@nwcranes.com",
    website: "https://nwcranes.com",
    status: "active",
    createdAt: monthsAgo(24),
    updatedAt: monthsAgo(24),
  },
  {
    id: COMPANY_WESTERN_BUILD_ID,
    organizationId: ORG_ID,
    name: "Western Build Co",
    companyTypeIds: [COMPANY_TYPE_GENERAL_CONTRACTOR_ID],
    mainAddress: "1500 Riverside Pkwy, Boise, ID 83706",
    status: "archived",
    archivedAt: monthsAgo(6),
    archivedByUserId: "user-org-admin",
    createdAt: monthsAgo(48),
    updatedAt: monthsAgo(6),
  },
];

// ---------- Company Offices ----------------------------------------------

export const seedCompanyOffices: CompanyOffice[] = [
  {
    id: COMPANY_OFFICE_APEX_HQ_ID,
    companyId: COMPANY_APEX_ID,
    name: "Apex HQ",
    address: "1200 1st Ave, Seattle, WA 98101",
    status: "active",
    createdAt: monthsAgo(36),
    updatedAt: monthsAgo(36),
  },
  {
    id: COMPANY_OFFICE_STONE_STEEL_TACOMA_ID,
    companyId: COMPANY_STONE_STEEL_ID,
    name: "Stone Steel Tacoma",
    address: "455 Industrial Way, Tacoma, WA 98421",
    status: "active",
    createdAt: monthsAgo(30),
    updatedAt: monthsAgo(30),
  },
  {
    id: COMPANY_OFFICE_NW_CRANES_PORTLAND_ID,
    companyId: COMPANY_NW_CRANES_ID,
    name: "NW Cranes Portland",
    address: "8800 NE Marine Dr, Portland, OR 97211",
    status: "active",
    createdAt: monthsAgo(24),
    updatedAt: monthsAgo(24),
  },
  {
    id: COMPANY_OFFICE_WESTERN_BUILD_HQ_ID,
    companyId: COMPANY_WESTERN_BUILD_ID,
    name: "Western Build HQ",
    address: "1500 Riverside Pkwy, Boise, ID 83706",
    status: "active",
    createdAt: monthsAgo(48),
    updatedAt: monthsAgo(48),
  },
];

// ---------- Company Domains ----------------------------------------------

export const seedCompanyDomains: CompanyDomain[] = [
  {
    id: "company-domain-apex",
    companyId: COMPANY_APEX_ID,
    domain: "apexconstruction.com",
    createdAt: monthsAgo(36),
  },
  {
    id: "company-domain-stone-steel",
    companyId: COMPANY_STONE_STEEL_ID,
    domain: "stonesteel.com",
    createdAt: monthsAgo(30),
  },
  {
    id: "company-domain-nw-cranes",
    companyId: COMPANY_NW_CRANES_ID,
    domain: "nwcranes.com",
    createdAt: monthsAgo(24),
  },
  {
    id: "company-domain-western-build",
    companyId: COMPANY_WESTERN_BUILD_ID,
    domain: "westernbuild.com",
    createdAt: monthsAgo(48),
  },
];

// ---------- Non-staff demo Contacts --------------------------------------

export const seedCrmContacts: Contact[] = [
  {
    id: CONTACT_MARIA_ID,
    organizationId: ORG_ID,
    firstName: "Maria",
    lastName: "Rodriguez",
    email: "maria@apexconstruction.com",
    phone: "+1 (206) 555-0110",
    contactTypeIds: [CONTACT_TYPE_CLIENT_ID, CONTACT_TYPE_GENERAL_CONTRACTOR_ID],
    status: "active",
    createdAt: monthsAgo(36),
    updatedAt: monthsAgo(6),
  },
  {
    id: CONTACT_TOM_ID,
    organizationId: ORG_ID,
    firstName: "Tom",
    lastName: "Chen",
    email: "tom.chen@stonesteel.com",
    phone: "+1 (253) 555-0210",
    contactTypeIds: [CONTACT_TYPE_STEEL_MANUFACTURER_ID, CONTACT_TYPE_SUPPLIER_ID],
    status: "active",
    createdAt: monthsAgo(14),
    updatedAt: monthsAgo(14),
  },
  {
    id: CONTACT_JAMIE_ID,
    organizationId: ORG_ID,
    firstName: "Jamie",
    lastName: "Patel",
    email: "jamie.patel@apexconstruction.com",
    phone: "+1 (206) 555-0111",
    contactTypeIds: [CONTACT_TYPE_CLIENT_ID, CONTACT_TYPE_GENERAL_CONTRACTOR_ID],
    status: "active",
    createdAt: monthsAgo(2),
    updatedAt: monthsAgo(2),
  },
];

// ---------- Demo Relationships -------------------------------------------
//
// 4 rows total. Maria's history is the AC-31 anchor:
//   1. Maria @ Western Build Co  — PAST   (started 36mo ago, ended 6mo ago)
//   2. Maria @ Apex Construction — CURRENT (started 6mo ago)
//   3. Tom   @ Stone Steel       — CURRENT (started 14mo ago)
//   4. Jamie @ Apex Construction — CURRENT (started 2mo ago)

export const seedContactCompanyRelationships: ContactCompanyRelationship[] = [
  {
    id: "ccrel-maria-western-past",
    contactId: CONTACT_MARIA_ID,
    companyId: COMPANY_WESTERN_BUILD_ID,
    companyOfficeId: COMPANY_OFFICE_WESTERN_BUILD_HQ_ID,
    roleAtCompany: "Estimator",
    startedAt: monthsAgo(36),
    endedAt: monthsAgo(6),
    createdAt: monthsAgo(36),
  },
  {
    id: "ccrel-maria-apex-current",
    contactId: CONTACT_MARIA_ID,
    companyId: COMPANY_APEX_ID,
    companyOfficeId: COMPANY_OFFICE_APEX_HQ_ID,
    roleAtCompany: "Senior Estimator",
    startedAt: monthsAgo(6),
    createdAt: monthsAgo(6),
  },
  {
    id: "ccrel-tom-stonesteel-current",
    contactId: CONTACT_TOM_ID,
    companyId: COMPANY_STONE_STEEL_ID,
    companyOfficeId: COMPANY_OFFICE_STONE_STEEL_TACOMA_ID,
    roleAtCompany: "Account Manager",
    startedAt: monthsAgo(14),
    createdAt: monthsAgo(14),
  },
  {
    id: "ccrel-jamie-apex-current",
    contactId: CONTACT_JAMIE_ID,
    companyId: COMPANY_APEX_ID,
    companyOfficeId: COMPANY_OFFICE_APEX_HQ_ID,
    roleAtCompany: "Project Coordinator",
    startedAt: monthsAgo(2),
    createdAt: monthsAgo(2),
  },
];

// ---------- Demo CRM Notes (1-2 per entity) ------------------------------
// Polymorphic — keyed by (entityType, entityId). Authored by Jeff.

export const seedCrmNotes: CrmNote[] = [
  // Apex Construction
  {
    id: "crm-note-001",
    entityType: "company",
    entityId: COMPANY_APEX_ID,
    authorUserId: "user-org-admin",
    body: "Long-standing GC partner. Maria runs all bids out of HQ.",
    createdAt: monthsAgo(5),
  },
  // Stone Steel
  {
    id: "crm-note-002",
    entityType: "company",
    entityId: COMPANY_STONE_STEEL_ID,
    authorUserId: "user-org-admin",
    body: "Preferred steel supplier — Tom is our primary point of contact.",
    createdAt: monthsAgo(10),
  },
  // NW Cranes
  {
    id: "crm-note-003",
    entityType: "company",
    entityId: COMPANY_NW_CRANES_ID,
    authorUserId: "user-org-admin",
    body: "Crane rental partner for Portland-area projects.",
    createdAt: monthsAgo(15),
  },
  // Apex HQ office
  {
    id: "crm-note-004",
    entityType: "company_office",
    entityId: COMPANY_OFFICE_APEX_HQ_ID,
    authorUserId: "user-org-admin",
    body: "Main coordination office — all Apex bid emails route here.",
    createdAt: monthsAgo(4),
  },
  // Maria
  {
    id: "crm-note-005",
    entityType: "contact",
    entityId: CONTACT_MARIA_ID,
    authorUserId: "user-org-admin",
    body: "Moved from Western Build Co (now archived) to Apex 6 months ago.",
    createdAt: monthsAgo(6),
  },
  // Tom
  {
    id: "crm-note-006",
    entityType: "contact",
    entityId: CONTACT_TOM_ID,
    authorUserId: "user-org-admin",
    body: "Best response time on RFQs of any steel rep we work with.",
    createdAt: monthsAgo(8),
  },
];
