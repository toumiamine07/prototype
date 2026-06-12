// app/(app)/settings/office-types/_components/StatusFilterToggle.tsx
//
// Slice 2 / Phase 5 — "Show archived" toggle for the Office-type list (S3).
//
// Mirrors the Phase-2 Office-list toggle visually (intentional consistency
// across the two Settings list surfaces). Kept as a sibling component
// rather than shared from the offices folder so each domain owns its own
// presentational primitives (cheap duplication; documented in the
// Phase-5 changelog).
//
// Defaults to OFF (active only). When ON, archived types are included
// in the list with an "Archived" badge.

"use client";

import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

interface StatusFilterToggleProps {
  showArchived: boolean;
  onShowArchivedChange: (next: boolean) => void;
  /** Count of rows that match the current filter (post-filter). */
  visibleCount: number;
}

export function StatusFilterToggle({
  showArchived,
  onShowArchivedChange,
  visibleCount,
}: StatusFilterToggleProps) {
  const countLabel = showArchived
    ? `${visibleCount} total`
    : `${visibleCount} active`;

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2">
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <Switch
          checked={showArchived}
          onCheckedChange={(next) => onShowArchivedChange(Boolean(next))}
          aria-label="Show archived office types"
        />
        <span className="font-medium">Show archived</span>
      </label>
      <Badge variant="secondary" className="text-[11px]">
        {countLabel}
      </Badge>
    </div>
  );
}
