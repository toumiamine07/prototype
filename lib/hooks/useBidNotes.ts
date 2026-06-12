// lib/hooks/useBidNotes.ts
//
// Slice 9 / Phase 7 — Bid notes mutation hook (8th instance of the
// polymorphic notes-log pattern).
//
// Reads delegate to the existing `useCrmNotes` polymorphic hook with
// `entityType: 'bid'`; this file only ships the mutation wrapper.
// Mirrors `useAddRfqNote` / `useAddOpportunityNote` shape for
// consistency.

"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  mockClient,
  type AddBidNoteHandlerInput,
} from "@/lib/api/mock/handlers";
import { crmNoteKeys } from "@/lib/hooks/useCrmNotes";
import { auditKeys } from "@/lib/hooks/useAuditEvents";
// Slice 9 / Phase 8 — note adds may fire `bid.mentioned_in_note`
// notifications to the bid team; invalidate the bell badge.
import { notificationKeys } from "@/lib/hooks/useNotifications";

/**
 * Append-only bid note. Eighth instance of the notes-log pattern after
 * office, staff, contact, company, company_office, rfq, opportunity.
 * Emits `bid_note.added`.
 */
export function useAddBidNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AddBidNoteHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.addBidNote(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({
        queryKey: crmNoteKeys.byEntity("bid", vars.bidId),
      });
      qc.invalidateQueries({ queryKey: auditKeys.all });
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
