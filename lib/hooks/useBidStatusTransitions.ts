// lib/hooks/useBidStatusTransitions.ts
//
// Slice 9 / Phase 0 — Bid status transition read hook.
// Returns the chronological (newest-first) transition history for a bid.
// Backs the Phase 8 P8 Status Timeline panel.

"use client";

import { useQuery } from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import { bidKeys } from "@/lib/hooks/useBids";

export function useBidStatusTransitions(bidId: string | undefined) {
  return useQuery({
    queryKey: bidId
      ? bidKeys.statusTimeline(bidId)
      : [...bidKeys.all, "statusTimeline", "none"],
    queryFn: () => mockClient.listBidStatusTransitions(bidId as string),
    enabled: !!bidId,
  });
}
