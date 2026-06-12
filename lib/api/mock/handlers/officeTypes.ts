// lib/api/mock/handlers/officeTypes.ts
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

// ---------- Office types --------------------------------------------------

export function listOfficeTypes(options?: {
  includeArchived?: boolean;
}): Promise<OfficeType[]> {
  const all = officeTypeStore.getAll();
  if (options?.includeArchived === false) {
    return ok(all.filter((t) => t.status === "active"));
  }
  return ok(all);
}

export function addOfficeType(input: { name: string }): Promise<OfficeType> {
  // AUDIT: kind=office_type.created | actor=<currentUserId> | typeId=<type.id>
  const type = officeTypeStore.add({ name: input.name });
  return ok(type);
}

export function renameOfficeType(
  id: string,
  name: string,
): Promise<OfficeType | undefined> {
  // Single propagation point for the rename-reflects-everywhere doctrine
  // (R2). Update the type, then sync the denormalized Office.typeName on
  // every linked office. Nothing else in the codebase should write
  // Office.typeName.
  // AUDIT: kind=office_type.renamed | actor=<currentUserId> | typeId=<id> | to=<name>
  const updated = officeTypeStore.update(id, { name });
  if (updated) {
    officeStore.__renameTypeAcrossOffices(id, updated.name);
  }
  return ok(updated);
}

/**
 * Discriminated error message for the last-active-type guard. The UI
 * can `error.message === LAST_ACTIVE_TYPE_ERROR` to render parity copy.
 */
export const LAST_ACTIVE_TYPE_ERROR = "office_type.last_active";

export function archiveOfficeType(id: string): Promise<OfficeType | undefined> {
  // Last-active guard: if archiving this type would leave zero active
  // types, throw so the UI can't bypass the guard (R3). Belt-and-braces
  // with the UI-side disabled Confirm button.
  const target = officeTypeStore.getById(id);
  if (target && target.status === "active") {
    if (officeTypeStore.countActive() <= 1) {
      return Promise.reject(new Error(LAST_ACTIVE_TYPE_ERROR));
    }
  }
  // AUDIT: kind=office_type.archived | actor=<currentUserId> | typeId=<id>
  const updated = officeTypeStore.setStatus(id, "archived");
  return ok(updated);
}

export function restoreOfficeType(id: string): Promise<OfficeType | undefined> {
  // AUDIT: kind=office_type.restored | actor=<currentUserId> | typeId=<id>
  const updated = officeTypeStore.setStatus(id, "active");
  return ok(updated);
}
