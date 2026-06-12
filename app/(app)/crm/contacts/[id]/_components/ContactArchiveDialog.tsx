// app/(app)/crm/contacts/[id]/_components/ContactArchiveDialog.tsx
//
// Slice 7 / Phase 4 — Archive Contact confirmation dialog (M7).
//
// Per PRD §5.6:
//   - If the contact has a CURRENT active company relationship, surface
//     a linked-entity warning so the admin sees the relationship that
//     will become historical-only.
//   - If the contact is unaffiliated, fall back to a simple confirm.
//
// Variant logic lives INSIDE the dialog: the call site only has to pass
// `contact` + the resolved `currentRelationship` + `currentCompany`
// (already in scope on the detail page).
//
// Archive does NOT delete the relationship — per PRD doctrine, archiving
// a contact preserves their relationship history. The current row simply
// stays "current" on the historical record; the contact disappears from
// the active directory.
//
// Restore is intentionally NOT in this dialog. Restore is benign + a
// direct mutation with a toast (no confirmation) — Slice 2 / 3 parity.

"use client";

import { useState } from "react";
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
import { useArchiveContact } from "@/lib/hooks/useContacts";
import { useSession } from "@/components/app/session/SessionProvider";
import type { Company, Contact } from "@/lib/api/types";

interface ContactArchiveDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  contact: Contact;
  /** Whether this contact currently has a current company relationship. */
  hasActiveCurrentCompany: boolean;
  /** The current company record (resolved at the page level). */
  currentCompany: Company | null;
}

export function ContactArchiveDialog({
  open,
  onOpenChange,
  contact,
  hasActiveCurrentCompany,
  currentCompany,
}: ContactArchiveDialogProps) {
  const { currentUser } = useSession();
  const archive = useArchiveContact();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const fullName = `${contact.firstName} ${contact.lastName}`.trim();
  const isPending = archive.isPending;

  function close() {
    setSubmitError(null);
    onOpenChange(false);
  }

  async function handleArchive() {
    setSubmitError(null);
    try {
      await archive.mutateAsync({
        id: contact.id,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Contact archived.");
      close();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not archive this contact. Please try again.",
      );
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isPending && !next) return;
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Archive {fullName}?</DialogTitle>
          <DialogDescription>
            {hasActiveCurrentCompany && currentCompany ? (
              <>
                {fullName} is currently linked to{" "}
                <span className="font-medium text-foreground">
                  {currentCompany.name}
                </span>
                . Archiving will move them out of the active directory but
                their relationship history will be preserved. You can
                restore them at any time.
              </>
            ) : (
              <>
                Archive {fullName}? They&apos;ll move out of the active
                directory; past records stay intact and you can restore them
                at any time.
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {submitError ? (
          <p
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {submitError}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={close}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleArchive}
            disabled={isPending}
          >
            {isPending ? "Archiving..." : "Archive contact"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
