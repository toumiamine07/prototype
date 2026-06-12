// app/(app)/settings/offices/_components/OfficeListView.tsx
//
// Slice 2 / Phase 2 — presentational Office list (S2).
// Slice 2 / Phase 3 — row click + "+ Add office" CTA are now wired.
// The component receives callbacks from the route page; dialog state
// is owned there.
//
// Empty-state behavior:
//   - Active-only filter with zero matches: friendly empty card,
//     CTA opens the Add dialog.
//   - Show-archived with zero offices total: same shape, slightly
//     different copy ("No offices yet.").
//
// Loading: lightweight pulsing skeleton rows. No shadcn Skeleton
// primitive is installed; cheap divs do the job for a low-N list.
//
// AC mapping:
//   - AC-9 (Empty-state defense) — handled here.
//   - Partial AC-1/AC-3/AC-4 — visual + entry-point only; the actual
//     mutations happen inside `OfficeFormDialog`.

"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { OfficeRow } from "./OfficeRow";
import { StatusFilterToggle } from "./StatusFilterToggle";
import type { Office } from "@/lib/api/types";

interface OfficeListViewProps {
  offices: Office[];
  /** Ids of OfficeTypes that are currently archived. Used by each row to
   * surface an "(Archived)" indicator next to the type label (AC-7 visual
   * coverage on the office side, Phase 6). */
  archivedTypeIds: Set<string>;
  isLoading: boolean;
  showArchived: boolean;
  onShowArchivedChange: (next: boolean) => void;
  onAddClick: () => void;
  onSelectOffice: (office: Office) => void;
}

export function OfficeListView({
  offices,
  archivedTypeIds,
  isLoading,
  showArchived,
  onShowArchivedChange,
  onAddClick,
  onSelectOffice,
}: OfficeListViewProps) {
  const visibleOffices = showArchived
    ? offices
    : offices.filter((o) => o.status === "active");

  // Sort: active first (alphabetical), then archived (alphabetical).
  // Cheap + predictable; no PRD spec, just helps the eye.
  const sortedOffices = [...visibleOffices].sort((a, b) => {
    if (a.status !== b.status) return a.status === "active" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return (
    <section className="space-y-4">
      <StatusFilterToggle
        showArchived={showArchived}
        onShowArchivedChange={onShowArchivedChange}
        visibleCount={sortedOffices.length}
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : sortedOffices.length === 0 ? (
        <EmptyState
          variant={
            !showArchived && offices.length > 0
              ? "only-archived-hidden"
              : "no-offices"
          }
          onAddClick={onAddClick}
        />
      ) : (
        <div className="space-y-3">
          {sortedOffices.map((office) => (
            <OfficeRow
              key={office.id}
              office={office}
              archivedTypeIds={archivedTypeIds}
              onClick={onSelectOffice}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// ---------- loading + empty states ---------------------------------------

function LoadingSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <Card key={i} className="animate-pulse">
          <CardContent className="space-y-2 px-4 py-3">
            <div className="h-4 w-1/3 rounded bg-muted" />
            <div className="h-3 w-1/4 rounded bg-muted/70" />
            <div className="h-3 w-2/3 rounded bg-muted/70" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function EmptyState({
  variant,
  onAddClick,
}: {
  variant: "no-offices" | "only-archived-hidden";
  onAddClick: () => void;
}) {
  const copy =
    variant === "no-offices"
      ? {
          title: "No offices yet",
          body: "Add your first office to get started.",
        }
      : {
          title: "No active offices",
          body: "Toggle “Show archived” above to see archived offices, or add a new one.",
        };

  return (
    <Card>
      <CardContent className="space-y-4 px-6 py-10 text-center">
        <div className="space-y-1">
          <h3 className="text-base font-semibold tracking-tight">{copy.title}</h3>
          <p className="text-sm text-muted-foreground">{copy.body}</p>
        </div>
        <div className="flex justify-center">
          <Button size="sm" onClick={onAddClick}>
            + Add office
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
