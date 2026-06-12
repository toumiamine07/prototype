// lib/api/mock/fixtures/addendumDemoFixtures.ts
//
// Slice 10 / Phase C — Cold-start fixtures for the Addendum data layer.
//
// Per plan §3 — seed 5 addenda spanning the status spectrum:
//   - 2 unmatched (one with a strong match candidate, one with a weak one)
//   - 2 matched (one with a single v1 file, one with a v1+v2+v3 chain to
//     demo the version stack)
//   - 1 dismissed (so the Dismissed filter has something to show)
//
// Pinned demo "now" matches sibling fixtures (rfqDemoFixtures /
// bidDemoFixtures / crmDemoFixtures): 2026-05-29.
//
// All seeded ids are stable slugs per Lite-mode convention so debug
// dumps + grep tooling stay readable.

import type { Addendum, AddendumFile } from "@/lib/api/types";
import {
  BID_APEX_PHOENIX_PLAZA_ID,
  BID_STONESTEEL_WESTSIDE_SUBMITTED_ID,
} from "@/lib/api/mock/fixtures/bidDemoFixtures";

const ORG_ID = "org-001";

// Pinned demo "now" — matches sibling fixture anchors for date coherence.
const DEMO_NOW = Date.parse("2026-05-29T00:00:00.000Z");
function hoursAgo(n: number): string {
  return new Date(DEMO_NOW - n * 60 * 60 * 1000).toISOString();
}
function daysAgo(n: number): string {
  return new Date(DEMO_NOW - n * 24 * 60 * 60 * 1000).toISOString();
}

// Stable ids — exported for cross-fixture / test referencing.
export const ADDENDUM_APEX_PHOENIX_UNMATCHED_ID =
  "add-apex-phoenix-unmatched";
export const ADDENDUM_GENERIC_WEAK_UNMATCHED_ID =
  "add-generic-weak-unmatched";
export const ADDENDUM_APEX_PHOENIX_MATCHED_ID =
  "add-apex-phoenix-matched";
export const ADDENDUM_WESTSIDE_VERSIONED_MATCHED_ID =
  "add-westside-versioned-matched";
export const ADDENDUM_DISMISSED_NOISE_ID = "add-dismissed-noise";

export const seedAddenda: Addendum[] = [
  // --- Unmatched (strong candidate: Apex Phoenix Plaza) -------------------
  {
    id: ADDENDUM_APEX_PHOENIX_UNMATCHED_ID,
    organizationId: ORG_ID,
    sourceEmail: {
      subject: "Addendum 3 — Apex Phoenix Plaza Steel Erection",
      body:
        "Team,\n\n" +
        "Please see Addendum 3 for the Phoenix Plaza project. Updated " +
        "structural drawings and revised erection sequence attached " +
        "in the plan room. Apex Construction would like all bidders " +
        "to acknowledge by EOD Friday.\n\n" +
        "Plan room: https://planroom.example.com/apex/phoenix-plaza/add-3\n\n" +
        "Thanks,\nMaria",
      fromEmail: "planroom@apexconstruction.com",
      fromName: "Apex Plan Room",
      receivedAt: hoursAgo(3),
    },
    status: "unmatched",
    createdAt: hoursAgo(3),
    updatedAt: hoursAgo(3),
  },
  // --- Unmatched (weak candidate: generic notice, low overlap) -----------
  {
    id: ADDENDUM_GENERIC_WEAK_UNMATCHED_ID,
    organizationId: ORG_ID,
    sourceEmail: {
      subject: "Project Bulletin — Schedule Notice",
      body:
        "Bidders,\n\n" +
        "Please note the upcoming holiday closure may affect submission " +
        "timelines on active solicitations. Refer to your individual bid " +
        "package for any deadline adjustments.\n\n" +
        "Regards,\nProcurement",
      fromEmail: "notices@contractorhub.com",
      fromName: "Contractor Hub",
      receivedAt: hoursAgo(11),
    },
    status: "unmatched",
    createdAt: hoursAgo(11),
    updatedAt: hoursAgo(11),
  },
  // --- Matched (single v1 file): Apex Phoenix Plaza ----------------------
  {
    id: ADDENDUM_APEX_PHOENIX_MATCHED_ID,
    organizationId: ORG_ID,
    sourceEmail: {
      subject: "Addendum 1 — Apex Phoenix Plaza (revised specs)",
      body:
        "All,\n\n" +
        "Addendum 1 issued for Phoenix Plaza — revised specifications " +
        "for the structural steel package. Download from the plan room " +
        "and confirm receipt.\n\n" +
        "Plan room: https://planroom.example.com/apex/phoenix-plaza/add-1\n\n" +
        "Maria",
      fromEmail: "maria@apexconstruction.com",
      fromName: "Maria Rodriguez",
      receivedAt: daysAgo(5),
    },
    status: "matched",
    matchedBidId: BID_APEX_PHOENIX_PLAZA_ID,
    confirmedByUserId: "user-org-admin",
    confirmedAt: daysAgo(5),
    createdAt: daysAgo(5),
    updatedAt: daysAgo(5),
  },
  // --- Matched (v1+v2+v3 chain): Stone Steel Westside Tower --------------
  {
    id: ADDENDUM_WESTSIDE_VERSIONED_MATCHED_ID,
    organizationId: ORG_ID,
    sourceEmail: {
      subject: "Addendum 2 — Stone Steel Westside Tower Structural Package",
      body:
        "Bidders,\n\n" +
        "Addendum 2 for the Westside Tower structural package. This " +
        "addendum has been revised twice since initial issue — please " +
        "ensure you are using the latest revision before bidding.\n\n" +
        "Plan room: https://planroom.example.com/stonesteel/westside/add-2\n\n" +
        "Tom Chen",
      fromEmail: "tom@stonesteelinc.com",
      fromName: "Tom Chen",
      receivedAt: daysAgo(10),
    },
    status: "matched",
    matchedBidId: BID_STONESTEEL_WESTSIDE_SUBMITTED_ID,
    confirmedByUserId: "user-myte-admin",
    confirmedAt: daysAgo(10),
    createdAt: daysAgo(10),
    updatedAt: daysAgo(10),
  },
  // --- Dismissed (noise) -------------------------------------------------
  {
    id: ADDENDUM_DISMISSED_NOISE_ID,
    organizationId: ORG_ID,
    sourceEmail: {
      subject: "Newsletter — Industry Trends Q2",
      body:
        "Welcome to this quarter's industry newsletter. Highlights " +
        "include steel pricing forecasts, labor market trends, and " +
        "upcoming trade events.\n\n" +
        "Unsubscribe at the link below.",
      fromEmail: "newsletter@industrynews.com",
      fromName: "Industry News",
      receivedAt: daysAgo(2),
    },
    status: "dismissed",
    confirmedByUserId: "user-org-admin",
    confirmedAt: daysAgo(2),
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
  },
];

// ---------- Seed addendum files ------------------------------------------
//
// Two seeded chains:
//   - Apex Phoenix matched addendum → single v1 file.
//   - Westside Tower matched addendum → v1, v2, v3 (latest is "current").
//
// Unmatched + dismissed addenda have no files (upload requires the
// addendum to be matched — enforced by the handler).

export const seedAddendumFiles: AddendumFile[] = [
  // --- Apex Phoenix matched — single v1 ---
  {
    id: "addfile-apex-phoenix-v1",
    addendumId: ADDENDUM_APEX_PHOENIX_MATCHED_ID,
    bidId: BID_APEX_PHOENIX_PLAZA_ID,
    version: 1,
    filename: "PhoenixPlaza_Addendum1_Specs.pdf",
    fileSizeBytes: 612_440,
    uploadedByUserId: "user-org-admin",
    uploadedAt: daysAgo(5),
    planRoomUrl: "https://planroom.example.com/apex/phoenix-plaza/add-1",
    notes: "Initial download from plan room — revised structural specs.",
  },
  // --- Westside Tower matched — v1, v2, v3 ---
  {
    id: "addfile-westside-v1",
    addendumId: ADDENDUM_WESTSIDE_VERSIONED_MATCHED_ID,
    bidId: BID_STONESTEEL_WESTSIDE_SUBMITTED_ID,
    version: 1,
    filename: "Westside_Addendum2_v1.pdf",
    fileSizeBytes: 1_104_000,
    uploadedByUserId: "user-myte-admin",
    uploadedAt: daysAgo(10),
    planRoomUrl: "https://planroom.example.com/stonesteel/westside/add-2",
    notes: "Initial issue.",
  },
  {
    id: "addfile-westside-v2",
    addendumId: ADDENDUM_WESTSIDE_VERSIONED_MATCHED_ID,
    bidId: BID_STONESTEEL_WESTSIDE_SUBMITTED_ID,
    version: 2,
    filename: "Westside_Addendum2_v2.pdf",
    fileSizeBytes: 1_140_200,
    uploadedByUserId: "user-myte-admin",
    uploadedAt: daysAgo(7),
    planRoomUrl: "https://planroom.example.com/stonesteel/westside/add-2",
    notes: "Revised connection details on sheet S-204.",
  },
  {
    id: "addfile-westside-v3",
    addendumId: ADDENDUM_WESTSIDE_VERSIONED_MATCHED_ID,
    bidId: BID_STONESTEEL_WESTSIDE_SUBMITTED_ID,
    version: 3,
    filename: "Westside_Addendum2_v3.pdf",
    fileSizeBytes: 1_158_900,
    uploadedByUserId: "user-org-admin",
    uploadedAt: daysAgo(3),
    planRoomUrl: "https://planroom.example.com/stonesteel/westside/add-2",
    notes: "Final revision — supersedes v1 and v2.",
  },
];
