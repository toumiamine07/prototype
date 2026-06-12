// lib/api/mock/handlers/crmReads.ts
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

// ---------- CRM read handlers (Slice 7 / Phase 0) ------------------------
//
// Phase 0 ships READ handlers only. The mutation handlers (Add contact,
// Move, Archive, type-registry CRUD) ship in Phases 2-9 alongside their
// respective UI surfaces.

export function listContacts(options?: {
  includeArchived?: boolean;
  contactTypeId?: string;
  /** When set, returns only contacts whose CURRENT relationship is at
   *  this company. Filters at the handler boundary so the store stays
   *  unaware of relationships. */
  currentCompanyId?: string;
}): Promise<Contact[]> {
  let rows = contactStore.getAll({
    includeArchived: options?.includeArchived,
    contactTypeId: options?.contactTypeId,
  });
  if (options?.currentCompanyId) {
    const targetCompanyId = options.currentCompanyId;
    rows = rows.filter((c) => {
      const current =
        contactCompanyRelationshipStore.getCurrentByContactId(c.id);
      return current?.companyId === targetCompanyId;
    });
  }
  return ok(rows);
}

export function getContact(id: string): Promise<Contact | undefined> {
  return ok(contactStore.getById(id));
}

export function listContactTypes(options?: {
  includeArchived?: boolean;
}): Promise<ContactType[]> {
  return ok(contactTypeStore.getAll(options));
}

export function getContactType(id: string): Promise<ContactType | undefined> {
  return ok(contactTypeStore.getById(id));
}

export function listCompanies(options?: {
  includeArchived?: boolean;
  companyTypeId?: string;
}): Promise<Company[]> {
  return ok(companyStore.getAll(options));
}

export function getCompany(id: string): Promise<Company | undefined> {
  return ok(companyStore.getById(id));
}

export function listCompanyTypes(options?: {
  includeArchived?: boolean;
}): Promise<CompanyType[]> {
  return ok(companyTypeStore.getAll(options));
}

export function getCompanyType(id: string): Promise<CompanyType | undefined> {
  return ok(companyTypeStore.getById(id));
}

export function listCompanyOffices(
  companyId: string,
  options?: { includeArchived?: boolean },
): Promise<CompanyOffice[]> {
  return ok(companyOfficeStore.listByCompanyId(companyId, options));
}

// Slice 7 / Phase 3 — Returns ALL company-office rows for the Contact
// directory's per-row current-office resolution. Mirrors
// `listAllContactRelationships` above.
export function listAllCompanyOffices(): Promise<CompanyOffice[]> {
  return ok(companyOfficeStore.getAll());
}

export function listCompanyDomains(companyId: string): Promise<CompanyDomain[]> {
  return ok(companyDomainStore.listByCompanyId(companyId));
}

export function listContactRelationships(
  contactId: string,
  options?: { includeEnded?: boolean },
): Promise<ContactCompanyRelationship[]> {
  return ok(
    contactCompanyRelationshipStore.listByContactId(contactId, options),
  );
}

export function getCurrentRelationshipForContact(
  contactId: string,
): Promise<ContactCompanyRelationship | undefined> {
  return ok(contactCompanyRelationshipStore.getCurrentByContactId(contactId));
}

// Slice 7 / Phase 3 — Returns ALL contact↔company relationship rows for
// the directory's per-row current-company resolution. The directory
// computes a `contactId → currentRelationship` map once instead of
// firing N per-row queries. The store already keeps an in-memory array,
// so this is cheap.
export function listAllContactRelationships(options?: {
  includeEnded?: boolean;
}): Promise<ContactCompanyRelationship[]> {
  const includeEnded = options?.includeEnded ?? true;
  const all = contactCompanyRelationshipStore.getAll();
  if (includeEnded) return ok(all);
  return ok(all.filter((r) => r.endedAt === undefined || r.endedAt === null));
}

export function listStaffProfiles(): Promise<StaffProfile[]> {
  return ok(staffProfileStore.getAll());
}

export function getStaffProfile(id: string): Promise<StaffProfile | undefined> {
  return ok(staffProfileStore.getById(id));
}

export function getStaffProfileByLinkedUserId(
  userId: string,
): Promise<StaffProfile | undefined> {
  return ok(staffProfileStore.getByLinkedUserId(userId));
}

export function listCrmNotes(args: {
  entityType: CrmNoteEntityType;
  entityId: string;
}): Promise<CrmNote[]> {
  return ok(crmNoteStore.listByEntity(args));
}
