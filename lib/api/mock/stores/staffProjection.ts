// lib/api/mock/stores/staffProjection.ts
//
// Slice 7 / Phase 1 — internal projection helper that joins a `Contact`
// (carrying `contact-type-staff`) with its 1:1 `StaffProfile` to produce
// the `StaffContact` shape every Slice 3 consumer expects.
//
// Lives next to the stores (not in a hook) because the mock handlers
// (`listStaff`, `getStaff`) project synchronously without involving
// TanStack Query.
//
// External shape MUST be byte-equivalent to the Slice 3 `StaffContact`
// interface so all `/staff/*` surfaces + Slice 4 invitation flow +
// Slice 5 permission matrix surfaces continue to work unchanged.

import type { Contact, StaffContact, StaffProfile } from "@/lib/api/types";
import { CONTACT_TYPE_STAFF_ID } from "@/lib/api/mock/fixtures/contactTypeFixtures";
import { contactStore } from "@/lib/api/mock/stores/contactStore";
import { staffProfileStore } from "@/lib/api/mock/stores/staffProfileStore";

/** True if the Contact has the seeded "Staff" contact type. */
export function isStaffContact(contact: Contact): boolean {
  return contact.contactTypeIds.includes(CONTACT_TYPE_STAFF_ID);
}

/** Project (Contact, StaffProfile) → StaffContact. Returns null when
 *  the Contact lacks the Staff type OR the StaffProfile is missing
 *  (shouldn't happen in normal flow — every staff Contact has a profile,
 *  per R6 — but defensively return null so callers can filter). */
export function projectStaffContact(
  contact: Contact,
  profile: StaffProfile | undefined,
): StaffContact | null {
  if (!isStaffContact(contact)) return null;
  if (!profile) return null;
  // Slice 3 surfaces use a 3-state StaffStatus (`active | inactive |
  // archived`). The post-migration Contact has a 2-state status; we
  // preserve `inactive` via a transient flag stored on... wait, the
  // Contact has no "inactive" semantic. In Slice 3, "inactive" was a
  // soft state distinct from archived. Post-migration, we treat the
  // status field as the 3-state union (Contact.status carries the
  // string; the store accepts only "active" | "archived" for typing,
  // but we cast through `unknown` here for projection only). Slice 7
  // doesn't expose an "Inactive" UI flow on /crm/contacts yet, so the
  // Slice 3 `setStaffInactive` path now stores `'inactive'` on the
  // Contact via a separate handler call (handlers.ts).
  return {
    id: contact.id,
    organizationId: contact.organizationId,
    firstName: contact.firstName,
    lastName: contact.lastName,
    email: contact.email,
    phone: contact.phone,
    officeId: profile.officeId,
    roleId: profile.roleId,
    roleName: profile.roleName,
    // 3-state StaffStatus projection — Contact.status holds the value.
    status: contact.status as StaffContact["status"],
    profilePictureUrl: profile.profilePictureUrl,
    linkedUserId: profile.linkedUserId,
    userAccountState: profile.userAccountState,
    archivedAt: contact.archivedAt,
    archivedByUserId: contact.archivedByUserId,
    createdAt: contact.createdAt,
    updatedAt:
      contact.updatedAt > profile.updatedAt ? contact.updatedAt : profile.updatedAt,
  };
}

/** List all staff (Contact + StaffProfile projections). Mirrors the
 *  Slice 3 `staffStore.getAll(options)` external shape. */
export function listStaffProjections(options?: {
  includeArchived?: boolean;
}): StaffContact[] {
  const includeArchived = options?.includeArchived ?? true;
  const staffContacts = contactStore.getAll({
    includeArchived: true,
    contactTypeId: CONTACT_TYPE_STAFF_ID,
  });
  const result: StaffContact[] = [];
  for (const contact of staffContacts) {
    const profile = staffProfileStore.getById(contact.id);
    const projected = projectStaffContact(contact, profile);
    if (projected) {
      if (includeArchived || projected.status !== "archived") {
        result.push(projected);
      }
    }
  }
  return result;
}

export function getStaffProjection(id: string): StaffContact | undefined {
  const contact = contactStore.getById(id);
  if (!contact) return undefined;
  const profile = staffProfileStore.getById(id);
  const projected = projectStaffContact(contact, profile);
  return projected ?? undefined;
}

/** Find the StaffContact projection for a given linked user id, or
 *  undefined if no staff is linked. Equivalent to Slice 3's
 *  `staffStore.getAll().find(s => s.linkedUserId === userId)`. */
export function findStaffByLinkedUserId(
  userId: string,
): StaffContact | undefined {
  const profile = staffProfileStore.getByLinkedUserId(userId);
  if (!profile) return undefined;
  return getStaffProjection(profile.id);
}
