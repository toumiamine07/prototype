// app/(app)/settings/office-types/_components/OfficeTypeArchiveDialog.tsx
//
// Slice 2 / Phase 6 — Archive confirmation dialog (M6) for office types.
//
// Two copy variants based on usage:
//   - In-use (usageCount > 0): explains the consequences for the N
//     linked offices (they retain the reference + a small "(Archived)"
//     indicator; the type leaves the dropdown for new edits).
//   - Unused (usageCount === 0): lighter copy, just "You can restore it
//     later."
//
// Last-active guard:
//   - This UI-level branch is preempted by `OfficeTypeRow` disabling
//     the "Archive" menu item when it's the only active type, so users
//     shouldn't normally see this dialog in that state. The handler
//     still throws `LAST_ACTIVE_TYPE_ERROR` as a backstop (R3); we
//     catch it here and surface "Cannot archive the last active type.
//     Add another type first." as a toast (the dialog closes — the
//     state didn't change, no point holding the modal open).
//
// Restore is intentionally NOT routed through this dialog — restore is
// benign, so OfficeTypeRow calls the mutation directly. Keeping this
// component archive-only keeps copy + state minimal.
//
// AC mapping:
//   - AC-7 (Archive type, existing offices preserved).
//   - AC-15 (Last-active-type guard — UI disable in the row + handler
//     backstop here).
//   - AC-18 underwritten (uses the existing `useArchiveOfficeType` hook
//     which carries the `office_type.archived` AUDIT marker).

"use client";

import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { LAST_ACTIVE_TYPE_ERROR } from "@/lib/api/mock/handlers";
import { useArchiveOfficeType } from "@/lib/hooks/useOfficeTypes";
import type { OfficeType } from "@/lib/api/types";

interface OfficeTypeArchiveDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  /** The type the user is about to archive. */
  officeType: OfficeType;
  /** Count of ACTIVE offices currently linked to this type. */
  usageCount: number;
}

export function OfficeTypeArchiveDialog({
  open,
  onOpenChange,
  officeType,
  usageCount,
}: OfficeTypeArchiveDialogProps) {
  const archive = useArchiveOfficeType();

  async function handleConfirm() {
    try {
      await archive.mutateAsync(officeType.id);
      toast.success("Type archived.");
      onOpenChange(false);
    } catch (err) {
      if (err instanceof Error && err.message === LAST_ACTIVE_TYPE_ERROR) {
        toast.error(
          "Cannot archive the last active type. Add another type first.",
        );
      } else {
        toast.error(
          err instanceof Error
            ? err.message
            : "Could not archive the type. Please try again.",
        );
      }
      onOpenChange(false);
    }
  }

  const inUse = usageCount > 0;
  const officeWord = usageCount === 1 ? "office" : "offices";
  const verb = usageCount === 1 ? "uses" : "use";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Archive “{officeType.name}”?</DialogTitle>
          <DialogDescription>
            {inUse ? (
              <>
                <span className="font-medium text-foreground">
                  {usageCount} {officeWord} currently {verb} this type.
                </span>{" "}
                Archiving will remove “{officeType.name}” from the dropdown
                for new offices. Existing offices using this type will keep
                their reference and continue to display it (marked as
                archived). You can restore the type at any time.
              </>
            ) : (
              <>
                This type isn’t currently in use. You can restore it later
                from the “Show archived” view.
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={archive.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={archive.isPending}
          >
            {archive.isPending ? "Archiving..." : "Archive"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
