// lib/api/mock/handlers/notifications.ts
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

// ---------- Notification mutations (Slice 9 / Phase 8) -------------------
//
// `markNotificationRead` + `markAllNotificationsRead` are the two new
// AUDIT-emitting mutation handlers for Phase 8. The `fireNotification`
// helper (lib/notifications/fire.ts) owns the `notification.created`
// AUDIT marker — it's invoked from many bid mutation handlers above
// (createBid, changeBidStatus, assignBidEstimator,
// assignBidAssistantEstimator, addBidRecipient, removeBidRecipient,
// addBidNote, addBidFollowUpBubble, createReminder). The audit kind
// `notification.created` therefore appears in fire.ts, not in
// handlers.ts grep.
//
// `notification.read` is a Phase-8 NEW audit kind. Per Q-impl-F: fires
// per record (single batch event for markAllRead would lose recipient/
// notification id resolution in the audit log). The markAll handler
// loops through the flipped ids and emits one event per row.

export interface MarkNotificationReadHandlerInput {
  id: string;
}

export function markNotificationRead(
  input: MarkNotificationReadHandlerInput,
  actorUserId?: string | null,
): Promise<Notification | undefined> {
  const updated = notificationStore.markRead(input.id);
  if (!updated) return ok(undefined);

  // AUDIT: kind=notification.read | actor=<actorUserId> | notificationId=<id>
  emitAudit({
    kind: "notification.read",
    actorUserId: actorUserId ?? null,
    entityType: "notification",
    entityId: input.id,
    source: "notifications",
    metadata: {
      notificationId: input.id,
      kind: updated.kind,
      recipientUserId: updated.recipientUserId,
    },
  });

  return ok(updated);
}

export interface MarkAllNotificationsReadHandlerInput {
  userId: string;
}

export function markAllNotificationsRead(
  input: MarkAllNotificationsReadHandlerInput,
  actorUserId?: string | null,
): Promise<{ count: number; ids: string[] }> {
  const flipped = notificationStore.markAllReadForUser(input.userId);

  // AUDIT: kind=notification.read | actor=<actorUserId> | userId=<userId> | batchCount=<N>
  // Per Q-impl-F (plan §8): per-record emission for filter parity with
  // the Slice 8 cascade-reject pattern. Each flipped row gets its own
  // audit event so the audit log can be queried by notificationId.
  for (const id of flipped) {
    emitAudit({
      kind: "notification.read",
      actorUserId: actorUserId ?? null,
      entityType: "notification",
      entityId: id,
      source: "notifications",
      metadata: {
        notificationId: id,
        userId: input.userId,
        batchOperation: true,
        batchCount: flipped.length,
      },
    });
  }

  return ok({ count: flipped.length, ids: flipped });
}

/**
 * Slice 9 / Phase 8 — Lazy reminder due-check handler. Delegates to
 * `lib/notifications/dueCheck.ts` which enforces R7 idempotency.
 * Returns the array of NEWLY fired `reminder.due` notifications
 * (empty if nothing was newly due, or all due reminders already had
 * prior notifications).
 *
 * Invoked from `NotificationBell` click. No audit marker here — the
 * underlying `fireNotification` calls inside dueCheck emit
 * `notification.created` for each fire.
 */
export async function runReminderDueCheck(
  userId: string,
): Promise<{ fired: Notification[] }> {
  // Import lazily inside the function to avoid a top-of-file circular
  // import (dueCheck → notificationStore → handlers types). The mock
  // layer is module-scope state so this is safe.
  const { checkDueRemindersForUser } = await import(
    "@/lib/notifications/dueCheck"
  );
  const fired = checkDueRemindersForUser(userId);
  return { fired };
}
