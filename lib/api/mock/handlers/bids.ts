// lib/api/mock/handlers/bids.ts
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

// ---------- Slice 9 / Phase 4 — Direct bid create (M1) -------------------
//
// `createBid` is the M1 handler invoked from the bid board's "+ Create
// bid" CTA. Separate from Slice 8's two handoff handlers
// (`createBidFromRfq`, `createBidFromOpportunity`) which fire their own
// origin-specific markers (`bid.created_direct`,
// `bid.created_from_opportunity`). Slice 9 introduces `bid.created` as
// the M1-only marker — coexists with the Slice 8 markers per PRD §6.13
// + §11 Q9. Three-marker clarity:
//   - `bid.created`                     ← direct create from M1 board
//   - `bid.created_direct`              ← RFQ M5 handoff (Slice 8)
//   - `bid.created_from_opportunity`    ← opportunity convert (Slice 8)
// Filtering by source / kind in the audit log surfaces each origin
// cleanly.

export interface CreateBidHandlerInput {
  title: string;
  officeId: string;
  estimatorContactId: string;
  assistantEstimatorContactId?: string;
  proposalRecipientContactIds: string[];
  projectCity?: string;
  projectState?: string;
  bidDueDate?: string;
  estimatedStartDate?: string;
  ndaProtected: boolean;
}

export function createBid(
  input: CreateBidHandlerInput,
  actorUserId?: string | null,
): Promise<Bid> {
  const bid = bidStore.add({
    title: input.title,
    officeId: input.officeId,
    estimatorContactId: input.estimatorContactId,
    assistantEstimatorContactId: input.assistantEstimatorContactId,
    proposalRecipientContactIds: input.proposalRecipientContactIds,
    projectCity: input.projectCity,
    projectState: input.projectState,
    bidDueDate: input.bidDueDate,
    estimatedStartDate: input.estimatedStartDate,
    ndaProtected: input.ndaProtected,
    status: "in_progress",
    createdByUserId: actorUserId ?? "system",
  });

  // AUDIT: kind=bid.created | actor=<actorUserId> | bidId=<bid.id>
  // Slice 9 / Phase 4 — NEW marker kind. Direct-create origin marker.
  // Coexists with Slice 8's bid.created_direct + bid.created_from_opportunity
  // per PRD §6.13 + §11 Q9 (kept separate for clean source filtering).
  emitAudit({
    kind: "bid.created",
    actorUserId: actorUserId ?? null,
    entityType: "bid",
    entityId: bid.id,
    source: "bids",
    metadata: {
      title: bid.title,
      officeId: bid.officeId,
      estimatorContactId: bid.estimatorContactId,
      recipientCount: bid.proposalRecipientContactIds.length,
      ndaProtected: bid.ndaProtected,
    },
  });

  // Slice 9 / Phase 8 — Notify the primary + assistant estimator (if
  // either has a linked user) that they've been assigned. Skips the
  // creator themselves to avoid "you assigned yourself" noise.
  const estimatorUserIds = resolveBidTeamUserIds(bid).filter(
    (uid) => uid !== actorUserId,
  );
  fireNotificationToMany(
    estimatorUserIds.map((recipientUserId) => ({
      kind: "bid.assigned_estimator",
      relatedEntityType: "bid",
      relatedEntityId: bid.id,
      recipientUserId,
      actorUserId: actorUserId ?? null,
      payload: {
        bidId: bid.id,
        bidTitle: bid.title,
        kind:
          resolveLinkedUserIdForContact(bid.estimatorContactId) ===
          recipientUserId
            ? "primary"
            : "assistant",
      },
    })),
  );

  return ok(bid);
}

export interface CreateBidFromRfqHandlerInput {
  rfqId: string;
  name?: string;
}

export function createBidFromRfq(
  input: CreateBidFromRfqHandlerInput,
  actorUserId?: string | null,
): Promise<{ rfq: RFQ | undefined; bid: Bid } | undefined> {
  const existing = rfqStore.getById(input.rfqId);
  if (!existing) return ok(undefined);

  // Slice 9 / Phase 1 — populate the Slice 9 bid shape with sensible
  // defaults derived from the source RFQ per PRD §5.2 prefill rules.
  // `officeId` + `estimatorContactId` are left undefined so S2's
  // "needs setup" banner surfaces the gap (PRD §6.1). The Slice 8
  // legacy field `name` is no longer written — the store's shim accepts
  // either, but new emission paths target `title` directly.
  const bidTitle =
    (input.name ?? existing.subject).trim() || existing.subject;
  const derivedRecipients = existing.matchedSenderContactId
    ? [existing.matchedSenderContactId]
    : [];
  const bid = bidStore.add({
    title: bidTitle,
    createdFromRfqId: input.rfqId,
    createdByUserId: actorUserId ?? "system",
    // Slice 9 derived defaults — none overridden by caller in Slice 8
    // call sites, so the store-side defaults govern unless the matcher
    // produced a sender contact id (used as the seed recipient).
    proposalRecipientContactIds: derivedRecipients,
    ndaProtected: false,
    status: "in_progress",
  });

  const now = new Date().toISOString();
  const decision: RFQDecision = {
    kind: "bid_created",
    decidedByUserId: actorUserId ?? "system",
    decidedAt: now,
    bidId: bid.id,
  };
  rfqStore.setDecision(input.rfqId, decision);
  const updatedRfq = rfqStore.setStatus(input.rfqId, "decided");

  // AUDIT: kind=bid.created_direct | actor=<actorUserId> | bidId=<bid.id> | rfqId=<rfqId>
  // Slice 9 / Phase 1 — Slice 8 marker preserved. Slice 9's `bid.created`
  // marker (per per-slice PRD §6.13) lands when the Phase 4 `createBid`
  // M1 handler ships; the Slice 8 handoff handlers continue emitting the
  // Slice 8 origin-specific markers unchanged. Three-marker coexistence
  // documented in PRD §11 Q9.
  emitAudit({
    kind: "bid.created_direct",
    actorUserId: actorUserId ?? null,
    entityType: "bid",
    entityId: bid.id,
    source: "bids",
    metadata: {
      rfqId: input.rfqId,
      title: bid.title,
    },
  });

  return ok({ rfq: updatedRfq, bid });
}
// ---------- Slice 9 / Phase 5 — Bid edit + status + archive + team + recipients ----
//
// Phase 5 wires the bid detail page's mutation surfaces:
//   - updateBid                  → AUDIT kind=bid.updated
//   - changeBidStatus            → AUDIT kind=bid.status_changed + BidStatusTransition write
//   - archiveBid                 → AUDIT kind=bid.archived
//   - restoreBid                 → AUDIT kind=bid.restored
//   - assignBidEstimator         → AUDIT kind=bid.estimator_changed (kind: 'primary')
//   - assignBidAssistantEstimator→ AUDIT kind=bid.estimator_changed (kind: 'assistant')
//   - addBidRecipient            → AUDIT kind=bid.recipient_added
//   - removeBidRecipient         → AUDIT kind=bid.recipient_removed
//
// Notification firing (PRD §M12 / Phase 8) is NOT wired here — these
// handlers stay handler-only this phase. Phase 8 layers notification
// cascade on top via the same emit pattern.
//
// Status transition policy (per task spec): the handler is lenient —
// any transition is accepted (the prototype favors flexibility for
// demos). A future Phase 9 may harden per PRD §15.2 state machine.

export type UpdateBidPatchInput = Partial<{
  title: string;
  projectCity: string | undefined;
  projectState: string | undefined;
  bidDueDate: string | undefined;
  estimatedStartDate: string | undefined;
  ndaProtected: boolean;
}>;

export interface UpdateBidHandlerInput {
  id: string;
  patch: UpdateBidPatchInput;
}

export function updateBid(
  input: UpdateBidHandlerInput,
  actorUserId?: string | null,
): Promise<Bid | undefined> {
  const existing = bidStore.getById(input.id);
  if (!existing) return ok(undefined);

  const changedFields = Object.keys(input.patch).filter(
    (k) => input.patch[k as keyof UpdateBidPatchInput] !== undefined,
  );

  const updated = bidStore.update(input.id, input.patch);
  if (!updated) return ok(undefined);

  // AUDIT: kind=bid.updated | actor=<actorUserId> | bidId=<id> | changedFields=<...>
  emitAudit({
    kind: "bid.updated",
    actorUserId: actorUserId ?? null,
    entityType: "bid",
    entityId: input.id,
    source: "bids",
    metadata: {
      changedFields,
    },
  });

  return ok(updated);
}

export interface ChangeBidStatusHandlerInput {
  id: string;
  toStatus: BidStatus;
  contextNote?: string;
}

export function changeBidStatus(
  input: ChangeBidStatusHandlerInput,
  actorUserId?: string | null,
): Promise<
  | {
      bid: Bid;
      transition: BidStatusTransition;
      bubbleWarning?: string;
    }
  | undefined
> {
  const existing = bidStore.getById(input.id);
  if (!existing) return ok(undefined);

  const fromStatus = existing.status;
  const updated = bidStore.setStatus(input.id, input.toStatus);
  if (!updated) return ok(undefined);

  const transition = bidStatusTransitionStore.add({
    bidId: input.id,
    fromStatus,
    toStatus: input.toStatus,
    actorUserId: actorUserId ?? "system",
    contextNote: input.contextNote,
  });

  // Slice 10 / Phase B — Auto-mirror the context note into a
  // categorized follow-up bubble when transitioning to Cancelled or
  // Lost (and only on a real status change — no-op re-confirms do not
  // duplicate the bubble). The bubble is a side-effect; if it fails,
  // the status change persists and the caller surfaces a soft warning.
  let bubbleWarning: string | undefined;
  const note = input.contextNote?.trim();
  const isReasonTarget =
    input.toStatus === "cancelled" || input.toStatus === "lost";
  const isRealTransition = fromStatus !== input.toStatus;
  if (isReasonTarget && isRealTransition && note && note.length > 0) {
    const category: BidFollowUpBubble["category"] =
      input.toStatus === "cancelled" ? "cancelled_reason" : "lost_reason";
    try {
      bidFollowUpBubbleStore.add({
        bidId: input.id,
        authorUserId: actorUserId ?? "system",
        category,
        body: note,
      });
      // AUDIT: kind=bid_followup.added | actor=<actorUserId> | bidId=<id> | category=<category>
      emitAudit({
        kind: "bid_followup.added",
        actorUserId: actorUserId ?? null,
        entityType: "bid",
        entityId: input.id,
        source: "bids",
        metadata: {
          bidId: input.id,
          category,
          source: "status_transition",
          fromStatus,
          toStatus: input.toStatus,
        },
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("[changeBidStatus] auto-bubble creation failed", err);
      bubbleWarning =
        "Status changed, but couldn't record reason bubble — add manually via the Activity log.";
    }
  }

  // AUDIT: kind=bid.status_changed | actor=<actorUserId> | bidId=<id> | from→to
  // Lenient transition policy in prototype — handler does not enforce
  // PRD §15.2 state machine. UI may surface allowed-transition hints.
  emitAudit({
    kind: "bid.status_changed",
    actorUserId: actorUserId ?? null,
    entityType: "bid",
    entityId: input.id,
    source: "bids",
    metadata: {
      fromStatus,
      toStatus: input.toStatus,
      transitionId: transition.id,
      hasContextNote: !!input.contextNote,
    },
  });

  // Slice 9 / Phase 8 — Notify the bid team (estimator + assistant) of
  // the status change. Skips the actor themselves. Per PRD §11 Q13,
  // Org Admins are NOT broadly cc'd by default — team only.
  const teamUserIds = resolveBidTeamUserIds(updated).filter(
    (uid) => uid !== actorUserId,
  );
  fireNotificationToMany(
    teamUserIds.map((recipientUserId) => ({
      kind: "bid.status_changed",
      relatedEntityType: "bid",
      relatedEntityId: updated.id,
      recipientUserId,
      actorUserId: actorUserId ?? null,
      payload: {
        bidId: updated.id,
        bidTitle: updated.title,
        fromStatus,
        toStatus: input.toStatus,
        hasContextNote: !!input.contextNote,
      },
    })),
  );

  return ok({ bid: updated, transition, bubbleWarning });
}

export interface ArchiveBidHandlerInput {
  id: string;
}

export function archiveBid(
  input: ArchiveBidHandlerInput,
  actorUserId?: string | null,
): Promise<Bid | undefined> {
  const existing = bidStore.getById(input.id);
  if (!existing) return ok(undefined);

  const updated = bidStore.archive(input.id, actorUserId ?? "system");
  if (!updated) return ok(undefined);

  // AUDIT: kind=bid.archived | actor=<actorUserId> | bidId=<id>
  emitAudit({
    kind: "bid.archived",
    actorUserId: actorUserId ?? null,
    entityType: "bid",
    entityId: input.id,
    source: "bids",
    metadata: {
      title: existing.title,
    },
  });

  return ok(updated);
}

export interface RestoreBidHandlerInput {
  id: string;
}

export function restoreBid(
  input: RestoreBidHandlerInput,
  actorUserId?: string | null,
): Promise<Bid | undefined> {
  const existing = bidStore.getById(input.id);
  if (!existing) return ok(undefined);

  const updated = bidStore.restore(input.id);
  if (!updated) return ok(undefined);

  // AUDIT: kind=bid.restored | actor=<actorUserId> | bidId=<id>
  emitAudit({
    kind: "bid.restored",
    actorUserId: actorUserId ?? null,
    entityType: "bid",
    entityId: input.id,
    source: "bids",
    metadata: {
      title: existing.title,
    },
  });

  return ok(updated);
}

export interface AssignBidEstimatorHandlerInput {
  id: string;
  estimatorContactId: string;
}

export function assignBidEstimator(
  input: AssignBidEstimatorHandlerInput,
  actorUserId?: string | null,
): Promise<Bid | undefined> {
  const existing = bidStore.getById(input.id);
  if (!existing) return ok(undefined);

  const fromEstimatorId = existing.estimatorContactId ?? null;
  const updated = bidStore.setEstimator(input.id, input.estimatorContactId);
  if (!updated) return ok(undefined);

  // AUDIT: kind=bid.estimator_changed | actor=<actorUserId> | bidId=<id> | kind=primary
  emitAudit({
    kind: "bid.estimator_changed",
    actorUserId: actorUserId ?? null,
    entityType: "bid",
    entityId: input.id,
    source: "bids",
    metadata: {
      fromEstimatorId,
      toEstimatorId: input.estimatorContactId,
      kind: "primary",
    },
  });

  // Slice 9 / Phase 8 — Notify the NEW primary estimator (if they
  // have a linked user). The OLD estimator is intentionally NOT
  // notified — they're being unassigned; out of scope for Phase 8.
  const newEstimatorUserId = resolveLinkedUserIdForContact(
    input.estimatorContactId,
  );
  if (newEstimatorUserId && newEstimatorUserId !== actorUserId) {
    fireNotification({
      kind: "bid.assigned_estimator",
      relatedEntityType: "bid",
      relatedEntityId: input.id,
      recipientUserId: newEstimatorUserId,
      actorUserId: actorUserId ?? null,
      payload: {
        bidId: input.id,
        bidTitle: updated.title,
        kind: "primary",
      },
    });
  }

  return ok(updated);
}

export interface AssignBidAssistantEstimatorHandlerInput {
  id: string;
  /** `null` clears the assistant assignment. */
  assistantEstimatorContactId: string | null;
}

export function assignBidAssistantEstimator(
  input: AssignBidAssistantEstimatorHandlerInput,
  actorUserId?: string | null,
): Promise<Bid | undefined> {
  const existing = bidStore.getById(input.id);
  if (!existing) return ok(undefined);

  const fromEstimatorId = existing.assistantEstimatorContactId ?? null;
  const updated = bidStore.setAssistantEstimator(
    input.id,
    input.assistantEstimatorContactId ?? undefined,
  );
  if (!updated) return ok(undefined);

  // AUDIT: kind=bid.estimator_changed | actor=<actorUserId> | bidId=<id> | kind=assistant
  emitAudit({
    kind: "bid.estimator_changed",
    actorUserId: actorUserId ?? null,
    entityType: "bid",
    entityId: input.id,
    source: "bids",
    metadata: {
      fromEstimatorId,
      toEstimatorId: input.assistantEstimatorContactId,
      kind: "assistant",
    },
  });

  // Slice 9 / Phase 8 — Notify the NEW assistant (if assigned + has
  // linked user). Clearing assistant (null) fires nothing.
  const newAssistantUserId = resolveLinkedUserIdForContact(
    input.assistantEstimatorContactId,
  );
  if (newAssistantUserId && newAssistantUserId !== actorUserId) {
    fireNotification({
      kind: "bid.assigned_estimator",
      relatedEntityType: "bid",
      relatedEntityId: input.id,
      recipientUserId: newAssistantUserId,
      actorUserId: actorUserId ?? null,
      payload: {
        bidId: input.id,
        bidTitle: updated.title,
        kind: "assistant",
      },
    });
  }

  return ok(updated);
}

export interface AddBidRecipientHandlerInput {
  id: string;
  contactId: string;
}

export function addBidRecipient(
  input: AddBidRecipientHandlerInput,
  actorUserId?: string | null,
): Promise<Bid | undefined> {
  const existing = bidStore.getById(input.id);
  if (!existing) return ok(undefined);

  const updated = bidStore.addRecipient(input.id, input.contactId);
  if (!updated) return ok(undefined);

  // AUDIT: kind=bid.recipient_added | actor=<actorUserId> | bidId=<id> | contactId=<...>
  emitAudit({
    kind: "bid.recipient_added",
    actorUserId: actorUserId ?? null,
    entityType: "bid",
    entityId: input.id,
    source: "bids",
    metadata: {
      contactId: input.contactId,
      newRecipientCount: updated.proposalRecipientContactIds.length,
    },
  });

  // Slice 9 / Phase 8 — Notify the primary estimator that a new
  // recipient was added (they should know who's on their proposal
  // list). Skips if estimator is the actor.
  const estimatorUserId = resolveLinkedUserIdForContact(
    updated.estimatorContactId,
  );
  if (estimatorUserId && estimatorUserId !== actorUserId) {
    fireNotification({
      kind: "bid.recipient_added",
      relatedEntityType: "bid",
      relatedEntityId: input.id,
      recipientUserId: estimatorUserId,
      actorUserId: actorUserId ?? null,
      payload: {
        bidId: input.id,
        bidTitle: updated.title,
        addedContactId: input.contactId,
        change: "added",
      },
    });
  }

  return ok(updated);
}

export interface RemoveBidRecipientHandlerInput {
  id: string;
  contactId: string;
}

export function removeBidRecipient(
  input: RemoveBidRecipientHandlerInput,
  actorUserId?: string | null,
): Promise<Bid | undefined> {
  const existing = bidStore.getById(input.id);
  if (!existing) return ok(undefined);

  const updated = bidStore.removeRecipient(input.id, input.contactId);
  if (!updated) return ok(undefined);

  // AUDIT: kind=bid.recipient_removed | actor=<actorUserId> | bidId=<id> | contactId=<...>
  emitAudit({
    kind: "bid.recipient_removed",
    actorUserId: actorUserId ?? null,
    entityType: "bid",
    entityId: input.id,
    source: "bids",
    metadata: {
      contactId: input.contactId,
      newRecipientCount: updated.proposalRecipientContactIds.length,
    },
  });

  // Slice 9 / Phase 8 — Notify the primary estimator on removal too.
  // Reuses the `bid.recipient_added` notification kind with
  // `payload.change: 'removed'` to keep the kind union narrow.
  const estimatorUserId = resolveLinkedUserIdForContact(
    updated.estimatorContactId,
  );
  if (estimatorUserId && estimatorUserId !== actorUserId) {
    fireNotification({
      kind: "bid.recipient_added",
      relatedEntityType: "bid",
      relatedEntityId: input.id,
      recipientUserId: estimatorUserId,
      actorUserId: actorUserId ?? null,
      payload: {
        bidId: input.id,
        bidTitle: updated.title,
        removedContactId: input.contactId,
        change: "removed",
      },
    });
  }

  return ok(updated);
}

export interface AddRfqNoteHandlerInput {
  rfqId: string;
  authorUserId: string;
  body: string;
}

export function addRfqNote(
  input: AddRfqNoteHandlerInput,
  actorUserId?: string | null,
): Promise<CrmNote> {
  const note = crmNoteStore.add({
    entityType: "rfq",
    entityId: input.rfqId,
    authorUserId: input.authorUserId,
    body: input.body,
  });

  // AUDIT: kind=rfq.note_added | actor=<authorUserId> | rfqId=<rfqId> | noteId=<note.id>
  emitAudit({
    kind: "rfq.note_added",
    actorUserId: actorUserId ?? input.authorUserId ?? null,
    entityType: "rfq",
    entityId: input.rfqId,
    source: "rfqs",
    metadata: {
      noteId: note.id,
      bodyPreview: input.body.slice(0, 80),
    },
  });

  return ok(note);
}
// ---------- Bid notes / follow-up bubbles / reminders (Slice 9 / Phase 7) --
//
// Phase 7 wires three independent panels on the bid detail page:
//   1. Notes — 8th instance of the polymorphic crmNote pattern with
//      `entityType: 'bid'`. Append-only.
//   2. Follow-up bubbles — categorized status updates separate from
//      notes; carries category + optional metadata (PRD §5.9 + §18.2).
//   3. Reminders — per-bid personal/team reminders with complete /
//      uncomplete / update actions (PRD §5.11).
//
// Every new handler ships BOTH a `// AUDIT: kind=...` comment marker AND
// a real `emitAudit(...)` call per the Slice 6 §1.1 going-forward
// convention.
//
// Archive variants for bid_note / bid_followup / reminder are reserved
// in the PRD but the UI does not expose them in Phase 7. Handler-side
// archives are deferred (the stores expose archive/setStatus directly
// if a future polish phase needs them).
//
// New kinds introduced (5): bid_note.added | bid_followup.added |
// reminder.created | reminder.completed | reminder.uncompleted |
// reminder.updated. (`reminder.updated` adds a 6th kind covering the
// edit-reminder dialog path.)
//
// Marker baseline pre-Phase-7:  ~103 unique kinds / 77 emitAudit sites.
// Marker baseline post-Phase-7: ~109 unique kinds / 83 emitAudit sites.

export interface AddBidNoteHandlerInput {
  bidId: string;
  authorUserId: string;
  body: string;
}

/**
 * Append-only bid note. Eighth instance of the polymorphic notes-log
 * pattern (after office, staff, contact, company, company_office, rfq,
 * opportunity). Uses the polymorphic `crmNoteStore` with
 * `entityType: 'bid'` (widened in Phase 0).
 */
export function addBidNote(
  input: AddBidNoteHandlerInput,
  actorUserId?: string | null,
): Promise<CrmNote> {
  const note = crmNoteStore.add({
    entityType: "bid",
    entityId: input.bidId,
    authorUserId: input.authorUserId,
    body: input.body,
  });

  // AUDIT: kind=bid_note.added | actor=<authorUserId> | bidId=<bidId> | noteId=<note.id>
  emitAudit({
    kind: "bid_note.added",
    actorUserId: actorUserId ?? input.authorUserId ?? null,
    entityType: "bid",
    entityId: input.bidId,
    source: "bids",
    metadata: {
      bidId: input.bidId,
      noteId: note.id,
      bodyPreview: input.body.slice(0, 80),
    },
  });

  // Slice 9 / Phase 8 — Notify the bid team (estimator + assistant) of
  // the new note.
  //
  // SIMPLIFICATION (PRD §18.5 Q6): Slice 9 defers true @-mention
  // detection. Instead, we use the "notify the team" pattern — every
  // note fires `bid.mentioned_in_note` to the estimator + assistant's
  // linked users (excluding the note author). This is intentionally
  // looser than @-mention parsing but covers the primary use case
  // ("hey team, FYI") without a mention picker UI.
  const bid = bidStore.getById(input.bidId);
  if (bid) {
    const teamUserIds = resolveBidTeamUserIds(bid).filter(
      (uid) => uid !== input.authorUserId,
    );
    fireNotificationToMany(
      teamUserIds.map((recipientUserId) => ({
        kind: "bid.mentioned_in_note",
        relatedEntityType: "bid",
        relatedEntityId: input.bidId,
        recipientUserId,
        actorUserId: input.authorUserId ?? actorUserId ?? null,
        payload: {
          bidId: input.bidId,
          bidTitle: bid.title,
          noteId: note.id,
          bodyPreview: input.body.slice(0, 80),
        },
      })),
    );
  }

  return ok(note);
}

export interface AddBidFollowUpBubbleHandlerInput {
  bidId: string;
  authorUserId: string;
  category: BidFollowUpBubble["category"];
  body: string;
  metadata?: Record<string, unknown>;
}

/**
 * Append a categorized follow-up bubble to a bid. Distinct from notes
 * (free-form) — bubbles carry a category + optional sub-metadata
 * (lostByApproxRange, whoWonIfKnown, etc.). Phase 7 ships UI for all 7
 * categories.
 */
export function addBidFollowUpBubble(
  input: AddBidFollowUpBubbleHandlerInput,
  actorUserId?: string | null,
): Promise<BidFollowUpBubble> {
  const bubble = bidFollowUpBubbleStore.add({
    bidId: input.bidId,
    authorUserId: input.authorUserId,
    category: input.category,
    body: input.body,
    metadata: input.metadata,
  });

  // AUDIT: kind=bid_followup.added | actor=<authorUserId> | bidId=<bidId> | followUpId=<bubble.id> | category=<category>
  emitAudit({
    kind: "bid_followup.added",
    actorUserId: actorUserId ?? input.authorUserId ?? null,
    entityType: "bid",
    entityId: input.bidId,
    source: "bids",
    metadata: {
      bidId: input.bidId,
      followUpId: bubble.id,
      category: input.category,
      bodyPreview: input.body.slice(0, 80),
    },
  });

  // Slice 9 / Phase 8 — Notify the bid team of the new follow-up
  // bubble. Reuses the `bid.mentioned_in_note` notification kind to
  // keep the kind union narrow (the row formatter inspects
  // `payload.bubbleCategory` to render "logged a {category} update"
  // vs the generic "mentioned you in a note").
  const bid = bidStore.getById(input.bidId);
  if (bid) {
    const teamUserIds = resolveBidTeamUserIds(bid).filter(
      (uid) => uid !== input.authorUserId,
    );
    fireNotificationToMany(
      teamUserIds.map((recipientUserId) => ({
        kind: "bid.mentioned_in_note",
        relatedEntityType: "bid",
        relatedEntityId: input.bidId,
        recipientUserId,
        actorUserId: input.authorUserId ?? actorUserId ?? null,
        payload: {
          bidId: input.bidId,
          bidTitle: bid.title,
          followUpId: bubble.id,
          bubbleCategory: input.category,
          bodyPreview: input.body.slice(0, 80),
        },
      })),
    );
  }

  return ok(bubble);
}

export interface CreateReminderHandlerInput {
  parentType: "bid";
  parentId: string;
  title: string;
  description?: string;
  dueAt: string;
  ownerType: "personal" | "team";
  /** Required when ownerType === 'personal'. */
  ownerUserId?: string;
  createdByUserId: string;
}

/**
 * Create a per-bid reminder. Owner is either a specific user
 * ('personal' + ownerUserId) or the bid team ('team', ownerUserId
 * undefined). Phase 7 reads the current user from the session at the
 * UI layer and passes it through.
 */
export function createReminder(
  input: CreateReminderHandlerInput,
  actorUserId?: string | null,
): Promise<Reminder> {
  const reminder = reminderStore.add({
    parentType: input.parentType,
    parentId: input.parentId,
    title: input.title,
    description: input.description,
    dueAt: input.dueAt,
    ownerType: input.ownerType,
    ownerUserId: input.ownerType === "personal" ? input.ownerUserId : undefined,
    createdByUserId: input.createdByUserId,
  });

  // AUDIT: kind=reminder.created | actor=<actorUserId> | bidId=<parentId> | reminderId=<reminder.id> | ownerType=<ownerType> | dueAt=<dueAt>
  emitAudit({
    kind: "reminder.created",
    actorUserId: actorUserId ?? input.createdByUserId ?? null,
    entityType: "reminder",
    entityId: reminder.id,
    source: "bids",
    metadata: {
      parentType: input.parentType,
      parentId: input.parentId,
      reminderId: reminder.id,
      ownerType: input.ownerType,
      dueAt: input.dueAt,
      title: input.title,
    },
  });

  // Slice 9 / Phase 8 — Reminder "assigned" notification fires AT
  // CREATE TIME (per plan §2 / PRD §5.14). The `reminder.due`
  // notification fires lazily via dueCheck on bell open. Two paths:
  //   - personal owner ≠ creator → notify the assigned owner
  //   - team-owned                → notify every team member ≠ creator
  // Either path reuses the `reminder.due` notification kind with
  // `payload.event: 'assigned'` so the row formatter can differentiate
  // ("Reminder assigned: {title}" vs "Reminder due: {title}").
  const bid = bidStore.getById(input.parentId);
  if (bid) {
    const bidTitle = bid.title;
    const reminderPayload = {
      reminderId: reminder.id,
      bidId: input.parentId,
      bidTitle,
      dueAt: input.dueAt,
      title: input.title,
      event: "assigned" as const,
    };
    if (
      input.ownerType === "personal" &&
      input.ownerUserId &&
      input.ownerUserId !== input.createdByUserId
    ) {
      fireNotification({
        kind: "reminder.due",
        relatedEntityType: "reminder",
        relatedEntityId: reminder.id,
        recipientUserId: input.ownerUserId,
        actorUserId: input.createdByUserId ?? actorUserId ?? null,
        payload: reminderPayload,
      });
    } else if (input.ownerType === "team") {
      const teamUserIds = resolveBidTeamUserIds(bid).filter(
        (uid) => uid !== input.createdByUserId,
      );
      fireNotificationToMany(
        teamUserIds.map((recipientUserId) => ({
          kind: "reminder.due",
          relatedEntityType: "reminder",
          relatedEntityId: reminder.id,
          recipientUserId,
          actorUserId: input.createdByUserId ?? actorUserId ?? null,
          payload: reminderPayload,
        })),
      );
    }
  }

  return ok(reminder);
}

export interface CompleteReminderHandlerInput {
  id: string;
  actingUserId: string;
}

export function completeReminder(
  input: CompleteReminderHandlerInput,
  actorUserId?: string | null,
): Promise<Reminder | undefined> {
  const updated = reminderStore.complete(input.id, input.actingUserId);
  if (!updated) return ok(undefined);

  // AUDIT: kind=reminder.completed | actor=<actingUserId> | reminderId=<id> | bidId=<parentId>
  emitAudit({
    kind: "reminder.completed",
    actorUserId: actorUserId ?? input.actingUserId ?? null,
    entityType: "reminder",
    entityId: input.id,
    source: "bids",
    metadata: {
      reminderId: input.id,
      parentType: updated.parentType,
      parentId: updated.parentId,
    },
  });

  return ok(updated);
}

export interface UncompleteReminderHandlerInput {
  id: string;
}

export function uncompleteReminder(
  input: UncompleteReminderHandlerInput,
  actorUserId?: string | null,
): Promise<Reminder | undefined> {
  const updated = reminderStore.uncomplete(input.id);
  if (!updated) return ok(undefined);

  // AUDIT: kind=reminder.uncompleted | actor=<actorUserId> | reminderId=<id> | bidId=<parentId>
  emitAudit({
    kind: "reminder.uncompleted",
    actorUserId: actorUserId ?? null,
    entityType: "reminder",
    entityId: input.id,
    source: "bids",
    metadata: {
      reminderId: input.id,
      parentType: updated.parentType,
      parentId: updated.parentId,
    },
  });

  return ok(updated);
}

export interface UpdateReminderHandlerInput {
  id: string;
  patch: {
    title?: string;
    description?: string;
    dueAt?: string;
    ownerType?: "personal" | "team";
    ownerUserId?: string;
  };
}

export function updateReminder(
  input: UpdateReminderHandlerInput,
  actorUserId?: string | null,
): Promise<Reminder | undefined> {
  const updated = reminderStore.update(input.id, input.patch);
  if (!updated) return ok(undefined);

  // AUDIT: kind=reminder.updated | actor=<actorUserId> | reminderId=<id> | bidId=<parentId>
  emitAudit({
    kind: "reminder.updated",
    actorUserId: actorUserId ?? null,
    entityType: "reminder",
    entityId: input.id,
    source: "bids",
    metadata: {
      reminderId: input.id,
      parentType: updated.parentType,
      parentId: updated.parentId,
      changedFields: Object.keys(input.patch),
    },
  });

  return ok(updated);
}
