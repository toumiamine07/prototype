// lib/api/mock/fixtures/bidDemoFixtures.ts
//
// Slice 9 / Phase 3 — Cold-start bid fixtures for the bid board (S1).
//
// Phase 3 is read-only. The bid board needs data to be meaningful, so
// this file seeds 3 representative bids spanning the most-demoable
// surface area: an in-progress bid with an upcoming due date, an
// overdue submitted bid with NDA flag, and a won terminal bid. Phases
// 4-9 may expand this set (NDA-only-permission bid, archived bid,
// superseded document, etc.) — the file is structured so additional
// rows can be appended without re-anchoring ids.
//
// Pinned demo "now": 2026-05-29 (matches `rfqDemoFixtures` + `crmDemoFixtures`
// anchors so dates render consistently across the cold-start demo).
//
// Stable slug ids per Lite-mode convention. IDs referenced by later
// phases (status timeline, documents, notes, follow-ups, reminders,
// notifications) so each fixture id is exported as a constant.
//
// Field provenance per PRD §15.1 + §5.2:
//   - `title`         — bid title (canonical Slice 9 field; Slice 8 used `name`)
//   - `officeId`      — Red Cedar's seeded office (`office-001` / MAIN_OFFICE_ID)
//   - `estimatorContactId` — Jeff (Org Admin doubles as estimator on bid 1+3),
//                            Marcus (Estimator) on the overdue submitted bid
//   - `proposalRecipientContactIds` — primary client contact(s) from CRM seed
//   - `bidDueDate`    — relative to DEMO_NOW: +14d / -5d / -30d
//   - `ndaProtected`  — true on the submitted bid (gated panel surface demo)
//   - `status`        — in_progress / submitted / won
//   - `createdFromOpportunityId` — links bid 1 to Apex Phoenix Plaza opp,
//                                  bid 3 has none (direct create demo)
//
// `archivedAt` is intentionally absent from all 3 — the "Show archived"
// toggle on the board renders the same row set so Phase 3 demos focus
// on the active surface. A future seed may add an archived bid.

import type {
  Bid,
  BidStatusTransition,
  Document,
  Notification,
} from "@/lib/api/types";
import {
  CONTACT_MARIA_ID,
  CONTACT_TOM_ID,
  CONTACT_JAMIE_ID,
} from "@/lib/api/mock/fixtures/crmDemoFixtures";
import { OPP_APEX_PHOENIX_ID } from "@/lib/api/mock/fixtures/rfqDemoFixtures";
import {
  STAFF_CONTACT_JEFF_ID,
  STAFF_CONTACT_MARCUS_ID,
} from "@/lib/api/mock/fixtures/staffMigrationFixtures";

const ORG_ID = "org-001";
const MAIN_OFFICE_ID = "office-001";

// Pinned demo "now" — matches sibling fixture anchors.
const DEMO_NOW = Date.parse("2026-05-29T00:00:00.000Z");
function daysAgo(n: number): string {
  return new Date(DEMO_NOW - n * 24 * 60 * 60 * 1000).toISOString();
}
function daysAhead(n: number): string {
  return new Date(DEMO_NOW + n * 24 * 60 * 60 * 1000).toISOString();
}

// Stable bid ids — exported so later phases (documents, notes, reminders,
// status transitions, notifications) can hard-link.
export const BID_APEX_PHOENIX_PLAZA_ID = "bid-apex-phoenix-plaza";
export const BID_STONESTEEL_WESTSIDE_SUBMITTED_ID =
  "bid-stonesteel-westside-submitted";
export const BID_CIVIC_TOWER_WON_ID = "bid-civic-tower-won";

/**
 * Cold-start seeded bids.
 *
 *  1. Apex Phoenix Plaza  — in_progress, due +14d, no NDA, linked to
 *                           the Apex Phoenix opportunity; estimator Jeff;
 *                           recipient Maria (Apex Construction).
 *  2. Stone Steel Westside Tower — submitted, OVERDUE by 5 days, NDA
 *                           flagged; estimator Marcus; recipient Tom
 *                           (Stone Steel Inc).
 *  3. Civic Tower         — won (terminal), due 30 days ago (past),
 *                           no NDA, no origin link (direct create);
 *                           estimator Jeff; recipient Jamie (Apex
 *                           Construction).
 */
export const seedBids: Bid[] = [
  {
    id: BID_APEX_PHOENIX_PLAZA_ID,
    organizationId: ORG_ID,
    title: "Apex Phoenix Plaza — Steel Erection",
    officeId: MAIN_OFFICE_ID,
    estimatorContactId: STAFF_CONTACT_JEFF_ID,
    assistantEstimatorContactId: undefined,
    proposalRecipientContactIds: [CONTACT_MARIA_ID],
    projectCity: "Phoenix",
    projectState: "AZ",
    bidDueDate: daysAhead(14),
    estimatedStartDate: daysAhead(60),
    ndaProtected: false,
    status: "in_progress",
    createdFromOpportunityId: OPP_APEX_PHOENIX_ID,
    createdFromRfqId: undefined,
    createdByUserId: "user-org-admin",
    createdAt: daysAgo(7),
    updatedAt: daysAgo(2),
  },
  {
    id: BID_STONESTEEL_WESTSIDE_SUBMITTED_ID,
    organizationId: ORG_ID,
    title: "Stone Steel Westside Tower — Structural Package",
    officeId: MAIN_OFFICE_ID,
    estimatorContactId: STAFF_CONTACT_MARCUS_ID,
    assistantEstimatorContactId: undefined,
    proposalRecipientContactIds: [CONTACT_TOM_ID],
    projectCity: "Tacoma",
    projectState: "WA",
    // Overdue: due 5 days ago, status still Submitted (waiting on
    // client decision) — demoes the "Overdue N days" red urgency state.
    bidDueDate: daysAgo(5),
    estimatedStartDate: daysAhead(45),
    ndaProtected: true,
    status: "submitted",
    createdFromOpportunityId: undefined,
    createdFromRfqId: undefined,
    createdByUserId: "user-myte-admin",
    createdAt: daysAgo(21),
    updatedAt: daysAgo(6),
  },
  {
    id: BID_CIVIC_TOWER_WON_ID,
    organizationId: ORG_ID,
    title: "Riverside Civic Tower — Erection + Detailing",
    officeId: MAIN_OFFICE_ID,
    estimatorContactId: STAFF_CONTACT_JEFF_ID,
    assistantEstimatorContactId: undefined,
    proposalRecipientContactIds: [CONTACT_JAMIE_ID],
    projectCity: "Portland",
    projectState: "OR",
    // Due date was 30 days ago, won 25 days ago — terminal Won row
    // anchors the bottom of the urgency-sorted board (overdue first,
    // then upcoming, then long-past terminals).
    bidDueDate: daysAgo(30),
    estimatedStartDate: daysAhead(90),
    ndaProtected: false,
    status: "won",
    createdFromOpportunityId: undefined,
    createdFromRfqId: undefined,
    createdByUserId: "user-org-admin",
    createdAt: daysAgo(45),
    updatedAt: daysAgo(25),
  },
];

// ---------- Seed documents (Slice 9 / Phase 6) ----------------------------
//
// Cold-start seed of ~5 documents across the 3 demo bids so the
// Documents panel renders meaningfully on first load. Stable slug ids.
// All metadata-only per R11 (no blob content stored).
//
// Distribution:
//   - Apex Phoenix Plaza (in_progress, non-NDA): 2 docs spanning
//     Structural Drawings + Specifications buckets.
//   - Stone Steel Westside (submitted, NDA-protected): 2 docs spanning
//     Contractual + Scope of Work buckets — exercises the NDA gating.
//   - Riverside Civic Tower (won, non-NDA): 1 doc in Addenda bucket.

export const DOC_APEX_STRUCTURAL_REVA_ID = "doc-apex-structural-reva";
export const DOC_APEX_SPECS_ID = "doc-apex-specs";
export const DOC_WESTSIDE_CONTRACT_ID = "doc-westside-contract";
export const DOC_WESTSIDE_SCOPE_ID = "doc-westside-scope";
export const DOC_CIVIC_ADDENDA_ID = "doc-civic-addenda";

export const seedDocuments: Document[] = [
  {
    id: DOC_APEX_STRUCTURAL_REVA_ID,
    organizationId: ORG_ID,
    parentType: "bid",
    parentId: BID_APEX_PHOENIX_PLAZA_ID,
    bucket: "structural_drawings",
    fileName: "PhoenixPlaza_StructuralSet_RevA.pdf",
    mimeType: "application/pdf",
    sizeBytes: 4_812_004,
    uploadedByUserId: "user-org-admin",
    uploadedAt: daysAgo(6),
    status: "active",
    createdAt: daysAgo(6),
    updatedAt: daysAgo(6),
  },
  {
    id: DOC_APEX_SPECS_ID,
    organizationId: ORG_ID,
    parentType: "bid",
    parentId: BID_APEX_PHOENIX_PLAZA_ID,
    bucket: "specifications",
    fileName: "PhoenixPlaza_Specifications.docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    sizeBytes: 218_540,
    uploadedByUserId: "user-org-admin",
    uploadedAt: daysAgo(5),
    status: "active",
    createdAt: daysAgo(5),
    updatedAt: daysAgo(5),
  },
  {
    id: DOC_WESTSIDE_CONTRACT_ID,
    organizationId: ORG_ID,
    parentType: "bid",
    parentId: BID_STONESTEEL_WESTSIDE_SUBMITTED_ID,
    bucket: "contractual",
    fileName: "Westside_MasterAgreement_v2.pdf",
    mimeType: "application/pdf",
    sizeBytes: 1_240_998,
    uploadedByUserId: "user-myte-admin",
    uploadedAt: daysAgo(18),
    status: "active",
    createdAt: daysAgo(18),
    updatedAt: daysAgo(18),
  },
  {
    id: DOC_WESTSIDE_SCOPE_ID,
    organizationId: ORG_ID,
    parentType: "bid",
    parentId: BID_STONESTEEL_WESTSIDE_SUBMITTED_ID,
    bucket: "scope_of_work",
    fileName: "Westside_ScopeOfWork.pdf",
    mimeType: "application/pdf",
    sizeBytes: 612_337,
    uploadedByUserId: "user-myte-admin",
    uploadedAt: daysAgo(16),
    status: "active",
    createdAt: daysAgo(16),
    updatedAt: daysAgo(16),
  },
  {
    id: DOC_CIVIC_ADDENDA_ID,
    organizationId: ORG_ID,
    parentType: "bid",
    parentId: BID_CIVIC_TOWER_WON_ID,
    bucket: "addenda",
    fileName: "Civic_Addendum_03.pdf",
    mimeType: "application/pdf",
    sizeBytes: 89_120,
    uploadedByUserId: "user-org-admin",
    uploadedAt: daysAgo(35),
    status: "active",
    createdAt: daysAgo(35),
    updatedAt: daysAgo(35),
  },
];

// ---------- Seed status transitions (Slice 9 / Phase 8) ------------------
//
// Each seeded bid carries an implicit creation transition. The Won bid
// additionally carries the in_progress → submitted → won progression
// so the P8 timeline panel demos a multi-row history on cold start.
// The Submitted bid carries in_progress → submitted.

export const seedBidStatusTransitions: BidStatusTransition[] = [
  // --- Apex (in_progress) — single creation transition ---
  {
    id: "bid-trans-seed-apex-created",
    bidId: BID_APEX_PHOENIX_PLAZA_ID,
    fromStatus: null,
    toStatus: "in_progress",
    actorUserId: "user-org-admin",
    transitionedAt: daysAgo(7),
  },
  // --- Stone Steel (submitted) — creation + submit transition ---
  {
    id: "bid-trans-seed-westside-created",
    bidId: BID_STONESTEEL_WESTSIDE_SUBMITTED_ID,
    fromStatus: null,
    toStatus: "in_progress",
    actorUserId: "user-myte-admin",
    transitionedAt: daysAgo(21),
  },
  {
    id: "bid-trans-seed-westside-submitted",
    bidId: BID_STONESTEEL_WESTSIDE_SUBMITTED_ID,
    fromStatus: "in_progress",
    toStatus: "submitted",
    actorUserId: "user-myte-admin",
    transitionedAt: daysAgo(6),
    contextNote: "Submitted preliminary proposal to Stone Steel.",
  },
  // --- Civic Tower (won) — creation + submit + win progression ---
  {
    id: "bid-trans-seed-civic-created",
    bidId: BID_CIVIC_TOWER_WON_ID,
    fromStatus: null,
    toStatus: "in_progress",
    actorUserId: "user-org-admin",
    transitionedAt: daysAgo(45),
  },
  {
    id: "bid-trans-seed-civic-submitted",
    bidId: BID_CIVIC_TOWER_WON_ID,
    fromStatus: "in_progress",
    toStatus: "submitted",
    actorUserId: "user-org-admin",
    transitionedAt: daysAgo(35),
  },
  {
    id: "bid-trans-seed-civic-won",
    bidId: BID_CIVIC_TOWER_WON_ID,
    fromStatus: "submitted",
    toStatus: "won",
    actorUserId: "user-org-admin",
    transitionedAt: daysAgo(25),
    contextNote: "Awarded — kickoff scheduled for Q3.",
  },
];

// ---------- Seed notifications (Slice 9 / Phase 8) ------------------------
//
// Cold-start notifications for Jeff (user-org-admin) so the AppHeader
// bell shows an unread badge on first load + the dropdown has real
// content. All `channel: 'in-app'` per R4 — no email/sms records ever.
//
// Distribution:
//   - Jeff has 3 unread + 1 read notification (badge shows "3").
//   - One `bid.status_changed` for the Civic Tower win.
//   - One `bid.assigned_estimator` for being on the Apex bid.
//   - One `reminder.due` (Personal owner — past dueAt would be lazy
//     fired; this one is pre-seeded so the demo doesn't require a
//     bell click to populate. The R7 idempotency check ensures no
//     duplicate fires if the lazy check runs.)
//   - One read `bid.mentioned_in_note` (demonstrates the read state).

export const seedNotifications: Notification[] = [
  {
    id: "notif-seed-001",
    organizationId: ORG_ID,
    kind: "bid.status_changed",
    relatedEntityType: "bid",
    relatedEntityId: BID_CIVIC_TOWER_WON_ID,
    recipientUserId: "user-org-admin",
    channel: "in-app",
    deliveryStatus: "delivered",
    actorUserId: "user-org-admin",
    payload: {
      bidId: BID_CIVIC_TOWER_WON_ID,
      bidTitle: "Riverside Civic Tower — Erection + Detailing",
      fromStatus: "submitted",
      toStatus: "won",
      hasContextNote: true,
    },
    createdAt: daysAgo(25),
    sentAt: daysAgo(25),
  },
  {
    id: "notif-seed-002",
    organizationId: ORG_ID,
    kind: "bid.assigned_estimator",
    relatedEntityType: "bid",
    relatedEntityId: BID_APEX_PHOENIX_PLAZA_ID,
    recipientUserId: "user-org-admin",
    channel: "in-app",
    deliveryStatus: "delivered",
    actorUserId: "user-myte-admin",
    payload: {
      bidId: BID_APEX_PHOENIX_PLAZA_ID,
      bidTitle: "Apex Phoenix Plaza — Steel Erection",
      kind: "primary",
    },
    createdAt: daysAgo(2),
    sentAt: daysAgo(2),
  },
  {
    id: "notif-seed-003",
    organizationId: ORG_ID,
    kind: "bid.mentioned_in_note",
    relatedEntityType: "bid",
    relatedEntityId: BID_APEX_PHOENIX_PLAZA_ID,
    recipientUserId: "user-org-admin",
    channel: "in-app",
    deliveryStatus: "delivered",
    actorUserId: "user-myte-admin",
    payload: {
      bidId: BID_APEX_PHOENIX_PLAZA_ID,
      bidTitle: "Apex Phoenix Plaza — Steel Erection",
      bodyPreview: "Called Maria today — RevB drawings on track.",
    },
    // This one was read 6 hours ago so the dropdown shows a mix of
    // read + unread rows.
    readAt: new Date(DEMO_NOW - 6 * 60 * 60 * 1000).toISOString(),
    createdAt: daysAgo(1),
    sentAt: daysAgo(1),
  },
];
