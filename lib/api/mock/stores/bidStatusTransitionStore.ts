// lib/api/mock/stores/bidStatusTransitionStore.ts
//
// Slice 9 / Phase 0 — Append-only bid status transition log per PRD §6.6.
//
// Each row is one observed status change on a bid. The initial creation
// transition (`fromStatus: null, toStatus: 'in_progress'`) is written
// by the bid create handlers (Phase 1 onward); subsequent transitions
// are written by the M3 status-change handler (Phase 5).
//
// NO UPDATE / NO ARCHIVE — transitions are immutable history.

import type { BidStatus, BidStatusTransition } from "@/lib/api/types";
// Slice 9 / Phase 8 — seed creation + progression transitions for the
// three demo bids so the P8 timeline panel renders meaningful history
// on cold start (Apex: 1 row, Westside: 2 rows, Civic: 3 rows).
import { seedBidStatusTransitions } from "@/lib/api/mock/fixtures/bidDemoFixtures";

let transitions: BidStatusTransition[] = seedBidStatusTransitions.map(
  (t) => ({ ...t }),
);
let nextSeq = 1;

function makeTransitionId(): string {
  const id = `bid-trans-u-${String(nextSeq).padStart(3, "0")}`;
  nextSeq += 1;
  return id;
}

export interface AddBidStatusTransitionInput {
  id?: string;
  bidId: string;
  fromStatus: BidStatus | null;
  toStatus: BidStatus;
  actorUserId: string;
  contextNote?: string;
  transitionedAt?: string;
}

export const bidStatusTransitionStore = {
  getAll(): BidStatusTransition[] {
    return transitions;
  },
  list(): BidStatusTransition[] {
    return transitions;
  },
  getById(id: string): BidStatusTransition | undefined {
    return transitions.find((t) => t.id === id);
  },
  /** Newest-first by `transitionedAt`. */
  getByBidId(bidId: string): BidStatusTransition[] {
    return transitions
      .filter((t) => t.bidId === bidId)
      .slice()
      .sort((a, b) =>
        a.transitionedAt < b.transitionedAt
          ? 1
          : a.transitionedAt > b.transitionedAt
            ? -1
            : 0,
      );
  },
  add(input: AddBidStatusTransitionInput): BidStatusTransition {
    const transition: BidStatusTransition = {
      id: input.id ?? makeTransitionId(),
      bidId: input.bidId,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      actorUserId: input.actorUserId,
      contextNote: input.contextNote,
      transitionedAt: input.transitionedAt ?? new Date().toISOString(),
    };
    transitions = [...transitions, transition];
    return transition;
  },
  __reset(): void {
    transitions = seedBidStatusTransitions.map((t) => ({ ...t }));
    nextSeq = 1;
  },
};
