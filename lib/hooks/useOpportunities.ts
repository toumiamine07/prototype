// lib/hooks/useOpportunities.ts
//
// Slice 8 — Opportunity READ + MUTATION hooks.
//
//   - Phase 0 shipped read-only queries.
//   - Phase 5 added useAddOpportunity (M4 "Create new" path).
//   - Phase 7 layers in the full opportunity decision workflow:
//     inline edits, rank manual-override + reset-to-auto, status
//     transitions (Mark on hold / Reopen), archive/restore, cascade
//     reject (M6), Convert to Bid, Remove RFQ from opportunity, and
//     the 7th instance of the polymorphic notes log.

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mockClient,
  type AddOpportunityHandlerInput,
  type AddOpportunityNoteHandlerInput,
  type ArchiveOpportunityHandlerInput,
  type CreateBidFromOpportunityHandlerInput,
  type RecomputeOpportunityRankHandlerInput,
  type RejectOpportunityHandlerInput,
  type RemoveRfqFromOpportunityHandlerInput,
  type RestoreOpportunityHandlerInput,
  type SetOpportunityRankHandlerInput,
  type SetOpportunityStatusHandlerInput,
  type UpdateOpportunityHandlerInput,
} from "@/lib/api/mock/handlers";
import { auditKeys } from "@/lib/hooks/useAuditEvents";
import { rfqKeys } from "@/lib/hooks/useRFQs";
import { bidKeys } from "@/lib/hooks/useBids";
import { crmNoteKeys } from "@/lib/hooks/useCrmNotes";

export interface OpportunityListFilters {
  includeArchived?: boolean;
}

export const opportunityKeys = {
  all: ["opportunities"] as const,
  list: (filters: OpportunityListFilters = {}) =>
    [...opportunityKeys.all, "list", filters] as const,
  detail: (id: string) =>
    [...opportunityKeys.all, "detail", id] as const,
};

export function useOpportunities(filters: OpportunityListFilters = {}) {
  return useQuery({
    queryKey: opportunityKeys.list(filters),
    queryFn: () => mockClient.listOpportunities(filters),
  });
}

export function useOpportunity(id: string | undefined) {
  return useQuery({
    queryKey: id
      ? opportunityKeys.detail(id)
      : [...opportunityKeys.all, "detail", "none"],
    queryFn: () => mockClient.getOpportunity(id as string),
    enabled: !!id,
  });
}

/**
 * Slice 8 / Phase 5 — Create a new opportunity (M4 "Create new" path).
 *
 * Used by `AcceptRfqIntoOpportunityDialog` when admin chooses to create
 * a brand-new opportunity for an RFQ rather than adding to an existing
 * one. The caller chains this with `useAcceptRfqIntoOpportunity` to
 * link the RFQ in the same admin gesture.
 *
 * Emits `opportunity.created` audit event.
 */
export function useAddOpportunity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AddOpportunityHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.addOpportunity(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: opportunityKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
    },
  });
}

// ----- Slice 8 / Phase 7 — opportunity decision workflow ------------------

function invalidateOpportunityCaches(
  qc: ReturnType<typeof useQueryClient>,
  opportunityId?: string,
) {
  qc.invalidateQueries({ queryKey: opportunityKeys.all });
  if (opportunityId) {
    qc.invalidateQueries({ queryKey: opportunityKeys.detail(opportunityId) });
  }
  qc.invalidateQueries({ queryKey: auditKeys.all });
}

/**
 * Generic inline / block-edit handler. Covers header pencil-edit on
 * `name` plus the project metadata card's three fields (description,
 * scope notes, deadline). Caller passes a `patch` of only the changed
 * fields so the audit metadata.changedFields stays accurate.
 *
 * Does NOT trigger rank recompute even on deadline edits (R8 — see
 * handler header). Admin uses the rank chip's "Reset to auto"
 * affordance if they want a refreshed auto-rank.
 */
export function useUpdateOpportunity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: UpdateOpportunityHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.updateOpportunity(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      invalidateOpportunityCaches(qc, vars.id);
    },
  });
}

/**
 * Manual rank override (R8 PM-REVIEW GATE entry point). Flips
 * `rankSource: 'manual'` when called with `source: 'manual'`. From that
 * point forward, downstream handlers (RFQ add/remove) leave the rank
 * untouched. The only path that re-flips back to 'auto' is the dedicated
 * `useRecomputeOpportunityRank` hook below.
 */
export function useSetOpportunityRank() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: SetOpportunityRankHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.setOpportunityRank(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      invalidateOpportunityCaches(qc, vars.id);
    },
  });
}

/**
 * Explicit "Reset to auto" gesture. ALWAYS overrides a manual rank —
 * this represents the admin's explicit reset action and is the only
 * handler permitted to do so per R8.
 */
export function useRecomputeOpportunityRank() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: RecomputeOpportunityRankHandlerInput & {
        actorUserId?: string | null;
      },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.recomputeOpportunityRank(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      invalidateOpportunityCaches(qc, vars.id);
    },
  });
}

/**
 * Generic status transition — used for Mark on hold + Reopen. The
 * handler does not strictly enforce the PRD §10 state machine; the UI
 * controls allowed transitions per surface.
 */
export function useSetOpportunityStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: SetOpportunityStatusHandlerInput & {
        actorUserId?: string | null;
      },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.setOpportunityStatus(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      invalidateOpportunityCaches(qc, vars.id);
    },
  });
}

export function useArchiveOpportunity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: ArchiveOpportunityHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.archiveOpportunity(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      invalidateOpportunityCaches(qc, vars.id);
    },
  });
}

export function useRestoreOpportunity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: RestoreOpportunityHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.restoreOpportunity(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      invalidateOpportunityCaches(qc, vars.id);
    },
  });
}

/**
 * Convert opportunity to bid. Emits two events (bid.created_from_opp +
 * opportunity.converted_to_bid). Invalidates both bid + opportunity
 * caches. The `/bids/[id]` route 404s in Slice 8 — handoff happens via
 * a toast and the converted-bid summary card.
 */
export function useCreateBidFromOpportunity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: CreateBidFromOpportunityHandlerInput & {
        actorUserId?: string | null;
      },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.createBidFromOpportunity(rest, actorUserId ?? null);
    },
    onSuccess: (data, vars) => {
      invalidateOpportunityCaches(qc, vars.opportunityId);
      qc.invalidateQueries({ queryKey: bidKeys.all });
      if (data && "bid" in data && data.bid?.id) {
        qc.invalidateQueries({ queryKey: bidKeys.detail(data.bid.id) });
      }
    },
  });
}

/**
 * Cascade reject (M6). Invalidates rfq + opportunity caches; the audit
 * log shows one row per cascaded RFQ + one row for the opportunity.
 */
export function useRejectOpportunity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: RejectOpportunityHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.rejectOpportunity(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      invalidateOpportunityCaches(qc, vars.opportunityId);
      qc.invalidateQueries({ queryKey: rfqKeys.all });
    },
  });
}

/**
 * Append-only opportunity note. Seventh instance of the polymorphic
 * notes-log pattern. Mirrors `useAddRfqNote` from Phase 5.
 */
export function useAddOpportunityNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AddOpportunityNoteHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.addOpportunityNote(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({
        queryKey: crmNoteKeys.byEntity("opportunity", vars.opportunityId),
      });
      qc.invalidateQueries({ queryKey: auditKeys.all });
    },
  });
}

/**
 * Per-row "Remove from opportunity" action on the Linked RFQs table.
 * Updates both sides of the link + un-progresses the RFQ to 'matched'
 * if it was 'in_opportunity'. Invalidates rfq + opportunity caches.
 */
export function useRemoveRfqFromOpportunity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: RemoveRfqFromOpportunityHandlerInput & {
        actorUserId?: string | null;
      },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.removeRfqFromOpportunity(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      invalidateOpportunityCaches(qc, vars.opportunityId);
      qc.invalidateQueries({ queryKey: rfqKeys.all });
      qc.invalidateQueries({ queryKey: rfqKeys.detail(vars.rfqId) });
    },
  });
}
