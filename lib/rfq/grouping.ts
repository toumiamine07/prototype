// lib/rfq/grouping.ts
//
// Slice 8 / Phase 0 — Pure opportunity-grouping suggestion logic.
//
// Returns AT MOST ONE candidate opportunity for a new RFQ. Does not auto-
// group; admin confirms via M4 (Add-to-opportunity). Per Slice 8 PRD §5.5.
//
// PURE FUNCTION. No store side-effects.
//
// Rules (first-match wins):
//   1. Same sender + similar normalized subject within 14 days. "Similar" =
//      shared word tokens of length >= 4, intersection count >= 3.
//   2. Same matched company + a bracketed project keyword in the new RFQ's
//      subject that also appears (case-insensitive) in the opportunity name.
//   3. No suggestion → returns `null`.

import type { RFQ, Opportunity } from "@/lib/api/types";

export type GroupingSuggestionReason =
  | "Same sender + similar subject within 14 days"
  | "Same company + matching project keyword";

export interface GroupingSuggestion {
  opportunityId: string;
  reason: GroupingSuggestionReason;
}

function normalizeSubject(s: string): string {
  let out = (s ?? "").toLowerCase();
  // Strip repeated re:/fw:/fwd: prefixes.
  for (;;) {
    const trimmed = out.replace(/^\s*(re|fwd?|fw)\s*:\s*/i, "");
    if (trimmed === out) break;
    out = trimmed;
  }
  return out.replace(/\s+/g, " ").trim();
}

function tokensOfLengthAtLeast(s: string, minLen: number): string[] {
  const normalized = normalizeSubject(s);
  return normalized.split(/[^a-z0-9]+/).filter((t) => t.length >= minLen);
}

function subjectTokenOverlap(a: string, b: string): number {
  const aTokens = new Set(tokensOfLengthAtLeast(a, 4));
  const bTokens = new Set(tokensOfLengthAtLeast(b, 4));
  let count = 0;
  for (const t of aTokens) {
    if (bTokens.has(t)) count += 1;
  }
  return count;
}

function extractBracketedKeyword(subject: string): string | null {
  const m = /\[([^\]]+)\]/.exec(subject ?? "");
  if (!m) return null;
  const inner = m[1].trim().toLowerCase();
  return inner.length > 0 ? inner : null;
}

function daysBetween(a: string, b: string): number {
  const da = Date.parse(a);
  const db = Date.parse(b);
  if (Number.isNaN(da) || Number.isNaN(db)) return Infinity;
  return Math.abs(da - db) / (24 * 60 * 60 * 1000);
}

export interface SuggestGroupingInput {
  rfq: RFQ;
  existingRfqs: RFQ[];
  existingOpportunities: Opportunity[];
}

export function suggestGrouping(
  input: SuggestGroupingInput,
): GroupingSuggestion | null {
  const { rfq, existingRfqs, existingOpportunities } = input;
  const senderEmail = (rfq.senderEmail ?? "").trim().toLowerCase();

  // Rule 1 — same sender + similar subject within 14 days.
  if (senderEmail) {
    const candidates = existingRfqs.filter((r) => {
      if (r.id === rfq.id) return false;
      if ((r.senderEmail ?? "").trim().toLowerCase() !== senderEmail) return false;
      if (!r.opportunityId) return false;
      return daysBetween(rfq.receivedAt, r.receivedAt) <= 14;
    });
    for (const other of candidates) {
      if (subjectTokenOverlap(rfq.subject, other.subject) >= 3) {
        return {
          opportunityId: other.opportunityId as string,
          reason: "Same sender + similar subject within 14 days",
        };
      }
    }
  }

  // Rule 2 — same matched company + bracketed-keyword in opp name.
  if (rfq.matchedSenderCompanyId) {
    const keyword = extractBracketedKeyword(rfq.subject);
    if (keyword) {
      const oppCandidates = existingOpportunities.filter(
        (o) =>
          o.senderCompanyId === rfq.matchedSenderCompanyId &&
          o.status !== "archived" &&
          o.status !== "rejected",
      );
      for (const opp of oppCandidates) {
        if (opp.name.toLowerCase().includes(keyword)) {
          return {
            opportunityId: opp.id,
            reason: "Same company + matching project keyword",
          };
        }
      }
    }
  }

  // Rule 3 — no suggestion.
  return null;
}
