// app/(app)/rfqs/addenda/_components/AddendumListView.tsx
//
// Slice 10 / Phase D — Addendum Review Queue list view.
//
// Mirrors the structural shape of RFQInboxListView: FilterBar at the
// top, ResultStrip, then a Table of rows. Each row carries:
//   - Sender (fromName preferred, else fromEmail)
//   - Subject (truncated)
//   - Received timestamp (relative)
//   - Status chip via the unified <StatusBadge kind="addendum" />
//   - Suggested-match preview (top-suggestion line for unmatched rows,
//     matched-bid title for matched rows, em-dash for dismissed rows)
//   - "Review →" CTA routing to /rfqs/addenda/[id]
//
// PROTOTYPE SIMPLIFICATION (documented):
//   The suggested-match preview column fans out one
//   `useSuggestedBidsForAddendum(id)` query per unmatched row. With ≤5
//   seeded fixtures this is fine; a production build would batch the
//   suggestions into a single query keyed by org/status. Limited to
//   unmatched rows so matched/dismissed views stay cheap.
//
// Default Status filter is "Unmatched" — admins focus on the work
// queue. Switching to All / Matched / Dismissed widens the view.

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FilterBar } from "@/components/app/filter-bar";
import { EmptyState } from "@/components/app/empty-state/EmptyState";
import { StatusBadge } from "@/components/app/status/StatusBadge";
import { RFQMatchBadge } from "@/app/(app)/rfqs/inbox/_components/RFQMatchBadge";
import { useSuggestedBidsForAddendum } from "@/lib/hooks/useAddenda";
import { useBids } from "@/lib/hooks/useBids";
import { formatRelativeTime } from "@/lib/format/relativeTime";
import type { Addendum, AddendumStatus, Bid } from "@/lib/api/types";

type StatusFilterValue = "unmatched" | "matched" | "dismissed" | null;

const STATUS_OPTIONS: { value: AddendumStatus; label: string }[] = [
  { value: "unmatched", label: "Unmatched" },
  { value: "matched", label: "Matched" },
  { value: "dismissed", label: "Dismissed" },
];

interface AddendumListViewProps {
  addenda: Addendum[];
  isLoading: boolean;
}

export function AddendumListView({
  addenda,
  isLoading,
}: AddendumListViewProps) {
  // Default filter is Unmatched per plan — admins land on the work queue.
  const [statusFilter, setStatusFilter] =
    useState<StatusFilterValue>("unmatched");

  const bidsQuery = useBids();
  const bidById = useMemo(() => {
    const map = new Map<string, Bid>();
    for (const b of bidsQuery.data ?? []) map.set(b.id, b);
    return map;
  }, [bidsQuery.data]);

  // ---- Filter + sort -----------------------------------------------------

  const visibleRows = useMemo(() => {
    let rows = addenda;
    if (statusFilter) {
      rows = rows.filter((a) => a.status === statusFilter);
    }
    // Newest first; tiebreak by id for stability.
    return [...rows].sort((a, b) => {
      const at = Date.parse(a.sourceEmail.receivedAt);
      const bt = Date.parse(b.sourceEmail.receivedAt);
      if (bt !== at) return bt - at;
      return a.id.localeCompare(b.id);
    });
  }, [addenda, statusFilter]);

  // The "showing N of M" total reflects the full org-scoped set.
  const totalCount = addenda.length;
  const filtersActive = statusFilter !== "unmatched";

  return (
    <section className="space-y-3">
      <FilterBar>
        <FilterBar.Filters>
          <FilterBar.Select
            label="Status"
            value={statusFilter}
            onValueChange={(next) =>
              setStatusFilter(next as StatusFilterValue)
            }
            allLabel="All statuses"
            options={STATUS_OPTIONS}
          />
        </FilterBar.Filters>
      </FilterBar>

      <FilterBar.ResultStrip
        visibleCount={visibleRows.length}
        totalCount={totalCount}
        noun="addenda"
        hasActiveFilters={filtersActive}
        onClearAll={() => setStatusFilter("unmatched")}
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : visibleRows.length === 0 ? (
        <AddendaEmptyState
          variant={addenda.length === 0 ? "no-addenda" : "filters-no-match"}
        />
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="[&_th]:text-xs [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-muted-foreground">
                <TableHead className="w-[22%]">Sender</TableHead>
                <TableHead className="w-[28%]">Subject</TableHead>
                <TableHead className="w-[12%] text-right">Received</TableHead>
                <TableHead className="w-[12%]">Status</TableHead>
                <TableHead className="w-[18%]">Suggested match</TableHead>
                <TableHead className="w-[8%] text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleRows.map((addendum) => (
                <AddendumRow
                  key={addendum.id}
                  addendum={addendum}
                  matchedBid={
                    addendum.matchedBidId
                      ? bidById.get(addendum.matchedBidId) ?? null
                      : null
                  }
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

// ---------- Row ----------------------------------------------------------

interface AddendumRowProps {
  addendum: Addendum;
  matchedBid: Bid | null;
}

function AddendumRow({ addendum, matchedBid }: AddendumRowProps) {
  const senderLabel =
    addendum.sourceEmail.fromName?.trim() ||
    addendum.sourceEmail.fromEmail;
  const subject = addendum.sourceEmail.subject;

  return (
    <TableRow>
      <TableCell className="align-top">
        <div className="font-medium text-foreground">{senderLabel}</div>
        {addendum.sourceEmail.fromName ? (
          <div className="text-xs text-muted-foreground">
            {addendum.sourceEmail.fromEmail}
          </div>
        ) : null}
      </TableCell>
      <TableCell className="align-top">
        <div className="line-clamp-2 max-w-md text-sm text-foreground">
          {subject}
        </div>
      </TableCell>
      <TableCell className="align-top text-right text-xs text-muted-foreground">
        {formatRelativeTime(addendum.sourceEmail.receivedAt)}
      </TableCell>
      <TableCell className="align-top">
        <StatusBadge status={addendum.status} kind="addendum" />
      </TableCell>
      <TableCell className="align-top">
        <SuggestionPreview addendum={addendum} matchedBid={matchedBid} />
      </TableCell>
      <TableCell className="align-top text-right">
        <Link
          href={`/rfqs/addenda/${addendum.id}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Review
          <ArrowRight className="size-3.5" />
        </Link>
      </TableCell>
    </TableRow>
  );
}

// ---------- Suggestion preview cell --------------------------------------

interface SuggestionPreviewProps {
  addendum: Addendum;
  matchedBid: Bid | null;
}

function SuggestionPreview({
  addendum,
  matchedBid,
}: SuggestionPreviewProps) {
  if (addendum.status === "dismissed") {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  if (addendum.status === "matched") {
    if (!matchedBid) {
      return (
        <span className="text-xs text-muted-foreground italic">
          (bid not found)
        </span>
      );
    }
    return (
      <span className="text-xs text-foreground">
        <span className="text-muted-foreground">→</span>{" "}
        <span className="line-clamp-1 inline align-middle">
          {matchedBid.title}
        </span>
      </span>
    );
  }

  // unmatched — fetch top suggestion (prototype: 1 query per row).
  return <UnmatchedSuggestionPreview addendumId={addendum.id} />;
}

function UnmatchedSuggestionPreview({ addendumId }: { addendumId: string }) {
  const { data, isPending } = useSuggestedBidsForAddendum(addendumId);

  if (isPending) {
    return (
      <span className="text-xs text-muted-foreground" aria-hidden="true">
        Loading…
      </span>
    );
  }

  const top = data?.[0];
  if (!top) {
    return (
      <span className="text-xs text-muted-foreground italic">
        No suggestions
      </span>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground">→</span>
      <span className="line-clamp-1 text-xs text-foreground">
        {top.bid.title}
      </span>
      <RFQMatchBadge confidence={top.confidence} />
    </div>
  );
}

// ---------- Loading + empty states ---------------------------------------

function LoadingSkeleton() {
  return (
    <div className="space-y-2" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <Card key={i} className="animate-pulse">
          <CardContent className="space-y-2 px-4 py-3">
            <div className="h-4 w-1/3 rounded bg-muted" />
            <div className="h-3 w-1/4 rounded bg-muted/70" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function AddendaEmptyState({
  variant,
}: {
  variant: "no-addenda" | "filters-no-match";
}) {
  const copy =
    variant === "no-addenda"
      ? {
          title: "No addenda in this view",
          body: "Inbound addendum emails would surface here for review.",
        }
      : {
          title: "No addenda match this filter",
          body: "Try widening to All to see other statuses.",
        };
  return <EmptyState title={copy.title} description={copy.body} />;
}
