// app/(app)/staff/_components/StaffListView.tsx
//
// Slice 3 / Phase 2 — presentational Staff directory list (S1).
// Slice 9.7 — Migrated to unified FilterBar (archive toggle + ResultStrip).
//
// Filter semantics (unchanged):
//   - Default (showArchived = false) → only `active` + `inactive` rows.
//     Per PRD §5.5, `inactive` is a "soft" state that still belongs in
//     the directory; only `archived` is hidden by default.
//   - showArchived = true → all rows (active + inactive + archived).
//
// Sort: alphabetical by last name → first name → createdAt asc (fixed —
// no Sort pill).

"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StaffRow } from "./StaffRow";
import { FilterBar } from "@/components/app/filter-bar";
import type { Office, StaffContact } from "@/lib/api/types";
import { EmptyState } from "@/components/app/empty-state/EmptyState";

interface StaffListViewProps {
  staff: StaffContact[];
  offices: Office[];
  /** Phase 8b — Set of role ids that are currently archived. Each row
   * does an O(1) `archivedRoleIds.has(staff.roleId)` lookup to decide
   * whether to surface the "(Archived)" suffix next to the job title.
   * Projection lives at the page level so this view doesn't have to
   * pull the role list itself. */
  archivedRoleIds: Set<string>;
  isLoading: boolean;
  showArchived: boolean;
  onShowArchivedChange: (next: boolean) => void;
  /** When defined and clicked, the empty-state CTA fires it. Phase 3
   * wires this to the live StaffFormDialog at the page level. If
   * undefined (e.g. organization not yet loaded) the CTA renders
   * disabled. */
  onAddClick?: () => void;
}

export function StaffListView({
  staff,
  offices,
  archivedRoleIds,
  isLoading,
  showArchived,
  onShowArchivedChange,
  onAddClick,
}: StaffListViewProps) {
  // Build officeId → name lookup once.
  const officeNameById: Record<string, string> = {};
  for (const o of offices) officeNameById[o.id] = o.name;

  // Filter
  const visibleStaff = showArchived
    ? staff
    : staff.filter((s) => s.status !== "archived");

  // Sort: lastName asc → firstName asc → createdAt asc (stable tiebreak).
  const sortedStaff = [...visibleStaff].sort((a, b) => {
    const ln = a.lastName.localeCompare(b.lastName, undefined, {
      sensitivity: "base",
    });
    if (ln !== 0) return ln;
    const fn = a.firstName.localeCompare(b.firstName, undefined, {
      sensitivity: "base",
    });
    if (fn !== 0) return fn;
    return a.createdAt.localeCompare(b.createdAt);
  });

  const totalForToggle = showArchived
    ? staff.length
    : staff.filter((s) => s.status !== "archived").length;

  return (
    <section className="space-y-3">
      <FilterBar>
        <FilterBar.Filters>{null}</FilterBar.Filters>
        <FilterBar.RightSlot>
          <FilterBar.ArchivedToggle
            value={showArchived}
            onValueChange={onShowArchivedChange}
            ariaLabel="Show archived staff"
          />
        </FilterBar.RightSlot>
      </FilterBar>

      <FilterBar.ResultStrip
        visibleCount={sortedStaff.length}
        totalCount={totalForToggle}
        noun="staff"
        hasActiveFilters={false}
        showArchived={showArchived}
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : sortedStaff.length === 0 ? (
        <StaffEmptyState
          variant={
            !showArchived && staff.length > 0
              ? "only-archived-hidden"
              : "no-staff"
          }
          onAddClick={onAddClick}
        />
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="[&_th]:text-xs [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-muted-foreground">
                <TableHead className="w-[28%]">Name</TableHead>
                <TableHead className="w-[22%]">Role</TableHead>
                <TableHead className="w-[22%]">Office</TableHead>
                <TableHead className="w-[14%]">Linked user</TableHead>
                <TableHead className="w-[14%]">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedStaff.map((s) => (
                <StaffRow
                  key={s.id}
                  staff={s}
                  officeName={s.officeId ? officeNameById[s.officeId] : undefined}
                  roleIsArchived={archivedRoleIds.has(s.roleId)}
                />
              ))}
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

function StaffEmptyState({
  variant,
  onAddClick,
}: {
  variant: "no-staff" | "only-archived-hidden";
  onAddClick?: () => void;
}) {
  const copy =
    variant === "no-staff"
      ? {
          title: "No staff yet",
          body: "Add your first staff contact to get started.",
        }
      : {
          title: "No active staff",
          body: "Toggle “Show archived” above to view archived staff, or add a new staff contact.",
        };

  return (
    <EmptyState
      title={copy.title}
      description={copy.body}
      action={
        <Button size="sm" onClick={onAddClick} disabled={!onAddClick}>
          + Add staff
        </Button>
      }
    />
  );
}
