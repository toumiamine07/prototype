// lib/api/mock/fixtures/rfqDemoFixtures.ts
//
// Slice 8 / Phase 0 — Seeded RFQs + Opportunities for the cold-start
// demo. Per Slice 8 PRD §7.
//
// Spans the matching surface: exact contact match, domain match, fully
// unmatched, forwarded chain, urgent/bracketed. Pre-computes the
// matched-sender fields at fixture-build time by invoking the pure
// `matchSender` helper against the Slice 7 CRM seed; pre-computes
// opportunity ranks via `computeRank` likewise. Cold-start state shows
// the matching + rank algorithms already working.
//
// IDs are stable slugs so debug dumps + grep tooling stay readable.
//
// FIXTURE-LEVEL AUDIT EMISSION:
//   Fixture seed does NOT emit audit events from this file. Slice 6
//   fixture pattern: seeded events live in `auditFixtures.ts` (carrying
//   `metadata.seeded: true`). Phase 0 of Slice 8 does NOT extend
//   `auditFixtures.ts` — that lands when the handlers wire up in later
//   phases. The marker kinds for RFQ/Opportunity/Bid are defined in the
//   audit-log `actionLabels.ts` map so they render correctly when
//   emitted by later phases.

import type { Opportunity, RFQ } from "@/lib/api/types";
import {
  COMPANY_APEX_ID,
  COMPANY_STONE_STEEL_ID,
  CONTACT_MARIA_ID,
  CONTACT_TOM_ID,
  seedCrmCompanies,
  seedCrmContacts,
  seedCompanyDomains,
  seedContactCompanyRelationships,
} from "@/lib/api/mock/fixtures/crmDemoFixtures";
import { COMPANY_TYPE_GENERAL_CONTRACTOR_ID } from "@/lib/api/mock/fixtures/companyTypeFixtures";
import { CONTACT_TYPE_CLIENT_ID } from "@/lib/api/mock/fixtures/contactTypeFixtures";
import { matchSender } from "@/lib/rfq/matching";
import { computeRank } from "@/lib/rfq/rank";

const ORG_ID = "org-001";

// Pinned demo "now" — matches `crmDemoFixtures` anchor for timestamp
// coherence across the cold-start demo.
const DEMO_NOW = Date.parse("2026-05-29T00:00:00.000Z");
const DEMO_NOW_DATE = new Date(DEMO_NOW);
function daysAgo(n: number): string {
  return new Date(DEMO_NOW - n * 24 * 60 * 60 * 1000).toISOString();
}
function daysAhead(n: number): string {
  return new Date(DEMO_NOW + n * 24 * 60 * 60 * 1000).toISOString();
}

// Stable ids.
export const RFQ_APEX_PHOENIX_1_ID = "rfq-apex-phoenix-1";
export const RFQ_APEX_PHOENIX_2_ID = "rfq-apex-phoenix-2";
export const RFQ_APEX_RIVERSIDE_ID = "rfq-apex-riverside";
export const RFQ_STONESTEEL_1_ID = "rfq-stonesteel-1";
export const RFQ_UNKNOWN_CONTACT_KNOWN_DOMAIN_ID =
  "rfq-unknown-contact-known-domain";
export const RFQ_UNKNOWN_EVERYTHING_ID = "rfq-unknown-everything";
export const RFQ_URGENT_APEX_ID = "rfq-urgent-apex";
export const RFQ_FORWARD_CHAIN_ID = "rfq-forward-chain";

export const OPP_APEX_PHOENIX_ID = "opp-apex-phoenix-plaza";
export const OPP_STONESTEEL_ID = "opp-stonesteel-custom-fab";

const CENTRAL_INBOX = ["bids@redcedarsteel.com"];

// ---------- RFQ fixtures (raw, pre-match) --------------------------------
//
// Build raw RFQs first; the matcher runs against the Slice 7 CRM seed
// next; ranks are computed against the final RFQ + opportunity state at
// the bottom.

interface RawRfq {
  id: string;
  subject: string;
  body: string;
  senderEmail: string;
  senderName?: string;
  to: string[];
  daysOld: number;
  status: RFQ["status"];
  opportunityId?: string;
  attachments?: RFQ["attachments"];
}

const rawRfqs: RawRfq[] = [
  {
    id: RFQ_APEX_PHOENIX_1_ID,
    subject: "[Phoenix Plaza] Steel Erection Bid Request",
    body:
      "Hi Red Cedar team,\n\n" +
      "We're putting together the steel erection package for the Phoenix " +
      "Plaza project (downtown Seattle, 12-story commercial). Site " +
      "drawings attached. Targeting a bid submission by end of next " +
      "month — let me know if you can quote.\n\n" +
      "Thanks,\nMaria",
    senderEmail: "maria@apexconstruction.com",
    senderName: "Maria Rodriguez",
    to: CENTRAL_INBOX,
    daysOld: 14,
    status: "in_opportunity",
    opportunityId: OPP_APEX_PHOENIX_ID,
    attachments: [
      {
        fileName: "PhoenixPlaza_StructuralDrawings_RevA.pdf",
        mimeType: "application/pdf",
        sizeBytes: 2_400_000,
      },
    ],
  },
  {
    id: RFQ_APEX_PHOENIX_2_ID,
    subject: "RE: [Phoenix Plaza] Steel Erection — Updated specs attached",
    body:
      "Hi team,\n\n" +
      "Quick follow-up — engineering came back with Rev B drawings " +
      "(attached). Connection details on grid lines 4-7 changed. Please " +
      "use these for pricing.\n\n" +
      "Best,\nMaria",
    senderEmail: "maria@apexconstruction.com",
    senderName: "Maria Rodriguez",
    to: CENTRAL_INBOX,
    daysOld: 10,
    status: "in_opportunity",
    opportunityId: OPP_APEX_PHOENIX_ID,
    attachments: [
      {
        fileName: "PhoenixPlaza_StructuralDrawings_RevB.pdf",
        mimeType: "application/pdf",
        sizeBytes: 2_650_000,
      },
    ],
  },
  {
    id: RFQ_APEX_RIVERSIDE_ID,
    subject: "Riverside Mall — RFQ for structural steel",
    body:
      "Hi Red Cedar,\n\n" +
      "New project coming online — Riverside Mall expansion. Need a " +
      "structural steel quote. Drawings will follow once approvals " +
      "close.\n\n" +
      "Thanks,\nJamie Patel",
    senderEmail: "jamie.patel@apexconstruction.com",
    senderName: "Jamie Patel",
    to: CENTRAL_INBOX,
    daysOld: 8,
    status: "matched",
  },
  {
    id: RFQ_STONESTEEL_1_ID,
    subject: "Custom fabrication inquiry — Stone Steel Project A",
    body:
      "Hi team,\n\n" +
      "Following up on the Project A custom fabrication scope. Need a " +
      "quote on the connection brackets per the attached drawing set.\n\n" +
      "Tom",
    senderEmail: "tom.chen@stonesteel.com",
    senderName: "Tom Chen",
    to: CENTRAL_INBOX,
    daysOld: 7,
    status: "in_opportunity",
    opportunityId: OPP_STONESTEEL_ID,
    attachments: [
      {
        fileName: "StoneSteel_ProjectA_ConnectionDetails.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1_800_000,
      },
    ],
  },
  {
    id: RFQ_UNKNOWN_CONTACT_KNOWN_DOMAIN_ID,
    subject: "Apex Phoenix Plaza — Quote needed by Friday",
    body:
      "Hello,\n\n" +
      "Filling in for Maria this week. Can you have a preliminary number " +
      "for the Phoenix Plaza steel erection by Friday EOD?\n\n" +
      "Thanks,\nSandra Voss",
    senderEmail: "estimator2@apexconstruction.com",
    senderName: "Sandra Voss",
    to: CENTRAL_INBOX,
    daysOld: 6,
    status: "matched",
  },
  {
    id: RFQ_UNKNOWN_EVERYTHING_ID,
    subject: "Interested in your steel services for a downtown project",
    body:
      "Hi,\n\n" +
      "Saw your portfolio online. We're scoping a downtown mixed-use " +
      "project and would like to talk steel pricing. Available for a " +
      "call this week?\n\n" +
      "Best,\nLee Summit",
    senderEmail: "bidoffice@newco.example.com",
    senderName: "Lee Summit",
    to: CENTRAL_INBOX,
    daysOld: 4,
    status: "new",
  },
  {
    id: RFQ_URGENT_APEX_ID,
    subject: "[Phoenix Plaza] URGENT — deadline tightened",
    body:
      "Team,\n\n" +
      "Owner pulled the deadline forward. Need final pricing within 7 " +
      "days. Drawings unchanged from Rev B. Call my cell if any " +
      "questions.\n\n" +
      "Maria",
    senderEmail: "maria@apexconstruction.com",
    senderName: "Maria Rodriguez",
    to: CENTRAL_INBOX,
    daysOld: 3,
    status: "in_opportunity",
    opportunityId: OPP_APEX_PHOENIX_ID,
  },
  {
    id: RFQ_FORWARD_CHAIN_ID,
    subject: "FW: FW: Old RFQ chain — please ignore",
    body:
      "FYI — old thread that resurfaced. Not actionable.\n\n" +
      "------- Forwarded message -------\n" +
      "From: someone@elsewhere.com\n" +
      "Subject: General Vendor Outreach\n",
    senderEmail: "tom.chen@stonesteel.com",
    senderName: "Tom Chen",
    to: CENTRAL_INBOX,
    daysOld: 2,
    status: "matched",
  },
];

// ---------- Pre-compute matches at fixture build time --------------------

function buildRfq(raw: RawRfq): RFQ {
  const receivedAt = daysAgo(raw.daysOld);
  const match = matchSender({
    senderEmail: raw.senderEmail,
    contacts: seedCrmContacts,
    companies: seedCrmCompanies,
    companyDomains: seedCompanyDomains,
    relationships: seedContactCompanyRelationships,
  });
  return {
    id: raw.id,
    organizationId: ORG_ID,
    messageId: `msg-${raw.id}`,
    subject: raw.subject,
    body: raw.body,
    senderEmail: raw.senderEmail.toLowerCase(),
    senderName: raw.senderName,
    to: raw.to,
    receivedAt,
    mirroredAt: receivedAt,
    status: raw.status,
    matchedSenderContactId: match.contactId,
    matchedSenderCompanyId: match.companyId,
    matchedSenderConfidence: match.confidence,
    opportunityId: raw.opportunityId,
    attachments: raw.attachments,
    createdAt: receivedAt,
    updatedAt: receivedAt,
  };
}

export const seedRfqs: RFQ[] = rawRfqs.map(buildRfq);

// ---------- Opportunities (rank computed below) --------------------------

const PHOENIX_RFQ_IDS = [
  RFQ_APEX_PHOENIX_1_ID,
  RFQ_APEX_PHOENIX_2_ID,
  RFQ_URGENT_APEX_ID,
];
const STONESTEEL_RFQ_IDS = [RFQ_STONESTEEL_1_ID];

// Phoenix Plaza opportunity — Maria + Apex. Deadline within 7 days
// (matches the urgent RFQ). Triggers +20 GC + +15 Client Contact + +10
// deadline → 95. Worked example from PRD §7.2.
const phoenixDeadline = daysAhead(7);

interface RawOpportunity {
  id: string;
  name: string;
  senderCompanyId: string;
  senderContactIds: string[];
  rfqIds: string[];
  projectDescription?: string;
  scopeNotes?: string;
  deadline?: string;
  createdDaysAgo: number;
}

const rawOpportunities: RawOpportunity[] = [
  {
    id: OPP_APEX_PHOENIX_ID,
    name: "Apex Phoenix Plaza Steel Erection",
    senderCompanyId: COMPANY_APEX_ID,
    senderContactIds: [CONTACT_MARIA_ID],
    rfqIds: PHOENIX_RFQ_IDS,
    projectDescription:
      "Steel erection package for the Phoenix Plaza 12-story commercial " +
      "build in downtown Seattle. Connections per Rev B drawings.",
    scopeNotes:
      "Awaiting Maria's preliminary pricing call before locking the bid " +
      "scope.",
    deadline: phoenixDeadline,
    createdDaysAgo: 14,
  },
  {
    id: OPP_STONESTEEL_ID,
    name: "Stone Steel Custom Fabrication",
    senderCompanyId: COMPANY_STONE_STEEL_ID,
    senderContactIds: [CONTACT_TOM_ID],
    rfqIds: STONESTEEL_RFQ_IDS,
    projectDescription: "Custom connection brackets per Stone Steel Project A drawings.",
    createdDaysAgo: 7,
  },
];

function buildOpportunity(raw: RawOpportunity): Opportunity {
  const createdAt = daysAgo(raw.createdDaysAgo);
  const linkedRfqs = seedRfqs.filter((r) => raw.rfqIds.includes(r.id));
  const draft: Opportunity = {
    id: raw.id,
    organizationId: ORG_ID,
    name: raw.name,
    senderCompanyId: raw.senderCompanyId,
    senderContactIds: [...raw.senderContactIds],
    rfqIds: [...raw.rfqIds],
    projectDescription: raw.projectDescription,
    scopeNotes: raw.scopeNotes,
    deadline: raw.deadline,
    status: "new",
    rank: 50,
    rankSource: "auto",
    createdByUserId: "user-org-admin",
    createdAt,
    updatedAt: createdAt,
  };
  const rank = computeRank({
    opportunity: draft,
    rfqs: linkedRfqs,
    contacts: seedCrmContacts,
    companies: seedCrmCompanies,
    generalContractorCompanyTypeId: COMPANY_TYPE_GENERAL_CONTRACTOR_ID,
    clientContactContactTypeId: CONTACT_TYPE_CLIENT_ID,
    now: DEMO_NOW_DATE,
  });
  return { ...draft, rank };
}

export const seedOpportunities: Opportunity[] = rawOpportunities.map(
  buildOpportunity,
);

// ---------- Optional verification anchor ---------------------------------
//
// Phoenix Plaza opportunity computed rank should be 95 per PRD §7.2 worked
// example (50 + 20 GC + 15 Client Contact + 10 deadline). Re-runs each
// boot — no static assertion to keep the fixture cheap to edit.
