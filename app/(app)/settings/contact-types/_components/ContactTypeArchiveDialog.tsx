// app/(app)/settings/contact-types/_components/ContactTypeArchiveDialog.tsx
//
// Slice 7 / Phase 8 — Archive confirmation dialog (M13) for contact types.
//
// Two copy variants based on usage:
//   - In-use (usageCount > 0): explains the consequences for the N linked
//     contacts (they retain the reference + a small "(Archived)"
//     indicator on Contact detail; the type leaves the picker for new
//     contacts).
//   - Not in use (usageCount === 0): lighter copy, "You can restore it
//     later."
//
// Last-active guard: UI preempts this dialog via `ContactTypeRow`
// disabling the Archive menu item. The handler also throws
// `LAST_ACTIVE_CONTACT_TYPE_ERROR` as a backstop; if it somehow fires
// (race), we surface "Cannot archive the last active contact type. Add
// another type first." as a toast and close.
//
// Restore intentionally NOT routed through this dialog — restore is
// benign, so `ContactTypeRow` calls the mutation directly.
//
// AC mapping:
//   - AC-19 (Archive contact type, existing contacts preserved).
//   - AC-20 (Last-active guard — UI disable + handler backstop here).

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
import { LAST_ACTIVE_CONTACT_TYPE_ERROR } from "@/lib/api/mock/handlers";
import { useArchiveContactType } from "@/lib/hooks/useContactTypes";
import { useSession } from "@/components/app/session/SessionProvider";
import type { ContactType } from "@/lib/api/types";

interface ContactTypeArchiveDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  contactType: ContactType;
  /** Count of contacts whose `contactTypeIds` includes this type id
   *  (includes archived contacts — they still display the chip). */
  usageCount: number;
}

export function ContactTypeArchiveDialog({
  open,
  onOpenChange,
  contactType,
  usageCount,
}: ContactTypeArchiveDialogProps) {
  const archive = useArchiveContactType();
  const { currentUser } = useSession();

  async function handleConfirm() {
    try {
      await archive.mutateAsync({
        id: contactType.id,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Contact type archived.");
      onOpenChange(false);
    } catch (err) {
      if (
        err instanceof Error &&
        err.message === LAST_ACTIVE_CONTACT_TYPE_ERROR
      ) {
        toast.error(
          "Cannot archive the last active contact type. Add another type first.",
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
  const contactWord = usageCount === 1 ? "contact" : "contacts";
  const verb = usageCount === 1 ? "uses" : "use";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Archive “{contactType.name}”?</DialogTitle>
          <DialogDescription>
            {inUse ? (
              <>
                <span className="font-medium text-foreground">
                  {usageCount} {contactWord} currently {verb} this type.
                </span>{" "}
                Archiving will remove “{contactType.name}” from the picker
                for new contacts. Existing contacts will keep their
                reference and continue to display it (marked as archived).
                You can restore the type at any time.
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
