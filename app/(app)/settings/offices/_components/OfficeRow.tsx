// app/(app)/settings/offices/_components/OfficeRow.tsx
//
// Slice 2 / Phase 2 — single office card in the S2 list.
// Slice 2 / Phase 3 — row is now clickable: clicking anywhere on the
// card opens the Edit dialog (M2) for that office.
// Slice 2 / Phase 6 — when the office's linked type has been archived,
// the type label now reads "TypeName (Archived)" with the same muted
// treatment as the type itself. Closes the AC-7 visual coverage on the
// office side. Page passes in a `Set<string>` of archived type ids so
// the row doesn't have to query the type list itself.
//
// Card-over-table choice: with a low N (≤ ~10 offices typical) and a
// multi-line address field, card rows read better on both desktop and
// mobile than a table. Mobile-first responsive — stacks naturally.
//
// Per PRD §4 (S2): displays name (prominent), type label (typeName),
// address (truncated to 2 lines), and a status badge.

"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Office } from "@/lib/api/types";

interface OfficeRowProps {
  office: Office;
  /** Ids of OfficeTypes that are currently archived. When the office's
   * `typeId` is in this set, the type label is suffixed with "(Archived)"
   * and rendered with the muted treatment. */
  archivedTypeIds: Set<string>;
  onClick?: (office: Office) => void;
}

export function OfficeRow({ office, archivedTypeIds, onClick }: OfficeRowProps) {
  const typeIsArchived = archivedTypeIds.has(office.typeId);
  const isArchived = office.status === "archived";
  const interactive = !!onClick;

  function handleClick() {
    if (onClick) onClick(office);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (!onClick) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick(office);
    }
  }

  return (
    <Card
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={interactive ? handleClick : undefined}
      onKeyDown={interactive ? handleKeyDown : undefined}
      aria-label={interactive ? `Edit ${office.name}` : undefined}
      className={
        isArchived
          ? "border-dashed bg-muted/20" +
            (interactive
              ? " cursor-pointer transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              : "")
          : "transition-colors hover:border-foreground/30" +
            (interactive
              ? " cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              : "")
      }
    >
      <CardContent className="space-y-3 px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className={
                  isArchived
                    ? "text-base font-medium text-muted-foreground"
                    : "text-base font-semibold tracking-tight"
                }
              >
                {office.name}
              </h3>
              <StatusBadge isArchived={isArchived} />
            </div>
            <p
              className={
                typeIsArchived
                  ? "text-[11px] uppercase tracking-wide text-muted-foreground/70 italic"
                  : "text-[11px] uppercase tracking-wide text-muted-foreground"
              }
              title={
                typeIsArchived
                  ? "This office type has been archived. The label is preserved; new offices can't select it."
                  : undefined
              }
            >
              {office.typeName}
              {typeIsArchived ? " (Archived)" : null}
            </p>
          </div>
          {interactive ? (
            <div className="flex shrink-0 flex-col items-end gap-0.5">
              <span className="text-xs text-muted-foreground/80">Edit</span>
            </div>
          ) : null}
        </div>

        <p
          className="whitespace-pre-line text-xs text-muted-foreground line-clamp-2"
          title={office.address}
        >
          {office.address}
        </p>

        {office.phone || office.email ? (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {office.phone ? <span>{office.phone}</span> : null}
            {office.email ? <span>{office.email}</span> : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function StatusBadge({ isArchived }: { isArchived: boolean }) {
  if (isArchived) {
    return (
      <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
        Archived
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
      Active
    </Badge>
  );
}
