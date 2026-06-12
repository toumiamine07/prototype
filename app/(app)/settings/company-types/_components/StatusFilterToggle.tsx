// app/(app)/settings/company-types/_components/StatusFilterToggle.tsx
//
// Slice 7 / Phase 9 — "Show archived" toggle for the Company Type
// registry. 8th instance of the pattern. Per-domain copy diverges from
// the Contact Type sibling on the aria-label only.

"use client";

import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

interface StatusFilterToggleProps {
  showArchived: boolean;
  onShowArchivedChange: (next: boolean) => void;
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
          aria-label="Show archived company types"
        />
        <span className="font-medium">Show archived</span>
      </label>
      <Badge variant="secondary" className="text-[11px]">
        {countLabel}
      </Badge>
    </div>
  );
}
