// lib/api/mock/handlers/dev.ts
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
import {
  addendumStore,
  addendumFileStore,
} from "@/lib/api/mock/stores/addendumStore";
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

// ---------- Dev-only reset ------------------------------------------------

/**
 * Dev-only: wipe ALL onboarding state back to seed. Resets users to seeded
 * state, the organization to its empty fixture, clears offices and re-seeds
 * the demo archived office, re-seeds the 6 office types (+ 1 archived demo
 * type), wipes the notes log, and clears the draft. Wired to a button on
 * /debug (only visible when the dev role switcher env var is on). Lets the
 * demo be replayed without a hard reload.
 */
export function resetOnboarding(): Promise<void> {
  // AUDIT: kind=dev.reset_onboarding
  userStore.__reset();
  orgStore.__reset();
  officeStore.__reset();
  officeTypeStore.__reset();
  officeNoteStore.__reset();
  // Slice 3 — wipe + re-seed the staff role registry. Roles first
  // because the staff Contacts (now seeded via contactStore) reference
  // roleId via StaffProfile.
  staffRoleStore.__reset();
  // Slice 7 — wipe + re-seed the CRM foundation:
  //   contact types  →  company types  →  contacts (staff + non-staff)
  //   →  staff profiles  →  companies  →  offices  →  domains
  //   →  relationships  →  notes.
  // Order matters for the registry-reference seed dependencies.
  contactTypeStore.__reset();
  companyTypeStore.__reset();
  contactStore.__reset();
  staffProfileStore.__reset();
  companyStore.__reset();
  companyOfficeStore.__reset();
  companyDomainStore.__reset();
  contactCompanyRelationshipStore.__reset();
  crmNoteStore.__reset();
  staffNoteStore.__reset();
  // Slice 4 — wipe + re-seed the invitation store. The pre-seeded
  // "Invited Sarah" demo is restored on reset so the cold-install
  // demo state survives the round trip (R9).
  invitationStore.__reset();
  // Slice 5 Phase 0 — wipe + re-seed the permission template store
  // and the user permission override store. The 5 seeded templates +
  // Jeff's demo `office.archive_staff` direct-deny override are
  // restored on reset.
  permissionTemplateStore.__reset();
  userPermissionOverrideStore.__reset();
  // Slice 8 Phase 0 — RFQ / Opportunity / Bid stores. Order: rfq first
  // (opportunities reference rfqIds), then opportunities, then bids
  // (empty seed). Phase 0 has no audit-fixture extension for RFQ events;
  // markers will appear organically as Phases 2-7 mutation handlers
  // emit them.
  rfqStore.__reset();
  opportunityStore.__reset();
  bidStore.__reset();
  // Slice 9 Phase 0 — bid documents / follow-ups / reminders /
  // notifications / status transitions. Phase 0 has no seeded fixtures
  // for these; they wire in Phases 4-8. Reset order: doc/bubble/reminder
  // /notification first, then transitions (no cross-store FK).
  documentStore.__reset();
  bidFollowUpBubbleStore.__reset();
  reminderStore.__reset();
  notificationStore.__reset();
  bidStatusTransitionStore.__reset();
  // Slice 10 / Phase C — addendum data layer. Reset after bids so the
  // seeded addenda's `matchedBidId` references land against fresh bids.
  addendumStore.__reset();
  addendumFileStore.__reset();
  // Slice 6 Phase 0 — wipe + re-seed audit (12 historical events) and
  // error log (empty seed). Audit reset runs LAST so its fixture seed
  // can rely on every prior store being at known seeded state.
  auditStore.__reset();
  errorStore.__reset();
  onboardingStore.__reset();
  return ok(undefined);
}
