// lib/api/mock/fixtures/contactTypeFixtures.ts
//
// Slice 7 / Phase 0 — 12 seeded ContactType records per PRD §10.2 / §7.1.
//
// All `status: 'active'`, `isSeeded: true`, scoped to `organizationId: 'org-001'`.
// Stable slug ids (`contact-type-staff`, etc.) so other fixtures and the
// Slice 3 hook projection can reference them at fixture-creation time
// without name lookup.
//
// CONTACT_TYPE_STAFF_ID is exported as a top-level constant because two
// downstream sites import it:
//   1. `useStaff*` projection filter (`useStaff` lists Contacts whose
//      `contactTypeIds.includes(CONTACT_TYPE_STAFF_ID)`).
//   2. M1 Add contact dialog hides the Staff type from the picker
//      (staff are created via /staff, not /crm/contacts).
//
// Per PRD §10 Q9 / Slice 2 parity: `isSeeded` is provenance only, NOT
// write-protection — orgs may rename or archive seeded types freely
// (subject to the last-active-type guard).

import type { ContactType } from "@/lib/api/types";

const ORG_ID = "org-001";
const SEED_TS = "2026-05-29T00:00:00.000Z";

// Stable id constants — exported for cross-fixture references.
export const CONTACT_TYPE_STAFF_ID = "contact-type-staff";
export const CONTACT_TYPE_CLIENT_ID = "contact-type-client-contact";
export const CONTACT_TYPE_GENERAL_CONTRACTOR_ID =
  "contact-type-general-contractor-contact";
export const CONTACT_TYPE_PROJECT_OWNER_INVESTOR_ID =
  "contact-type-project-owner-investor-contact";
export const CONTACT_TYPE_STEEL_MANUFACTURER_ID =
  "contact-type-steel-manufacturer-contact";
export const CONTACT_TYPE_SUBCONTRACTOR_ID =
  "contact-type-subcontractor-contact";
export const CONTACT_TYPE_SUPPLIER_ID = "contact-type-supplier-contact";
export const CONTACT_TYPE_CONSULTANT_ID = "contact-type-consultant-contact";
export const CONTACT_TYPE_TRANSPORTER_ID = "contact-type-transporter-contact";
export const CONTACT_TYPE_EQUIPMENT_CRANE_ID =
  "contact-type-equipment-crane-rental-provider-contact";
export const CONTACT_TYPE_IRONWORKER_ID = "contact-type-ironworker";
export const CONTACT_TYPE_OTHER_ID = "contact-type-other";

function seed(id: string, name: string): ContactType {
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

export const seedContactTypes: ContactType[] = [
  seed(CONTACT_TYPE_STAFF_ID, "Staff"),
  seed(CONTACT_TYPE_CLIENT_ID, "Client Contact"),
  seed(CONTACT_TYPE_GENERAL_CONTRACTOR_ID, "General Contractor Contact"),
  seed(
    CONTACT_TYPE_PROJECT_OWNER_INVESTOR_ID,
    "Project Owner / Investor Contact",
  ),
  seed(CONTACT_TYPE_STEEL_MANUFACTURER_ID, "Steel Manufacturer Contact"),
  seed(CONTACT_TYPE_SUBCONTRACTOR_ID, "Subcontractor Contact"),
  seed(CONTACT_TYPE_SUPPLIER_ID, "Supplier Contact"),
  seed(CONTACT_TYPE_CONSULTANT_ID, "Consultant Contact"),
  seed(CONTACT_TYPE_TRANSPORTER_ID, "Transporter Contact"),
  seed(
    CONTACT_TYPE_EQUIPMENT_CRANE_ID,
    "Equipment / Crane / Rental Provider Contact",
  ),
  seed(CONTACT_TYPE_IRONWORKER_ID, "Ironworker"),
  seed(CONTACT_TYPE_OTHER_ID, "Other"),
];

export function seedContactTypeNameById(id: string): string {
  const match = seedContactTypes.find((t) => t.id === id);
  return match ? match.name : "";
}
