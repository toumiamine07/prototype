// app/(app)/crm/companies/[id]/_components/CompanyOfficeArchiveDialog.tsx
//
// Slice 7 / Phase 7 — Archive Company Office confirmation dialog (M5).
//
// Linked-entity warning when contacts are currently linked to THIS office
// (current relationships with `companyOfficeId === office.id`). Mirrors
// the company-level pattern: relationships persist across archive.
//
// Restore is intentionally NOT in this dialog — direct from the office
// row "Restore" button (no confirm), Slice 2/3 parity.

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
import { useArchiveCompanyOffice } from "@/lib/hooks/useCompanyOffices";
import { useSession } from "@/components/app/session/SessionProvider";
import type { CompanyOffice } from "@/lib/api/types";

interface CompanyOfficeArchiveDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  office: CompanyOffice;
  linkedContactCount: number;
}

export function CompanyOfficeArchiveDialog({
  open,
  onOpenChange,
  office,
  linkedContactCount,
}: CompanyOfficeArchiveDialogProps) {
  const { currentUser } = useSession();
  const archive = useArchiveCompanyOffice();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const hasLinked = linkedContactCount > 0;
  const isPending = archive.isPending;

  function close() {
    setSubmitError(null);
    onOpenChange(false);
  }

  async function handleArchive() {
    setSubmitError(null);
    try {
      await archive.mutateAsync({
        id: office.id,
        companyId: office.companyId,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Office archived.");
      close();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not archive this office. Please try again.",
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
          <DialogTitle>Archive {office.name}?</DialogTitle>
          <DialogDescription>
            {hasLinked ? (
              <>
                <span className="font-medium text-foreground">
                  {linkedContactCount} contact
                  {linkedContactCount === 1 ? "" : "s"}
                </span>{" "}
                {linkedContactCount === 1 ? "is" : "are"} currently linked
                to this office. Archiving will move the office out of the
                active list. Existing contact relationships are preserved.
              </>
            ) : (
              <>
                Archive {office.name}? You can restore it at any time.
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
            {isPending ? "Archiving..." : "Archive office"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
