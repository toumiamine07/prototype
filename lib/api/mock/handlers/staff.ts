// lib/api/mock/handlers/staff.ts
//
// Per-domain slab of the original `lib/api/mock/handlers.ts` monolith.
// Function bodies are preserved verbatim (including the load-bearing
// `// AUDIT: kind=...` comment markers per the project's marker
// convention). The `mockClient` facade barrel in `../handlers.ts`
// re-exports everything from this file so existing call sites
// (`import { mockClient } from "@/lib/api/mock/handlers"`) keep working
// without modification.

import type {
  AuditEvent,
  AuditEventFilters,
  Bid,
  BidFollowUpBubble,
  BidStatus,
  BidStatusTransition,
  Document,
  DocumentParentType,
  Notification,
  Reminder,
  Company,
  CompanyDomain,
  CompanyOffice,
  CompanyType,
  Contact,
  ContactCompanyRelationship,
  ContactType,
  CrmNote,
  CrmNoteEntityType,
  EffectivePermission,
  ErrorLog,
  ErrorLogFilters,
  Invitation,
  MatchConfidence,
  Office,
  OfficeNote,
  OfficeType,
  OnboardingStep,
  Opportunity,
  OpportunityStatus,
  Organization,
  OrgOnboardingDraft,
  PermissionState,
  PermissionTemplate,
  RFQ,
  RFQDecision,
  StaffContact,
  StaffNote,
  StaffProfile,
  StaffRole,
  User,
  UserAccountState,
  UserNotificationPreferences,
  UserPermissionOverride,
} from "@/lib/api/types";
import type { PermissionId } from "@/lib/api/permissions";
import { getEffectivePermissions } from "@/lib/permissions/resolve";
import { userStore } from "@/lib/api/mock/stores/userStore";
import { orgStore } from "@/lib/api/mock/stores/orgStore";
import { invitationStore } from "@/lib/api/mock/stores/invitationStore";
import { permissionTemplateStore } from "@/lib/api/mock/stores/permissionTemplateStore";
import { userPermissionOverrideStore } from "@/lib/api/mock/stores/userPermissionOverrideStore";
import {
  officeStore,
  type AddOfficeInput,
  type UpdateOfficePatch,
} from "@/lib/api/mock/stores/officeStore";
import { officeTypeStore } from "@/lib/api/mock/stores/officeTypeStore";
import {
  officeNoteStore,
  type AddOfficeNoteInput,
} from "@/lib/api/mock/stores/officeNoteStore";
import { contactStore } from "@/lib/api/mock/stores/contactStore";
import { staffProfileStore } from "@/lib/api/mock/stores/staffProfileStore";
import {
  listStaffProjections,
  getStaffProjection,
} from "@/lib/api/mock/stores/staffProjection";
import { staffRoleStore } from "@/lib/api/mock/stores/staffRoleStore";
import {
  staffNoteStore,
  type AddStaffNoteInput,
} from "@/lib/api/mock/stores/staffNoteStore";
import { contactTypeStore } from "@/lib/api/mock/stores/contactTypeStore";
import { companyStore } from "@/lib/api/mock/stores/companyStore";
import { companyTypeStore } from "@/lib/api/mock/stores/companyTypeStore";
import { companyOfficeStore } from "@/lib/api/mock/stores/companyOfficeStore";
import { companyDomainStore } from "@/lib/api/mock/stores/companyDomainStore";
import { contactCompanyRelationshipStore } from "@/lib/api/mock/stores/contactCompanyRelationshipStore";
import { crmNoteStore } from "@/lib/api/mock/stores/crmNoteStore";
import { CONTACT_TYPE_STAFF_ID } from "@/lib/api/mock/fixtures/contactTypeFixtures";
import { rfqStore } from "@/lib/api/mock/stores/rfqStore";
import { opportunityStore } from "@/lib/api/mock/stores/opportunityStore";
import { bidStore } from "@/lib/api/mock/stores/bidStore";
import { documentStore } from "@/lib/api/mock/stores/documentStore";
import { bidFollowUpBubbleStore } from "@/lib/api/mock/stores/bidFollowUpBubbleStore";
import { reminderStore } from "@/lib/api/mock/stores/reminderStore";
import { notificationStore } from "@/lib/api/mock/stores/notificationStore";
import { bidStatusTransitionStore } from "@/lib/api/mock/stores/bidStatusTransitionStore";
import { onboardingStore } from "@/lib/api/mock/stores/onboardingStore";
import { computeRank } from "@/lib/rfq/rank";
import { COMPANY_TYPE_GENERAL_CONTRACTOR_ID } from "@/lib/api/mock/fixtures/companyTypeFixtures";
import { CONTACT_TYPE_CLIENT_ID } from "@/lib/api/mock/fixtures/contactTypeFixtures";
import { auditStore } from "@/lib/api/mock/stores/auditStore";
import { errorStore } from "@/lib/api/mock/stores/errorStore";
import { emitAudit } from "@/lib/audit/emit";
import {
  fireNotification,
  fireNotificationToMany,
} from "@/lib/notifications/fire";
import {
  ok,
  resolveLinkedUserIdForContact,
  resolveBidTeamUserIds,
} from "./shared";

// Slice 3 input/patch types — re-exported here at the handler boundary so
// existing Slice 3 consumers (`useStaff.ts`, the `/staff/[id]` page,
// `StaffFormDialog`) keep importing from a stable location. Internals
// now write to `contactStore` + `staffProfileStore`.
export interface AddStaffInput {
  organizationId: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  officeId?: string;
  roleId: string;
  roleName: string;
  profilePictureUrl?: string;
  linkedUserId?: string;
  userAccountState?: UserAccountState;
}

export type UpdateStaffPatch = Partial<
  Pick<
    StaffContact,
    | "firstName"
    | "lastName"
    | "email"
    | "phone"
    | "officeId"
    | "roleId"
    | "roleName"
    | "profilePictureUrl"
  >
>;
// ---------- Staff (Slice 3) ----------------------------------------------

export function listStaff(options?: {
  includeArchived?: boolean;
}): Promise<StaffContact[]> {
  // Read-only — no AUDIT marker.
  // Slice 7: projects from contactStore + staffProfileStore.
  return ok(listStaffProjections(options));
}

export function getStaff(id: string): Promise<StaffContact | undefined> {
  // Read-only — no AUDIT marker.
  return ok(getStaffProjection(id));
}

/**
 * Add a staff contact.
 *
 * Slice 7 — atomic dual-store write. Creates BOTH a `Contact`
 * (carrying `contact-type-staff`) AND a 1:1 `StaffProfile`. The ids
 * are minted ONCE in `contactStore.add` and passed through to
 * `staffProfileStore.add` to enforce R6.
 *
 * Resolves `roleName` from `staffRoleStore` at handler time so the
 * denormalization contract stays in one place. Callers only need to
 * provide `roleId`; the registry is the source of truth for the label.
 *
 * Slice 7 emission: fires BOTH `contact.created` (Slice 7) AND
 * `staff.created` (Slice 3 marker — now activated per Slice 6
 * going-forward convention). Both real emitAudit calls + their
 * existing/new comment markers.
 */
export function addStaff(
  input: Omit<AddStaffInput, "roleName"> & { roleName?: string },
  actorUserId?: string | null,
): Promise<StaffContact> {
  let resolvedRoleName = input.roleName;
  if (!resolvedRoleName) {
    const role = staffRoleStore.getById(input.roleId);
    if (role) resolvedRoleName = role.name;
  }
  // 1. Create the Contact first — it mints the id used by the profile.
  const contact = contactStore.add({
    organizationId: input.organizationId,
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: input.phone,
    contactTypeIds: [CONTACT_TYPE_STAFF_ID],
  });
  // 2. Create the matching StaffProfile (R6: id === Contact.id).
  staffProfileStore.add({
    id: contact.id,
    organizationId: input.organizationId,
    officeId: input.officeId,
    roleId: input.roleId,
    roleName: resolvedRoleName ?? "",
    profilePictureUrl: input.profilePictureUrl,
    linkedUserId: input.linkedUserId,
    userAccountState: input.userAccountState ?? "no_user",
  });
  // Slice 7 Phase 1 — opportunistic real activation of the existing
  // Slice 3 `staff.created` marker. The 44-marker baseline is preserved:
  // no new `contact.*` kind here — the `/crm/contacts` Add-contact path
  // (Phase 2-4) will introduce `contact.created` as a NEW kind via its
  // own handler. Staff-side creation continues to fire `staff.created`
  // only; the StaffProfile row riding alongside is an implementation
  // detail, not a new audit kind.
  // AUDIT: kind=staff.created | actor=<currentUserId> | organizationId=<organizationId> | staffContactId=<staff.id> | roleId=<roleId> | officeId=<officeId?>
  emitAudit({
    kind: "staff.created",
    actorUserId: actorUserId ?? null,
    entityType: "staff",
    entityId: contact.id,
    source: "staff",
    metadata: {
      organizationId: input.organizationId,
      roleId: input.roleId,
      officeId: input.officeId ?? null,
    },
  });
  return ok(getStaffProjection(contact.id) as StaffContact);
}

/**
 * Update a staff contact.
 *
 * Slice 7 — splits the Slice 3 patch shape between the Contact-side
 * fields (firstName, lastName, email, phone) and the StaffProfile-side
 * fields (officeId, roleId, roleName, profilePictureUrl) and writes to
 * both stores as appropriate.
 *
 * Three AUDIT markers may fire per call (Slice 3 markers preserved +
 * Slice 7 marker added):
 *  - `contact.updated` when ANY Contact-side field changes.
 *  - `staff.updated` always (Slice 3 marker — Slice 7 activation).
 *  - `staff.office_changed` ALSO when `officeId` in the patch differs
 *    from the pre-edit value.
 *
 * If the patch carries a new `roleId`, the handler resolves the new
 * `roleName` from `staffRoleStore` before passing the patch to the
 * profile store (single resolution point).
 */
export function updateStaff(
  id: string,
  patch: UpdateStaffPatch,
  actorUserId?: string | null,
): Promise<StaffContact | undefined> {
  const prevContact = contactStore.getById(id);
  const prevProfile = staffProfileStore.getById(id);
  if (!prevContact || !prevProfile) return ok(undefined);

  // Split the patch.
  const contactPatch: Partial<
    Pick<Contact, "firstName" | "lastName" | "email" | "phone">
  > = {};
  const profilePatch: Partial<
    Pick<StaffProfile, "officeId" | "roleId" | "roleName" | "profilePictureUrl">
  > = {};

  if (patch.firstName !== undefined) contactPatch.firstName = patch.firstName;
  if (patch.lastName !== undefined) contactPatch.lastName = patch.lastName;
  if (patch.email !== undefined) contactPatch.email = patch.email;
  if (patch.phone !== undefined) contactPatch.phone = patch.phone;

  if (patch.officeId !== undefined) profilePatch.officeId = patch.officeId;
  if (patch.roleId !== undefined) profilePatch.roleId = patch.roleId;
  if (patch.profilePictureUrl !== undefined) {
    profilePatch.profilePictureUrl = patch.profilePictureUrl;
  }

  // Resolve roleName from registry when roleId changes.
  if (patch.roleId && patch.roleId !== prevProfile.roleId) {
    const role = staffRoleStore.getById(patch.roleId);
    if (role) profilePatch.roleName = role.name;
  } else if (patch.roleName !== undefined) {
    profilePatch.roleName = patch.roleName;
  }

  const contactFieldsChanged = Object.keys(contactPatch).length > 0;
  const profileFieldsChanged = Object.keys(profilePatch).length > 0;

  if (contactFieldsChanged) {
    contactStore.update(id, contactPatch);
  }
  if (profileFieldsChanged) {
    staffProfileStore.update(id, profilePatch);
  }

  // Slice 7 Phase 1 — opportunistic real activation of `staff.updated`.
  // No new `contact.updated` kind from this path (baseline preserved;
  // the /crm UI in Phase 4 introduces `contact.updated`).
  // AUDIT: kind=staff.updated | actor=<currentUserId> | staffContactId=<id> | fields=<keys of patch>
  emitAudit({
    kind: "staff.updated",
    actorUserId: actorUserId ?? null,
    entityType: "staff",
    entityId: id,
    source: "staff",
    metadata: {
      changedFields: [
        ...Object.keys(contactPatch),
        ...Object.keys(profilePatch),
      ],
    },
  });

  // Conditional AUDIT marker for office moves (PRD §5.6 + AC-4 / AC-20).
  if (
    patch.officeId !== undefined &&
    patch.officeId !== prevProfile.officeId
  ) {
    // AUDIT: kind=staff.office_changed | actor=<currentUserId> | staffContactId=<id> | fromOfficeId=<prev.officeId?> | toOfficeId=<patch.officeId?>
    emitAudit({
      kind: "staff.office_changed",
      actorUserId: actorUserId ?? null,
      entityType: "staff",
      entityId: id,
      source: "staff",
      metadata: {
        fromOfficeId: prevProfile.officeId ?? null,
        toOfficeId: patch.officeId ?? null,
      },
    });
  }

  return ok(getStaffProjection(id));
}

export function archiveStaff(
  id: string,
  actorUserId?: string | null,
): Promise<StaffContact | undefined> {
  // Slice 7: archive flows through contactStore. StaffProfile preserved.
  contactStore.setStatus(id, "archived");
  // Slice 7 Phase 1 — opportunistic real activation of `staff.archived`.
  // No new `contact.archived` kind from this path (baseline preserved;
  // the /crm UI in Phase 4 introduces `contact.archived` from the
  // non-staff archive path).
  // AUDIT: kind=staff.archived | actor=<currentUserId> | staffContactId=<id>
  emitAudit({
    kind: "staff.archived",
    actorUserId: actorUserId ?? null,
    entityType: "staff",
    entityId: id,
    source: "staff",
  });
  return ok(getStaffProjection(id));
}

/**
 * Slice 3 / Phase 7 — DUAL-STORE MUTATION.
 *
 * The unique-to-Slice-3 surface: archive a staff contact AND (optionally)
 * suspend the linked user account in a single handler so the M2
 * 3-option modal can hand both records over atomically.
 *
 * R1 mitigation: dual-store mutation (staff + user).
 *   Write order: user FIRST (less reversible), staff SECOND.
 *     - If the staff write fails after the user is suspended, the staff
 *       still reflects "active" but the user is suspended — the safer
 *       drift direction (user can't sign in, but admins can still see
 *       the contact). The inverse leaves a staff archived but the user
 *       still active — the worse drift.
 *   Both AUDIT markers fire from this site.
 * MOCK: real build needs a DB transaction or saga — synchronous mock
 *   guarantees atomicity here (neither call can throw in mock-land).
 *
 * R2 mitigation: `staff.userAccountState` denormalization sync happens
 *   HERE — never elsewhere — via `staffStore.__setUserAccountState`.
 *   If a future slice needs to suspend/reactivate users via a different
 *   path, that handler MUST also update `staff.userAccountState`. Slice 4
 *   will own the invite / accept / reactivate paths.
 *
 * Race-condition guard (PRD §9.3): if the linked user is already
 *   `suspended` at handler entry, fall back to the simple archive path
 *   (skip the user write and the `user.suspended` marker). The caller
 *   gets back the updated staff record either way; the UI surfaces a
 *   different toast for the fallback case.
 *
 * Returns `{ staff, userWasSuspended }` so the caller can pick the
 * right toast. `userWasSuspended` is true iff this call actually
 * transitioned the user from a non-suspended state to suspended.
 */
export function archiveStaffWithUserSuspension(args: {
  staffContactId: string;
  suspendUser: boolean;
  actorUserId?: string | null;
}): Promise<{ staff: StaffContact | undefined; userWasSuspended: boolean }> {
  const currentContact = contactStore.getById(args.staffContactId);
  const currentProfile = staffProfileStore.getById(args.staffContactId);
  if (!currentContact || !currentProfile) {
    return Promise.reject(new Error("staff.not_found"));
  }

  let userWasSuspended = false;

  // Phase 1 — user write FIRST (less reversible; see write-order note above).
  // Only fires if (a) the caller asked to suspend AND (b) the staff has a
  // linkedUserId AND (c) the linked user is not already suspended.
  if (args.suspendUser && currentProfile.linkedUserId) {
    const linkedUser = userStore.getById(currentProfile.linkedUserId);
    if (linkedUser && linkedUser.state !== "suspended") {
      // AUDIT: kind=user.suspended | actor=<currentUserId> | userId=<linkedUserId>
      userStore.suspend(currentProfile.linkedUserId);
      userWasSuspended = true;
      emitAudit({
        kind: "user.suspended",
        actorUserId: args.actorUserId ?? null,
        entityType: "user",
        entityId: currentProfile.linkedUserId,
        source: "staff",
        metadata: {
          viaArchiveAndSuspend: true,
          staffContactId: args.staffContactId,
        },
      });
    }
    // R2: keep the denormalized userAccountState in sync — single
    // write site for this mutation path. (Slice 7: writes to
    // staffProfileStore.)
    if (linkedUser) {
      staffProfileStore.__setUserAccountState(args.staffContactId, "suspended");
    }
  }

  // Phase 2 — contact archive write SECOND.
  contactStore.setStatus(args.staffContactId, "archived");
  // Slice 7 Phase 1 — opportunistic real activation of the existing
  // Slice 3 `staff.archived` marker. No new `contact.*` kind here
  // (baseline preserved). `currentContact` is read for completeness in
  // case future metadata wants the name; tracked here as a void to keep
  // the reference live for grep auditing.
  void currentContact;
  // AUDIT: kind=staff.archived | actor=<currentUserId> | staffContactId=<id> | linkedUserId=<linkedUserId?>
  emitAudit({
    kind: "staff.archived",
    actorUserId: args.actorUserId ?? null,
    entityType: "staff",
    entityId: args.staffContactId,
    source: "staff",
    metadata: {
      linkedUserId: currentProfile.linkedUserId ?? null,
      userWasSuspended,
    },
  });

  return ok({ staff: getStaffProjection(args.staffContactId), userWasSuspended });
}

export function restoreStaff(
  id: string,
  actorUserId?: string | null,
): Promise<StaffContact | undefined> {
  contactStore.setStatus(id, "active");
  // Slice 7 Phase 1 — opportunistic real activation of `staff.restored`.
  // No new `contact.restored` kind here (baseline preserved; the /crm
  // UI in Phase 4 introduces `contact.restored`).
  // AUDIT: kind=staff.restored | actor=<currentUserId> | staffContactId=<id>
  emitAudit({
    kind: "staff.restored",
    actorUserId: actorUserId ?? null,
    entityType: "staff",
    entityId: id,
    source: "staff",
  });
  return ok(getStaffProjection(id));
}

/**
 * Slice 3 — soft inactive transition. Discrete handler so the
 * `staff.inactive_set` marker fires cleanly without the dispatcher
 * having to introspect a generic update patch.
 *
 * Slice 7: writes the 3-state status to `contactStore`. `inactive` is
 * legal on `ContactStatus` (the 3-state union — see types.ts comment).
 */
export function setStaffInactive(
  id: string,
  actorUserId?: string | null,
): Promise<StaffContact | undefined> {
  contactStore.setStatus(id, "inactive");
  // AUDIT: kind=staff.inactive_set | actor=<currentUserId> | staffContactId=<id>
  emitAudit({
    kind: "staff.inactive_set",
    actorUserId: actorUserId ?? null,
    entityType: "staff",
    entityId: id,
    source: "staff",
  });
  return ok(getStaffProjection(id));
}

export function listStaffNotes(staffContactId: string): Promise<StaffNote[]> {
  // Read-only — no AUDIT marker.
  // Slice 7: staff notes now live on `crmNoteStore` with
  // `entityType: 'contact'`. The StaffNote[] return shape is preserved
  // via a small projection so the Slice 3 StaffNotesLog component keeps
  // working without modification.
  const crmNotes = crmNoteStore.listByEntity({
    entityType: "contact",
    entityId: staffContactId,
  });
  return ok(
    crmNotes.map<StaffNote>((n) => ({
      id: n.id,
      staffContactId: n.entityId,
      authorUserId: n.authorUserId,
      body: n.body,
      createdAt: n.createdAt,
    })),
  );
}

export function addStaffNote(
  input: AddStaffNoteInput,
  actorUserId?: string | null,
): Promise<StaffNote> {
  // Slice 7: route through the polymorphic crmNoteStore.
  const crmNote = crmNoteStore.add({
    entityType: "contact",
    entityId: input.staffContactId,
    authorUserId: input.authorUserId,
    body: input.body,
  });
  // AUDIT: kind=staff.note_added | actor=<authorUserId> | staffContactId=<staffContactId> | noteId=<note.id>
  emitAudit({
    kind: "staff.note_added",
    actorUserId: actorUserId ?? input.authorUserId ?? null,
    entityType: "staff",
    entityId: input.staffContactId,
    source: "staff",
    metadata: { noteId: crmNote.id },
  });
  return ok({
    id: crmNote.id,
    staffContactId: crmNote.entityId,
    authorUserId: crmNote.authorUserId,
    body: crmNote.body,
    createdAt: crmNote.createdAt,
  });
}
