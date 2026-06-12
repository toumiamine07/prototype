// app/(app)/bids/[id]/page.tsx
//
// Seventh real entity detail route in the prototype (after /staff/[id],
// /settings/permission-templates/[id], /crm/contacts/[id],
// /crm/companies/[id], /rfqs/[id], /rfqs/opportunities/[id]).
//
// REPLACES Slice 8 friendly placeholder.
// Phase 4 ships read-only shell + header + metadata + team + recipients
// panels.
// Phase 5 wires inline edit + status change + archive/restore.
// Phase 6 wires documents panel.
// Phase 7 wires notes + follow-up bubbles + reminders panels.
// Phase 8 wires status timeline + audit history panels + notification firing.
//
// Sections (top → bottom):
//   1. Back link → /bids
//   2. Header card (title, status, NDA, due date, creator, origin,
//      disabled action slot, optional "needs setup" / archived banner)
//   3. Metadata card (P1)
//   4. Team card (P2)
//   5. Recipients card (P3)
//   6. Documents panel placeholder (P4 → Phase 6)
//   7. Notes panel placeholder (P5 → Phase 7)
//   8. Follow-up bubbles panel placeholder (P6 → Phase 7)
//   9. Reminders panel placeholder (P7 → Phase 7)
//  10. Status timeline panel placeholder (P8 → Phase 8)
//  11. Audit history panel placeholder (P9 → Phase 9; gated on
//      canViewAuditLogs)
//  12. Bottom back link
//
// Route gate: `/bids/layout.tsx` already wraps every /bids/* route in
// `<BidsAccessGuard>` (`canViewBids`). This page inherits — no per-page
// gate needed.
//
// Defensive:
//   - Unknown id → notFound() (mirror prior detail-page precedents).
//   - Archived bid → renders with "Archived" badge + muted treatment;
//     editable action affordances stay disabled (consistent with
//     Phase 4 read-only — Phase 5 keeps the same gating + adds the
//     restore action).
//   - Missing officeId / estimatorContactId → "Needs setup" banner.

"use client";

import { useMemo } from "react";
import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBid } from "@/lib/hooks/useBids";
import { useRFQ } from "@/lib/hooks/useRFQs";
import { useOpportunity } from "@/lib/hooks/useOpportunities";
import { useUserById } from "@/lib/hooks/useUsers";
import { useOffices } from "@/lib/hooks/useOffices";
import { useStaff } from "@/lib/hooks/useStaff";
import { useContacts } from "@/lib/hooks/useContacts";
import { useAllContactRelationships } from "@/lib/hooks/useContactRelationships";
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canViewAuditLogs } from "@/lib/roles";
import type { Contact, Office, StaffContact } from "@/lib/api/types";
import { BidHeaderCard } from "./_components/BidHeaderCard";
import { BidMetadataCard } from "./_components/BidMetadataCard";
import { BidTeamCard } from "./_components/BidTeamCard";
import { BidRecipientsCard } from "./_components/BidRecipientsCard";
import { BidDocumentsPanel } from "./_components/BidDocumentsPanel";
import { BidNotesPanel } from "./_components/BidNotesPanel";
import { BidFollowUpBubblesPanel } from "./_components/BidFollowUpBubblesPanel";
import { BidRemindersPanel } from "./_components/BidRemindersPanel";
import { BidStatusTimelinePanel } from "./_components/BidStatusTimelinePanel";
import { BidAuditHistoryPanel } from "./_components/BidAuditHistoryPanel";
import { BidAddendumPanel } from "./_components/BidAddendumPanel";

export default function BidDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const bidQuery = useBid(id);
  const bid = bidQuery.data;

  // Resolvers — enabled only when the bid + its referenced ids exist.
  // All hooks called unconditionally so React's rules-of-hooks are
  // satisfied; each one short-circuits internally on `undefined`.
  const sourceRfqQuery = useRFQ(bid?.createdFromRfqId);
  const sourceOpportunityQuery = useOpportunity(
    bid?.createdFromOpportunityId,
  );
  const creatorQuery = useUserById(bid?.createdByUserId);
  const officesQuery = useOffices();
  const staffQuery = useStaff({ includeArchived: true });
  const contactsQuery = useContacts({ includeArchived: true });
  const relationshipsQuery = useAllContactRelationships({
    includeEnded: false,
  });
  const companiesQuery = useCompanies({ includeArchived: true });
  const { permissions } = useEffectivePermissions();

  // Resolve office, estimator, assistant, recipients in stable maps so
  // we don't fan out N hook calls per recipient.
  const officeById = useMemo(() => {
    const map = new Map<string, Office>();
    for (const o of officesQuery.data ?? []) map.set(o.id, o);
    return map;
  }, [officesQuery.data]);

  const staffById = useMemo(() => {
    const map = new Map<string, StaffContact>();
    for (const s of staffQuery.data ?? []) map.set(s.id, s);
    return map;
  }, [staffQuery.data]);

  const contactById = useMemo(() => {
    const map = new Map<string, Contact>();
    for (const c of contactsQuery.data ?? []) map.set(c.id, c);
    return map;
  }, [contactsQuery.data]);

  // Resolve each recipient contact's current-company name via the
  // active relationship list + the company directory.
  const currentCompanyNameByContactId = useMemo(() => {
    const companyById = new Map(
      (companiesQuery.data ?? []).map((c) => [c.id, c]),
    );
    const map = new Map<string, string>();
    for (const rel of relationshipsQuery.data ?? []) {
      if (rel.endedAt) continue;
      if (map.has(rel.contactId)) continue;
      const co = companyById.get(rel.companyId);
      if (co) map.set(rel.contactId, co.name);
    }
    return map;
  }, [relationshipsQuery.data, companiesQuery.data]);

  // Loading + 404 -------------------------------------------------------

  if (bidQuery.isPending) {
    return <DetailSkeleton />;
  }
  if (!bid) {
    notFound();
  }

  // Resolved props for the cards ---------------------------------------

  const office = bid.officeId ? officeById.get(bid.officeId) ?? null : null;
  const estimator = bid.estimatorContactId
    ? staffById.get(bid.estimatorContactId) ?? null
    : null;
  const assistantEstimator = bid.assistantEstimatorContactId
    ? staffById.get(bid.assistantEstimatorContactId) ?? null
    : null;

  const resolvedRecipients: {
    contact: Contact;
    companyName: string | null;
  }[] = [];
  const unresolvedRecipientIds: string[] = [];
  for (const cid of bid.proposalRecipientContactIds) {
    const c = contactById.get(cid);
    if (c) {
      resolvedRecipients.push({
        contact: c,
        companyName: currentCompanyNameByContactId.get(cid) ?? null,
      });
    } else {
      unresolvedRecipientIds.push(cid);
    }
  }

  const showAuditPanel = !!permissions && canViewAuditLogs(permissions);

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      {/* (1) Back link */}
      <Link
        href="/bids"
        className="mb-6 inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        {"←"} Back to bids
      </Link>

      {/* Two-column layout — left: grouped sections, right: sticky audit rail.
          At < lg the audit rail collapses to inline at the bottom. */}
      <div className="lg:grid lg:grid-cols-[1fr_320px] lg:gap-8">
        {/* ---- Left column: 3 grouped sections ------------------------ */}
        <div className="space-y-6">
          {/* Group A — Overview (header + metadata + team) */}
          <section aria-labelledby="bid-group-overview" className="space-y-6">
            <h2
              id="bid-group-overview"
              className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Overview
            </h2>

            {/* (2) Header card */}
            <BidHeaderCard
              bid={bid}
              creator={creatorQuery.data ?? null}
              sourceRfq={sourceRfqQuery.data ?? null}
              sourceOpportunity={sourceOpportunityQuery.data ?? null}
            />

            {/* (3) Metadata card */}
            <BidMetadataCard bid={bid} office={office} />

            {/* (4) Team card */}
            <BidTeamCard
              bid={bid}
              estimator={estimator}
              assistantEstimator={assistantEstimator}
            />
          </section>

          {/* Group B — Documents & Compliance */}
          <section
            aria-labelledby="bid-group-documents"
            className="space-y-6 border-t border-border/60 pt-8 mt-8"
          >
            <h2
              id="bid-group-documents"
              className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Documents & Compliance
            </h2>

            {/* (5) Recipients card — sits with compliance/proposal-distribution */}
            <BidRecipientsCard
              bid={bid}
              recipients={resolvedRecipients}
              unresolvedIds={unresolvedRecipientIds}
            />

            {/* (6) Documents — Phase 6 (wired). Carries the NDA banner. */}
            <BidDocumentsPanel bid={bid} />
          </section>

          {/* Group C — Activity */}
          <section
            aria-labelledby="bid-group-activity"
            className="space-y-6 border-t border-border/60 pt-8 mt-8"
          >
            <h2
              id="bid-group-activity"
              className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Activity
            </h2>

            {/* (7) Notes — Phase 7 (wired) */}
            <BidNotesPanel bid={bid} />

            {/* (8) Follow-up bubbles — Phase 7 (wired) */}
            <BidFollowUpBubblesPanel bid={bid} />

            {/* (9) Reminders — Phase 7 (wired) */}
            <BidRemindersPanel bid={bid} />

            {/* (10) Status timeline — Phase 8 (wired) */}
            <BidStatusTimelinePanel bidId={bid.id} />

            {/* (10b) Addenda — Slice 10 Phase E. Anchor target #addenda
                    for deep links from /rfqs/addenda Confirm Match flow. */}
            <BidAddendumPanel
              bidId={bid.id}
              isArchived={!!bid.archivedAt}
            />
          </section>

          {/* (12) Bottom back link */}
          <div className="pt-2">
            <Link
              href="/bids"
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              {"←"} Back to bids
            </Link>
          </div>
        </div>

        {/* ---- Right column: Audit history (sticky on lg, inline below).
                On < lg this stacks under the left column as a normal block. */}
        {showAuditPanel ? (
          <aside
            aria-label="Audit history"
            className="mt-8 lg:mt-0 lg:sticky lg:top-16 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto"
          >
            {/* (11) Audit history — Phase 9, visible only to users with
                    org.view_audit_logs */}
            <BidAuditHistoryPanel bidId={bid.id} />
          </aside>
        ) : null}
      </div>
    </main>
  );
}

function DetailSkeleton() {
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      <div className="h-3 w-32 animate-pulse rounded bg-muted" />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Loading bid…</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-24 animate-pulse rounded bg-muted/40" />
        </CardContent>
      </Card>
    </main>
  );
}
