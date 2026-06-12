// lib/api/mock/handlers/staffRoles.ts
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

// ---------- Staff roles (Slice 3) ----------------------------------------

export function listStaffRoles(options?: {
  includeArchived?: boolean;
}): Promise<StaffRole[]> {
  const all = staffRoleStore.getAll();
  if (options?.includeArchived === false) {
    return ok(all.filter((r) => r.status === "active"));
  }
  return ok(all);
}

/**
 * Add a staff role. Case-insensitive duplicate check against ALL roles
 * (active + archived) per PRD §5.7 + Slice 2 parity — throws
 * `DUPLICATE_STAFF_ROLE_ERROR` on collision so the UI can render parity
 * copy.
 */
export const DUPLICATE_STAFF_ROLE_ERROR = "staff_role.duplicate";

export function addStaffRole(input: { name: string }): Promise<StaffRole> {
  const trimmed = input.name.trim();
  const existing = staffRoleStore.getByName(trimmed);
  if (existing) {
    return Promise.reject(new Error(DUPLICATE_STAFF_ROLE_ERROR));
  }
  // AUDIT: kind=staff_role.created | actor=<currentUserId> | roleId=<role.id> | name=<name>
  const role = staffRoleStore.add({ name: trimmed });
  return ok(role);
}

/**
 * Rename a staff role. SINGLE PROPAGATION POINT for the rename-reflects-
 * everywhere doctrine (R3) — updates the role, then syncs the
 * denormalized `StaffContact.roleName` on every linked staff via
 * `staffStore.__renameRoleAcrossStaff`. Nothing else in the codebase
 * should write `roleName` across staff. Mirrors Slice 2's
 * `renameOfficeType`.
 *
 * Duplicate-name check is case-insensitive against all roles (active +
 * archived); renaming a role to its own current name is a no-op (still
 * fires the marker for intent capture, Slice 2 parity).
 */
export function renameStaffRole(
  id: string,
  name: string,
): Promise<StaffRole | undefined> {
  const trimmed = name.trim();
  const current = staffRoleStore.getById(id);
  if (!current) return ok(undefined);

  // Allow saving the same name (no-op) — but block another role's name.
  const existing = staffRoleStore.getByName(trimmed);
  if (existing && existing.id !== id) {
    return Promise.reject(new Error(DUPLICATE_STAFF_ROLE_ERROR));
  }

  // AUDIT: kind=staff_role.renamed | actor=<currentUserId> | roleId=<id> | from=<current.name> | to=<name>
  const updated = staffRoleStore.update(id, { name: trimmed });
  if (updated) {
    // Slice 7: propagation target moved from `staffStore` to
    // `staffProfileStore`. Same single-write-site doctrine; new home.
    staffProfileStore.__renameRoleAcrossProfiles(id, updated.name);
  }
  return ok(updated);
}

/**
 * Discriminated error message for the last-active-role guard.
 * The UI can `error.message === LAST_ACTIVE_STAFF_ROLE_ERROR` to render
 * parity copy. Belt-and-braces with the UI-side disabled menu item.
 */
export const LAST_ACTIVE_STAFF_ROLE_ERROR = "staff_role.last_active";

export function archiveStaffRole(id: string): Promise<StaffRole | undefined> {
  const target = staffRoleStore.getById(id);
  if (target && target.status === "active") {
    if (staffRoleStore.countActive() <= 1) {
      return Promise.reject(new Error(LAST_ACTIVE_STAFF_ROLE_ERROR));
    }
  }
  // AUDIT: kind=staff_role.archived | actor=<currentUserId> | roleId=<id>
  const updated = staffRoleStore.setStatus(id, "archived");
  return ok(updated);
}

export function restoreStaffRole(id: string): Promise<StaffRole | undefined> {
  // AUDIT: kind=staff_role.restored | actor=<currentUserId> | roleId=<id>
  const updated = staffRoleStore.setStatus(id, "active");
  return ok(updated);
}
