// lib/api/mock/stores/contactStore.ts
//
// Slice 7 / Phase 0 — Base Contact entity store.
//
// Holds BOTH staff Contacts (the 7 migrated Slice 3 records) and
// non-staff CRM Contacts (Maria / Tom / Jamie demo + any user-added).
// The Slice 3 `useStaff*` hooks PROJECT staff records from this store
// by filtering `contactTypeIds.includes(CONTACT_TYPE_STAFF_ID)` and
// joining each row with the matching `staffProfileStore.getById(...)`.
//
// Discriminator: a Contact is "staff" iff its `contactTypeIds` contains
// `CONTACT_TYPE_STAFF_ID` AND a corresponding `StaffProfile` exists.
// Both conditions must hold for projection to succeed.

import type { Contact, ContactStatus } from "@/lib/api/types";
import { seedStaffContactRecords } from "@/lib/api/mock/fixtures/staffMigrationFixtures";
import { seedCrmContacts } from "@/lib/api/mock/fixtures/crmDemoFixtures";

function initialSeed(): Contact[] {
  // Migrated staff first (preserves the Slice 3 ordering), then non-staff.
  return [...seedStaffContactRecords, ...seedCrmContacts].map((c) => ({
    ...c,
  }));
}

let contacts: Contact[] = initialSeed();
let nextUserAddedSeq = 1;

function makeContactId(): string {
  const id = `contact-u-${String(nextUserAddedSeq).padStart(3, "0")}`;
  nextUserAddedSeq += 1;
  return id;
}

const ORG_ID = "org-001";

export interface ListContactsOptions {
  includeArchived?: boolean;
  /** Filter to a single contact type. */
  contactTypeId?: string;
}

export interface AddContactInput {
  /** Optional — caller may supply a stable id (used by tests / handler
   *  paths that mint the id externally, e.g. atomic staff creation). */
  id?: string;
  organizationId?: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  contactTypeIds: string[];
}

export type UpdateContactPatch = Partial<
  Pick<
    Contact,
    "firstName" | "lastName" | "email" | "phone" | "contactTypeIds"
  >
>;

export const contactStore = {
  getAll(options?: ListContactsOptions): Contact[] {
    const includeArchived = options?.includeArchived ?? true;
    let rows = contacts;
    if (!includeArchived) {
      rows = rows.filter((c) => c.status !== "archived");
    }
    if (options?.contactTypeId) {
      rows = rows.filter((c) =>
        c.contactTypeIds.includes(options.contactTypeId as string),
      );
    }
    return rows;
  },
  getById(id: string): Contact | undefined {
    return contacts.find((c) => c.id === id);
  },
  add(input: AddContactInput): Contact {
    const now = new Date().toISOString();
    const contact: Contact = {
      id: input.id ?? makeContactId(),
      organizationId: input.organizationId ?? ORG_ID,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      email: input.email?.trim() || undefined,
      phone: input.phone?.trim() || undefined,
      contactTypeIds: [...input.contactTypeIds],
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    contacts = [...contacts, contact];
    return contact;
  },
  update(id: string, patch: UpdateContactPatch): Contact | undefined {
    const idx = contacts.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;
    const next: Contact = {
      ...contacts[idx],
      ...patch,
      id: contacts[idx].id,
      organizationId: contacts[idx].organizationId,
      updatedAt: new Date().toISOString(),
    };
    contacts = [...contacts.slice(0, idx), next, ...contacts.slice(idx + 1)];
    return next;
  },
  setStatus(id: string, status: ContactStatus): Contact | undefined {
    const idx = contacts.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const prev = contacts[idx];
    const next: Contact = {
      ...prev,
      status,
      updatedAt: now,
      ...(status === "archived"
        ? { archivedAt: now }
        : prev.status === "archived"
          ? { archivedAt: undefined, archivedByUserId: undefined }
          : {}),
    };
    contacts = [...contacts.slice(0, idx), next, ...contacts.slice(idx + 1)];
    return next;
  },
  /** Sets archivedAt + archivedByUserId together (M7 path). */
  archive(id: string, actorUserId: string): Contact | undefined {
    const idx = contacts.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const next: Contact = {
      ...contacts[idx],
      status: "archived",
      archivedAt: now,
      archivedByUserId: actorUserId,
      updatedAt: now,
    };
    contacts = [...contacts.slice(0, idx), next, ...contacts.slice(idx + 1)];
    return next;
  },
  countActiveUsingType(typeId: string): number {
    return contacts.filter(
      (c) => c.status === "active" && c.contactTypeIds.includes(typeId),
    ).length;
  },
  __reset(): void {
    contacts = initialSeed();
    nextUserAddedSeq = 1;
  },
};
