// lib/api/mock/handlers/users.ts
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

// ---------- Users ---------------------------------------------------------

export function listUsers(): Promise<User[]> {
  return ok(userStore.list());
}

export function getUserById(id: string): Promise<User | undefined> {
  return ok(userStore.getById(id));
}

export function getUserByEmail(email: string): Promise<User | undefined> {
  return ok(userStore.getByEmail(email));
}

export function updateUserProfile(
  id: string,
  patch: Pick<
    Partial<User>,
    "firstName" | "lastName" | "email" | "phone" | "profilePictureUrl"
  >,
): Promise<User | undefined> {
  // AUDIT: kind=user.profile_updated | actor=<id> | fields=<keys of patch>
  const updated = userStore.update(id, patch);
  return ok(updated);
}

export function transitionUserState(
  id: string,
  state: User["state"],
): Promise<User | undefined> {
  // AUDIT: kind=user.state_transition | actor=<id> | from=<prev> | to=<state>
  const updated = userStore.transitionState(id, state);
  return ok(updated);
}

/**
 * Slice 3 — discrete handler for the `active → suspended` user transition.
 *
 * Lives separately from the generic `transitionUserState` so the M2
 * "Archive AND suspend" path (Phase 7) emits a clean `user.suspended`
 * marker that downstream audit parsers can read without diffing a
 * generic state-change payload. The generic `transitionUserState` stays
 * for other transitions (notably the `seeded → activated` flip on
 * onboarding completion).
 *
 * Phase 0 lands the handler; Phase 7 wires it into the dual-store
 * `archiveStaffWithUserSuspension` flow.
 *
 * R7 FIX (Slice 4 Phase 0): `userStore.suspend` now denormalizes
 * `staff.userAccountState` to `'suspended'` for the linked staff. The
 * earlier Slice 3 implementation only denormalized inside
 * `archiveStaffWithUserSuspension`; a standalone call (Slice 4's
 * "Suspend access" CTA, wired Phase 7) would have drifted the R2
 * contract. The denormalization now happens at the store layer, so
 * every call path stays consistent.
 *
 * R2 single-write contract: `userStore.suspend` invokes
 * `staffStore.__setUserAccountState(linkedStaffId, 'suspended')`.
 */
export function suspendUser(id: string): Promise<User | undefined> {
  // AUDIT: kind=user.suspended | actor=<currentUserId> | userId=<id>
  // R2: userStore.suspend denormalizes staff.userAccountState (Slice 3 doctrine, R7 fix).
  const updated = userStore.suspend(id);
  return ok(updated);
}
