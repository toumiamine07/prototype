// app/(app)/bids/_components/BidBoardView.tsx
//
// Slice 9 / Phase 3 — Presentational bid board.
// Slice 9.7 — Migrated to unified FilterBar (2 primary pills + 4-item
// overflow menu + ResultStrip). The BidScopeToggle is preserved ABOVE
// the FilterBar — it's a context switch, not a filter.
//
// Filter semantics (unchanged):
//   - Scope toggle ("Global" / "My office") — drives the Office filter.
//   - Office Select (overflow). Locked (disabled) when scope == "My office".
//   - Estimator Select (primary pill).
//   - Status Select (primary pill).
//   - Client Select (overflow). Sender company resolved via primary
//     recipient → current company.
//   - NDA tri-state Select (overflow).
//   - Due date Select (overflow).
//   - Show archived toggle (default OFF).
//
// All filters AND together. Sort fixed: due date ASC (PRD §16.1).
//
// Per-meaning sentinels (folded in from the deleted per-filter
// components): OFFICE_FILTER_NONE_TOKEN, ESTIMATOR_FILTER_UNASSIGNED_TOKEN,
// CLIENT_FILTER_NONE_TOKEN. Predicates unchanged.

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
import type {
  Bid,
  BidStatus,
  Company,
  ContactCompanyRelationship,
  Office,
  StaffContact,
} from "@/lib/api/types";
import { BidRow } from "./BidRow";
import { FilterBar } from "@/components/app/filter-bar";
import { BidScopeToggle, type BidScopeValue } from "./BidScopeToggle";
import { EmptyState } from "@/components/app/empty-state/EmptyState";

const DAY_MS = 24 * 60 * 60 * 1000;

// ---- Per-meaning sentinels (folded in from deleted filter components) --

const OFFICE_FILTER_NONE_TOKEN = "__none_office__";
const ESTIMATOR_FILTER_UNASSIGNED_TOKEN = "__unassigned__";
const CLIENT_FILTER_NONE_TOKEN = "__none_client__";

type BidNDAFilterValue = "all" | "nda_only" | "non_nda_only";
type BidDueDateFilterValue = "all" | "overdue" | "7d" | "30d";

// ---- Option lists -------------------------------------------------------

const STATUS_OPTIONS: { value: BidStatus; label: string }[] = [
  { value: "in_progress", label: "In Progress" },
  { value: "submitted", label: "Submitted" },
  { value: "in_negotiations", label: "In Negotiations" },
  { value: "on_hold", label: "On Hold" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
  { value: "cancelled", label: "Cancelled" },
];

const NDA_OPTIONS: { value: BidNDAFilterValue; label: string }[] = [
  { value: "nda_only", label: "NDA only" },
  { value: "non_nda_only", label: "Non-NDA only" },
];

const DUE_DATE_OPTIONS: { value: BidDueDateFilterValue; label: string }[] = [
  { value: "overdue", label: "Overdue" },
  { value: "7d", label: "Due in 7 days" },
  { value: "30d", label: "Due in 30 days" },
];

interface BidBoardViewProps {
  bids: Bid[];
  offices: Office[];
  staff: StaffContact[];
  companies: Company[];
  relationships: ContactCompanyRelationship[];
  /** Viewer's `User.officeId` (used by the scope toggle default + lock). */
  viewerOfficeId: string | null;
  /** True when the viewer's default scope should be "Global"
   *  (Org Admin / Internal Myte Admin / no officeId). */
  defaultScopeGlobal: boolean;
  isLoading: boolean;
}

export function BidBoardView({
  bids,
  offices,
  staff,
  companies,
  relationships,
  viewerOfficeId,
  defaultScopeGlobal,
  isLoading,
}: BidBoardViewProps) {
  // ---- Filter state ---------------------------------------------------

  const [showArchived, setShowArchived] = useState(false);
  const [statusFilter, setStatusFilter] = useState<BidStatus | null>(null);
  const [officeFilter, setOfficeFilter] = useState<string | null>(null);
  const [estimatorFilter, setEstimatorFilter] = useState<string | null>(null);
  const [clientFilter, setClientFilter] = useState<string | null>(null);
  const [ndaFilter, setNdaFilter] = useState<BidNDAFilterValue>("all");
  const [dueDateFilter, setDueDateFilter] =
    useState<BidDueDateFilterValue>("all");
  // Scope default per PRD §5.1 — Global for Org Admin / no-office users;
  // My office otherwise.
  const [scope, setScope] = useState<BidScopeValue>(
    defaultScopeGlobal || !viewerOfficeId ? "global" : "my_office",
  );

  const myOfficeDisabled = !viewerOfficeId;

  // Pin "now" once per mount so the due-date filter is stable.
  const [now] = useState<number>(() => Date.now());

  // ---- Estimator list (Estimator + Estimating Manager only) -----------

  const estimators = useMemo(() => {
    return staff.filter(
      (s) =>
        s.status !== "archived" &&
        (s.roleName === "Estimator" ||
          s.roleName === "Estimating Manager"),
    );
  }, [staff]);

  // ---- Lookup maps ----------------------------------------------------

  const officeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of offices) map.set(o.id, o.name);
    return map;
  }, [offices]);

  const staffById = useMemo(() => {
    const map = new Map<string, StaffContact>();
    for (const s of staff) map.set(s.id, s);
    return map;
  }, [staff]);

  const companyById = useMemo(() => {
    const map = new Map<string, Company>();
    for (const c of companies) map.set(c.id, c);
    return map;
  }, [companies]);

  // Build a `contactId → current companyId` map.
  const currentCompanyByContactId = useMemo(() => {
    const map = new Map<string, string>();
    const byContact = new Map<string, ContactCompanyRelationship[]>();
    for (const r of relationships) {
      if (r.endedAt) continue;
      const arr = byContact.get(r.contactId) ?? [];
      arr.push(r);
      byContact.set(r.contactId, arr);
    }
    for (const [contactId, arr] of byContact.entries()) {
      arr.sort((a, b) => {
        const at = Date.parse(a.startedAt);
        const bt = Date.parse(b.startedAt);
        return bt - at;
      });
      map.set(contactId, arr[0].companyId);
    }
    return map;
  }, [relationships]);

  // ---- Per-bid resolved fields (memoized) -----------------------------

  const resolvedByBidId = useMemo(() => {
    const map = new Map<
      string,
      {
        officeName: string | null;
        estimatorName: string | null;
        clientCompanyId: string | null;
        clientName: string | null;
      }
    >();
    for (const b of bids) {
      const officeName = b.officeId
        ? officeNameById.get(b.officeId) ?? null
        : null;
      const estimator = b.estimatorContactId
        ? staffById.get(b.estimatorContactId)
        : undefined;
      const estimatorName = estimator
        ? `${estimator.firstName} ${estimator.lastName}`.trim()
        : null;
      const primaryRecipientId = b.proposalRecipientContactIds[0] ?? null;
      const clientCompanyId = primaryRecipientId
        ? currentCompanyByContactId.get(primaryRecipientId) ?? null
        : null;
      const clientCompany = clientCompanyId
        ? companyById.get(clientCompanyId) ?? null
        : null;
      map.set(b.id, {
        officeName,
        estimatorName,
        clientCompanyId,
        clientName: clientCompany?.name ?? null,
      });
    }
    return map;
  }, [
    bids,
    officeNameById,
    staffById,
    currentCompanyByContactId,
    companyById,
  ]);

  // ---- Effective office (scope-aware) ---------------------------------

  // When scope is "My office", the office filter is pinned to the
  // viewer's officeId regardless of `officeFilter`. We don't mutate the
  // state so the prior selection is preserved if the user toggles back.
  const effectiveOfficeFilter =
    scope === "my_office" ? viewerOfficeId : officeFilter;

  // ---- Filter + sort --------------------------------------------------

  const visibleBids = useMemo(() => {
    let rows = bids;

    // Show archived
    if (!showArchived) {
      rows = rows.filter((b) => b.archivedAt == null);
    }

    // Office (scope-aware)
    if (effectiveOfficeFilter === OFFICE_FILTER_NONE_TOKEN) {
      rows = rows.filter((b) => !b.officeId);
    } else if (effectiveOfficeFilter) {
      rows = rows.filter((b) => b.officeId === effectiveOfficeFilter);
    }

    // Estimator
    if (estimatorFilter === ESTIMATOR_FILTER_UNASSIGNED_TOKEN) {
      rows = rows.filter((b) => !b.estimatorContactId);
    } else if (estimatorFilter) {
      rows = rows.filter((b) => b.estimatorContactId === estimatorFilter);
    }

    // Status
    if (statusFilter) {
      rows = rows.filter((b) => b.status === statusFilter);
    }

    // Client — uses the per-bid resolved company id
    if (clientFilter === CLIENT_FILTER_NONE_TOKEN) {
      rows = rows.filter(
        (b) => (resolvedByBidId.get(b.id)?.clientCompanyId ?? null) == null,
      );
    } else if (clientFilter) {
      rows = rows.filter(
        (b) => resolvedByBidId.get(b.id)?.clientCompanyId === clientFilter,
      );
    }

    // NDA
    if (ndaFilter === "nda_only") {
      rows = rows.filter((b) => b.ndaProtected === true);
    } else if (ndaFilter === "non_nda_only") {
      rows = rows.filter((b) => b.ndaProtected === false);
    }

    // Due date
    if (dueDateFilter !== "all") {
      rows = rows.filter((b) => {
        if (!b.bidDueDate) return false;
        const t = Date.parse(b.bidDueDate);
        if (!Number.isFinite(t)) return false;
        if (dueDateFilter === "overdue") return t < now;
        const horizonDays = dueDateFilter === "7d" ? 7 : 30;
        return t >= now && t < now + horizonDays * DAY_MS;
      });
    }

    // Sort: due date ASC; bids with no due date sink + tiebreak updatedAt
    // DESC; stable secondary tiebreak by id.
    return [...rows].sort((a, b) => {
      const aHas = !!a.bidDueDate;
      const bHas = !!b.bidDueDate;
      if (aHas && bHas) {
        const at = Date.parse(a.bidDueDate as string);
        const bt = Date.parse(b.bidDueDate as string);
        if (at !== bt) return at - bt;
      } else if (aHas !== bHas) {
        return aHas ? -1 : 1;
      } else {
        const au = Date.parse(a.updatedAt);
        const bu = Date.parse(b.updatedAt);
        if (au !== bu) return bu - au;
      }
      return a.id.localeCompare(b.id);
    });
  }, [
    bids,
    showArchived,
    effectiveOfficeFilter,
    estimatorFilter,
    statusFilter,
    clientFilter,
    ndaFilter,
    dueDateFilter,
    resolvedByBidId,
    now,
  ]);

  // ---- Option lists ---------------------------------------------------

  const officeOptions = useMemo(() => {
    return [
      { value: OFFICE_FILTER_NONE_TOKEN, label: "(No office)" },
      ...offices.map((o) => ({ value: o.id, label: o.name })),
    ];
  }, [offices]);

  const estimatorOptions = useMemo(() => {
    return [
      { value: ESTIMATOR_FILTER_UNASSIGNED_TOKEN, label: "(Unassigned)" },
      ...estimators.map((e) => ({
        value: e.id,
        label: `${e.firstName} ${e.lastName}`.trim(),
      })),
    ];
  }, [estimators]);

  const clientOptions = useMemo(() => {
    return [
      { value: CLIENT_FILTER_NONE_TOKEN, label: "(No client)" },
      ...companies.map((c) => ({
        value: c.id,
        label: c.status === "archived" ? `${c.name} (Archived)` : c.name,
      })),
    ];
  }, [companies]);

  // ---- Filter-state helpers -------------------------------------------

  // Office "active" needs special handling — under "My office" scope the
  // viewer's office is the de facto baseline, not user-narrowing.
  const officeActive =
    scope === "global" && officeFilter !== null;
  const clientActive = clientFilter !== null;
  const ndaActive = ndaFilter !== "all";
  const dueDateActive = dueDateFilter !== "all";

  const overflowActiveCount =
    (officeActive ? 1 : 0) +
    (clientActive ? 1 : 0) +
    (ndaActive ? 1 : 0) +
    (dueDateActive ? 1 : 0);

  const filtersActive =
    statusFilter !== null ||
    estimatorFilter !== null ||
    officeActive ||
    clientActive ||
    ndaActive ||
    dueDateActive;

  const totalForToggle = useMemo(() => {
    if (showArchived) return bids.length;
    return bids.filter((b) => b.archivedAt == null).length;
  }, [bids, showArchived]);

  return (
    <section className="space-y-3">
      {/* Scope toggle row — context switch, lives ABOVE the FilterBar. */}
      <div className="flex items-center justify-between gap-3">
        <BidScopeToggle
          value={scope}
          onValueChange={setScope}
          myOfficeDisabled={myOfficeDisabled}
        />
        <span className="text-xs text-muted-foreground">
          {scope === "global"
            ? "Showing bids across every office."
            : "Showing bids for your office only."}
        </span>
      </div>

      <FilterBar>
        <FilterBar.Filters>
          <FilterBar.Select
            label="Status"
            value={statusFilter}
            onValueChange={(next) =>
              setStatusFilter(next as BidStatus | null)
            }
            allLabel="All statuses"
            options={STATUS_OPTIONS}
          />
          <FilterBar.Select
            label="Estimator"
            value={estimatorFilter}
            onValueChange={setEstimatorFilter}
            allLabel="All estimators"
            options={estimatorOptions}
          />
          <FilterBar.OverflowMenu activeCount={overflowActiveCount}>
            <FilterBar.Select
              label="Office"
              value={effectiveOfficeFilter}
              onValueChange={setOfficeFilter}
              allLabel="All offices"
              options={officeOptions}
              disabled={scope === "my_office"}
              stackedLabel
              fullWidth
              id="bid-office-filter"
            />
            <FilterBar.Select
              label="Client"
              value={clientFilter}
              onValueChange={setClientFilter}
              allLabel="All clients"
              options={clientOptions}
              stackedLabel
              fullWidth
              id="bid-client-filter"
            />
            <FilterBar.Select
              label="NDA"
              value={ndaFilter === "all" ? null : ndaFilter}
              onValueChange={(next) =>
                setNdaFilter((next ?? "all") as BidNDAFilterValue)
              }
              allLabel="All"
              options={NDA_OPTIONS}
              stackedLabel
              fullWidth
              id="bid-nda-filter"
            />
            <FilterBar.Select
              label="Due date"
              value={dueDateFilter === "all" ? null : dueDateFilter}
              onValueChange={(next) =>
                setDueDateFilter(
                  (next ?? "all") as BidDueDateFilterValue,
                )
              }
              allLabel="Any time"
              options={DUE_DATE_OPTIONS}
              stackedLabel
              fullWidth
              id="bid-due-date-filter"
            />
          </FilterBar.OverflowMenu>
        </FilterBar.Filters>

        <FilterBar.RightSlot>
          <FilterBar.ArchivedToggle
            value={showArchived}
            onValueChange={setShowArchived}
            ariaLabel="Show archived bids"
          />
        </FilterBar.RightSlot>
      </FilterBar>

      <FilterBar.ResultStrip
        visibleCount={visibleBids.length}
        totalCount={totalForToggle}
        noun="bids"
        hasActiveFilters={filtersActive}
        showArchived={showArchived}
        onClearAll={() => {
          setStatusFilter(null);
          setEstimatorFilter(null);
          setOfficeFilter(null);
          setClientFilter(null);
          setNdaFilter("all");
          setDueDateFilter("all");
          setShowArchived(false);
        }}
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : visibleBids.length === 0 ? (
        <BoardEmptyState
          variant={bids.length === 0 ? "no-bids" : "filters-no-match"}
        />
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="[&_th]:text-xs [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-muted-foreground">
                <TableHead className="w-[24%]">Title</TableHead>
                <TableHead className="w-[11%]">Office</TableHead>
                <TableHead className="w-[13%]">Estimator</TableHead>
                <TableHead className="w-[10%]">Status</TableHead>
                <TableHead className="w-[12%] text-right">Due date</TableHead>
                <TableHead className="w-[15%]">Client</TableHead>
                <TableHead className="w-[6%]">NDA</TableHead>
                <TableHead className="w-[9%] text-right">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleBids.map((bid) => {
                const resolved = resolvedByBidId.get(bid.id);
                return (
                  <BidRow
                    key={bid.id}
                    bid={bid}
                    officeName={resolved?.officeName ?? null}
                    estimatorName={resolved?.estimatorName ?? null}
                    clientName={resolved?.clientName ?? null}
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

function BoardEmptyState({
  variant,
}: {
  variant: "no-bids" | "filters-no-match";
}) {
  const copy =
    variant === "no-bids"
      ? {
          title: "No bids yet",
          body:
            "Create one from an RFQ or click '+ Create bid' to start a new bid.",
        }
      : {
          title: "No bids match your filters",
          body: "Try widening the date range or clearing filters above.",
        };
  return <EmptyState title={copy.title} description={copy.body} />;
}
