// lib/api/mock/stores/bidStore.ts
//
// Slice 9 / Phase 0 — Bid store EXTENSION (from Slice 8 placeholder to
// full PRD §15.1 shape).
//
// Slice 8 stored a 7-field placeholder (id / organizationId / name /
// status / createdFrom*+createdBy* / timestamps). Slice 9 extends to
// the full bid shape: title (renamed from name), officeId, estimator,
// assistant, proposalRecipientContactIds, project city/state, dates,
// NDA flag, 7-state status, archive fields.
//
// BACKWARD-COMPAT SHIM (R1 — load-bearing for Slice 8 regression):
//   `add()` accepts EITHER a Slice-9-shape input OR a Slice-8-shape
//   input (legacy `name` field, no `proposalRecipientContactIds`, no
//   `ndaProtected`). The shim:
//     - copies `name` → `title` (rename)
//     - defaults `proposalRecipientContactIds` to []
//     - defaults `ndaProtected` to false
//     - leaves `officeId` / `estimatorContactId` undefined (M1 requires;
//       S2 "needs setup" banner per PRD §6.1 surfaces the gap)
//   Idempotent — running on an already-Slice-9 record is a no-op.
//
// Slice 8 handoff handlers (`createBidFromOpportunity`,
// `createBidFromRfq`) are updated in Phase 1 to write Slice 9 shape
// directly with sensible derived defaults per PRD §5.2 prefill rules.

import type { Bid, BidStatus } from "@/lib/api/types";
import { seedBids } from "@/lib/api/mock/fixtures/bidDemoFixtures";

// Slice 9 / Phase 3 — Seed the store from `bidDemoFixtures`. Phase 0
// shipped the extended store with an empty initial array (the board
// only had a placeholder). Phase 3 introduces 3 cold-start bids so
// the new board renders demoable rows without requiring a Slice 8
// handoff to populate. Each row is cloned defensively so test resets
// produce identical seed state.
let bids: Bid[] = seedBids.map((b) => ({ ...b }));
let nextSeq = 1;

function makeBidId(): string {
  const id = `bid-u-${String(nextSeq).padStart(3, "0")}`;
  nextSeq += 1;
  return id;
}

const ORG_ID = "org-001";

/**
 * Phase 0 input shape — supports BOTH legacy Slice 8 calls (`name`
 * only) AND Slice 9 calls (full shape). The shim in `add()` resolves
 * to canonical Slice 9 shape before persisting.
 */
export interface AddBidInput {
  id?: string;
  organizationId?: string;
  /** Slice 9 canonical. Use this for new code. */
  title?: string;
  /** Slice 8 legacy — copied into `title` by the shim. */
  name?: string;
  status?: BidStatus;
  officeId?: string;
  estimatorContactId?: string;
  assistantEstimatorContactId?: string;
  proposalRecipientContactIds?: string[];
  projectCity?: string;
  projectState?: string;
  bidDueDate?: string;
  estimatedStartDate?: string;
  ndaProtected?: boolean;
  createdFromOpportunityId?: string;
  createdFromRfqId?: string;
  createdByUserId: string;
}

export type UpdateBidPatch = Partial<
  Pick<
    Bid,
    | "title"
    | "status"
    | "officeId"
    | "estimatorContactId"
    | "assistantEstimatorContactId"
    | "proposalRecipientContactIds"
    | "projectCity"
    | "projectState"
    | "bidDueDate"
    | "estimatedStartDate"
    | "ndaProtected"
  >
>;

/**
 * Idempotent backward-compat shim for any stray Slice 8 placeholder
 * record. Phase 0 of Slice 9 has no seeded bids, but runtime-created
 * Slice 8 handoff records (from createBidFromOpportunity /
 * createBidFromRfq invocations BEFORE Phase 1 updates them) may carry
 * the legacy shape. The shim copies `name` → `title` and defaults the
 * new fields conservatively.
 */
function migrateLegacyBid(b: Bid & { name?: string }): Bid {
  let migrated = b;
  // Only mutate when actually drifted from Slice 9 canonical shape.
  if (typeof migrated.title !== "string" && typeof migrated.name === "string") {
    migrated = { ...migrated, title: migrated.name };
  }
  if (!Array.isArray(migrated.proposalRecipientContactIds)) {
    migrated = { ...migrated, proposalRecipientContactIds: [] };
  }
  if (typeof migrated.ndaProtected !== "boolean") {
    migrated = { ...migrated, ndaProtected: false };
  }
  // Strip legacy `name` if present so the persisted record matches the
  // Slice 9 type exactly.
  if ("name" in migrated) {
    const { name: _legacyName, ...rest } = migrated as Bid & { name?: string };
    void _legacyName;
    migrated = rest as Bid;
  }
  return migrated;
}

export const bidStore = {
  getAll(): Bid[] {
    return bids;
  },
  /** Slice 9 alias for parity with other Phase 0 store APIs. */
  list(): Bid[] {
    return bids;
  },
  getById(id: string): Bid | undefined {
    return bids.find((b) => b.id === id);
  },
  add(input: AddBidInput): Bid {
    const now = new Date().toISOString();
    // Phase 1 shim: prefer `title`; fall back to `name` for legacy callers.
    const resolvedTitle = (input.title ?? input.name ?? "").trim();
    const bid: Bid = {
      id: input.id ?? makeBidId(),
      organizationId: input.organizationId ?? ORG_ID,
      title: resolvedTitle,
      officeId: input.officeId,
      estimatorContactId: input.estimatorContactId,
      assistantEstimatorContactId: input.assistantEstimatorContactId,
      proposalRecipientContactIds: input.proposalRecipientContactIds ?? [],
      projectCity: input.projectCity,
      projectState: input.projectState,
      bidDueDate: input.bidDueDate,
      estimatedStartDate: input.estimatedStartDate,
      ndaProtected: input.ndaProtected ?? false,
      status: input.status ?? "in_progress",
      createdFromOpportunityId: input.createdFromOpportunityId,
      createdFromRfqId: input.createdFromRfqId,
      createdByUserId: input.createdByUserId,
      createdAt: now,
      updatedAt: now,
    };
    bids = [...bids, bid];
    return bid;
  },
  update(id: string, patch: UpdateBidPatch): Bid | undefined {
    const idx = bids.findIndex((b) => b.id === id);
    if (idx === -1) return undefined;
    const next: Bid = {
      ...bids[idx],
      ...patch,
      id: bids[idx].id,
      organizationId: bids[idx].organizationId,
      updatedAt: new Date().toISOString(),
    };
    bids = [...bids.slice(0, idx), next, ...bids.slice(idx + 1)];
    return next;
  },
  setStatus(id: string, status: BidStatus): Bid | undefined {
    const idx = bids.findIndex((b) => b.id === id);
    if (idx === -1) return undefined;
    const next: Bid = {
      ...bids[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    bids = [...bids.slice(0, idx), next, ...bids.slice(idx + 1)];
    return next;
  },
  /**
   * Archive a bid. Per plan recommendation, this does NOT mutate
   * `status` — the bid retains its terminal/in-flight status and is
   * filtered out of default board views via `archivedAt != null`.
   */
  archive(id: string, archivedByUserId: string): Bid | undefined {
    const idx = bids.findIndex((b) => b.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const next: Bid = {
      ...bids[idx],
      archivedAt: now,
      archivedByUserId,
      updatedAt: now,
    };
    bids = [...bids.slice(0, idx), next, ...bids.slice(idx + 1)];
    return next;
  },
  restore(id: string): Bid | undefined {
    const idx = bids.findIndex((b) => b.id === id);
    if (idx === -1) return undefined;
    const next: Bid = {
      ...bids[idx],
      archivedAt: undefined,
      archivedByUserId: undefined,
      updatedAt: new Date().toISOString(),
    };
    bids = [...bids.slice(0, idx), next, ...bids.slice(idx + 1)];
    return next;
  },
  setEstimator(id: string, contactId: string | undefined): Bid | undefined {
    return this.update(id, { estimatorContactId: contactId });
  },
  setAssistantEstimator(
    id: string,
    contactId: string | undefined,
  ): Bid | undefined {
    return this.update(id, { assistantEstimatorContactId: contactId });
  },
  addRecipient(id: string, contactId: string): Bid | undefined {
    const b = this.getById(id);
    if (!b) return undefined;
    if (b.proposalRecipientContactIds.includes(contactId)) return b;
    return this.update(id, {
      proposalRecipientContactIds: [...b.proposalRecipientContactIds, contactId],
    });
  },
  removeRecipient(id: string, contactId: string): Bid | undefined {
    const b = this.getById(id);
    if (!b) return undefined;
    return this.update(id, {
      proposalRecipientContactIds: b.proposalRecipientContactIds.filter(
        (c) => c !== contactId,
      ),
    });
  },
  findByOfficeId(officeId: string): Bid[] {
    return bids.filter((b) => b.officeId === officeId);
  },
  findByEstimatorContactId(contactId: string): Bid[] {
    return bids.filter((b) => b.estimatorContactId === contactId);
  },
  /**
   * Re-apply the backward-compat shim across all persisted records.
   * Idempotent. Exposed for the `/debug` reset path and one-off tooling;
   * not called from the seeded fixture path (Phase 0 has no seeded bids).
   */
  __migrate(): void {
    bids = bids.map((b) => migrateLegacyBid(b));
  },
  __reset(): void {
    // Slice 9 / Phase 3 — restore seeded bids on reset (matches the
    // /debug reset contract used by other Slice 7/8/9 fixture stores).
    bids = seedBids.map((b) => ({ ...b }));
    nextSeq = 1;
  },
};
