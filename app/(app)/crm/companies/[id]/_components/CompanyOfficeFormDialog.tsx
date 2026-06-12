// app/(app)/crm/companies/[id]/_components/CompanyOfficeFormDialog.tsx
//
// Slice 7 / Phase 7 — Add / Edit Company Office dialog (M4).
//
// Modes:
//   - 'add'  → companyId fixed; create new office + close.
//   - 'edit' → update an existing office; ALSO embeds the office notes
//              log + composer at the bottom so the admin can review and
//              add notes for the office in one surface.
//
// Why a single dialog instead of a separate notes route per PRD §S5
// expand-in-place suggestion: the office list row stays simple; admins
// who want the deeper view open Edit → the dialog. Keeps the surface
// contained without inventing a new office-detail route. The plan brief
// explicitly authorizes this approach as the simpler scope.
//
// Fields:
//   - Name    required
//   - Address optional, multi-line
//
// Dirty-cancel via window.confirm (Slice 2/3 parity). On save: toast +
// close. Notes composer is independent — adding a note is a separate
// mutation that doesn't dirty the form.

"use client";

import { useEffect, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import { requiredText } from "@/app/(app)/onboarding/_lib/validators";
import {
  useAddCompanyOffice,
  useUpdateCompanyOffice,
} from "@/lib/hooks/useCompanyOffices";
import { useSession } from "@/components/app/session/SessionProvider";
import type { CompanyOffice } from "@/lib/api/types";
import { CompanyOfficeNotesLog } from "./CompanyOfficeNotesLog";

interface CompanyOfficeFormDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  /** The parent company id (required for Add; redundant for Edit). */
  companyId: string;
  /** When set, the dialog is in Edit mode. */
  office?: CompanyOffice | null;
}

interface FormState {
  name: string;
  address: string;
}

interface FieldErrors {
  name?: string | null;
  submit?: string | null;
}

function toForm(office: CompanyOffice | null | undefined): FormState {
  return {
    name: office?.name ?? "",
    address: office?.address ?? "",
  };
}

function isDirty(a: FormState, b: FormState): boolean {
  return a.name !== b.name || a.address !== b.address;
}

export function CompanyOfficeFormDialog({
  open,
  onOpenChange,
  companyId,
  office,
}: CompanyOfficeFormDialogProps) {
  const { currentUser } = useSession();
  const addOffice = useAddCompanyOffice();
  const updateOffice = useUpdateCompanyOffice();

  const isEditMode = !!office;

  const [snapshot, setSnapshot] = useState<FormState>(toForm(office));
  const [form, setForm] = useState<FormState>(toForm(office));
  const [errors, setErrors] = useState<FieldErrors>({});

  // Reset on open (Slice 3 parity — fresh dialog each time).
  useEffect(() => {
    if (!open) return;
    const initial = toForm(office);
    setSnapshot(initial);
    setForm(initial);
    setErrors({});
  }, [open, office]);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key as keyof FieldErrors]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  function validate(): FieldErrors {
    return {
      name: requiredText(form.name, "Name"),
    };
  }

  async function handleSave() {
    const v = validate();
    setErrors(v);
    if (Object.values(v).some((m) => !!m)) return;

    try {
      if (isEditMode && office) {
        await updateOffice.mutateAsync({
          id: office.id,
          companyId: office.companyId,
          patch: {
            name: form.name.trim(),
            address: form.address.trim() || undefined,
          },
          actorUserId: currentUser?.id ?? null,
        });
        toast.success("Office updated.");
      } else {
        await addOffice.mutateAsync({
          companyId,
          name: form.name.trim(),
          address: form.address.trim() || undefined,
          actorUserId: currentUser?.id ?? null,
        });
        toast.success("Office added.");
      }
      onOpenChange(false);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not save this office. Please try again.",
      }));
    }
  }

  function attemptClose(next: boolean) {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (isDirty(snapshot, form)) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    onOpenChange(false);
  }

  const isSaving = addOffice.isPending || updateOffice.isPending;

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditMode ? "Edit office" : "Add office"}
          </DialogTitle>
          <DialogDescription>
            {isEditMode
              ? "Update the office name or address. Notes for this office appear below."
              : "Add a new office for this company."}
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex-1 space-y-4 overflow-y-auto px-1">
          <div className="space-y-1.5">
            <Label htmlFor="company-office-name">
              Name
              <span className="text-destructive" aria-hidden>
                *
              </span>
            </Label>
            <Input
              id="company-office-name"
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              aria-invalid={!!errors.name}
              autoFocus
              placeholder="e.g. Apex HQ"
            />
            <FieldError message={errors.name} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="company-office-address">Address</Label>
            <Textarea
              id="company-office-address"
              value={form.address}
              onChange={(e) => setField("address", e.target.value)}
              rows={3}
              placeholder="123 Main St&#10;Seattle, WA 98101"
            />
            <p className="text-xs text-muted-foreground">
              Optional. Multi-line is fine.
            </p>
          </div>

          {errors.submit ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {errors.submit}
            </div>
          ) : null}

          {/* Embedded notes log + composer — Edit mode only. The notes
              log mutates independently of the form save, so adding a
              note doesn't dirty the form. */}
          {isEditMode && office ? (
            <>
              <Separator />
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Office notes</h3>
                <p className="text-xs text-muted-foreground">
                  A running log for this office. Past notes cannot be
                  edited.
                </p>
                <CompanyOfficeNotesLog companyOfficeId={office.id} />
              </div>
            </>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => attemptClose(false)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
