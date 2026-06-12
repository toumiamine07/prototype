// app/(app)/settings/company-types/_components/CompanyTypeFormDialog.tsx
//
// Slice 7 / Phase 9 — Add (M14) / Rename (M15) dialog for company types.
// Mirrors `ContactTypeFormDialog` 1:1 with company-type substitutions.

"use client";

import { useEffect, useRef, useState } from "react";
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
import {
  useAddCompanyType,
  useCompanyTypes,
  useRenameCompanyType,
} from "@/lib/hooks/useCompanyTypes";
import { useSession } from "@/components/app/session/SessionProvider";
import { DUPLICATE_COMPANY_TYPE_ERROR } from "@/lib/api/mock/handlers";
import type { CompanyType } from "@/lib/api/types";

type Mode = "add" | "rename";

interface CompanyTypeFormDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  mode: Mode;
  companyType?: CompanyType;
}

export function CompanyTypeFormDialog({
  open,
  onOpenChange,
  mode,
  companyType,
}: CompanyTypeFormDialogProps) {
  const allTypesQuery = useCompanyTypes({ includeArchived: true });
  const addType = useAddCompanyType();
  const renameType = useRenameCompanyType();
  const { currentUser } = useSession();

  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const initial = mode === "rename" ? companyType?.name ?? "" : "";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(initial);
    setError(null);
    setSubmitError(null);
    setDirty(false);
    queueMicrotask(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      if (mode === "rename") el.select();
    });
  }, [open, mode, companyType]);

  function validate(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) return "Type name is required.";
    const all = allTypesQuery.data ?? [];
    const lower = trimmed.toLowerCase();
    const conflict = all.find((t) => {
      if (mode === "rename" && companyType && t.id === companyType.id) {
        return false;
      }
      return t.name.toLowerCase() === lower;
    });
    if (conflict) {
      return `A type named "${trimmed}" already exists.`;
    }
    return null;
  }

  async function handleSave() {
    const trimmed = name.trim();
    const v = validate(name);
    setError(v);
    if (v) return;

    try {
      if (mode === "add") {
        await addType.mutateAsync({
          name: trimmed,
          actorUserId: currentUser?.id ?? null,
        });
        toast.success("Company type added.");
      } else if (companyType) {
        await renameType.mutateAsync({
          id: companyType.id,
          name: trimmed,
          actorUserId: currentUser?.id ?? null,
        });
        toast.success("Company type renamed.");
      }
      setDirty(false);
      onOpenChange(false);
    } catch (err) {
      if (
        err instanceof Error &&
        err.message === DUPLICATE_COMPANY_TYPE_ERROR
      ) {
        setSubmitError(`A type named "${trimmed}" already exists.`);
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : "Could not save the type. Please try again.",
        );
      }
    }
  }

  function setNameField(value: string) {
    setName(value);
    setDirty(true);
    if (error) setError(null);
  }

  function attemptClose(next: boolean) {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (dirty) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    onOpenChange(false);
  }

  const isBusy = addType.isPending || renameType.isPending;
  const ctaLabel = mode === "add" ? "Add type" : "Rename";
  const title = mode === "add" ? "Add company type" : "Rename company type";
  const description =
    mode === "add"
      ? "Add a new vocabulary entry to your company-type registry."
      : "Update the name shown for this company type.";

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="company-type-name">
              Type name
              <span className="text-destructive" aria-hidden>
                {" "}
                *
              </span>
            </Label>
            <Input
              id="company-type-name"
              ref={inputRef}
              value={name}
              onChange={(e) => setNameField(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isBusy) {
                  e.preventDefault();
                  void handleSave();
                }
              }}
              placeholder="e.g. Architecture Firm, Inspector"
              aria-invalid={!!error}
              autoComplete="off"
              maxLength={120}
            />
            <FieldError message={error} />
            {mode === "rename" ? (
              <p className="text-xs text-muted-foreground">
                Renaming this type updates the label on every company and
                CRM surface that displays it.
              </p>
            ) : null}
          </div>

          {submitError ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {submitError}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => attemptClose(false)}
            disabled={isBusy}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={isBusy}>
            {isBusy ? "Saving..." : ctaLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
