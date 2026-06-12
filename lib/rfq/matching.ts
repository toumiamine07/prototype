// lib/rfq/matching.ts
//
// Slice 8 / Phase 0 — Pure deterministic sender-matching for RFQs.
//
// Maps an inbound RFQ's `senderEmail` onto a CRM Contact (by exact email)
// and/or Company (by domain → CompanyDomain). Per Slice 8 PRD §5.4.
//
// PURE FUNCTION. No React, no async, no store side-effects. Caller passes
// in the lookup data and persists the result via `rfqStore.setMatch...`.
//
// Steps:
//   1. exact contact match (case-insensitive senderEmail) → resolve current
//      ContactCompanyRelationship's companyId if any → confidence 'exact'.
//   2. domain match via CompanyDomain → confidence 'likely', no contact.
//   3. fallback → confidence 'unmatched'.
//
// The `'possible'` MatchConfidence value exists in the type for forward-
// compat but is NOT populated by this matcher (PRD §5.4 note).

import type {
  Contact,
  Company,
  CompanyDomain,
  ContactCompanyRelationship,
  MatchConfidence,
} from "@/lib/api/types";

export interface MatchSenderResult {
  contactId?: string;
  companyId?: string;
  confidence: MatchConfidence;
}

export interface MatchSenderInput {
  senderEmail: string;
  contacts: Contact[];
  companies: Company[];
  companyDomains: CompanyDomain[];
  /** All relationships across all contacts. Function picks the current
   *  one (endedAt null/undefined) per contact. */
  relationships: ContactCompanyRelationship[];
}

function extractDomainLocal(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at === -1 || at === email.length - 1) return null;
  const host = email.slice(at + 1).trim().toLowerCase();
  return host.length > 0 ? host : null;
}

export function matchSender(input: MatchSenderInput): MatchSenderResult {
  const needle = (input.senderEmail ?? "").trim().toLowerCase();
  if (!needle) {
    return { confidence: "unmatched" };
  }

  // Step 1 — exact contact match by email (case-insensitive).
  const contact = input.contacts.find(
    (c) => (c.email ?? "").trim().toLowerCase() === needle,
  );
  if (contact) {
    const current = input.relationships.find(
      (r) => r.contactId === contact.id && (r.endedAt === undefined || r.endedAt === null),
    );
    const companyId = current?.companyId;
    // Sanity-check the company exists and is not archived (still set if it
    // exists; matched-parties UI will render an archived chip).
    const matchedCompany = companyId
      ? input.companies.find((co) => co.id === companyId)
      : undefined;
    return {
      contactId: contact.id,
      companyId: matchedCompany ? matchedCompany.id : undefined,
      confidence: "exact",
    };
  }

  // Step 2 — domain match via CompanyDomain.
  const domain = extractDomainLocal(needle);
  if (domain) {
    const cd = input.companyDomains.find(
      (d) => d.domain.trim().toLowerCase() === domain,
    );
    if (cd) {
      const company = input.companies.find((c) => c.id === cd.companyId);
      if (company) {
        return { companyId: company.id, confidence: "likely" };
      }
    }
  }

  // Step 3 — unmatched.
  return { confidence: "unmatched" };
}
