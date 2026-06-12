// lib/api/mock/handlers/addenda.ts
//
// Slice 10 / Phase C — Addendum data-layer handlers.
//
// Per-domain slab in the `handlers/` split. Re-exported from the facade
// barrel `../handlers.ts` so existing call sites
// (`import { mockClient } from "@/lib/api/mock/handlers"`) get the new
// addendum API without changing imports.
//
// SCOPE (Phase C): data layer only — no UI. Phase D consumes these
// handlers from the Review Queue screen; Phase E consumes the
// file-listing + upload handlers from the bid-detail panel.
//
// AUDIT EMISSION (Slice 6 going-forward convention):
//   Every mutation pairs a `// AUDIT: kind=<event>` comment marker with
//   a real `emitAudit(...)` call. Five new marker kinds land in this
//   phase:
//     - addendum.match_confirmed
//     - addendum.dismissed
//     - addendum.rematched
//     - addendum_file.uploaded
//   (read handlers are audit-silent.)
//
// MATCH HEURISTIC (`suggestMatchingBidsForAddendum`):
//   Token-overlap (Jaccard-ish) on the addendum's email subject + body
//   against each non-terminal bid's title + the names of companies
//   linked through `proposalRecipientContactIds`. Returns the top 3
//   candidates by overlap score, bucketed via the existing
//   `MatchConfidence` enum (exact / likely / possible / unmatched).

import type {
  Addendum,
  AddendumFile,
  AddendumStatus,
  Bid,
  MatchConfidence,
} from "@/lib/api/types";
import {
  addendumStore,
  addendumFileStore,
} from "@/lib/api/mock/stores/addendumStore";
import { bidStore } from "@/lib/api/mock/stores/bidStore";
import { contactStore } from "@/lib/api/mock/stores/contactStore";
import { contactCompanyRelationshipStore } from "@/lib/api/mock/stores/contactCompanyRelationshipStore";
import { companyStore } from "@/lib/api/mock/stores/companyStore";
import { emitAudit } from "@/lib/audit/emit";
import { ok } from "./shared";

const ORG_ID = "org-001";

// ---------- Read handlers -------------------------------------------------

export interface ListAddendaFilters {
  status?: AddendumStatus | AddendumStatus[];
}

export function listAddenda(
  organizationId: string = ORG_ID,
  filters: ListAddendaFilters = {},
): Promise<Addendum[]> {
  const rows = addendumStore.list(organizationId);
  if (!filters.status) return ok(rows);
  const statusSet = new Set(
    Array.isArray(filters.status) ? filters.status : [filters.status],
  );
  return ok(rows.filter((a) => statusSet.has(a.status)));
}

export function getAddendum(id: string): Promise<Addendum | null> {
  return ok(addendumStore.getById(id) ?? null);
}

export function listAddendumFilesByBid(
  bidId: string,
): Promise<AddendumFile[]> {
  const rows = addendumFileStore.listByBid(bidId);
  // Sorted uploadedAt DESC — latest activity first per the bid-panel UX
  // (Phase E renders a chronological stream per addendum, then per file).
  const sorted = [...rows].sort((a, b) =>
    b.uploadedAt.localeCompare(a.uploadedAt),
  );
  return ok(sorted);
}

export function listAddendumFilesByAddendum(
  addendumId: string,
): Promise<AddendumFile[]> {
  const rows = addendumFileStore.listByAddendum(addendumId);
  // Sorted version DESC so the latest version surfaces first in the
  // version chain — Phase E pins a "current" badge on the top row.
  const sorted = [...rows].sort((a, b) => b.version - a.version);
  return ok(sorted);
}

// ---------- Mutation handlers --------------------------------------------

/**
 * Confirm an admin's match of an addendum to a bid. Lifts the addendum
 * from `unmatched` → `matched`. Throws if the addendum is already
 * matched or dismissed.
 */
export function confirmAddendumMatch(
  addendumId: string,
  bidId: string,
  actorUserId: string,
): Promise<Addendum | undefined> {
  const existing = addendumStore.getById(addendumId);
  if (!existing) {
    throw new Error(`Addendum not found: ${addendumId}`);
  }
  if (existing.status !== "unmatched") {
    throw new Error(
      `Cannot confirm match on addendum ${addendumId} — status is '${existing.status}', expected 'unmatched'. Use rematchAddendum for already-matched addenda.`,
    );
  }
  const bid = bidStore.getById(bidId);
  if (!bid) {
    throw new Error(`Bid not found: ${bidId}`);
  }

  const now = new Date().toISOString();
  const updated = addendumStore.update(addendumId, {
    status: "matched",
    matchedBidId: bidId,
    confirmedByUserId: actorUserId,
    confirmedAt: now,
  });

  // AUDIT: kind=addendum.match_confirmed | actor=<actorUserId> | addendumId=<id> | bidId=<bidId>
  emitAudit({
    kind: "addendum.match_confirmed",
    actorUserId: actorUserId ?? null,
    entityType: "addendum",
    entityId: addendumId,
    source: "addenda",
    metadata: {
      bidId,
      bidTitle: bid.title,
      subject: existing.sourceEmail.subject,
      fromEmail: existing.sourceEmail.fromEmail,
    },
  });

  return ok(updated);
}

/**
 * Mark an addendum as dismissed (admin judged it irrelevant). Throws if
 * already dismissed (idempotent re-dismiss is a no-op error, not silent).
 */
export function dismissAddendum(
  addendumId: string,
  actorUserId: string,
  reason?: string,
): Promise<Addendum | undefined> {
  const existing = addendumStore.getById(addendumId);
  if (!existing) {
    throw new Error(`Addendum not found: ${addendumId}`);
  }
  if (existing.status === "dismissed") {
    throw new Error(`Addendum ${addendumId} is already dismissed.`);
  }

  const now = new Date().toISOString();
  const updated = addendumStore.update(addendumId, {
    status: "dismissed",
    confirmedByUserId: actorUserId,
    confirmedAt: now,
  });

  // AUDIT: kind=addendum.dismissed | actor=<actorUserId> | addendumId=<id>
  emitAudit({
    kind: "addendum.dismissed",
    actorUserId: actorUserId ?? null,
    entityType: "addendum",
    entityId: addendumId,
    source: "addenda",
    metadata: {
      previousStatus: existing.status,
      subject: existing.sourceEmail.subject,
      fromEmail: existing.sourceEmail.fromEmail,
      reason: reason ?? null,
    },
  });

  return ok(updated);
}

/**
 * Re-route a matched addendum to a different bid (admin fixing a mismatch).
 * Updates `matchedBidId` and refreshes `confirmedByUserId` / `confirmedAt`.
 * Throws if the addendum is not currently matched.
 */
export function rematchAddendum(
  addendumId: string,
  newBidId: string,
  actorUserId: string,
): Promise<Addendum | undefined> {
  const existing = addendumStore.getById(addendumId);
  if (!existing) {
    throw new Error(`Addendum not found: ${addendumId}`);
  }
  if (existing.status !== "matched") {
    throw new Error(
      `Cannot rematch addendum ${addendumId} — status is '${existing.status}', expected 'matched'.`,
    );
  }
  const bid = bidStore.getById(newBidId);
  if (!bid) {
    throw new Error(`Bid not found: ${newBidId}`);
  }

  const now = new Date().toISOString();
  const previousBidId = existing.matchedBidId;
  const updated = addendumStore.update(addendumId, {
    matchedBidId: newBidId,
    confirmedByUserId: actorUserId,
    confirmedAt: now,
  });

  // AUDIT: kind=addendum.rematched | actor=<actorUserId> | addendumId=<id> | fromBidId=<old> | toBidId=<new>
  emitAudit({
    kind: "addendum.rematched",
    actorUserId: actorUserId ?? null,
    entityType: "addendum",
    entityId: addendumId,
    source: "addenda",
    metadata: {
      fromBidId: previousBidId ?? null,
      toBidId: newBidId,
      newBidTitle: bid.title,
    },
  });

  return ok(updated);
}

// ---------- File upload --------------------------------------------------

export interface UploadAddendumFileHandlerInput {
  addendumId: string;
  filename: string;
  fileSizeBytes?: number;
  planRoomUrl?: string;
  notes?: string;
  uploadedByUserId: string;
}

/**
 * Upload metadata for an addendum file. Auto-computes the next version
 * inside the store and derives `bidId` from the addendum's
 * `matchedBidId`. Throws if the addendum is not in `matched` status —
 * files only make sense on confirmed addenda.
 */
export function uploadAddendumFile(
  input: UploadAddendumFileHandlerInput,
): Promise<AddendumFile> {
  const addendum = addendumStore.getById(input.addendumId);
  if (!addendum) {
    throw new Error(`Addendum not found: ${input.addendumId}`);
  }
  if (addendum.status !== "matched" || !addendum.matchedBidId) {
    throw new Error(
      `Cannot upload file to addendum ${input.addendumId} — status is '${addendum.status}'. Addendum must be matched to a bid first.`,
    );
  }

  const file = addendumFileStore.add({
    addendumId: input.addendumId,
    bidId: addendum.matchedBidId,
    filename: input.filename,
    fileSizeBytes: input.fileSizeBytes,
    uploadedByUserId: input.uploadedByUserId,
    planRoomUrl: input.planRoomUrl,
    notes: input.notes,
  });

  // AUDIT: kind=addendum_file.uploaded | actor=<uploadedByUserId> | fileId=<id> | addendumId=<id> | bidId=<id> | version=<n>
  emitAudit({
    kind: "addendum_file.uploaded",
    actorUserId: input.uploadedByUserId ?? null,
    entityType: "addendum_file",
    entityId: file.id,
    source: "addenda",
    metadata: {
      addendumId: input.addendumId,
      bidId: addendum.matchedBidId,
      version: file.version,
      filename: input.filename,
      fileSizeBytes: input.fileSizeBytes ?? null,
      planRoomUrl: input.planRoomUrl ?? null,
    },
  });

  return ok(file);
}

// ---------- Match heuristic ----------------------------------------------

/**
 * Returned by `suggestMatchingBidsForAddendum` — one candidate row per
 * suggested bid, ordered by overlap score (highest first).
 */
export interface AddendumBidMatchSuggestion {
  bid: Bid;
  confidence: MatchConfidence;
  /** Human-readable explanation, e.g. "Matched on tokens: phoenix, plaza". */
  reason: string;
  /** Raw score for debugging / tie-breaking; not surfaced in the UI directly. */
  score: number;
}

// Stopwords stripped from email + bid token sets. Short list — the goal is
// to drop noise, not to do linguistic NLP.
const STOPWORDS = new Set([
  "the",
  "and",
  "to",
  "for",
  "of",
  "in",
  "a",
  "an",
  "is",
  "this",
  "addendum",
  "addenda",
  "re",
  "fwd",
  "fw",
  "please",
  "see",
  "team",
  "hi",
  "hello",
  "thanks",
  "regards",
  "bid",
  "bidders",
  "project",
  "from",
  "with",
  "on",
  "by",
  "at",
  "or",
  "be",
  "are",
  "we",
  "you",
  "your",
  "our",
  "all",
  "any",
  "as",
  "if",
  "it",
  "that",
  "will",
  "has",
  "have",
]);

function tokenize(text: string): Set<string> {
  const tokens = (text ?? "")
    .toLowerCase()
    // Split on anything that isn't a letter / digit.
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
  return new Set(tokens);
}

function bucketConfidence(score: number): MatchConfidence {
  if (score > 0.7) return "exact";
  if (score >= 0.4) return "likely";
  if (score >= 0.1) return "possible";
  return "unmatched";
}

/**
 * Suggest up to 3 bids that might own this addendum. Pure read.
 * Returns [] when the addendum is already matched/dismissed (no need
 * to recompute) or when the addendum is missing.
 *
 * Algorithm (per plan §3):
 *   1. Tokenize subject + body (lowercase, drop punctuation, drop
 *      stopwords, drop tokens shorter than 3 chars).
 *   2. For each non-archived bid in the org, build a candidate token
 *      set from the bid title PLUS the names of companies linked
 *      through the bid's `proposalRecipientContactIds` (Contact →
 *      current ContactCompanyRelationship → Company.name).
 *   3. Overlap score = |email ∩ bidTokens| / max(bidTokens.size, 4).
 *      Normalizing by bidTokens (the smaller, more meaningful set —
 *      typically the bid title + company name) rewards "every bid token
 *      appeared in the email"; the floor of 4 prevents spuriously-high
 *      scores when the bid token set is tiny.
 *   4. Bucket into `MatchConfidence` (exact / likely / possible /
 *      unmatched).
 *   5. Return top 3 by raw score (even "possible" candidates surface so
 *      the admin sees something rather than nothing).
 */
export function suggestMatchingBidsForAddendum(
  addendumId: string,
): Promise<AddendumBidMatchSuggestion[]> {
  const addendum = addendumStore.getById(addendumId);
  if (!addendum) return ok([]);
  if (addendum.status !== "unmatched") return ok([]);

  const emailTokens = tokenize(
    `${addendum.sourceEmail.subject} ${addendum.sourceEmail.body}`,
  );
  if (emailTokens.size === 0) return ok([]);

  // Candidate bids — same org, not archived. (Status terminals like
  // 'won' / 'lost' / 'cancelled' COULD also be excluded; we leave them
  // in for now so an admin can still route a late addendum onto a
  // closed bid if needed. The plan §3 says "exclude archived" and
  // recommends excluding archived only — terminal-status bids stay
  // visible.)
  const candidates = bidStore
    .list()
    .filter(
      (b) =>
        b.organizationId === addendum.organizationId && !b.archivedAt,
    );

  const allContacts = contactStore.getAll();
  const allRelationships = contactCompanyRelationshipStore.getAll();
  const allCompanies = companyStore.getAll();

  const suggestions: AddendumBidMatchSuggestion[] = candidates.map((bid) => {
    // Build the bid token set from title + recipient company names.
    const titleTokens = tokenize(bid.title);
    const companyNames: string[] = [];
    for (const contactId of bid.proposalRecipientContactIds) {
      const contact = allContacts.find((c) => c.id === contactId);
      if (!contact) continue;
      const current = allRelationships.find(
        (r) =>
          r.contactId === contact.id &&
          (r.endedAt === undefined || r.endedAt === null),
      );
      if (!current?.companyId) continue;
      const company = allCompanies.find((co) => co.id === current.companyId);
      if (company) companyNames.push(company.name);
    }
    const companyTokens = tokenize(companyNames.join(" "));
    const bidTokens = new Set<string>([...titleTokens, ...companyTokens]);

    // Overlap normalized by bidTokens (smaller, more meaningful set)
    // with a floor of 4 so a 1-token bid title can't trivially score
    // 1.0. Matches plan §3 thresholds (0.7 / 0.4 / 0.1).
    let shared = 0;
    const sharedTokens: string[] = [];
    for (const t of emailTokens) {
      if (bidTokens.has(t)) {
        shared += 1;
        sharedTokens.push(t);
      }
    }
    const denominator = Math.max(bidTokens.size, 4);
    const score = denominator === 0 ? 0 : shared / denominator;
    const confidence = bucketConfidence(score);
    const reason =
      sharedTokens.length > 0
        ? `Matched on tokens: ${sharedTokens.slice(0, 3).join(", ")}`
        : "No overlapping tokens";

    return { bid, confidence, reason, score };
  });

  // Sort by score DESC, take top 3. Drop zero-overlap rows entirely —
  // surfacing them is worse than showing nothing.
  const top = suggestions
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return ok(top);
}
