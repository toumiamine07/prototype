// app/(app)/rfqs/opportunities/page.tsx
//
// Slice 8 / Phase 6 — Opportunity board (S4). REAL surface; replaces
// the Phase-1 stub.
// Slice 9.7 — Page-action CTA uses NEUTRAL disabled treatment
// (outline variant), not the faded primary red, per FilterBar slice §3.
//
// Read-only first pass:
//   - "+ Create opportunity" CTA is DISABLED with a tooltip pointing
//     admins back to the RFQ Inbox "Accept" flow (opportunities are
//     created from RFQ decisions, not standalone — PRD §5.8).
//   - Each card routes to /rfqs/opportunities/[id] (Phase 6 detail).
//   - All decision affordances (Create Bid / Reject / Mark on hold /
//     Archive) ship in Phase 7.
//
// Filters + sort live inside `OpportunityBoardView`. This page is just
// the data shell + page chrome (CTA slot above the board).
//
// Sits inside the (app) shell and the parent `/rfqs` layout's
// `RFQsAccessGuard`. `rfq.view` is sufficient for read access; the
// narrower `opportunity.manage` predicate gates Phase 7 actions only.
//
// Source-of-truth queries:
//   - `useOpportunities({ includeArchived: true })`
//   - `useCompanies({ includeArchived: true })`
//   - `useRFQs({ includeArchived: true })`
//   - `useUsers()`

"use client";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useOpportunities } from "@/lib/hooks/useOpportunities";
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useRFQs } from "@/lib/hooks/useRFQs";
import { useUsers } from "@/lib/hooks/useUsers";
import { OpportunityBoardView } from "./_components/OpportunityBoardView";

export default function OpportunityBoardPage() {
  const opportunitiesQuery = useOpportunities({ includeArchived: true });
  const companiesQuery = useCompanies({ includeArchived: true });
  const rfqsQuery = useRFQs({ includeArchived: true });
  const usersQuery = useUsers();

  const isLoading =
    opportunitiesQuery.isPending ||
    companiesQuery.isPending ||
    rfqsQuery.isPending ||
    usersQuery.isPending;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        {/* Slice 9.7 — Neutral disabled outline button + tooltip.
            Standalone opportunity creation is out of scope (admins
            create opportunities via "Accept" from an RFQ). The CTA
            stays visible to preserve a predictable affordance. */}
        <TooltipProvider delay={150}>
          <Tooltip>
            <TooltipTrigger
              render={
                <span
                  className="inline-flex"
                  aria-label="Create opportunity (disabled — use Accept from an RFQ)"
                />
              }
            >
              <Button
                variant="outline"
                size="sm"
                disabled
                className="pointer-events-none"
              >
                + Create opportunity
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              Use &ldquo;Accept&rdquo; from an RFQ to create one
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <OpportunityBoardView
        opportunities={opportunitiesQuery.data ?? []}
        companies={companiesQuery.data ?? []}
        rfqs={rfqsQuery.data ?? []}
        users={usersQuery.data ?? []}
        isLoading={isLoading}
      />
    </div>
  );
}
