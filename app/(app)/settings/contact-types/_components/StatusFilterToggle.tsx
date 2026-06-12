// app/(app)/settings/contact-types/_components/StatusFilterToggle.tsx
//
// Slice 7 / Phase 8 — "Show archived" toggle for the Contact Type
// registry. 7th instance of the pattern (Slice 2 offices, Slice 2 office
// types, Slice 3 staff roles, Slice 5 permission templates, Slice 7
// company directory, Slice 7 contact directory, plus this one). Per the
// CLAUDE.md "no abstraction until three" rule the threshold has been
// crossed long ago, but each per-domain copy diverges in small ways
// (aria-label, count copy) and the Slice 7 Phase 7 changelog explicitly
// logged the abstraction debt. Kept duplicated for now; a future polish
// slice extracts a shared primitive.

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
          aria-label="Show archived contact types"
        />
        <span className="font-medium">Show archived</span>
      </label>
      <Badge variant="secondary" className="text-[11px]">
        {countLabel}
      </Badge>
    </div>
  );
}
