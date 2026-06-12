// lib/api/mock/handlers/contacts.ts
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

// ---------- CRM mutation handlers (Slice 7 / Phase 4) --------------------
//
// Phase 4 lands the Contact CRUD mutations (Add / Update / Archive / Restore)
// and the polymorphic `addCrmNote` mutation that backs the notes composer.
// Each mutation handler ships BOTH a `// AUDIT: kind=...` comment marker
// AND a real `emitAudit(...)` call per the Slice 6 §1.1 / Slice 7+ going-
// forward convention. New AUDIT kinds introduced in Phase 4:
//   - contact.created
//   - contact.updated
//   - contact.archived
//   - contact.restored
//   - contact.note_added
// (`company.note_added` + `company_office.note_added` markers are defined
// on the same polymorphic `addCrmNote` path; they ship inert until Phase 6
// wires the company / company-office notes composers.)
//
// AUDIT marker baseline 44 → 49 unique kinds.

export interface AddContactInput {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  contactTypeIds: string[];
  organizationId?: string;
  /** Optional initial current company assignment — created atomically as a
   *  `ContactCompanyRelationship` row alongside the Contact. */
  currentCompany?: {
    companyId: string;
    companyOfficeId?: string;
    roleAtCompany?: string;
  };
}

export type UpdateContactPatch = Partial<
  Pick<
    Contact,
    "firstName" | "lastName" | "email" | "phone" | "contactTypeIds"
  >
>;

export function addContact(
  input: AddContactInput,
  actorUserId?: string | null,
): Promise<Contact> {
  // 1. Create the base Contact.
  const contact = contactStore.add({
    organizationId: input.organizationId,
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: input.phone,
    contactTypeIds: input.contactTypeIds,
  });
  // 2. Optional atomic initial relationship.
  if (input.currentCompany) {
    contactCompanyRelationshipStore.add({
      contactId: contact.id,
      companyId: input.currentCompany.companyId,
      companyOfficeId: input.currentCompany.companyOfficeId,
      roleAtCompany: input.currentCompany.roleAtCompany,
    });
  }
  // AUDIT: kind=contact.created | actor=<currentUserId> | contactId=<contact.id>
  emitAudit({
    kind: "contact.created",
    actorUserId: actorUserId ?? null,
    entityType: "contact",
    entityId: contact.id,
    source: "crm",
    metadata: {
      firstName: contact.firstName,
      lastName: contact.lastName,
      contactTypeIds: contact.contactTypeIds,
      hasCurrentCompany: !!input.currentCompany,
    },
  });
  return ok(contact);
}

export function updateContact(
  id: string,
  patch: UpdateContactPatch,
  actorUserId?: string | null,
): Promise<Contact | undefined> {
  const updated = contactStore.update(id, patch);
  if (!updated) return ok(undefined);
  // AUDIT: kind=contact.updated | actor=<currentUserId> | contactId=<id>
  emitAudit({
    kind: "contact.updated",
    actorUserId: actorUserId ?? null,
    entityType: "contact",
    entityId: id,
    source: "crm",
    metadata: {
      changedFields: Object.keys(patch),
    },
  });
  return ok(updated);
}

export function archiveContact(
  id: string,
  actorUserId?: string | null,
): Promise<Contact | undefined> {
  const target = contactStore.getById(id);
  const updated = actorUserId
    ? contactStore.archive(id, actorUserId)
    : contactStore.setStatus(id, "archived");
  if (!updated) return ok(undefined);
  // AUDIT: kind=contact.archived | actor=<currentUserId> | contactId=<id>
  emitAudit({
    kind: "contact.archived",
    actorUserId: actorUserId ?? null,
    entityType: "contact",
    entityId: id,
    source: "crm",
    metadata: {
      contactName: target
        ? `${target.firstName} ${target.lastName}`.trim()
        : null,
    },
  });
  return ok(updated);
}

export function restoreContact(
  id: string,
  actorUserId?: string | null,
): Promise<Contact | undefined> {
  const target = contactStore.getById(id);
  const updated = contactStore.setStatus(id, "active");
  if (!updated) return ok(undefined);
  // AUDIT: kind=contact.restored | actor=<currentUserId> | contactId=<id>
  emitAudit({
    kind: "contact.restored",
    actorUserId: actorUserId ?? null,
    entityType: "contact",
    entityId: id,
    source: "crm",
    metadata: {
      contactName: target
        ? `${target.firstName} ${target.lastName}`.trim()
        : null,
    },
  });
  return ok(updated);
}

// ---------- Move contact (Slice 7 / Phase 5) -----------------------------
//
// First historical-relationship handler in the prototype. Atomic dual-side
// operation: ends the contact's current relationship (if any) AND
// (optionally) inserts a new current relationship in a SINGLE store call
// via `contactCompanyRelationshipStore.move(...)`. R5 atomicity gate:
// either both sides succeed or neither does (synchronous mock — guaranteed
// here). Fires a single `contact.relationship_changed` AUDIT event whose
// metadata carries `from` + `to` summaries so downstream readers can
// reconstruct both sides without needing to load extra relationship rows.
//
// Transition kinds (recorded in metadata.transitionKind for ergonomic
// querying — derivable from `from`/`to` presence but explicit for grep):
//   - `'move'`  : had prior AND has new (most common; "Move to new company")
//   - `'leave'` : had prior AND no new (the "(Leave company)" option)
//   - `'join'`  : no prior AND has new (defensive — when a contact was
//                 unaffiliated and gains a company via the Move dialog;
//                 PRD §S3 surfaces this as the "Set current company" CTA)

export interface MoveContactInput {
  contactId: string;
  /** `null` / `undefined` = leave-company path (end current; no new). */
  newCompanyId?: string | null;
  newCompanyOfficeId?: string;
  newRoleAtCompany?: string;
  /** Optional ISO date string. Defaults to `new Date().toISOString()`. */
  effectiveDate?: string;
}

export interface MoveContactResult {
  endedRelationshipId: string | null;
  startedRelationshipId: string | null;
  transitionKind: "move" | "leave" | "join";
}

export function moveContact(
  input: MoveContactInput,
  actorUserId?: string | null,
): Promise<MoveContactResult> {
  const effective = input.effectiveDate ?? new Date().toISOString();
  // Resolve the prior current BEFORE the store mutation so the metadata
  // snapshot reflects the pre-move state.
  const prior =
    contactCompanyRelationshipStore.getCurrentByContactId(input.contactId) ??
    null;
  const priorCompany = prior
    ? companyStore.getById(prior.companyId) ?? null
    : null;
  const priorOffice =
    prior && prior.companyOfficeId
      ? companyOfficeStore.getById(prior.companyOfficeId) ?? null
      : null;

  const targetCompanyId =
    input.newCompanyId === undefined || input.newCompanyId === null
      ? null
      : input.newCompanyId;
  const targetCompany = targetCompanyId
    ? companyStore.getById(targetCompanyId) ?? null
    : null;
  const targetOffice =
    targetCompanyId && input.newCompanyOfficeId
      ? companyOfficeStore.getById(input.newCompanyOfficeId) ?? null
      : null;

  // Single atomic store call — ends prior current AND (optionally)
  // inserts new current. R5 atomicity gate lives here.
  const result = contactCompanyRelationshipStore.move({
    contactId: input.contactId,
    toCompanyId: targetCompanyId,
    toCompanyOfficeId: input.newCompanyOfficeId,
    roleAtCompany: input.newRoleAtCompany,
    effectiveDate: effective,
  });

  const transitionKind: MoveContactResult["transitionKind"] = prior
    ? targetCompanyId
      ? "move"
      : "leave"
    : "join";

  const fromMeta = prior
    ? {
        relationshipId: prior.id,
        companyId: prior.companyId,
        companyName: priorCompany?.name ?? null,
        companyOfficeId: prior.companyOfficeId ?? null,
        companyOfficeName: priorOffice?.name ?? null,
        roleAtCompany: prior.roleAtCompany ?? null,
      }
    : null;
  const toMeta = targetCompanyId
    ? {
        relationshipId: result.startedRelationshipId,
        companyId: targetCompanyId,
        companyName: targetCompany?.name ?? null,
        companyOfficeId: input.newCompanyOfficeId ?? null,
        companyOfficeName: targetOffice?.name ?? null,
        roleAtCompany: input.newRoleAtCompany ?? null,
      }
    : null;

  // AUDIT: kind=contact.relationship_changed | actor=<currentUserId> | contactId=<id> | from=<summary?> | to=<summary?> | effectiveDate=<iso> | transitionKind=<move|leave|join>
  emitAudit({
    kind: "contact.relationship_changed",
    actorUserId: actorUserId ?? null,
    entityType: "contact",
    entityId: input.contactId,
    source: "crm",
    metadata: {
      from: fromMeta,
      to: toMeta,
      effectiveDate: effective,
      transitionKind,
      endedRelationshipId: result.endedRelationshipId,
      startedRelationshipId: result.startedRelationshipId,
    },
  });

  return ok({
    endedRelationshipId: result.endedRelationshipId,
    startedRelationshipId: result.startedRelationshipId,
    transitionKind,
  });
}

export interface AddCrmNoteInput {
  entityType: CrmNoteEntityType;
  entityId: string;
  authorUserId: string;
  body: string;
}

export function addCrmNote(
  input: AddCrmNoteInput,
  actorUserId?: string | null,
): Promise<CrmNote> {
  const note = crmNoteStore.add(input);
  // Note kind is polymorphic on entityType. Phase 4 exercises only the
  // `contact.note_added` path; the company / company_office variants ship
  // here pre-wired for Phase 6's notes composers (defensive — keeps the
  // emission convention uniform). All three kinds are recorded as comment
  // markers below so the grep baseline counts them once.
  // AUDIT: kind=contact.note_added | actor=<authorUserId> | contactId=<entityId> | noteId=<note.id>
  // AUDIT: kind=company.note_added | actor=<authorUserId> | companyId=<entityId> | noteId=<note.id>
  // AUDIT: kind=company_office.note_added | actor=<authorUserId> | companyOfficeId=<entityId> | noteId=<note.id>
  const kind: string =
    input.entityType === "contact"
      ? "contact.note_added"
      : input.entityType === "company"
        ? "company.note_added"
        : "company_office.note_added";
  emitAudit({
    kind,
    actorUserId: actorUserId ?? input.authorUserId ?? null,
    entityType: input.entityType,
    entityId: input.entityId,
    source: "crm",
    metadata: {
      noteId: note.id,
      bodyPreview: input.body.slice(0, 80),
    },
  });
  return ok(note);
}
