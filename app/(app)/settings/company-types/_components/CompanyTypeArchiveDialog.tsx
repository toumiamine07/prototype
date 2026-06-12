// app/(app)/settings/company-types/_components/CompanyTypeArchiveDialog.tsx
//
// Slice 7 / Phase 9 — Archive confirmation (M16) for company types.
// Mirrors `ContactTypeArchiveDialog` 1:1 with company substitutions.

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
import { LAST_ACTIVE_COMPANY_TYPE_ERROR } from "@/lib/api/mock/handlers";
import { useArchiveCompanyType } from "@/lib/hooks/useCompanyTypes";
import { useSession } from "@/components/app/session/SessionProvider";
import type { CompanyType } from "@/lib/api/types";

interface CompanyTypeArchiveDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  companyType: CompanyType;
  usageCount: number;
}

export function CompanyTypeArchiveDialog({
  open,
  onOpenChange,
  companyType,
  usageCount,
}: CompanyTypeArchiveDialogProps) {
  const archive = useArchiveCompanyType();
  const { currentUser } = useSession();

  async function handleConfirm() {
    try {
      await archive.mutateAsync({
        id: companyType.id,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Company type archived.");
      onOpenChange(false);
    } catch (err) {
      if (
        err instanceof Error &&
        err.message === LAST_ACTIVE_COMPANY_TYPE_ERROR
      ) {
        toast.error(
          "Cannot archive the last active company type. Add another type first.",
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
  const companyWord = usageCount === 1 ? "company" : "companies";
  const verb = usageCount === 1 ? "uses" : "use";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Archive “{companyType.name}”?</DialogTitle>
          <DialogDescription>
            {inUse ? (
              <>
                <span className="font-medium text-foreground">
                  {usageCount} {companyWord} currently {verb} this type.
                </span>{" "}
                Archiving will remove “{companyType.name}” from the picker
                for new companies. Existing companies will keep their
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
