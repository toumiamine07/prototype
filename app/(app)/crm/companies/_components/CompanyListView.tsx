// app/(app)/crm/companies/_components/CompanyListView.tsx
//
// Slice 7 / Phase 6 — Presentational Company directory list (S4).
// Slice 9.7 — Migrated to unified FilterBar (pill triggers + ResultStrip).
//
// Filter semantics (unchanged from Phase 6):
//   - Show archived (default OFF). When OFF: rows where `status !==
//     'archived'`.
//   - Company type Select (single primary pill). "All types" matches all
//     rows. Otherwise: `company.companyTypeIds.includes(selectedTypeId)`.
//   - Both filters AND together.
//
// Sort: alphabetical by name (case-insensitive), tiebreak by createdAt
// asc for stability. (No Sort pill — fixed.)

"use client";

import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CompanyRow } from "./CompanyRow";
import { FilterBar } from "@/components/app/filter-bar";
import type {
  Company,
  CompanyOffice,
  CompanyType,
  Contact,
  ContactCompanyRelationship,
} from "@/lib/api/types";
import { EmptyState } from "@/components/app/empty-state/EmptyState";

interface CompanyListViewProps {
  companies: Company[];
  companyTypes: CompanyType[];
  companyOffices: CompanyOffice[];
  relationships: ContactCompanyRelationship[];
  contacts: Contact[];
  isLoading: boolean;
  showArchived: boolean;
  onShowArchivedChange: (next: boolean) => void;
  companyTypeFilter: string | null;
  onCompanyTypeFilterChange: (next: string | null) => void;
}

export function CompanyListView({
  companies,
  companyTypes,
  companyOffices,
  relationships,
  contacts,
  isLoading,
  showArchived,
  onShowArchivedChange,
  companyTypeFilter,
  onCompanyTypeFilterChange,
}: CompanyListViewProps) {
  // ---- Lookup maps ------------------------------------------------------

  const companyTypeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of companyTypes) map.set(t.id, t.name);
    return map;
  }, [companyTypes]);

  /** companyId → count of ACTIVE offices belonging to that company. */
  const activeOfficeCountByCompany = useMemo(() => {
    const map = new Map<string, number>();
    for (const office of companyOffices) {
      if (office.status !== "active") continue;
      map.set(office.companyId, (map.get(office.companyId) ?? 0) + 1);
    }
    return map;
  }, [companyOffices]);

  /** Set of ACTIVE contact ids (used to exclude archived contacts from
   *  the directory's headline contact count — they still appear on the
   *  detail page's "Contacts at this company" card with an archived
   *  badge, but the directory headline tracks "currently working
   *  with"). */
  const activeContactIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of contacts) {
      if (c.status !== "archived") set.add(c.id);
    }
    return set;
  }, [contacts]);

  /** companyId → count of ACTIVE contacts whose CURRENT relationship
   *  (endedAt is null/undefined) points at that company. */
  const activeContactCountByCompany = useMemo(() => {
    const map = new Map<string, number>();
    for (const rel of relationships) {
      const isCurrent = rel.endedAt === undefined || rel.endedAt === null;
      if (!isCurrent) continue;
      if (!activeContactIds.has(rel.contactId)) continue;
      map.set(rel.companyId, (map.get(rel.companyId) ?? 0) + 1);
    }
    return map;
  }, [relationships, activeContactIds]);

  // ---- Filter + sort ----------------------------------------------------

  const visibleCompanies = useMemo(() => {
    let rows = companies;

    if (!showArchived) {
      rows = rows.filter((c) => c.status !== "archived");
    }

    if (companyTypeFilter) {
      rows = rows.filter((c) =>
        c.companyTypeIds.includes(companyTypeFilter),
      );
    }

    return [...rows].sort((a, b) => {
      const n = a.name.localeCompare(b.name, undefined, {
        sensitivity: "base",
      });
      if (n !== 0) return n;
      return a.createdAt.localeCompare(b.createdAt);
    });
  }, [companies, showArchived, companyTypeFilter]);

  // ---- Filter option lists (memoized) ----------------------------------

  const companyTypeOptions = useMemo(() => {
    return [...companyTypes]
      .filter((t) => t.status === "active")
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      )
      .map((t) => ({ value: t.id, label: t.name }));
  }, [companyTypes]);

  const hasAnyFilter = companyTypeFilter !== null;

  // Denominator for the "N of M" strip — total under the archive lens
  // before the type filter applies.
  const totalForToggle = useMemo(() => {
    if (showArchived) return companies.length;
    return companies.filter((c) => c.status !== "archived").length;
  }, [companies, showArchived]);

  return (
    <section className="space-y-3">
      <FilterBar>
        <FilterBar.Filters>
          <FilterBar.Select
            label="Company type"
            value={companyTypeFilter}
            onValueChange={onCompanyTypeFilterChange}
            allLabel="All types"
            options={companyTypeOptions}
          />
        </FilterBar.Filters>

        <FilterBar.RightSlot>
          <FilterBar.ArchivedToggle
            value={showArchived}
            onValueChange={onShowArchivedChange}
            ariaLabel="Show archived companies"
          />
        </FilterBar.RightSlot>
      </FilterBar>

      <FilterBar.ResultStrip
        visibleCount={visibleCompanies.length}
        totalCount={totalForToggle}
        noun="companies"
        hasActiveFilters={hasAnyFilter}
        showArchived={showArchived}
        onClearAll={() => {
          onCompanyTypeFilterChange(null);
          onShowArchivedChange(false);
        }}
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : visibleCompanies.length === 0 ? (
        <CompaniesEmptyState
          variant={
            hasAnyFilter || (!showArchived && companies.length > 0)
              ? "filters-no-match"
              : "no-companies"
          }
        />
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="[&_th]:text-xs [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-muted-foreground">
                <TableHead className="w-[28%]">Name</TableHead>
                <TableHead className="w-[30%]">Company types</TableHead>
                <TableHead className="w-[14%] text-right">Offices</TableHead>
                <TableHead className="w-[14%] text-right">Contacts</TableHead>
                <TableHead className="w-[14%]">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleCompanies.map((c) => {
                const typeNames = c.companyTypeIds
                  .map((id) => companyTypeNameById.get(id))
                  .filter((n): n is string => !!n);
                return (
                  <CompanyRow
                    key={c.id}
                    company={c}
                    companyTypeNames={typeNames}
                    activeOfficeCount={
                      activeOfficeCountByCompany.get(c.id) ?? 0
                    }
                    activeContactCount={
                      activeContactCountByCompany.get(c.id) ?? 0
                    }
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

function CompaniesEmptyState({
  variant,
}: {
  variant: "no-companies" | "filters-no-match";
}) {
  const copy =
    variant === "no-companies"
      ? {
          title: "No companies yet",
          body: "Add your first company to get started.",
        }
      : {
          title: "No companies match your filters",
          body: "Try clearing the filters above, or toggle Show archived.",
        };

  return <EmptyState title={copy.title} description={copy.body} />;
}
