// app/(app)/rfqs/opportunities/_components/OpportunityCard.tsx
//
// Slice 8 / Phase 6 — Single card in the opportunity board grid.
//
// PRD §S4 calls out cards (NOT a table). Each card surfaces:
//   - Opportunity name (large, prominent)
//   - Status badge + Rank badge inline
//   - Sender company name + link to /crm/companies/[id]
//     (defensive: "(Archived)" italic muted if archived)
//   - RFQ count badge ("{N} RFQs grouped")
//   - Earliest received date (resolved upstream from min(receivedAt))
//   - Deadline (when present)
//   - Footer: "Created {relative} ago by {actor}"
//
// Whole card is clickable → /rfqs/opportunities/[id]. The sender
// company link stops event propagation so it routes to its own target
// without firing the card-level navigation. Pattern mirrors
// `RFQInboxRow`'s nested-link discipline.

"use client";

import { useRouter } from "next/navigation";
import type { KeyboardEvent, MouseEvent } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { Company, Opportunity } from "@/lib/api/types";
import { OpportunityRankBadge } from "./OpportunityRankBadge";
import { OpportunityStatusBadge } from "./OpportunityStatusBadge";

interface OpportunityCardProps {
  opportunity: Opportunity;
  senderCompany: Company | null;
  /** Earliest receivedAt across linked RFQs, or null if no RFQs. */
  earliestReceivedAt: string | null;
  /** Resolved actor full name, or null if user lookup failed. */
  createdByName: string | null;
}

export function OpportunityCard({
  opportunity,
  senderCompany,
  earliestReceivedAt,
  createdByName,
}: OpportunityCardProps) {
  const router = useRouter();
  const href = `/rfqs/opportunities/${opportunity.id}`;

  function handleClick() {
    router.push(href);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      router.push(href);
    }
  }

  function stopCardClick(e: MouseEvent) {
    e.stopPropagation();
  }

  const rfqCount = opportunity.rfqIds.length;
  const isArchived = opportunity.status === "archived";

  return (
    <Card
      role="link"
      tabIndex={0}
      aria-label={`Open opportunity: ${opportunity.name}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={[
        "cursor-pointer transition-colors",
        "hover:bg-muted/30 focus-visible:bg-muted/30 focus-visible:outline-none",
        isArchived ? "bg-muted/20" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <CardContent className="space-y-3 px-5 py-5">
        {/* Top row — name + badges */}
        <div className="space-y-2">
          <h3
            className={`text-base font-semibold leading-snug ${
              isArchived ? "text-muted-foreground" : "text-foreground"
            }`}
          >
            {opportunity.name}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <OpportunityStatusBadge status={opportunity.status} />
            <OpportunityRankBadge rank={opportunity.rank} />
            <Badge variant="outline" className="text-[10px]">
              {rfqCount} {rfqCount === 1 ? "RFQ" : "RFQs"} grouped
            </Badge>
          </div>
        </div>

        {/* Sender company */}
        <div className="text-sm">
          {senderCompany ? (
            <Link
              href={`/crm/companies/${senderCompany.id}`}
              onClick={stopCardClick}
              className="text-foreground underline-offset-2 hover:underline"
            >
              {senderCompany.name}
              {senderCompany.status === "archived" ? (
                <span className="ml-1 italic text-muted-foreground">
                  (Archived)
                </span>
              ) : null}
            </Link>
          ) : (
            <span className="text-xs italic text-muted-foreground">
              (No company)
            </span>
          )}
        </div>

        {/* Dates row */}
        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div className="space-y-0.5">
            <dt className="uppercase tracking-wide text-muted-foreground">
              Earliest received
            </dt>
            <dd
              className="text-foreground"
              title={
                earliestReceivedAt
                  ? formatAbsoluteTime(earliestReceivedAt)
                  : undefined
              }
            >
              {earliestReceivedAt
                ? formatRelativeTime(earliestReceivedAt)
                : "—"}
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="uppercase tracking-wide text-muted-foreground">
              Deadline
            </dt>
            <dd className="text-foreground">
              {opportunity.deadline
                ? formatDateOnly(opportunity.deadline)
                : "—"}
            </dd>
          </div>
        </dl>

        {/* Footer */}
        <p
          className="border-t pt-2 text-[11px] text-muted-foreground"
          title={formatAbsoluteTime(opportunity.createdAt)}
        >
          Created {formatRelativeTime(opportunity.createdAt)}
          {createdByName ? ` by ${createdByName}` : ""}
        </p>
      </CardContent>
    </Card>
  );
}

function formatDateOnly(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return iso;
  return new Date(t).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
