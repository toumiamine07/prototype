// lib/rfq/rank.ts
//
// Slice 8 / Phase 0 — Pure deterministic opportunity rank computation.
//
// Per Slice 8 PRD §5.6. Caller decides when to invoke (RFQ add/remove,
// deadline edit, senderCompanyId change). Auto-recomputes do NOT emit
// audit events; only manual overrides + reset-to-auto emit.
//
// PURE FUNCTION. No store side-effects.
//
// Formula:
//   base 50
//   + 20 if senderCompany is a General Contractor type
//   + 15 if any sender contact has the "Client Contact" contact type
//   + 10 if deadline is within 30 days
//   - 10 if every linked RFQ subject is FW: or RE: (low-signal forward chain)
//   clamp 0..100
//
// If `Opportunity.rankSource === 'manual'`, the caller should SKIP invoking
// this function (admin override preserved). The R8 mitigation: this
// function itself does NOT short-circuit on rankSource — pure semantics.
// The caller (handler / fixture seed) is responsible for honoring the flag.

import type {
  Company,
  Contact,
  Opportunity,
  RFQ,
} from "@/lib/api/types";

export interface ComputeRankInput {
  opportunity: Opportunity;
  /** All RFQs linked to the opportunity (caller pre-filters via rfqIds). */
  rfqs: RFQ[];
  /** All contacts referenced by linked RFQs (caller may pass a superset). */
  contacts: Contact[];
  /** All companies referenced by linked RFQs (caller may pass a superset). */
  companies: Company[];
  /** Stable id for the General Contractor CompanyType (resolved by caller
   *  from `companyTypeFixtures`). */
  generalContractorCompanyTypeId: string;
  /** Stable id for the Client Contact ContactType (resolved by caller from
   *  `contactTypeFixtures`). */
  clientContactContactTypeId: string;
  /** Defaults to `new Date()` (now). Tests can pin. */
  now?: Date;
}

function daysUntil(iso: string | undefined, now: Date): number | null {
  if (!iso) return null;
  const target = Date.parse(iso);
  if (Number.isNaN(target)) return null;
  return (target - now.getTime()) / (24 * 60 * 60 * 1000);
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

export function computeRank(input: ComputeRankInput): number {
  const {
    opportunity,
    rfqs,
    contacts,
    companies,
    generalContractorCompanyTypeId,
    clientContactContactTypeId,
  } = input;
  const now = input.now ?? new Date();

  let rank = 50;

  // +20 GC company
  if (opportunity.senderCompanyId) {
    const company = companies.find((c) => c.id === opportunity.senderCompanyId);
    if (
      company &&
      company.companyTypeIds.includes(generalContractorCompanyTypeId)
    ) {
      rank += 20;
    }
  }

  // +15 any sender contact is a Client Contact
  const senderContactIds = new Set<string>();
  for (const id of opportunity.senderContactIds ?? []) {
    senderContactIds.add(id);
  }
  for (const r of rfqs) {
    if (r.matchedSenderContactId) senderContactIds.add(r.matchedSenderContactId);
  }
  let hasClientContact = false;
  for (const cid of senderContactIds) {
    const c = contacts.find((cc) => cc.id === cid);
    if (c && c.contactTypeIds.includes(clientContactContactTypeId)) {
      hasClientContact = true;
      break;
    }
  }
  if (hasClientContact) rank += 15;

  // +10 deadline within 30 days
  const dUntil = daysUntil(opportunity.deadline, now);
  if (dUntil !== null && dUntil <= 30 && dUntil >= -1) {
    // Allow same-day deadlines through; reject distant-past stragglers.
    rank += 10;
  }

  // -10 all linked RFQs are FW:/RE:
  if (rfqs.length > 0) {
    const allForwards = rfqs.every((r) =>
      /^\s*(re|fwd?|fw)\s*:/i.test(r.subject ?? ""),
    );
    if (allForwards) rank -= 10;
  }

  return clamp(rank, 0, 100);
}
