// lib/hooks/useBidFollowUpBubbles.ts
//
// Slice 9 / Phase 0 — Bid follow-up bubble read hook.
// Slice 9 / Phase 7 — Mutation hook (add) alongside the P6 panel + M10
// dialog.

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mockClient,
  type AddBidFollowUpBubbleHandlerInput,
} from "@/lib/api/mock/handlers";
import { auditKeys } from "@/lib/hooks/useAuditEvents";
// Slice 9 / Phase 8 — follow-up bubble adds fire
// `bid.mentioned_in_note` notifications to the bid team.
import { notificationKeys } from "@/lib/hooks/useNotifications";

export const bidFollowUpKeys = {
  all: ["bidFollowUps"] as const,
  byBid: (bidId: string, opts?: { includeArchived?: boolean }) =>
    [...bidFollowUpKeys.all, "byBid", bidId, opts ?? {}] as const,
};

export function useBidFollowUpBubbles(
  bidId: string | undefined,
  options?: { includeArchived?: boolean },
) {
  return useQuery({
    queryKey: bidId
      ? bidFollowUpKeys.byBid(bidId, options)
      : [...bidFollowUpKeys.all, "byBid", "none"],
    queryFn: () =>
      mockClient.listBidFollowUpBubbles(bidId as string, options),
    enabled: !!bidId,
  });
}

/**
 * Slice 9 / Phase 7 — Add a categorized follow-up bubble to a bid.
 * Emits `bid_followup.added`. Invalidates the per-bid bubble list +
 * audit namespace.
 */
export function useAddBidFollowUpBubble() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AddBidFollowUpBubbleHandlerInput & {
        actorUserId?: string | null;
      },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.addBidFollowUpBubble(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: bidFollowUpKeys.byBid(vars.bidId) });
      qc.invalidateQueries({
        queryKey: bidFollowUpKeys.byBid(vars.bidId, { includeArchived: true }),
      });
      qc.invalidateQueries({ queryKey: bidFollowUpKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
