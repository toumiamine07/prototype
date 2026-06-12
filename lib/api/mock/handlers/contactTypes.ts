// lib/api/mock/handlers/contactTypes.ts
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

// ---------- Contact Type registry (Slice 7 / Phase 8) --------------------
//
// Add / Rename / Archive / Restore mutation handlers for the configurable
// contact-type vocabulary. Mirrors `addOfficeType` / `addStaffRole` shape
// but follows the Slice 6 §1.1 going-forward convention: every NEW
// mutation handler ships BOTH a `// AUDIT: kind=...` comment marker AND a
// real `emitAudit(...)` call alongside.
//
// Rename propagation: NONE at the handler layer. Per PRD §5.9 and the
// implementation plan §2.3 Q-impl-F, contact types are stored as IDs on
// `Contact.contactTypeIds[]` — there is no denormalized `typeName` on
// Contact records. UI surfaces resolve type names fresh on render via
// `contactTypeStore.getById(...)`. The hook's onSuccess invalidates
// `contactKeys.all` so any open directory/detail re-fetches.
//
// 4 new AUDIT kinds: contact_type.{created,renamed,archived,restored}.

/**
 * Case-insensitive duplicate error for the contact-type registry.
 * Mirrors `DUPLICATE_STAFF_ROLE_ERROR` discriminator pattern so the UI
 * can surface parity copy.
 */
export const DUPLICATE_CONTACT_TYPE_ERROR = "contact_type.duplicate";

/**
 * Last-active guard error for the contact-type registry.
 * Mirrors `LAST_ACTIVE_TYPE_ERROR` / `LAST_ACTIVE_STAFF_ROLE_ERROR`.
 */
export const LAST_ACTIVE_CONTACT_TYPE_ERROR = "contact_type.last_active";

export function addContactType(
  input: { name: string },
  actorUserId?: string | null,
): Promise<ContactType> {
  const trimmed = input.name.trim();
  const existing = contactTypeStore.getByName(trimmed);
  if (existing) {
    return Promise.reject(new Error(DUPLICATE_CONTACT_TYPE_ERROR));
  }
  // AUDIT: kind=contact_type.created | actor=<currentUserId> | contactTypeId=<type.id> | name=<name>
  const type = contactTypeStore.add({ name: trimmed });
  emitAudit({
    kind: "contact_type.created",
    actorUserId: actorUserId ?? null,
    entityType: "contact_type",
    entityId: type.id,
    source: "settings",
    metadata: {
      contactTypeName: type.name,
    },
  });
  return ok(type);
}

export function renameContactType(
  id: string,
  name: string,
  actorUserId?: string | null,
): Promise<ContactType | undefined> {
  const trimmed = name.trim();
  const current = contactTypeStore.getById(id);
  if (!current) return ok(undefined);

  // Allow saving the same name (no-op) — block collisions against other types.
  const existing = contactTypeStore.getByName(trimmed);
  if (existing && existing.id !== id) {
    return Promise.reject(new Error(DUPLICATE_CONTACT_TYPE_ERROR));
  }

  // AUDIT: kind=contact_type.renamed | actor=<currentUserId> | contactTypeId=<id> | from=<current.name> | to=<name>
  const updated = contactTypeStore.update(id, { name: trimmed });
  if (updated) {
    emitAudit({
      kind: "contact_type.renamed",
      actorUserId: actorUserId ?? null,
      entityType: "contact_type",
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

export function archiveContactType(
  id: string,
  actorUserId?: string | null,
): Promise<ContactType | undefined> {
  const target = contactTypeStore.getById(id);
  if (target && target.status === "active") {
    if (contactTypeStore.countActive() <= 1) {
      return Promise.reject(new Error(LAST_ACTIVE_CONTACT_TYPE_ERROR));
    }
  }
  // AUDIT: kind=contact_type.archived | actor=<currentUserId> | contactTypeId=<id>
  const updated = contactTypeStore.setStatus(id, "archived");
  if (updated) {
    emitAudit({
      kind: "contact_type.archived",
      actorUserId: actorUserId ?? null,
      entityType: "contact_type",
      entityId: id,
      source: "settings",
      metadata: {
        contactTypeName: updated.name,
      },
    });
  }
  return ok(updated);
}

export function restoreContactType(
  id: string,
  actorUserId?: string | null,
): Promise<ContactType | undefined> {
  // AUDIT: kind=contact_type.restored | actor=<currentUserId> | contactTypeId=<id>
  const updated = contactTypeStore.setStatus(id, "active");
  if (updated) {
    emitAudit({
      kind: "contact_type.restored",
      actorUserId: actorUserId ?? null,
      entityType: "contact_type",
      entityId: id,
      source: "settings",
      metadata: {
        contactTypeName: updated.name,
      },
    });
  }
  return ok(updated);
}
