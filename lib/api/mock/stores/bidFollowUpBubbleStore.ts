// lib/api/mock/stores/bidFollowUpBubbleStore.ts
//
// Slice 9 / Phase 0 — Categorized follow-up bubbles per bid (PRD §6.4 +
// §18.2). Distinct from `crmNoteStore`-backed bid notes: bubbles carry
// a category + optional category-specific metadata; notes are free-form
// text only.
//
// Append-only memory log. Archive marks the row hidden; no edit / no
// delete.

import type {
  BidFollowUpBubble,
  BidFollowUpCategory,
} from "@/lib/api/types";

let bubbles: BidFollowUpBubble[] = [];
let nextSeq = 1;

function makeBubbleId(): string {
  const id = `bid-followup-u-${String(nextSeq).padStart(3, "0")}`;
  nextSeq += 1;
  return id;
}

export interface AddBidFollowUpBubbleInput {
  id?: string;
  bidId: string;
  authorUserId: string;
  category: BidFollowUpCategory;
  body: string;
  metadata?: Record<string, unknown>;
  createdAt?: string;
}

export const bidFollowUpBubbleStore = {
  getAll(): BidFollowUpBubble[] {
    return bubbles;
  },
  list(): BidFollowUpBubble[] {
    return bubbles;
  },
  getById(id: string): BidFollowUpBubble | undefined {
    return bubbles.find((b) => b.id === id);
  },
  /** Newest-first by `createdAt`. Defaults to excluding archived. */
  getByBidId(
    bidId: string,
    options?: { includeArchived?: boolean },
  ): BidFollowUpBubble[] {
    return bubbles
      .filter((b) => {
        if (b.bidId !== bidId) return false;
        if (b.status === "archived" && !options?.includeArchived) return false;
        return true;
      })
      .slice()
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  add(input: AddBidFollowUpBubbleInput): BidFollowUpBubble {
    const bubble: BidFollowUpBubble = {
      id: input.id ?? makeBubbleId(),
      bidId: input.bidId,
      authorUserId: input.authorUserId,
      category: input.category,
      body: input.body,
      metadata: input.metadata,
      createdAt: input.createdAt ?? new Date().toISOString(),
      status: "active",
    };
    bubbles = [...bubbles, bubble];
    return bubble;
  },
  setStatus(
    id: string,
    status: BidFollowUpBubble["status"],
  ): BidFollowUpBubble | undefined {
    const idx = bubbles.findIndex((b) => b.id === id);
    if (idx === -1) return undefined;
    const next: BidFollowUpBubble = { ...bubbles[idx], status };
    bubbles = [...bubbles.slice(0, idx), next, ...bubbles.slice(idx + 1)];
    return next;
  },
  archive(id: string, archivedByUserId: string): BidFollowUpBubble | undefined {
    const idx = bubbles.findIndex((b) => b.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const next: BidFollowUpBubble = {
      ...bubbles[idx],
      status: "archived",
      archivedAt: now,
      archivedByUserId,
    };
    bubbles = [...bubbles.slice(0, idx), next, ...bubbles.slice(idx + 1)];
    return next;
  },
  __reset(): void {
    bubbles = [];
    nextSeq = 1;
  },
};
