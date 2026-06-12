// app/(app)/rfqs/[id]/_components/RFQOpportunityLinkCard.tsx
//
// Slice 8 / Phase 3 — Opportunity link card on the RFQ detail page.
//
// Two states:
//   1. Linked   → opportunity name + status + rank + "View →" link to
//                 `/rfqs/opportunities/[id]` (Phase 6 destination —
//                 404s until Phase 6 ships).
//   2. Unlinked → "(Not yet linked to an opportunity)" + disabled
//                 "Add to opportunity" + "Create new opportunity"
//                 placeholders (Phase 5 wires them).

"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Opportunity, OpportunityStatus } from "@/lib/api/types";

interface RFQOpportunityLinkCardProps {
  opportunity: Opportunity | null;
  /** True when the RFQ carries an `opportunityId` but the lookup failed
   *  (defensive — e.g. archived opp filtered out elsewhere). */
  opportunityMissing: boolean;
}

function opportunityStatusLabel(s: OpportunityStatus): string {
  switch (s) {
    case "new":
      return "New";
    case "under_review":
      return "Under Review";
    case "partially_accepted":
      return "Partially Accepted";
    case "accepted":
      return "Accepted";
    case "rejected":
      return "Rejected";
    case "converted_to_bid":
      return "Converted to Bid";
    case "on_hold":
      return "On Hold";
    case "archived":
      return "Archived";
    default:
      return s;
  }
}

function opportunityStatusVariant(
  s: OpportunityStatus,
): "default" | "secondary" | "outline" | "destructive" {
  if (s === "rejected") return "destructive";
  if (s === "archived" || s === "on_hold") return "outline";
  if (s === "new" || s === "under_review") return "default";
  return "secondary";
}

export function RFQOpportunityLinkCard({
  opportunity,
  opportunityMissing,
}: RFQOpportunityLinkCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Opportunity</CardTitle>
        <CardDescription>
          The grouped bid opportunity this RFQ belongs to (if any).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {opportunity ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Link
                href={`/rfqs/opportunities/${opportunity.id}`}
                className="font-medium text-foreground underline-offset-2 hover:underline"
              >
                {opportunity.name}
              </Link>
              <Badge
                variant={opportunityStatusVariant(opportunity.status)}
                className="text-[10px] uppercase tracking-wide"
              >
                {opportunityStatusLabel(opportunity.status)}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Rank {opportunity.rank}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Opportunity detail page (Phase 6) — link 404s until that
              phase ships.
            </p>
          </div>
        ) : opportunityMissing ? (
          <p className="text-sm italic text-muted-foreground">
            (Linked opportunity record no longer available.)
          </p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm italic text-muted-foreground">
              (Not yet linked to an opportunity)
            </p>
            <div className="flex flex-wrap gap-2">
              <PlaceholderButton
                label="Add to opportunity"
                hint="Coming in Phase 5"
              />
              <PlaceholderButton
                label="Create new opportunity"
                hint="Coming in Phase 5"
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PlaceholderButton({
  label,
  hint,
}: {
  label: string;
  hint: string;
}) {
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          className="inline-flex"
          aria-label={`${label} (disabled — ${hint.toLowerCase()})`}
        >
          <Button
            size="sm"
            variant="outline"
            disabled
            className="pointer-events-none"
          >
            {label}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{hint}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
