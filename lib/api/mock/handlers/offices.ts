// lib/api/mock/handlers/offices.ts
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

// ---------- Offices -------------------------------------------------------

export function listOffices(): Promise<Office[]> {
  return ok(officeStore.list());
}

export function addOffice(input: AddOfficeInput): Promise<Office> {
  // Resolve typeName from the type registry if a typeId is provided
  // but typeName isn't (keeps the input shape friendly for callers that
  // only have a typeId to hand — e.g. dropdown values in M1).
  let resolvedTypeName = input.typeName;
  if (input.typeId && !resolvedTypeName) {
    const type = officeTypeStore.getById(input.typeId);
    if (type) resolvedTypeName = type.name;
  }
  // AUDIT: kind=office.created | actor=<currentUserId> | officeId=<office.id> | typeId=<office.typeId>
  const office = officeStore.add({
    ...input,
    typeName: resolvedTypeName,
  });
  return ok(office);
}

export function updateOffice(
  id: string,
  patch: UpdateOfficePatch,
): Promise<Office | undefined> {
  // If the patch swaps the typeId, refresh the denormalized typeName too
  // (lookup from the type registry — single source of truth for the
  // current label).
  let effectivePatch = patch;
  if (patch.typeId && !patch.typeName) {
    const type = officeTypeStore.getById(patch.typeId);
    if (type) effectivePatch = { ...patch, typeName: type.name };
  }
  // AUDIT: kind=office.updated | actor=<currentUserId> | officeId=<id> | fields=<keys of patch>
  const updated = officeStore.update(id, effectivePatch);
  return ok(updated);
}

export function archiveOffice(
  id: string,
  actorUserId?: string | null,
): Promise<Office | undefined> {
  // Slice 6 / Phase 6 — opportunistic activation of the going-forward
  // emission convention (PRD §7). The existing comment marker (see
  // below) stays as documentation; the real `emitAudit(...)` call ships
  // alongside. Reuses the existing `office.archived` kind — 44 marker
  // baseline preserved (R9 PM-locked).
  //
  // `actorUserId` is defensive-optional: existing callers (e.g. the Slice 2
  // archive dialog) may omit it and the event still lands with a null
  // actor (rendered as "Unknown actor" in the viewer). Going forward,
  // every caller should pass it; the `useArchiveOffice` mutation hook
  // updates its consumers to thread `useSession().currentUser?.id`.
  const target = officeStore.getById(id);
  // AUDIT: kind=office.archived | actor=<currentUserId> | officeId=<id>
  const updated = officeStore.setStatus(id, "archived");
  emitAudit({
    kind: "office.archived",
    actorUserId: actorUserId ?? null,
    entityType: "office",
    entityId: id,
    source: "offices",
    metadata: {
      officeName: target?.name ?? null,
      archivedAt: new Date().toISOString(),
    },
  });
  return ok(updated);
}

export function restoreOffice(id: string): Promise<Office | undefined> {
  // AUDIT: kind=office.restored | actor=<currentUserId> | officeId=<id>
  const updated = officeStore.setStatus(id, "active");
  return ok(updated);
}

export function assignAdminToOffice(
  userId: string,
  officeId: string,
): Promise<User | undefined> {
  // AUDIT: kind=office.member_assigned | actor=<currentUserId> | userId=<userId> | officeId=<officeId>
  const updated = userStore.update(userId, { officeId });
  return ok(updated);
}

// ---------- Office notes (append-only) ------------------------------------

export function listOfficeNotes(officeId: string): Promise<OfficeNote[]> {
  return ok(officeNoteStore.listByOfficeId(officeId));
}

export function addOfficeNote(input: AddOfficeNoteInput): Promise<OfficeNote> {
  // AUDIT: kind=office.note_added | actor=<authorUserId> | officeId=<officeId> | noteId=<note.id>
  const note = officeNoteStore.add(input);
  return ok(note);
}
