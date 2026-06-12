// app/(app)/settings/office-types/_components/OfficeTypeListView.tsx
//
// Slice 2 / Phase 5 — presentational Office-type list (S3).
// Slice 2 / Phase 6 — receives onRename / onArchive callbacks from the
// page and forwards them to each row; computes the
// `isOnlyActiveType` flag the row uses to disable Archive on the last
// active type (UI side of the AC-15 guard; handler enforces backstop).
//
// Count semantics — DECISION: counts shown per row are ACTIVE-OFFICES-ONLY.
// Rationale: the picklist decision a reviewer is making ("should I archive
// this type?") is about which active offices will lose access to it. An
// archived office still carries a `typeId` link, but it's no longer in
// active picklists, so it shouldn't drive the picklist decision either.
// We compute counts client-side from the already-loaded `useOffices()`
// data instead of calling a separate `countByTypeId` query — cleaner with
// existing hooks; no extra request, no new cache key.
//
// Sort: seeded types first (in seed order), then user-added by createdAt
// desc. Matches plan §Phase 5 default ordering.
//
// Empty-state behavior:
//   - Active-only filter with zero matches but some archived exist:
//     "No active office types. All your types are archived." — CTA disabled.
//   - Show-archived ON and zero types total: "No office types yet." (should
//     be unreachable given the 6 seeds, but defensive).
//
// Loading: lightweight pulsing skeleton rows, mirrors the Phase-2 office list.
//
// AC mapping (Phase 5 underwrites, does not fully close):
//   - AC-5/AC-6/AC-7/AC-11/AC-15/AC-16 — list visibility for Phase 6 actions.

"use client";

import { Card, CardContent } from "@/components/ui/card";
import { OfficeTypeRow } from "./OfficeTypeRow";
import { StatusFilterToggle } from "./StatusFilterToggle";
import type { Office, OfficeType } from "@/lib/api/types";
import { seedOfficeTypes } from "@/lib/api/mock/fixtures/officeTypeFixtures";

// Stable seed order so the management list reads predictably ("Main Office"
// at the top is what a reviewer instinctively looks for).
const SEED_ORDER: Record<string, number> = Object.fromEntries(
  seedOfficeTypes.map((t, i) => [t.id, i]),
);

interface OfficeTypeListViewProps {
  officeTypes: OfficeType[];
  offices: Office[];
  isLoading: boolean;
  showArchived: boolean;
  onShowArchivedChange: (next: boolean) => void;
  onRename: (type: OfficeType) => void;
  onArchive: (type: OfficeType) => void;
}

export function OfficeTypeListView({
  officeTypes,
  offices,
  isLoading,
  showArchived,
  onShowArchivedChange,
  onRename,
  onArchive,
}: OfficeTypeListViewProps) {
  const visibleTypes = showArchived
    ? officeTypes
    : officeTypes.filter((t) => t.status === "active");

  // Sort: seeded first (in seed order), then user-added by createdAt desc.
  const sortedTypes = [...visibleTypes].sort((a, b) => {
    if (a.isSeeded && !b.isSeeded) return -1;
    if (!a.isSeeded && b.isSeeded) return 1;
    if (a.isSeeded && b.isSeeded) {
      return (SEED_ORDER[a.id] ?? 999) - (SEED_ORDER[b.id] ?? 999);
    }
    // user-added: createdAt desc
    return b.createdAt.localeCompare(a.createdAt);
  });

  // Active-offices-only count map. See file-header decision note.
  const activeOfficeCountByTypeId = countActiveOfficesByTypeId(offices);

  // Last-active-type guard at the UI layer (AC-15). When there's exactly
  // one active type in the registry, the row for THAT type disables its
  // Archive menu item. Computed off the FULL type list, not the filtered
  // visible slice — toggling "Show archived" off shouldn't change what
  // counts as the last active type.
  const activeTypeCount = officeTypes.filter(
    (t) => t.status === "active",
  ).length;
  const lastActiveTypeId =
    activeTypeCount === 1
      ? officeTypes.find((t) => t.status === "active")?.id ?? null
      : null;

  return (
    <section className="space-y-4">
      <StatusFilterToggle
        showArchived={showArchived}
        onShowArchivedChange={onShowArchivedChange}
        visibleCount={sortedTypes.length}
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : sortedTypes.length === 0 ? (
        <EmptyState
          variant={
            !showArchived && officeTypes.length > 0
              ? "only-archived-hidden"
              : "no-types"
          }
        />
      ) : (
        <div className="space-y-3">
          {sortedTypes.map((type) => (
            <OfficeTypeRow
              key={type.id}
              officeType={type}
              officeCount={activeOfficeCountByTypeId.get(type.id) ?? 0}
              isOnlyActiveType={lastActiveTypeId === type.id}
              onRename={onRename}
              onArchive={onArchive}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function countActiveOfficesByTypeId(offices: Office[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const office of offices) {
    if (office.status !== "active") continue;
    map.set(office.typeId, (map.get(office.typeId) ?? 0) + 1);
  }
  return map;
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
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function EmptyState({
  variant,
}: {
  variant: "no-types" | "only-archived-hidden";
}) {
  const copy =
    variant === "no-types"
      ? {
          title: "No office types yet",
          body: "Office types come pre-seeded with the workspace. If you're seeing this, try Reset on the /debug page.",
        }
      : {
          title: "No active office types",
          body: "All your office types are archived. Toggle “Show archived” above to see them.",
        };

  return (
    <Card>
      <CardContent className="space-y-2 px-6 py-10 text-center">
        <h3 className="text-base font-semibold tracking-tight">{copy.title}</h3>
        <p className="text-sm text-muted-foreground">{copy.body}</p>
      </CardContent>
    </Card>
  );
}
