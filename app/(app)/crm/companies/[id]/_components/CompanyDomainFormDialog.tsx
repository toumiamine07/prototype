// app/(app)/crm/companies/[id]/_components/CompanyDomainFormDialog.tsx
//
// Slice 7 / Phase 7 — Add Company email-domain dialog (M6).
//
// Single-field dialog. The handler validates format (lowercase, no `@`,
// no protocol, valid TLD) and rejects duplicates per company. We expose
// both validation outcomes as inline errors.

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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import { useAddCompanyDomain } from "@/lib/hooks/useCompanyDomains";
import { useSession } from "@/components/app/session/SessionProvider";

interface CompanyDomainFormDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  companyId: string;
}

export function CompanyDomainFormDialog({
  open,
  onOpenChange,
  companyId,
}: CompanyDomainFormDialogProps) {
  const { currentUser } = useSession();
  const addDomain = useAddCompanyDomain();

  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(next: boolean) {
    if (!next) {
      // Reset on close so the next open is fresh.
      setValue("");
      setError(null);
    }
    onOpenChange(next);
  }

  async function handleSave() {
    const trimmed = value.trim();
    if (!trimmed) {
      setError("Domain is required.");
      return;
    }
    try {
      await addDomain.mutateAsync({
        companyId,
        domain: trimmed,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Domain added.");
      handleOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not add the domain. Please try again.",
      );
    }
  }

  const isSaving = addDomain.isPending;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add email domain</DialogTitle>
          <DialogDescription>
            Used to identify contacts and companies in incoming RFQs. e.g.{" "}
            <span className="font-mono">apexconstruction.com</span>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="company-domain-input">
            Domain
            <span className="text-destructive" aria-hidden>
              *
            </span>
          </Label>
          <Input
            id="company-domain-input"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            aria-invalid={!!error}
            autoFocus
            placeholder="example.com"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !isSaving) {
                e.preventDefault();
                void handleSave();
              }
            }}
          />
          <p className="text-[11px] text-muted-foreground">
            Lowercase, no @ prefix, no protocol.
          </p>
          <FieldError message={error} />
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Adding..." : "Add domain"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
