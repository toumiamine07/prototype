// app/(app)/rfqs/inbox/page.tsx
//
// Slice 8 / Phase 2 — RFQ Inbox directory (S2). REAL surface; replaces
// the Phase-1 stub.
//
// Read-only first pass:
//   - "+ Add manual RFQ" CTA is DISABLED with tooltip "Coming in a
//     future polish slice." Manual entry is out of scope per PRD §2.3.
//   - Each row routes to `/rfqs/[id]` (Phase 3 destination — currently
//     404s; row click is verified by the destination 404 panel).
//
// Filters (Phase-2 task spec):
//   - Show archived toggle (default OFF)
//   - RFQ Status Select
//   - Sender Company Select (matched company id OR "(Unmatched)" token)
//   - Match Status Select (matched / unmatched / all)
//   - Date range Select (Last 7 / 30 (default) / 90 days / All time)
//
// Sits inside the (app) shell and the parent `/rfqs` layout's
// `RFQsAccessGuard`. Linked Users / Internal Test User never reach this
// page — they hit the guard's denial panel.
//
// Source-of-truth queries:
//   - `useRFQs({ includeArchived: true })` — fetches every status so
//     the "Show archived" toggle can flip without a re-query. The hub
//     uses `{}` for visible counts.
//   - `useContacts({ includeArchived: true })` — needed to resolve
//     matched sender contact names defensively (archived contacts can
//     still be referenced by an old RFQ row).
//   - `useCompanies({ includeArchived: true })` — needed to populate
//     the Sender Company filter AND resolve company names for display.
//     Archived companies render with an "(Archived)" suffix in both
//     the filter Select and the column.
//   - `useOpportunities({ includeArchived: true })` — needed to resolve
//     linked opportunity names on the rightmost column.

"use client";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useRFQs } from "@/lib/hooks/useRFQs";
import { useContacts } from "@/lib/hooks/useContacts";
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useOpportunities } from "@/lib/hooks/useOpportunities";
import { RFQInboxListView } from "./_components/RFQInboxListView";

export default function RFQInboxPage() {
  const rfqsQuery = useRFQs({ includeArchived: true });
  const contactsQuery = useContacts({ includeArchived: true });
  const companiesQuery = useCompanies({ includeArchived: true });
  const opportunitiesQuery = useOpportunities({ includeArchived: true });

  const isLoading =
    rfqsQuery.isPending ||
    contactsQuery.isPending ||
    companiesQuery.isPending ||
    opportunitiesQuery.isPending;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        {/* Phase 2 — manual entry is out of scope (PRD §2.3). The CTA
            stays visible to preserve a predictable affordance, but is
            disabled with a "Coming in future polish" tooltip. */}
        <TooltipProvider delay={150}>
          <Tooltip>
            <TooltipTrigger
              render={
                <span
                  className="inline-flex"
                  aria-label="Add manual RFQ (disabled — coming in future polish)"
                />
              }
            >
              <Button
                variant="outline"
                size="sm"
                disabled
                className="pointer-events-none"
              >
                + Add manual RFQ
              </Button>
            </TooltipTrigger>
            <TooltipContent>Coming in future polish</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <RFQInboxListView
        rfqs={rfqsQuery.data ?? []}
        contacts={contactsQuery.data ?? []}
        companies={companiesQuery.data ?? []}
        opportunities={opportunitiesQuery.data ?? []}
        isLoading={isLoading}
      />
    </div>
  );
}
