// lib/api/mock/handlers/companies.ts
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

// ---------- CRM mutations (Slice 7 / Phase 7) ---------------------------
//
// Phase 7 lands the Company CRUD + Company Office CRUD + Company Domain
// CRUD mutation handlers. Every handler ships BOTH a `// AUDIT: kind=...`
// comment marker AND a real `emitAudit(...)` call per the Slice 6 §1.1 /
// Slice 7+ going-forward convention. 10 new AUDIT kinds introduced here:
//   - company.created / .updated / .archived / .restored
//   - company_office.created / .updated / .archived / .restored
//   - company_domain.added / .removed
// Marker baseline grows 52 → 62 unique real kinds. Real `emitAudit(`
// call sites grow 16 → 26 in this file.

export interface AddCompanyHandlerInput {
  organizationId?: string;
  name: string;
  companyTypeIds: string[];
  mainAddress?: string;
  mainPhone?: string;
  mainEmail?: string;
  website?: string;
}

export type UpdateCompanyHandlerPatch = Partial<
  Pick<
    Company,
    | "name"
    | "companyTypeIds"
    | "mainAddress"
    | "mainPhone"
    | "mainEmail"
    | "website"
  >
>;

export function addCompany(
  input: AddCompanyHandlerInput,
  actorUserId?: string | null,
): Promise<Company> {
  const company = companyStore.add({
    organizationId: input.organizationId,
    name: input.name,
    companyTypeIds: input.companyTypeIds,
    mainAddress: input.mainAddress,
    mainPhone: input.mainPhone,
    mainEmail: input.mainEmail,
    website: input.website,
  });
  // AUDIT: kind=company.created | actor=<currentUserId> | companyId=<company.id>
  emitAudit({
    kind: "company.created",
    actorUserId: actorUserId ?? null,
    entityType: "company",
    entityId: company.id,
    source: "crm",
    metadata: {
      companyName: company.name,
      companyTypeIds: company.companyTypeIds,
    },
  });
  return ok(company);
}

export function updateCompany(
  id: string,
  patch: UpdateCompanyHandlerPatch,
  actorUserId?: string | null,
): Promise<Company | undefined> {
  const updated = companyStore.update(id, patch);
  if (!updated) return ok(undefined);
  // AUDIT: kind=company.updated | actor=<currentUserId> | companyId=<id>
  emitAudit({
    kind: "company.updated",
    actorUserId: actorUserId ?? null,
    entityType: "company",
    entityId: id,
    source: "crm",
    metadata: {
      changedFields: Object.keys(patch),
    },
  });
  return ok(updated);
}

export function archiveCompany(
  id: string,
  actorUserId?: string | null,
): Promise<Company | undefined> {
  const target = companyStore.getById(id);
  const updated = actorUserId
    ? companyStore.archive(id, actorUserId)
    : companyStore.setStatus(id, "archived");
  if (!updated) return ok(undefined);
  // AUDIT: kind=company.archived | actor=<currentUserId> | companyId=<id>
  emitAudit({
    kind: "company.archived",
    actorUserId: actorUserId ?? null,
    entityType: "company",
    entityId: id,
    source: "crm",
    metadata: {
      companyName: target?.name ?? null,
    },
  });
  return ok(updated);
}

export function restoreCompany(
  id: string,
  actorUserId?: string | null,
): Promise<Company | undefined> {
  const target = companyStore.getById(id);
  const updated = companyStore.setStatus(id, "active");
  if (!updated) return ok(undefined);
  // AUDIT: kind=company.restored | actor=<currentUserId> | companyId=<id>
  emitAudit({
    kind: "company.restored",
    actorUserId: actorUserId ?? null,
    entityType: "company",
    entityId: id,
    source: "crm",
    metadata: {
      companyName: target?.name ?? null,
    },
  });
  return ok(updated);
}

export interface AddCompanyOfficeHandlerInput {
  companyId: string;
  name: string;
  address?: string;
}

export type UpdateCompanyOfficeHandlerPatch = Partial<
  Pick<CompanyOffice, "name" | "address">
>;

export function addCompanyOffice(
  input: AddCompanyOfficeHandlerInput,
  actorUserId?: string | null,
): Promise<CompanyOffice> {
  const office = companyOfficeStore.add(input);
  // AUDIT: kind=company_office.created | actor=<currentUserId> | companyOfficeId=<office.id> | companyId=<companyId>
  emitAudit({
    kind: "company_office.created",
    actorUserId: actorUserId ?? null,
    entityType: "company_office",
    entityId: office.id,
    source: "crm",
    metadata: {
      companyId: office.companyId,
      officeName: office.name,
    },
  });
  return ok(office);
}

export function updateCompanyOffice(
  id: string,
  patch: UpdateCompanyOfficeHandlerPatch,
  actorUserId?: string | null,
): Promise<CompanyOffice | undefined> {
  const updated = companyOfficeStore.update(id, patch);
  if (!updated) return ok(undefined);
  // AUDIT: kind=company_office.updated | actor=<currentUserId> | companyOfficeId=<id>
  emitAudit({
    kind: "company_office.updated",
    actorUserId: actorUserId ?? null,
    entityType: "company_office",
    entityId: id,
    source: "crm",
    metadata: {
      companyId: updated.companyId,
      changedFields: Object.keys(patch),
    },
  });
  return ok(updated);
}

export function archiveCompanyOffice(
  id: string,
  actorUserId?: string | null,
): Promise<CompanyOffice | undefined> {
  const target = companyOfficeStore.getById(id);
  const updated = actorUserId
    ? companyOfficeStore.archive(id, actorUserId)
    : companyOfficeStore.setStatus(id, "archived");
  if (!updated) return ok(undefined);
  // AUDIT: kind=company_office.archived | actor=<currentUserId> | companyOfficeId=<id>
  emitAudit({
    kind: "company_office.archived",
    actorUserId: actorUserId ?? null,
    entityType: "company_office",
    entityId: id,
    source: "crm",
    metadata: {
      companyId: target?.companyId ?? null,
      officeName: target?.name ?? null,
    },
  });
  return ok(updated);
}

export function restoreCompanyOffice(
  id: string,
  actorUserId?: string | null,
): Promise<CompanyOffice | undefined> {
  const target = companyOfficeStore.getById(id);
  const updated = companyOfficeStore.setStatus(id, "active");
  if (!updated) return ok(undefined);
  // AUDIT: kind=company_office.restored | actor=<currentUserId> | companyOfficeId=<id>
  emitAudit({
    kind: "company_office.restored",
    actorUserId: actorUserId ?? null,
    entityType: "company_office",
    entityId: id,
    source: "crm",
    metadata: {
      companyId: target?.companyId ?? null,
      officeName: target?.name ?? null,
    },
  });
  return ok(updated);
}

export interface AddCompanyDomainHandlerInput {
  companyId: string;
  domain: string;
}

/** Thrown when domain doesn't match the lowercase / no-protocol / valid-TLD shape. */
export class InvalidDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidDomainError";
  }
}

/** Thrown when the same domain is already on this company. */
export class DuplicateDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DuplicateDomainError";
  }
}

export function isValidDomainShape(value: string): boolean {
  // No protocol, no `@`, lowercase, must have at least one dot and a TLD ≥ 2 chars.
  // Accepts subdomains. Loose check — sufficient for prototype.
  if (value.includes("@")) return false;
  if (/^https?:\/\//i.test(value)) return false;
  if (/\s/.test(value)) return false;
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/i.test(value)) {
    return false;
  }
  return true;
}

export function addCompanyDomain(
  input: AddCompanyDomainHandlerInput,
  actorUserId?: string | null,
): Promise<CompanyDomain> {
  const raw = input.domain.trim();
  // Validate raw shape — the store will lowercase + strip @, but we
  // enforce that incoming input is already clean so users see useful errors.
  const normalized = raw.toLowerCase().replace(/^@+/, "");
  if (!isValidDomainShape(normalized)) {
    return Promise.reject(
      new InvalidDomainError(
        "Enter a valid domain like 'example.com' (no @, no protocol).",
      ),
    );
  }
  if (companyDomainStore.existsOnCompany(input.companyId, normalized)) {
    return Promise.reject(
      new DuplicateDomainError(
        "This domain is already linked to this company.",
      ),
    );
  }
  const record = companyDomainStore.add({
    companyId: input.companyId,
    domain: normalized,
  });
  // AUDIT: kind=company_domain.added | actor=<currentUserId> | companyDomainId=<record.id> | companyId=<companyId>
  emitAudit({
    kind: "company_domain.added",
    actorUserId: actorUserId ?? null,
    entityType: "company_domain",
    entityId: record.id,
    source: "crm",
    metadata: {
      companyId: record.companyId,
      domain: record.domain,
    },
  });
  return ok(record);
}

export function removeCompanyDomain(
  id: string,
  actorUserId?: string | null,
): Promise<boolean> {
  // Look up before delete so we can include metadata in the audit event.
  const target = companyDomainStore
    .getAll()
    .find((d) => d.id === id);
  const removed = companyDomainStore.remove(id);
  if (!removed) return ok(false);
  // AUDIT: kind=company_domain.removed | actor=<currentUserId> | companyDomainId=<id> | companyId=<target?.companyId>
  emitAudit({
    kind: "company_domain.removed",
    actorUserId: actorUserId ?? null,
    entityType: "company_domain",
    entityId: id,
    source: "crm",
    metadata: {
      companyId: target?.companyId ?? null,
      domain: target?.domain ?? null,
    },
  });
  return ok(true);
}
