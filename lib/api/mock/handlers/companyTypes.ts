// lib/api/mock/handlers/companyTypes.ts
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

// ---------- Company Type registry (Slice 7 / Phase 9) --------------------
//
// Same shape as the Contact Type registry. Closes Slice 7.
//
// 4 new AUDIT kinds: company_type.{created,renamed,archived,restored}.

export const DUPLICATE_COMPANY_TYPE_ERROR = "company_type.duplicate";
export const LAST_ACTIVE_COMPANY_TYPE_ERROR = "company_type.last_active";

export function addCompanyType(
  input: { name: string },
  actorUserId?: string | null,
): Promise<CompanyType> {
  const trimmed = input.name.trim();
  const existing = companyTypeStore.getByName(trimmed);
  if (existing) {
    return Promise.reject(new Error(DUPLICATE_COMPANY_TYPE_ERROR));
  }
  // AUDIT: kind=company_type.created | actor=<currentUserId> | companyTypeId=<type.id> | name=<name>
  const type = companyTypeStore.add({ name: trimmed });
  emitAudit({
    kind: "company_type.created",
    actorUserId: actorUserId ?? null,
    entityType: "company_type",
    entityId: type.id,
    source: "settings",
    metadata: {
      companyTypeName: type.name,
    },
  });
  return ok(type);
}

export function renameCompanyType(
  id: string,
  name: string,
  actorUserId?: string | null,
): Promise<CompanyType | undefined> {
  const trimmed = name.trim();
  const current = companyTypeStore.getById(id);
  if (!current) return ok(undefined);

  const existing = companyTypeStore.getByName(trimmed);
  if (existing && existing.id !== id) {
    return Promise.reject(new Error(DUPLICATE_COMPANY_TYPE_ERROR));
  }

  // AUDIT: kind=company_type.renamed | actor=<currentUserId> | companyTypeId=<id> | from=<current.name> | to=<name>
  const updated = companyTypeStore.update(id, { name: trimmed });
  if (updated) {
    emitAudit({
      kind: "company_type.renamed",
      actorUserId: actorUserId ?? null,
      entityType: "company_type",
      entityId: id,
      source: "settings",
      metadata: {
        fromName: current.name,
        toName: updated.name,
      },
    });
  }
  return ok(updated);
}

export function archiveCompanyType(
  id: string,
  actorUserId?: string | null,
): Promise<CompanyType | undefined> {
  const target = companyTypeStore.getById(id);
  if (target && target.status === "active") {
    if (companyTypeStore.countActive() <= 1) {
      return Promise.reject(new Error(LAST_ACTIVE_COMPANY_TYPE_ERROR));
    }
  }
  // AUDIT: kind=company_type.archived | actor=<currentUserId> | companyTypeId=<id>
  const updated = companyTypeStore.setStatus(id, "archived");
  if (updated) {
    emitAudit({
      kind: "company_type.archived",
      actorUserId: actorUserId ?? null,
      entityType: "company_type",
      entityId: id,
      source: "settings",
      metadata: {
        companyTypeName: updated.name,
      },
    });
  }
  return ok(updated);
}

export function restoreCompanyType(
  id: string,
  actorUserId?: string | null,
): Promise<CompanyType | undefined> {
  // AUDIT: kind=company_type.restored | actor=<currentUserId> | companyTypeId=<id>
  const updated = companyTypeStore.setStatus(id, "active");
  if (updated) {
    emitAudit({
      kind: "company_type.restored",
      actorUserId: actorUserId ?? null,
      entityType: "company_type",
      entityId: id,
      source: "settings",
      metadata: {
        companyTypeName: updated.name,
      },
    });
  }
  return ok(updated);
}
