// app/(app)/settings/office-types/_components/OfficeTypeRow.tsx
//
// Slice 2 / Phase 5 — single office-type card in the S3 list (read-only).
// Slice 2 / Phase 6 — wires the per-row kebab action menu.
//
// Why a kebab menu (vs. inline buttons or a clickable card like Phase 2's
// office cards): types have a tight action set (Rename + Archive/Restore)
// and live on a smaller card than offices. A trailing kebab keeps the row
// scan-friendly and avoids the "what does clicking the body do?" trap
// — clicking the body does nothing here (intentional: different from the
// office cards, where the row IS the edit affordance).
//
// Menu items:
//   - Rename (always)
//   - Archive  (active rows; DISABLED with hint when this is the only
//              active type — last-active guard at the UI layer; the
//              handler also throws as a backstop per Phase 0)
//   - Restore  (archived rows; calls the mutation directly — no confirm,
//              restore is benign)
//
// Card-over-table choice mirrors Phase 2 (Office list): low N, denser
// information per row reads better as cards than as a table.
//
// AC mapping:
//   - AC-5 / AC-6 (Add + Rename) — Rename trigger lives here.
//   - AC-7 (Archive) — Archive trigger lives here.
//   - AC-11 (Restore) — Restore trigger lives here.
//   - AC-15 (Last-active-type guard) — UI disable lives here.
//   - AC-18 — Restore call carries the `office_type.restored` AUDIT marker.

"use client";

import { toast } from "sonner";
import { MoreVertical } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRestoreOfficeType } from "@/lib/hooks/useOfficeTypes";
import type { OfficeType } from "@/lib/api/types";

interface OfficeTypeRowProps {
  officeType: OfficeType;
  /** Count of offices linked to this type. Pass the active-only count;
   * see OfficeTypeListView for the rationale (archived offices shouldn't
   * influence the picklist decision the user is making). */
  officeCount: number;
  /** True when this type is the ONLY active type — disables the Archive
   * item with a hint per AC-15 (last-active guard at the UI layer). */
  isOnlyActiveType: boolean;
  onRename: (type: OfficeType) => void;
  onArchive: (type: OfficeType) => void;
}

export function OfficeTypeRow({
  officeType,
  officeCount,
  isOnlyActiveType,
  onRename,
  onArchive,
}: OfficeTypeRowProps) {
  const isArchived = officeType.status === "archived";
  const restore = useRestoreOfficeType();

  async function handleRestore() {
    try {
      await restore.mutateAsync(officeType.id);
      toast.success("Type restored.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not restore the type. Please try again.",
      );
    }
  }

  // Archive disabled when this type is the only active type. Hover hint
  // is the native browser tooltip via `title` — matches the lightness
  // posture used elsewhere in the prototype.
  const archiveDisabled = isOnlyActiveType && !isArchived;
  const archiveHint = archiveDisabled
    ? "This is the only active type. Add another type before archiving this one."
    : undefined;

  return (
    <Card
      className={isArchived ? "border-dashed bg-muted/20" : ""}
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
                {officeType.name}
              </h3>
              <StatusBadge isArchived={isArchived} />
              {officeType.isSeeded ? <SeededBadge /> : null}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatCountLabel(officeCount)}
            </p>
          </div>
          <div className="flex shrink-0 items-center">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Actions for ${officeType.name}`}
                className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[popup-open]:bg-accent data-[popup-open]:text-foreground"
              >
                <MoreVertical className="size-4" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[10rem]">
                <DropdownMenuItem
                  onClick={() => onRename(officeType)}
                  disabled={restore.isPending}
                >
                  Rename
                </DropdownMenuItem>
                {isArchived ? (
                  <DropdownMenuItem
                    onClick={handleRestore}
                    disabled={restore.isPending}
                  >
                    {restore.isPending ? "Restoring..." : "Restore"}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onClick={() => onArchive(officeType)}
                    disabled={archiveDisabled || restore.isPending}
                    title={archiveHint}
                    variant="destructive"
                  >
                    Archive
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function formatCountLabel(count: number): string {
  if (count === 0) return "Not used yet";
  if (count === 1) return "1 office uses this";
  return `${count} offices use this`;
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

function SeededBadge() {
  return (
    <Badge
      variant="outline"
      className="text-[10px] uppercase tracking-wide text-muted-foreground"
      title="Shipped as part of the default office-type vocabulary. Can still be renamed or archived."
    >
      Seeded
    </Badge>
  );
}
