// app/(app)/settings/offices/_components/StatusFilterToggle.tsx
//
// Slice 2 / Phase 2 — "Show archived" toggle for the Office list (S2).
//
// Defaults to OFF (active only). When ON, archived offices are included
// in the list with an "Archived" badge per PRD §4 (S2 row + AC-4/AC-10).
//
// Visual: small shadcn Switch + label, with a per-state count chip on
// the right end. Count chip reads "N active" when the toggle is off and
// "N total" when it's on — disambiguates what's being counted as the
// user flips the filter.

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
          aria-label="Show archived offices"
        />
        <span className="font-medium">Show archived</span>
      </label>
      <Badge variant="secondary" className="text-[11px]">
        {countLabel}
      </Badge>
    </div>
  );
}
