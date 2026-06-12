// lib/api/mock/stores/officeStore.ts
//
// Office store. Slice 2 refactors `Office.type` (string union) → `typeId`
// + denormalized `typeName`. Slice 1 onboarding still creates offices
// through `add()` without passing a typeId — the default below links new
// offices to the seeded "Main Office" type so the wizard happy path keeps
// working unchanged.
//
// Optional demo archived office ("Legacy Calgary Site") is seeded so the
// Show-archived toggle on S2 has a row to demo without a manual archive
// step. Plan §2.3 "Optional demo fixtures" — implementor judgment, yes.

import type { Office } from "@/lib/api/types";
import {
  MAIN_OFFICE_TYPE_ID,
  MAIN_OFFICE_TYPE_NAME,
} from "@/lib/api/mock/fixtures/officeTypeFixtures";

// Demo seed:
//   - `office-001` — primary active "Main Office" so post-onboarding
//     surfaces (Staff, Bids, Settings → Offices) have content on first
//     sign-in without the wizard running.
//   - `office-demo-archived` — archived "Site Office" so the
//     Show-archived toggle and Restore flow have a row to demo without
//     manually archiving anything first.
//
// Both org ids match the seeded `org-001` (see orgFixtures.ts).
const DEMO_ACTIVE_TS = "2026-04-15T00:00:00.000Z";
const DEMO_ARCHIVED_TS = "2026-04-20T00:00:00.000Z";
function seedDemoOffices(): Office[] {
  return [
    {
      id: "office-001",
      organizationId: "org-001",
      name: "Main Office",
      address: "100 Main St, Calgary AB",
      typeId: MAIN_OFFICE_TYPE_ID,
      typeName: MAIN_OFFICE_TYPE_NAME,
      status: "active",
      createdAt: DEMO_ACTIVE_TS,
      updatedAt: DEMO_ACTIVE_TS,
    },
    {
      id: "office-demo-archived",
      organizationId: "org-001",
      name: "Legacy Calgary Site",
      address: "100 Old Yard Rd, Calgary AB",
      typeId: "office-type-site",
      typeName: "Site Office",
      status: "archived",
      createdAt: DEMO_ARCHIVED_TS,
      updatedAt: DEMO_ARCHIVED_TS,
    },
  ];
}

let offices: Office[] = seedDemoOffices();

// Start the sequence after the seeded `office-001` so newly created
// offices via the wizard / Settings → Offices land at `office-002`+.
let nextOfficeSeq = 2;

function makeOfficeId(): string {
  const id = `office-${String(nextOfficeSeq).padStart(3, "0")}`;
  nextOfficeSeq += 1;
  return id;
}

export interface AddOfficeInput {
  organizationId: string;
  name: string;
  address: string;
  /** Defaults to the seeded "Main Office" type if omitted. Slice 1's
   * onboarding wizard relies on this default (it never passes a type). */
  typeId?: string;
  /** Optional — denormalized; when omitted, the handler should look it
   * up from the type registry and pass it explicitly. */
  typeName?: string;
  phone?: string;
  email?: string;
}

export type UpdateOfficePatch = Partial<
  Pick<Office, "name" | "address" | "typeId" | "typeName" | "phone" | "email">
>;

export const officeStore = {
  list(): Office[] {
    return offices;
  },
  getAll(): Office[] {
    // Alias of list() for naming parity with officeTypeStore.getAll().
    return offices;
  },
  getById(id: string): Office | undefined {
    return offices.find((o) => o.id === id);
  },
  add(input: AddOfficeInput): Office {
    const now = new Date().toISOString();
    const office: Office = {
      id: makeOfficeId(),
      organizationId: input.organizationId,
      name: input.name,
      address: input.address,
      typeId: input.typeId ?? MAIN_OFFICE_TYPE_ID,
      typeName: input.typeName ?? MAIN_OFFICE_TYPE_NAME,
      phone: input.phone,
      email: input.email,
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    offices = [...offices, office];
    return office;
  },
  update(id: string, patch: UpdateOfficePatch): Office | undefined {
    const idx = offices.findIndex((o) => o.id === id);
    if (idx === -1) return undefined;
    const next: Office = {
      ...offices[idx],
      ...patch,
      id: offices[idx].id,
      organizationId: offices[idx].organizationId,
      updatedAt: new Date().toISOString(),
    };
    offices = [...offices.slice(0, idx), next, ...offices.slice(idx + 1)];
    return next;
  },
  setStatus(
    id: string,
    status: "active" | "archived",
  ): Office | undefined {
    const idx = offices.findIndex((o) => o.id === id);
    if (idx === -1) return undefined;
    const next: Office = {
      ...offices[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    offices = [...offices.slice(0, idx), next, ...offices.slice(idx + 1)];
    return next;
  },
  /** Used by the S3 picklist UI's "Used by N office(s)" chip and the
   * M6 archive modal copy. `activeOnly` defaults to false because the
   * S3 chip wants the total count regardless of archive state. */
  countByTypeId(
    typeId: string,
    options?: { activeOnly?: boolean },
  ): number {
    const activeOnly = options?.activeOnly ?? false;
    return offices.filter(
      (o) =>
        o.typeId === typeId && (!activeOnly || o.status === "active"),
    ).length;
  },
  /** Internal — bulk-rename the denormalized typeName for every office
   * linked to a given typeId. Called by the `renameOfficeType` handler
   * to enforce the rename-reflects-everywhere doctrine (R2). Single
   * propagation point. */
  __renameTypeAcrossOffices(typeId: string, newTypeName: string): void {
    const now = new Date().toISOString();
    offices = offices.map((o) =>
      o.typeId === typeId
        ? { ...o, typeName: newTypeName, updatedAt: now }
        : o,
    );
  },
  __reset(): void {
    offices = seedDemoOffices();
    nextOfficeSeq = 1;
  },
};
