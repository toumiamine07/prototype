// lib/api/mock/handlers/opportunities.ts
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

// ---------- Opportunity decision mutation handlers (Slice 8 / Phase 7) ----
//
// Phase 7 closes Slice 8 (modulo Phase 8 polish) with the full opportunity
// decision workflow: inline edits (name, project metadata), rank manual
// override + reset-to-auto, status transitions (Mark on hold / Reopen),
// archive/restore, cascade reject (M6 with row-per-RFQ audit emissions),
// Convert to Bid (placeholder bid via bidStore), Remove RFQ from
// opportunity, and the 7th instance of the polymorphic notes log.
//
// PM-REVIEW GATE per plan §R8:
//   The opportunity's `rankSource: 'auto' | 'manual'` discriminator is the
//   load-bearing flag for rank manual-override preservation. Any handler
//   path that auto-recomputes rank MUST check `rankSource === 'manual'`
//   and SKIP recompute. The dedicated `recomputeOpportunityRank` handler
//   is the ONLY path that overrides a manual rank — it represents the
//   admin's explicit "Reset to auto" gesture.
//
//   The setOpportunityRank handler with `source: 'manual'` is what flips
//   the flag to 'manual'; from that point forward, downstream handlers
//   (addRfqsToOpportunity from Phase 5, removeRfqFromOpportunity below)
//   leave the rank untouched. Silent data-loss class — guarded.
//
// Phase 7 introduces 10 new unique kinds + 12 new emitAudit call sites
// (the 10 + 2 cascade-reuses: opportunity.ranked has 2 sites; the
// rejectOpportunity loop reuses the existing rfq.rejected kind once).
//
// Marker baseline pre-Phase-7:  78 unique kinds + 49 emitAudit call sites.
// Marker baseline post-Phase-7: 88 unique kinds + 61 emitAudit call sites.
//
// Every new handler honors the Slice 6 §1.1 going-forward emission
// convention: a `// AUDIT: kind=...` comment marker PLUS a real
// `emitAudit(...)` call paired right after each store write.

export type UpdateOpportunityPatchInput = Partial<{
  name: string;
  projectDescription: string | undefined;
  scopeNotes: string | undefined;
  deadline: string | undefined;
  senderCompanyId: string | undefined;
}>;

export interface UpdateOpportunityHandlerInput {
  id: string;
  patch: UpdateOpportunityPatchInput;
}

/**
 * Inline / block-edit handler for opportunity scalar fields. Covers:
 *   - Header pencil-edit on `name`
 *   - Project metadata block-edit (description / scope notes / deadline)
 *
 * Does NOT auto-recompute rank even when deadline changes. The Phase 7
 * UI surfaces a separate "Reset to auto" affordance; auto-recompute on
 * scalar edits is intentionally deferred to keep R8 simple: any rank
 * change is admin-driven.
 *
 * Emits a single `opportunity.updated` event with `changedFields` for
 * downstream audit filtering.
 */
export function updateOpportunity(
  input: UpdateOpportunityHandlerInput,
  actorUserId?: string | null,
): Promise<Opportunity | undefined> {
  const existing = opportunityStore.getById(input.id);
  if (!existing) return ok(undefined);

  // Filter to fields actually present in the patch so the audit metadata
  // accurately reflects what changed (omit untouched keys even if the
  // dialog wired them).
  const changedFields = Object.keys(input.patch).filter(
    (k) => input.patch[k as keyof UpdateOpportunityPatchInput] !== undefined,
  );

  const updated = opportunityStore.update(input.id, input.patch);
  if (!updated) return ok(undefined);

  // AUDIT: kind=opportunity.updated | actor=<actorUserId> | opportunityId=<id> | changedFields=<...>
  emitAudit({
    kind: "opportunity.updated",
    actorUserId: actorUserId ?? null,
    entityType: "opportunity",
    entityId: input.id,
    source: "rfqs",
    metadata: {
      changedFields,
    },
  });

  return ok(updated);
}

export interface SetOpportunityRankHandlerInput {
  id: string;
  rank: number;
  source: "manual" | "auto";
}

/**
 * Manual rank override (the R8 PM-REVIEW GATE entry point).
 *
 * When source === 'manual', `Opportunity.rankSource` flips to 'manual'.
 * From that point forward, downstream handlers must NOT auto-recompute
 * rank — the override is preserved across `addRfqsToOpportunity` (Phase
 * 5) and `removeRfqFromOpportunity` (Phase 7 below) calls. The only path
 * that overrides a manual rank is the dedicated
 * `recomputeOpportunityRank` handler (admin's explicit "Reset to auto"
 * gesture).
 *
 * The store clamps rank to 0..100. Negative or >100 values are silently
 * coerced — the UI also bounds the input but the handler is defensive.
 */
export function setOpportunityRank(
  input: SetOpportunityRankHandlerInput,
  actorUserId?: string | null,
): Promise<Opportunity | undefined> {
  const existing = opportunityStore.getById(input.id);
  if (!existing) return ok(undefined);

  const previousRank = existing.rank;
  const previousSource = existing.rankSource;
  const updated = opportunityStore.setRank({
    id: input.id,
    rank: input.rank,
    source: input.source,
  });
  if (!updated) return ok(undefined);

  // AUDIT: kind=opportunity.ranked | actor=<actorUserId> | opportunityId=<id> | source=<manual|auto>
  emitAudit({
    kind: "opportunity.ranked",
    actorUserId: actorUserId ?? null,
    entityType: "opportunity",
    entityId: input.id,
    source: "rfqs",
    metadata: {
      rank: updated.rank,
      rankSource: updated.rankSource,
      previousRank,
      previousSource,
      origin: "manual-edit",
    },
  });

  return ok(updated);
}

export interface RecomputeOpportunityRankHandlerInput {
  id: string;
}

/**
 * Explicit "Reset to auto" handler. ALWAYS overrides `rankSource ===
 * 'manual'` — this is the only handler that respects the admin's
 * explicit reset gesture. Recomputes via the pure `computeRank` helper
 * using the current linked-RFQs + contacts + companies snapshot. Sets
 * `rankSource: 'auto'` on success.
 *
 * Emits `opportunity.ranked` with `origin: 'auto-reset'` so the audit
 * log distinguishes the two paths.
 */
export function recomputeOpportunityRank(
  input: RecomputeOpportunityRankHandlerInput,
  actorUserId?: string | null,
): Promise<Opportunity | undefined> {
  const existing = opportunityStore.getById(input.id);
  if (!existing) return ok(undefined);

  // Build the input snapshot for the pure helper.
  const allRfqs = rfqStore.getAll({ includeArchived: true });
  const linkedRfqs = allRfqs.filter((r) => existing.rfqIds.includes(r.id));
  const contacts = contactStore.getAll({ includeArchived: true });
  const companies = companyStore.getAll({ includeArchived: true });

  const nextRank = computeRank({
    opportunity: existing,
    rfqs: linkedRfqs,
    contacts,
    companies,
    generalContractorCompanyTypeId: COMPANY_TYPE_GENERAL_CONTRACTOR_ID,
    clientContactContactTypeId: CONTACT_TYPE_CLIENT_ID,
  });

  const previousRank = existing.rank;
  const previousSource = existing.rankSource;
  const updated = opportunityStore.setRank({
    id: input.id,
    rank: nextRank,
    source: "auto",
  });
  if (!updated) return ok(undefined);

  // AUDIT: kind=opportunity.ranked | actor=<actorUserId> | opportunityId=<id> | origin=auto-reset
  emitAudit({
    kind: "opportunity.ranked",
    actorUserId: actorUserId ?? null,
    entityType: "opportunity",
    entityId: input.id,
    source: "rfqs",
    metadata: {
      rank: updated.rank,
      rankSource: updated.rankSource,
      previousRank,
      previousSource,
      origin: "auto-reset",
    },
  });

  return ok(updated);
}

export interface SetOpportunityStatusHandlerInput {
  id: string;
  /** Allowed Phase 7 transitions:
   *    new | accepted | under_review → on_hold      (Mark on hold)
   *    on_hold                       → new          (Reopen — chosen
   *                                                  reactivation target
   *                                                  per plan §S5 best
   *                                                  judgment)
   *  Strict state-machine enforcement is left to PRD §10; the handler
   *  documents but does not gate, mirroring the Slice 7 archive pattern. */
  status: OpportunityStatus;
}

export function setOpportunityStatus(
  input: SetOpportunityStatusHandlerInput,
  actorUserId?: string | null,
): Promise<Opportunity | undefined> {
  const existing = opportunityStore.getById(input.id);
  if (!existing) return ok(undefined);

  const previousStatus = existing.status;
  const updated = opportunityStore.setStatus(input.id, input.status);
  if (!updated) return ok(undefined);

  // AUDIT: kind=opportunity.status_changed | actor=<actorUserId> | opportunityId=<id> | from→to
  emitAudit({
    kind: "opportunity.status_changed",
    actorUserId: actorUserId ?? null,
    entityType: "opportunity",
    entityId: input.id,
    source: "rfqs",
    metadata: {
      from: previousStatus,
      to: updated.status,
    },
  });

  return ok(updated);
}

export interface ArchiveOpportunityHandlerInput {
  id: string;
}

export function archiveOpportunity(
  input: ArchiveOpportunityHandlerInput,
  actorUserId?: string | null,
): Promise<Opportunity | undefined> {
  const existing = opportunityStore.getById(input.id);
  if (!existing) return ok(undefined);

  const previousStatus = existing.status;
  const updated = opportunityStore.setStatus(input.id, "archived");
  if (!updated) return ok(undefined);

  // AUDIT: kind=opportunity.archived | actor=<actorUserId> | opportunityId=<id>
  emitAudit({
    kind: "opportunity.archived",
    actorUserId: actorUserId ?? null,
    entityType: "opportunity",
    entityId: input.id,
    source: "rfqs",
    metadata: {
      name: updated.name,
      previousStatus,
    },
  });

  return ok(updated);
}

export interface RestoreOpportunityHandlerInput {
  id: string;
}

export function restoreOpportunity(
  input: RestoreOpportunityHandlerInput,
  actorUserId?: string | null,
): Promise<Opportunity | undefined> {
  const existing = opportunityStore.getById(input.id);
  if (!existing) return ok(undefined);

  // Plan §S5 best judgment: restore lands on 'new' since we don't track a
  // pre-archive status. Admin can then mark-on-hold / decide if needed.
  const updated = opportunityStore.setStatus(input.id, "new");
  if (!updated) return ok(undefined);

  // AUDIT: kind=opportunity.restored | actor=<actorUserId> | opportunityId=<id>
  emitAudit({
    kind: "opportunity.restored",
    actorUserId: actorUserId ?? null,
    entityType: "opportunity",
    entityId: input.id,
    source: "rfqs",
    metadata: {
      name: updated.name,
    },
  });

  return ok(updated);
}

export interface CreateBidFromOpportunityHandlerInput {
  opportunityId: string;
  /** Defaults to opportunity.name when omitted. */
  name?: string;
}

/**
 * Convert opportunity to bid. Creates a placeholder Bid record in the
 * bidStore (Slice 9 fleshes out the shape), flips the opportunity status
 * to 'converted_to_bid', and links via `opportunity.bidId`.
 *
 * PRD-recommendation honored: linked RFQs are NOT cascaded into 'decided'
 * status. The opportunity status is the source of truth post-conversion;
 * RFQs remain in 'in_opportunity' so the opportunity-to-RFQ link stays
 * traceable. Documented for the Slice 9 implementor.
 *
 * Emits TWO events per call:
 *   - `bid.created_from_opportunity` (source: bids, entity: bid)
 *   - `opportunity.converted_to_bid` (source: rfqs, entity: opportunity)
 *
 * The two-event pattern mirrors `acceptRfqIntoOpportunity` from Phase 5
 * (which emits rfq.accepted + rfq.added_to_opportunity). Row-per-event
 * makes the audit log filter cleanly per side of the transition.
 */
export function createBidFromOpportunity(
  input: CreateBidFromOpportunityHandlerInput,
  actorUserId?: string | null,
): Promise<{ opportunity: Opportunity | undefined; bid: Bid } | undefined> {
  const existing = opportunityStore.getById(input.opportunityId);
  if (!existing) return ok(undefined);

  // Slice 9 / Phase 1 — populate Slice 9 bid shape with derived defaults
  // per PRD §5.2 prefill rules:
  //   - title:           input.name OR opportunity.name
  //   - recipients:      opportunity.senderContactIds (clients on the opp)
  //   - bidDueDate:      opportunity.deadline (if set)
  //   - ndaProtected:    false (admin sets via M1/edit)
  //   - office/estimator: undefined → S2 "needs setup" banner per §6.1
  const bidTitle = (input.name ?? existing.name).trim() || existing.name;
  const bid = bidStore.add({
    title: bidTitle,
    createdFromOpportunityId: input.opportunityId,
    createdByUserId: actorUserId ?? "system",
    proposalRecipientContactIds: existing.senderContactIds ?? [],
    bidDueDate: existing.deadline,
    ndaProtected: false,
    status: "in_progress",
  });

  opportunityStore.setBidId(input.opportunityId, bid.id);
  const updated = opportunityStore.setStatus(
    input.opportunityId,
    "converted_to_bid",
  );

  // AUDIT: kind=bid.created_from_opportunity | actor=<actorUserId> | bidId=<bid.id> | opportunityId=<id>
  // Slice 9 / Phase 1 — Slice 8 marker preserved unchanged. Slice 9's
  // `bid.created` marker (per per-slice PRD §6.13) lands when the
  // Phase 4 `createBid` M1 handler ships. Three-marker coexistence
  // documented in PRD §11 Q9.
  emitAudit({
    kind: "bid.created_from_opportunity",
    actorUserId: actorUserId ?? null,
    entityType: "bid",
    entityId: bid.id,
    source: "bids",
    metadata: {
      opportunityId: input.opportunityId,
      title: bid.title,
      rfqCount: existing.rfqIds.length,
    },
  });

  // AUDIT: kind=opportunity.converted_to_bid | actor=<actorUserId> | opportunityId=<id> | bidId=<bid.id>
  emitAudit({
    kind: "opportunity.converted_to_bid",
    actorUserId: actorUserId ?? null,
    entityType: "opportunity",
    entityId: input.opportunityId,
    source: "rfqs",
    metadata: {
      bidId: bid.id,
      rfqCount: existing.rfqIds.length,
    },
  });

  return ok({ opportunity: updated, bid });
}

export interface RejectOpportunityHandlerInput {
  opportunityId: string;
  reason: string;
}

/**
 * Cascade reject — M6.
 *
 * Atomic from the admin's gesture but executes as N+1 store writes:
 *   1. Flip each linked RFQ that isn't already terminal into 'rejected'
 *      with a `kind: 'rejected'` decision marking the cascade origin.
 *   2. Flip the opportunity to 'rejected'.
 *
 * Per PRD §M6: this does NOT auto-draft per-RFQ reject emails. Admin
 * must visit each RFQ individually to draft + copy a reply. The UI's
 * cascade banner makes this explicit.
 *
 * Audit emissions:
 *   - One `rfq.rejected` per cascaded RFQ (row-per-RFQ for filter
 *     granularity; matches plan §R15 row-per-RFQ recommendation).
 *   - One `opportunity.rejected` for the opportunity.
 *
 * Phase 7 reuses the existing `rfq.rejected` kind (Slice 5) — no new
 * unique kind. The new unique kind here is `opportunity.rejected`.
 */
export function rejectOpportunity(
  input: RejectOpportunityHandlerInput,
  actorUserId?: string | null,
): Promise<Opportunity | undefined> {
  const existing = opportunityStore.getById(input.opportunityId);
  if (!existing) return ok(undefined);

  const allRfqs = rfqStore.getAll({ includeArchived: true });
  const linkedRfqs = allRfqs.filter((r) =>
    existing.rfqIds.includes(r.id),
  );
  const now = new Date().toISOString();

  // Cascade — only re-reject RFQs not already in a terminal state.
  let cascadeCount = 0;
  for (const rfq of linkedRfqs) {
    if (rfq.status === "rejected" || rfq.status === "decided") continue;

    const decision: RFQDecision = {
      kind: "rejected",
      decidedByUserId: actorUserId ?? "system",
      decidedAt: now,
      reason: `Cascade from opportunity rejection: ${input.reason}`,
      opportunityId: input.opportunityId,
    };
    rfqStore.setDecision(rfq.id, decision);
    rfqStore.setStatus(rfq.id, "rejected");
    cascadeCount += 1;

    // AUDIT: kind=rfq.rejected | actor=<actorUserId> | rfqId=<rfq.id> | cascadedFromOpportunityId=<id>
    emitAudit({
      kind: "rfq.rejected",
      actorUserId: actorUserId ?? null,
      entityType: "rfq",
      entityId: rfq.id,
      source: "rfqs",
      metadata: {
        reason: input.reason,
        hasDraftedEmail: false,
        cascadedFromOpportunityId: input.opportunityId,
      },
    });
  }

  const updated = opportunityStore.setStatus(
    input.opportunityId,
    "rejected",
  );

  // AUDIT: kind=opportunity.rejected | actor=<actorUserId> | opportunityId=<id> | cascadeRfqCount=<n>
  emitAudit({
    kind: "opportunity.rejected",
    actorUserId: actorUserId ?? null,
    entityType: "opportunity",
    entityId: input.opportunityId,
    source: "rfqs",
    metadata: {
      reason: input.reason,
      cascadeRfqCount: cascadeCount,
      totalLinkedRfqCount: linkedRfqs.length,
    },
  });

  return ok(updated);
}

export interface AddOpportunityNoteHandlerInput {
  opportunityId: string;
  authorUserId: string;
  body: string;
}

/**
 * Append-only opportunity note. Seventh instance of the notes-log
 * pattern (office, staff, contact, company, company_office, rfq, now
 * opportunity). Uses the polymorphic `crmNoteStore` widened in Phase 0
 * to accept `entityType: 'opportunity'`.
 *
 * Mirrors `addRfqNote` from Phase 5 exactly — separate handler rather
 * than extending the generic `addCrmNote` switch so the kind discovery
 * via grep stays self-evident.
 */
export function addOpportunityNote(
  input: AddOpportunityNoteHandlerInput,
  actorUserId?: string | null,
): Promise<CrmNote> {
  const note = crmNoteStore.add({
    entityType: "opportunity",
    entityId: input.opportunityId,
    authorUserId: input.authorUserId,
    body: input.body,
  });

  // AUDIT: kind=opportunity.note_added | actor=<authorUserId> | opportunityId=<id> | noteId=<note.id>
  emitAudit({
    kind: "opportunity.note_added",
    actorUserId: actorUserId ?? input.authorUserId ?? null,
    entityType: "opportunity",
    entityId: input.opportunityId,
    source: "rfqs",
    metadata: {
      noteId: note.id,
      bodyPreview: input.body.slice(0, 80),
    },
  });

  return ok(note);
}

export interface RemoveRfqFromOpportunityHandlerInput {
  opportunityId: string;
  rfqId: string;
}

/**
 * Unlink RFQ from opportunity (S5 per-row "Remove" action).
 *
 * 1. Remove the rfqId from `Opportunity.rfqIds`.
 * 2. Clear `rfq.opportunityId`.
 * 3. If RFQ status was 'in_opportunity', transition to 'matched' (per
 *    PRD §5.10 recovery rule — admin can re-route or re-decide).
 *    Don't move from terminal states (decided / rejected).
 *
 * R8: Does NOT auto-recompute rank. When the opportunity has a manual
 * override, this matches PRD §5.6 preservation requirement (silent
 * data-loss class avoided). When it has an auto rank, admin can press
 * "Reset to auto" on the header card to recompute.
 *
 * Emits `rfq.removed_from_opportunity` only — single event per call.
 */
export function removeRfqFromOpportunity(
  input: RemoveRfqFromOpportunityHandlerInput,
  actorUserId?: string | null,
): Promise<Opportunity | undefined> {
  const opp = opportunityStore.getById(input.opportunityId);
  if (!opp) return ok(undefined);
  const rfq = rfqStore.getById(input.rfqId);
  if (!rfq) return ok(undefined);

  opportunityStore.removeRfqId(input.opportunityId, input.rfqId);
  rfqStore.setOpportunityId(input.rfqId, null);

  // Only un-progress the RFQ if it was still "in_opportunity"; terminal
  // states (decided / rejected) keep their decision history.
  if (rfq.status === "in_opportunity") {
    rfqStore.setStatus(input.rfqId, "matched");
  }

  const updated = opportunityStore.getById(input.opportunityId);

  // AUDIT: kind=rfq.removed_from_opportunity | actor=<actorUserId> | opportunityId=<id> | rfqId=<rfqId>
  emitAudit({
    kind: "rfq.removed_from_opportunity",
    actorUserId: actorUserId ?? null,
    entityType: "rfq",
    entityId: input.rfqId,
    source: "rfqs",
    metadata: {
      opportunityId: input.opportunityId,
      previousRfqStatus: rfq.status,
    },
  });

  return ok(updated);
}
