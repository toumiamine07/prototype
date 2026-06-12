// lib/hooks/useRFQs.ts
//
// Slice 8 — RFQ READ + MUTATION hooks.
//
//   - Phase 0 shipped read-only queries.
//   - Phase 4 adds the manual match mutation hook (`useMatchRfqSender`).
//     Future phases (5+) layer Reject / AddToOpportunity / CreateBid.
//
// Cache invalidation discipline: every mutation invalidates the RFQ
// namespace (list + detail) + the audit-event namespace (mutations emit
// real `rfq.matched` events; the audit log viewer must re-fetch).

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mockClient,
  type AcceptRfqIntoOpportunityHandlerInput,
  type AddRfqNoteHandlerInput,
  type CreateBidFromRfqHandlerInput,
  type MatchRfqSenderHandlerInput,
  type RejectRfqHandlerInput,
} from "@/lib/api/mock/handlers";
import { auditKeys } from "@/lib/hooks/useAuditEvents";
import { opportunityKeys } from "@/lib/hooks/useOpportunities";
import { bidKeys } from "@/lib/hooks/useBids";
import { crmNoteKeys } from "@/lib/hooks/useCrmNotes";

export interface RFQListFilters {
  includeArchived?: boolean;
}

export const rfqKeys = {
  all: ["rfqs"] as const,
  list: (filters: RFQListFilters = {}) =>
    [...rfqKeys.all, "list", filters] as const,
  detail: (id: string) => [...rfqKeys.all, "detail", id] as const,
};

export function useRFQs(filters: RFQListFilters = {}) {
  return useQuery({
    queryKey: rfqKeys.list(filters),
    queryFn: () => mockClient.listRfqs(filters),
  });
}

export function useRFQ(id: string | undefined) {
  return useQuery({
    queryKey: id ? rfqKeys.detail(id) : [...rfqKeys.all, "detail", "none"],
    queryFn: () => mockClient.getRfq(id as string),
    enabled: !!id,
  });
}

function invalidateRfqCaches(
  qc: ReturnType<typeof useQueryClient>,
  rfqId?: string,
) {
  qc.invalidateQueries({ queryKey: rfqKeys.all });
  if (rfqId) {
    qc.invalidateQueries({ queryKey: rfqKeys.detail(rfqId) });
  }
  qc.invalidateQueries({ queryKey: auditKeys.all });
}

/**
 * Slice 8 / Phase 4 — manual sender match mutation.
 *
 * Used by:
 *   - MatchRfqSenderDialog (M1) — links to existing contact / company.
 *   - CreateContactFromRfqDialog (M2 contact) — after addContact().
 *   - CreateCompanyFromRfqDialog (M2 company) — after addCompany() + addCompanyDomain().
 *
 * Emits a single `rfq.matched` audit event per call.
 */
export function useMatchRfqSender() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: MatchRfqSenderHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.matchRfqSender(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      invalidateRfqCaches(qc, vars.rfqId);
    },
  });
}

// ----- Slice 8 / Phase 5 — decision workflow mutations --------------------

/**
 * Reject RFQ — terminal decision. Emits `rfq.rejected` audit with the
 * internal reason + a `hasDraftedEmail` flag (the email itself is NEVER
 * sent automatically — see RejectRfqDialog doctrine banner).
 */
export function useRejectRfq() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: RejectRfqHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.rejectRfq(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      invalidateRfqCaches(qc, vars.rfqId);
    },
  });
}

/**
 * Accept RFQ into an opportunity (existing or just-created). Emits
 * `rfq.accepted` + `rfq.added_to_opportunity`. Updates both sides of the
 * RFQ-to-opportunity link in a single handler call.
 */
export function useAcceptRfqIntoOpportunity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AcceptRfqIntoOpportunityHandlerInput & {
        actorUserId?: string | null;
      },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.acceptRfqIntoOpportunity(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      invalidateRfqCaches(qc, vars.rfqId);
      qc.invalidateQueries({ queryKey: opportunityKeys.all });
      qc.invalidateQueries({
        queryKey: opportunityKeys.detail(vars.opportunityId),
      });
    },
  });
}

/**
 * Create Bid directly from RFQ — skips the opportunity grouping step.
 * Emits `bid.created_direct`. The RFQ's terminal decision becomes
 * `bid_created`. `/bids/[id]` lands in Bundled Slice 9; after this
 * mutation the page stays on RFQ detail with the updated decision card.
 */
export function useCreateBidFromRfq() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: CreateBidFromRfqHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.createBidFromRfq(rest, actorUserId ?? null);
    },
    onSuccess: (data, vars) => {
      invalidateRfqCaches(qc, vars.rfqId);
      qc.invalidateQueries({ queryKey: bidKeys.all });
      if (data && "bid" in data && data.bid?.id) {
        qc.invalidateQueries({ queryKey: bidKeys.detail(data.bid.id) });
      }
    },
  });
}

/**
 * Append-only RFQ note. Sixth instance of the notes-log pattern (after
 * office, staff, contact, company, company_office). Uses the polymorphic
 * `crmNoteStore` widened in Phase 0 to accept `entityType: 'rfq'`.
 * Emits `rfq.note_added`.
 */
export function useAddRfqNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AddRfqNoteHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.addRfqNote(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({
        queryKey: crmNoteKeys.byEntity("rfq", vars.rfqId),
      });
      qc.invalidateQueries({ queryKey: auditKeys.all });
    },
  });
}
