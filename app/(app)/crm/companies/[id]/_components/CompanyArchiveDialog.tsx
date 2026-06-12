// app/(app)/crm/companies/[id]/_components/CompanyArchiveDialog.tsx
//
// Slice 7 / Phase 7 — Archive Company confirmation dialog (M9).
//
// Per PRD §5.6 linked-entity warning doctrine:
//   - If the company has linked contacts (current relationships) OR
//     active offices, surface the count + a usage-aware confirm so the
//     admin sees what stays behind. Relationships + offices PERSIST
//     across archive (audit-correctness).
//   - Otherwise, fall back to a plain confirm.
//
// Restore is intentionally NOT in this dialog (Slice 2/3/Phase 4 parity)
// — restoring is benign + direct from the header button with a toast.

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
import { useArchiveCompany } from "@/lib/hooks/useCompanies";
import { useSession } from "@/components/app/session/SessionProvider";
import type { Company } from "@/lib/api/types";

interface CompanyArchiveDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  company: Company;
  linkedContactCount: number;
  activeOfficeCount: number;
}

export function CompanyArchiveDialog({
  open,
  onOpenChange,
  company,
  linkedContactCount,
  activeOfficeCount,
}: CompanyArchiveDialogProps) {
  const { currentUser } = useSession();
  const archive = useArchiveCompany();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const hasLinkedEntities =
    linkedContactCount > 0 || activeOfficeCount > 0;
  const isPending = archive.isPending;

  function close() {
    setSubmitError(null);
    onOpenChange(false);
  }

  async function handleArchive() {
    setSubmitError(null);
    try {
      await archive.mutateAsync({
        id: company.id,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Company archived.");
      close();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not archive this company. Please try again.",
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
          <DialogTitle>Archive {company.name}?</DialogTitle>
          <DialogDescription>
            {hasLinkedEntities ? (
              <LinkedEntityBody
                companyName={company.name}
                linkedContactCount={linkedContactCount}
                activeOfficeCount={activeOfficeCount}
              />
            ) : (
              <>
                Archiving will move {company.name} out of the active
                directory. You can restore it at any time.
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
            {isPending ? "Archiving..." : "Archive company"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function LinkedEntityBody({
  companyName,
  linkedContactCount,
  activeOfficeCount,
}: {
  companyName: string;
  linkedContactCount: number;
  activeOfficeCount: number;
}) {
  const parts: string[] = [];
  if (linkedContactCount > 0) {
    parts.push(
      `${linkedContactCount} contact${linkedContactCount === 1 ? "" : "s"} currently linked to this company`,
    );
  }
  if (activeOfficeCount > 0) {
    parts.push(
      `${activeOfficeCount} active office${activeOfficeCount === 1 ? "" : "s"}`,
    );
  }
  const summary =
    parts.length === 2
      ? `${parts[0]} and ${parts[1]}`
      : parts[0] ?? "";
  return (
    <>
      <span className="font-medium text-foreground">{companyName}</span>{" "}
      has {summary}. Archiving moves the company out of the active directory.
      Existing contact relationships and office records are preserved.
    </>
  );
}
