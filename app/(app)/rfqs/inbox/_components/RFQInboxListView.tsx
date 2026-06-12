// app/(app)/rfqs/inbox/_components/RFQInboxListView.tsx
//
// Slice 8 / Phase 2 — Presentational RFQ Inbox list view.
// Slice 9.7 — Migrated to unified FilterBar (2 primary pills + overflow
// menu + ResultStrip). Sentinels for the per-meaning "(Unmatched)" /
// match-status string keys are folded in here as plain SelectItem values.
//
// Filter semantics (unchanged):
//   - Show archived (default OFF).
//   - RFQ Status Select (primary pill).
//   - Sender Company Select (primary pill). `__unmatched__` matches
//     RFQs with no `matchedSenderCompanyId`.
//   - Match Status Select (overflow). "matched" → confidence ∈ {exact,
//     likely}; "unmatched" → confidence ∈ {unmatched, possible, undefined}.
//   - Date range Select (overflow). Default "30d" is the inert state.
//   - All filters AND together.
//
// Sort: newest first by `receivedAt`; tiebreak by id. Fixed — no Sort pill.

"use client";

import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RFQInboxRow } from "./RFQInboxRow";
import { FilterBar } from "@/components/app/filter-bar";
import type {
  Company,
  Contact,
  Opportunity,
  RFQ,
  RFQStatus,
} from "@/lib/api/types";
import { EmptyState } from "@/components/app/empty-state/EmptyState";

// ---- Local sentinels (folded in from deleted per-filter components) ----

/** Synthetic sender-company token: matches RFQs with no
 *  `matchedSenderCompanyId`. Distinct from FilterBar's "All" sentinel. */
const SENDER_COMPANY_FILTER_UNMATCHED_TOKEN = "__unmatched__";

type MatchStatusFilterValue = "all" | "matched" | "unmatched";
type DateRangeKey = "7d" | "30d" | "90d" | "all";
const DATE_RANGE_DEFAULT: DateRangeKey = "30d";

const DAY_MS = 24 * 60 * 60 * 1000;

// ---- Option lists -------------------------------------------------------

const RFQ_STATUS_OPTIONS: { value: RFQStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "needs_review", label: "Needs Review" },
  { value: "matched", label: "Matched" },
  { value: "in_opportunity", label: "In Opportunity" },
  { value: "decided", label: "Decided" },
  { value: "rejected", label: "Rejected" },
  { value: "archived", label: "Archived" },
];

const MATCH_STATUS_OPTIONS: { value: MatchStatusFilterValue; label: string }[] =
  [
    { value: "matched", label: "Matched" },
    { value: "unmatched", label: "Unmatched" },
  ];

const DATE_RANGE_OPTIONS: { value: DateRangeKey; label: string }[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "all", label: "All time" },
];

interface RFQInboxListViewProps {
  rfqs: RFQ[];
  contacts: Contact[];
  companies: Company[];
  opportunities: Opportunity[];
  isLoading: boolean;
}

export function RFQInboxListView({
  rfqs,
  contacts,
  companies,
  opportunities,
  isLoading,
}: RFQInboxListViewProps) {
  // ---- Filter state -----------------------------------------------------

  const [showArchived, setShowArchived] = useState(false);
  const [statusFilter, setStatusFilter] = useState<RFQStatus | null>(null);
  const [senderCompanyFilter, setSenderCompanyFilter] = useState<string | null>(
    null,
  );
  const [matchStatusFilter, setMatchStatusFilter] =
    useState<MatchStatusFilterValue>("all");
  const [dateRange, setDateRange] = useState<DateRangeKey>(DATE_RANGE_DEFAULT);

  // Pin "now" once per mount.
  const [now] = useState<number>(() => Date.now());

  // ---- Lookup maps ------------------------------------------------------

  const contactNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of contacts) {
      map.set(c.id, `${c.firstName} ${c.lastName}`.trim());
    }
    return map;
  }, [contacts]);

  const companyById = useMemo(() => {
    const map = new Map<string, Company>();
    for (const c of companies) map.set(c.id, c);
    return map;
  }, [companies]);

  const opportunityNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of opportunities) map.set(o.id, o.name);
    return map;
  }, [opportunities]);

  // ---- Filter + sort ----------------------------------------------------

  const visibleRfqs = useMemo(() => {
    let rows = rfqs;

    // Show archived
    if (!showArchived) {
      rows = rows.filter((r) => r.status !== "archived");
    }

    // Status
    if (statusFilter) {
      rows = rows.filter((r) => r.status === statusFilter);
    }

    // Sender company
    if (senderCompanyFilter === SENDER_COMPANY_FILTER_UNMATCHED_TOKEN) {
      rows = rows.filter((r) => !r.matchedSenderCompanyId);
    } else if (senderCompanyFilter) {
      rows = rows.filter(
        (r) => r.matchedSenderCompanyId === senderCompanyFilter,
      );
    }

    // Match status
    if (matchStatusFilter === "matched") {
      rows = rows.filter(
        (r) =>
          r.matchedSenderConfidence === "exact" ||
          r.matchedSenderConfidence === "likely",
      );
    } else if (matchStatusFilter === "unmatched") {
      rows = rows.filter(
        (r) =>
          r.matchedSenderConfidence === "unmatched" ||
          r.matchedSenderConfidence === "possible" ||
          r.matchedSenderConfidence === undefined,
      );
    }

    // Date range
    if (dateRange !== "all") {
      const windowDays =
        dateRange === "7d" ? 7 : dateRange === "90d" ? 90 : 30;
      const cutoff = now - windowDays * DAY_MS;
      rows = rows.filter((r) => {
        const t = Date.parse(r.receivedAt);
        return Number.isFinite(t) && t >= cutoff;
      });
    }

    // Sort: newest first by receivedAt; tiebreak by id for stability
    return [...rows].sort((a, b) => {
      const at = Date.parse(a.receivedAt);
      const bt = Date.parse(b.receivedAt);
      if (bt !== at) return bt - at;
      return a.id.localeCompare(b.id);
    });
  }, [
    rfqs,
    showArchived,
    statusFilter,
    senderCompanyFilter,
    matchStatusFilter,
    dateRange,
    now,
  ]);

  // ---- Option lists -----------------------------------------------------

  const senderCompanyOptions = useMemo(() => {
    const sorted = [...companies].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
    return [
      {
        value: SENDER_COMPANY_FILTER_UNMATCHED_TOKEN,
        label: "(Unmatched)",
      },
      ...sorted.map((c) => ({
        value: c.id,
        label: c.status === "archived" ? `${c.name} (Archived)` : c.name,
      })),
    ];
  }, [companies]);

  // ---- Filter-state helpers --------------------------------------------

  const matchStatusActive = matchStatusFilter !== "all";
  const dateRangeActive = dateRange !== DATE_RANGE_DEFAULT;

  const overflowActiveCount =
    (matchStatusActive ? 1 : 0) + (dateRangeActive ? 1 : 0);

  const filtersActive =
    statusFilter !== null ||
    senderCompanyFilter !== null ||
    matchStatusActive ||
    dateRangeActive;

  const totalForToggle = useMemo(() => {
    if (showArchived) return rfqs.length;
    return rfqs.filter((r) => r.status !== "archived").length;
  }, [rfqs, showArchived]);

  return (
    <section className="space-y-3">
      <FilterBar>
        <FilterBar.Filters>
          <FilterBar.Select
            label="Status"
            value={statusFilter}
            onValueChange={(next) =>
              setStatusFilter(next as RFQStatus | null)
            }
            allLabel="All statuses"
            options={RFQ_STATUS_OPTIONS}
          />
          <FilterBar.Select
            label="Sender company"
            value={senderCompanyFilter}
            onValueChange={setSenderCompanyFilter}
            allLabel="All companies"
            options={senderCompanyOptions}
          />
          <FilterBar.OverflowMenu activeCount={overflowActiveCount}>
            <FilterBar.Select
              label="Match status"
              value={matchStatusFilter === "all" ? null : matchStatusFilter}
              onValueChange={(next) =>
                setMatchStatusFilter(
                  (next ?? "all") as MatchStatusFilterValue,
                )
              }
              allLabel="All"
              options={MATCH_STATUS_OPTIONS}
              stackedLabel
              fullWidth
              id="rfq-match-status-filter"
            />
            <FilterBar.Select
              label="Date range"
              value={dateRange}
              onValueChange={(next) =>
                setDateRange((next ?? DATE_RANGE_DEFAULT) as DateRangeKey)
              }
              options={DATE_RANGE_OPTIONS}
              hideAllOption
              inertValue={DATE_RANGE_DEFAULT}
              stackedLabel
              fullWidth
              id="rfq-date-range-filter"
            />
          </FilterBar.OverflowMenu>
        </FilterBar.Filters>

        <FilterBar.RightSlot>
          <FilterBar.ArchivedToggle
            value={showArchived}
            onValueChange={setShowArchived}
            ariaLabel="Show archived RFQs"
          />
        </FilterBar.RightSlot>
      </FilterBar>

      <FilterBar.ResultStrip
        visibleCount={visibleRfqs.length}
        totalCount={totalForToggle}
        noun="RFQs"
        hasActiveFilters={filtersActive}
        showArchived={showArchived}
        onClearAll={() => {
          setStatusFilter(null);
          setSenderCompanyFilter(null);
          setMatchStatusFilter("all");
          setDateRange(DATE_RANGE_DEFAULT);
          setShowArchived(false);
        }}
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : visibleRfqs.length === 0 ? (
        <InboxEmptyState
          variant={
            rfqs.length === 0 ? "no-rfqs" : "filters-no-match"
          }
        />
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="[&_th]:text-xs [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-muted-foreground">
                <TableHead className="w-[22%]">Subject</TableHead>
                <TableHead className="w-[18%]">Sender</TableHead>
                <TableHead className="w-[15%]">Company</TableHead>
                <TableHead className="w-[11%] text-right">Received</TableHead>
                <TableHead className="w-[11%]">Status</TableHead>
                <TableHead className="w-[10%]">Match</TableHead>
                <TableHead className="w-[13%]">Opportunity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleRfqs.map((rfq) => {
                const matchedContactName = rfq.matchedSenderContactId
                  ? contactNameById.get(rfq.matchedSenderContactId) ?? null
                  : null;
                const matchedCompany = rfq.matchedSenderCompanyId
                  ? companyById.get(rfq.matchedSenderCompanyId) ?? null
                  : null;
                const opportunityName = rfq.opportunityId
                  ? opportunityNameById.get(rfq.opportunityId) ?? null
                  : null;
                return (
                  <RFQInboxRow
                    key={rfq.id}
                    rfq={rfq}
                    matchedContactName={matchedContactName}
                    matchedCompanyName={matchedCompany?.name ?? null}
                    matchedCompanyArchived={
                      matchedCompany?.status === "archived"
                    }
                    opportunityName={opportunityName}
                  />
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

// ---------- loading + empty states ---------------------------------------

function LoadingSkeleton() {
  return (
    <div className="space-y-2" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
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

function InboxEmptyState({
  variant,
}: {
  variant: "no-rfqs" | "filters-no-match";
}) {
  const copy =
    variant === "no-rfqs"
      ? {
          title: "No RFQs in inbox yet",
          body: "Mirrored RFQs from your central mailbox will appear here.",
        }
      : {
          title: "No RFQs match your filters",
          body: "Try widening the date range or clearing the filters above.",
        };
  return <EmptyState title={copy.title} description={copy.body} />;
}
