// app/(app)/rfqs/opportunities/[id]/page.tsx
//
// Sixth real entity detail route in the prototype (after Slice 3
// /staff/[id], Slice 5 /settings/permission-templates/[id], Slice 7
// /crm/contacts/[id], Slice 7 /crm/companies/[id], Slice 8 /rfqs/[id]).
//
// Phase 6 ships read-only. Edit + decisions + notes composer land in
// Phase 7.
//
// Conventions inherited: back link, header card with title + status
// badges + action slot, sectioned cards, read-only by default,
// notFound() for unknown ids.
//
// Sections (top → bottom):
//   1. Back link → /rfqs/opportunities
//   2. Header card (name, status, rank, sender company, audit footer,
//      action slot — disabled Phase-7 stubs OR converted-bid summary)
//   3. Project metadata card (description / scope notes / deadline —
//      read-only, em-dash when empty)
//   4. Linked RFQs card (table with click-through links + disabled
//      "Remove" affordance per row, plus the per-RFQ-page helper line)
//   5. Decision card (read-only summary + Phase-7-stub action buttons)
//   6. Notes card placeholder (composer ships in Phase 7)
//   7. Bottom back link
//
// Route gate: `/rfqs/layout.tsx` already wraps every /rfqs/* route in
// `<RFQsAccessGuard>` (`canViewRFQs`). This page inherits — no
// per-page gate needed.

"use client";

import { useMemo } from "react";
import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useOpportunity } from "@/lib/hooks/useOpportunities";
import { useCompany } from "@/lib/hooks/useCompanies";
import { useRFQs } from "@/lib/hooks/useRFQs";
import { useUsers } from "@/lib/hooks/useUsers";
import type { RFQ, User } from "@/lib/api/types";
import { OpportunityHeaderCard } from "./_components/OpportunityHeaderCard";
import { OpportunityProjectMetadataCard } from "./_components/OpportunityProjectMetadataCard";
import { OpportunityLinkedRFQsCard } from "./_components/OpportunityLinkedRFQsCard";
import { OpportunityDecisionCard } from "./_components/OpportunityDecisionCard";
import { OpportunityNotesLog } from "./_components/OpportunityNotesLog";

export default function OpportunityDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const opportunityQuery = useOpportunity(id);
  const opportunity = opportunityQuery.data;

  const senderCompanyId = opportunity?.senderCompanyId;
  const createdByUserId = opportunity?.createdByUserId;

  // Pull all RFQs (incl. archived) so we can defensively resolve the
  // linked ids even if a row was archived after being added to the
  // opportunity.
  const rfqsQuery = useRFQs({ includeArchived: true });
  const senderCompanyQuery = useCompany(senderCompanyId);
  const usersQuery = useUsers();

  const linkedRfqs = useMemo<RFQ[]>(() => {
    if (!opportunity) return [];
    const all = rfqsQuery.data ?? [];
    const byId = new Map<string, RFQ>();
    for (const r of all) byId.set(r.id, r);
    const out: RFQ[] = [];
    for (const rid of opportunity.rfqIds) {
      const r = byId.get(rid);
      if (r) out.push(r);
    }
    return out;
  }, [opportunity, rfqsQuery.data]);

  const createdBy = useMemo<User | null>(() => {
    if (!createdByUserId) return null;
    const all = usersQuery.data ?? [];
    return all.find((u) => u.id === createdByUserId) ?? null;
  }, [createdByUserId, usersQuery.data]);

  if (opportunityQuery.isPending) {
    return <DetailSkeleton />;
  }

  if (!opportunity) {
    notFound();
  }

  const senderCompany = senderCompanyQuery.data ?? null;

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      {/* (1) Back link */}
      <Link
        href="/rfqs/opportunities"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        {"←"} Back to opportunity board
      </Link>

      {/* (2) Header card */}
      <OpportunityHeaderCard
        opportunity={opportunity}
        senderCompany={senderCompany}
        createdBy={createdBy}
      />

      {/* (3) Project metadata card */}
      <OpportunityProjectMetadataCard opportunity={opportunity} />

      {/* (4) Linked RFQs card */}
      <OpportunityLinkedRFQsCard
        opportunity={opportunity}
        rfqs={linkedRfqs}
      />

      {/* (5) Decision card */}
      <OpportunityDecisionCard
        opportunity={opportunity}
        linkedRfqs={linkedRfqs}
      />

      {/* (6) Notes log (Phase 7) — 7th instance of the polymorphic
          notes pattern. Uses the same crmNoteStore widening from
          Phase 0; the handler emits `opportunity.note_added`. */}
      <Card>
        <CardHeader>
          <CardTitle>Notes</CardTitle>
          <CardDescription>
            A running log for this opportunity. Append-only — every note
            is timestamped and attributed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OpportunityNotesLog opportunityId={opportunity.id} />
        </CardContent>
      </Card>

      {/* (7) Bottom back link */}
      <div className="pt-2">
        <Link
          href="/rfqs/opportunities"
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          {"←"} Back to opportunity board
        </Link>
      </div>
    </main>
  );
}

function DetailSkeleton() {
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div className="h-3 w-40 animate-pulse rounded bg-muted" />
      <Card>
        <CardContent className="px-6 py-6">
          <div className="space-y-3">
            <div className="h-5 w-72 animate-pulse rounded bg-muted" />
            <div className="h-3 w-40 animate-pulse rounded bg-muted/70" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="px-6 py-6">
          <div className="h-24 animate-pulse rounded bg-muted/40" />
        </CardContent>
      </Card>
    </main>
  );
}
