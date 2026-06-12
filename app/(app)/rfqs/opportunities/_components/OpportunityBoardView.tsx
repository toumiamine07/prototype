// app/(app)/rfqs/opportunities/_components/OpportunityBoardView.tsx
//
// Slice 8 / Phase 6 — Presentational Opportunity board (S4).
// Slice 9.7 — Migrated to unified FilterBar (pill triggers + ResultStrip).
//
// Owns:
//   - Filter state (Show archived / Status / Sender company)
//   - Sort state (Rank desc / Newest first / Earliest received /
//     Company name)
//   - Per-card lookup maps (sender company / earliest receivedAt /
//     actor name)
//   - Visible card list memoization
//   - Loading + empty states
//
// PRD §S4 mandates CARDS (not a table). Responsive grid: 1 col mobile,
// 2 cols tablet, 3 cols desktop.
//
// Sort details:
//   - "Rank desc" (default) — highest first; ties broken by createdAt
//     desc (newest opportunity wins so a freshly-created tie surfaces
//     near the top).
//   - "Newest first" — createdAt desc.
//   - "Earliest received date" — ascending by min(receivedAt) across
//     linked RFQs. Opportunities with zero linked RFQs (defensive)
//     sort last.
//   - "Company name" — alphabetical by senderCompany.name;
//     "(No company)" rows sort last.
//
// Sentinel: `OPPORTUNITY_COMPANY_FILTER_NONE_TOKEN` is now an inline
// const here (folded in from the deleted OpportunityCompanyFilter
// component). The filter predicate is unchanged.

"use client";

import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { FilterBar } from "@/components/app/filter-bar";
import type {
  Company,
  Opportunity,
  OpportunityStatus,
  RFQ,
  User,
} from "@/lib/api/types";
import { OpportunityCard } from "./OpportunityCard";
import { EmptyState } from "@/components/app/empty-state/EmptyState";

type SortKey = "rank_desc" | "newest" | "earliest_received" | "company_name";

/** Synthetic sender-company value used to match opportunities with no
 *  `senderCompanyId`. Distinct from FilterBar's "All" sentinel. */
const OPPORTUNITY_COMPANY_FILTER_NONE_TOKEN = "__no_company__";

const STATUS_OPTIONS: { value: OpportunityStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "under_review", label: "Under Review" },
  { value: "partially_accepted", label: "Partially Accepted" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "converted_to_bid", label: "Converted to Bid" },
  { value: "on_hold", label: "On Hold" },
  { value: "archived", label: "Archived" },
];

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "rank_desc", label: "Rank (high to low)" },
  { value: "newest", label: "Newest first" },
  { value: "earliest_received", label: "Earliest received date" },
  { value: "company_name", label: "Company name" },
];

interface OpportunityBoardViewProps {
  opportunities: Opportunity[];
  companies: Company[];
  rfqs: RFQ[];
  users: User[];
  isLoading: boolean;
}

export function OpportunityBoardView({
  opportunities,
  companies,
  rfqs,
  users,
  isLoading,
}: OpportunityBoardViewProps) {
  // ---- Filter + sort state ---------------------------------------------

  const [showArchived, setShowArchived] = useState(false);
  const [statusFilter, setStatusFilter] = useState<OpportunityStatus | null>(
    null,
  );
  const [companyFilter, setCompanyFilter] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("rank_desc");

  // ---- Lookup maps -----------------------------------------------------

  const companyById = useMemo(() => {
    const map = new Map<string, Company>();
    for (const c of companies) map.set(c.id, c);
    return map;
  }, [companies]);

  const userById = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const rfqById = useMemo(() => {
    const map = new Map<string, RFQ>();
    for (const r of rfqs) map.set(r.id, r);
    return map;
  }, [rfqs]);

  /** opportunityId → earliest receivedAt across linked RFQs, or null. */
  const earliestReceivedByOpp = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const opp of opportunities) {
      let earliest: number | null = null;
      let earliestIso: string | null = null;
      for (const rid of opp.rfqIds) {
        const rfq = rfqById.get(rid);
        if (!rfq) continue;
        const t = Date.parse(rfq.receivedAt);
        if (!Number.isFinite(t)) continue;
        if (earliest === null || t < earliest) {
          earliest = t;
          earliestIso = rfq.receivedAt;
        }
      }
      map.set(opp.id, earliestIso);
    }
    return map;
  }, [opportunities, rfqById]);

  // ---- Filter ----------------------------------------------------------

  const visibleOpportunities = useMemo(() => {
    let rows = opportunities;

    // Archive toggle
    if (!showArchived) {
      rows = rows.filter((o) => o.status !== "archived");
    }

    // Status
    if (statusFilter) {
      rows = rows.filter((o) => o.status === statusFilter);
    }

    // Sender company
    if (companyFilter === OPPORTUNITY_COMPANY_FILTER_NONE_TOKEN) {
      rows = rows.filter((o) => !o.senderCompanyId);
    } else if (companyFilter) {
      rows = rows.filter((o) => o.senderCompanyId === companyFilter);
    }

    // Sort
    const sorted = [...rows].sort((a, b) => {
      switch (sortKey) {
        case "rank_desc": {
          if (b.rank !== a.rank) return b.rank - a.rank;
          // Tiebreaker: newest first
          return Date.parse(b.createdAt) - Date.parse(a.createdAt);
        }
        case "newest": {
          return Date.parse(b.createdAt) - Date.parse(a.createdAt);
        }
        case "earliest_received": {
          const aE = earliestReceivedByOpp.get(a.id);
          const bE = earliestReceivedByOpp.get(b.id);
          const aT = aE ? Date.parse(aE) : Number.POSITIVE_INFINITY;
          const bT = bE ? Date.parse(bE) : Number.POSITIVE_INFINITY;
          if (aT !== bT) return aT - bT;
          return a.id.localeCompare(b.id);
        }
        case "company_name": {
          const aName = a.senderCompanyId
            ? companyById.get(a.senderCompanyId)?.name ?? ""
            : "";
          const bName = b.senderCompanyId
            ? companyById.get(b.senderCompanyId)?.name ?? ""
            : "";
          // "(No company)" rows sort last.
          if (!aName && bName) return 1;
          if (aName && !bName) return -1;
          if (aName && bName) {
            const cmp = aName.localeCompare(bName, undefined, {
              sensitivity: "base",
            });
            if (cmp !== 0) return cmp;
          }
          return a.id.localeCompare(b.id);
        }
      }
    });

    return sorted;
  }, [
    opportunities,
    showArchived,
    statusFilter,
    companyFilter,
    sortKey,
    earliestReceivedByOpp,
    companyById,
  ]);

  const filtersActive =
    statusFilter !== null || companyFilter !== null;

  const totalForToggle = useMemo(() => {
    if (showArchived) return opportunities.length;
    return opportunities.filter((o) => o.status !== "archived").length;
  }, [opportunities, showArchived]);

  // ---- Filter option lists (memoized) ----------------------------------

  const companyOptions = useMemo(() => {
    const sorted = [...companies].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
    return [
      { value: OPPORTUNITY_COMPANY_FILTER_NONE_TOKEN, label: "(No company)" },
      ...sorted.map((c) => ({
        value: c.id,
        label: c.status === "archived" ? `${c.name} (Archived)` : c.name,
      })),
    ];
  }, [companies]);

  return (
    <section className="space-y-3">
      <FilterBar>
        <FilterBar.Filters>
          <FilterBar.Select
            label="Status"
            value={statusFilter}
            onValueChange={(next) =>
              setStatusFilter(next as OpportunityStatus | null)
            }
            allLabel="All statuses"
            options={STATUS_OPTIONS}
          />
          <FilterBar.Select
            label="Sender company"
            value={companyFilter}
            onValueChange={setCompanyFilter}
            allLabel="All companies"
            options={companyOptions}
          />
        </FilterBar.Filters>

        <FilterBar.RightSlot>
          <FilterBar.Sort
            value={sortKey}
            onValueChange={(next) => setSortKey(next as SortKey)}
            options={SORT_OPTIONS}
          />
          <FilterBar.ArchivedToggle
            value={showArchived}
            onValueChange={setShowArchived}
            ariaLabel="Show archived opportunities"
          />
        </FilterBar.RightSlot>
      </FilterBar>

      <FilterBar.ResultStrip
        visibleCount={visibleOpportunities.length}
        totalCount={totalForToggle}
        noun="opportunities"
        hasActiveFilters={filtersActive}
        showArchived={showArchived}
        onClearAll={() => {
          setStatusFilter(null);
          setCompanyFilter(null);
          setShowArchived(false);
        }}
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : visibleOpportunities.length === 0 ? (
        <BoardEmptyState
          variant={
            opportunities.length === 0 ? "no-opps" : "filters-no-match"
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleOpportunities.map((opp) => {
            const senderCompany = opp.senderCompanyId
              ? companyById.get(opp.senderCompanyId) ?? null
              : null;
            const createdBy = userById.get(opp.createdByUserId);
            const createdByName = createdBy
              ? `${createdBy.firstName} ${createdBy.lastName}`.trim()
              : null;
            const earliest = earliestReceivedByOpp.get(opp.id) ?? null;
            return (
              <OpportunityCard
                key={opp.id}
                opportunity={opp}
                senderCompany={senderCompany}
                earliestReceivedAt={earliest}
                createdByName={createdByName}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

// ---------- loading + empty states ---------------------------------------

function LoadingSkeleton() {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-hidden="true"
    >
      {[0, 1, 2].map((i) => (
        <Card key={i} className="animate-pulse">
          <CardContent className="space-y-3 px-5 py-5">
            <div className="h-5 w-3/4 rounded bg-muted" />
            <div className="h-3 w-1/2 rounded bg-muted/70" />
            <div className="h-3 w-1/3 rounded bg-muted/70" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function BoardEmptyState({
  variant,
}: {
  variant: "no-opps" | "filters-no-match";
}) {
  const copy =
    variant === "no-opps"
      ? {
          title: "No opportunities yet",
          body:
            "Use 'Accept' from an RFQ inbox row to create the first opportunity.",
        }
      : {
          title: "No opportunities match your filters",
          body: "Try clearing a filter or toggling Show archived above.",
        };
  return <EmptyState title={copy.title} description={copy.body} />;
}
