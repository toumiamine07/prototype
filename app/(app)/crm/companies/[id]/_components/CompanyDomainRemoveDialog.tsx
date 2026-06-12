// app/(app)/crm/companies/[id]/_components/CompanyDomainRemoveDialog.tsx
//
// Slice 7 / Phase 7 — Remove Company email-domain confirmation dialog.
//
// Small confirm modal. Removal is destructive (no archive concept on
// domains — they're a thin association record).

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
import { useRemoveCompanyDomain } from "@/lib/hooks/useCompanyDomains";
import { useSession } from "@/components/app/session/SessionProvider";
import type { CompanyDomain } from "@/lib/api/types";

interface CompanyDomainRemoveDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  domain: CompanyDomain;
}

export function CompanyDomainRemoveDialog({
  open,
  onOpenChange,
  domain,
}: CompanyDomainRemoveDialogProps) {
  const { currentUser } = useSession();
  const removeDomain = useRemoveCompanyDomain();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isPending = removeDomain.isPending;

  function close() {
    setSubmitError(null);
    onOpenChange(false);
  }

  async function handleRemove() {
    setSubmitError(null);
    try {
      await removeDomain.mutateAsync({
        id: domain.id,
        companyId: domain.companyId,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Domain removed.");
      close();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not remove the domain. Please try again.",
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
          <DialogTitle>Remove @{domain.domain}?</DialogTitle>
          <DialogDescription>
            This email domain will no longer be associated with the
            company. You can add it back later if needed.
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
            onClick={handleRemove}
            disabled={isPending}
          >
            {isPending ? "Removing..." : "Remove domain"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
