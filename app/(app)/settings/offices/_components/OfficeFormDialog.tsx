// app/(app)/settings/offices/_components/OfficeFormDialog.tsx
//
// Slice 2 / Phase 3 — Office Add (M1) and Edit (M2) dialog. Single
// component, two modes. Drives:
//   - mode === "add": empty form, Save creates a new office.
//   - mode === "edit": pre-filled form for `office`, Save updates it.
//     Edit mode additionally exposes a Status section with an inline
//     Archive/Restore confirmation flow (no nested dialog — the action
//     button morphs to "Confirm? [Confirm] [Cancel]").
//
// Field set per PRD §5.1:
//   - Office name (required, single-line)
//   - Office type (required, Select from active types only — except in
//     Edit mode if the office's currently linked type is archived,
//     in which case that archived type is appended to the dropdown
//     with a "(Archived)" suffix so the user can see what's linked).
//   - Address (required, multi-line — mirrors Slice 1 org-info pattern)
//   - Phone (optional, validated via shared phoneField)
//   - Email (optional, validated via shared emailField)
//
// Dirty-form behavior: Cancel / Close / Escape / backdrop click while
// the form is dirty triggers a native `window.confirm("Discard changes?")`
// — matches the lightness used by Slice 1's `/debug` reset and avoids
// introducing shadcn `AlertDialog` just for this confirmation.
//
// Notes log: Phase 4 — `OfficeNotesLog` renders inside Edit mode only
// (below the Status section). Add mode does NOT show the notes log
// (notes need an existing officeId). Adding a note does NOT mark the
// form dirty — notes commit immediately, independent of the Save trip.
//
// AC coverage:
//   - AC-1 (Add office)
//   - AC-2 (Edit office)
//   - AC-3 (Archive office via inline confirm)
//   - AC-4 (Restore office via inline confirm)
//   - AC-10 (Archive ↔ Restore round trip; same data preserved)
//   - AC-13 (Notes log — Phase 4, in Edit mode only)
//   - AC-14 (Picklist excludes archived types from dropdowns)
//
// Decisions documented:
//   - Inline archive/restore confirm (no nested dialog) — cleaner UX
//     and lower DOM noise inside the existing modal.
//   - `window.confirm` for "Discard changes?" — matches Slice 1's
//     dev-reset / wizard-reset pattern. No shadcn AlertDialog.
//   - Archived offices remain editable. The PRD doesn't restrict
//     editing archived records and the data model treats archive as a
//     status flag, not a lock. Restoring is one of the two visible
//     status actions; editing other fields first then restoring is a
//     valid workflow.

"use client";

import { useEffect, useMemo, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  emailField,
  phoneField,
  requiredText,
} from "@/app/(app)/onboarding/_lib/validators";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import {
  useAddOffice,
  useArchiveOffice,
  useRestoreOffice,
  useUpdateOffice,
} from "@/lib/hooks/useOffices";
import { useOfficeTypes } from "@/lib/hooks/useOfficeTypes";
import { MAIN_OFFICE_TYPE_ID } from "@/lib/api/mock/fixtures/officeTypeFixtures";
import type { Office, OfficeType } from "@/lib/api/types";
// Slice 6 / Phase 6 — `useSession` threaded so the opportunistic
// `office.archived` audit emission inside `useArchiveOffice` attributes
// to the real actor (Jeff / Ahmed / whoever clicked Archive).
import { useSession } from "@/components/app/session/SessionProvider";
import { OfficeNotesLog } from "./OfficeNotesLog";

type Mode = "add" | "edit";

interface OfficeFormDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  mode: Mode;
  /** Required when mode === "edit". The office being edited. */
  office?: Office;
  /** Required when mode === "add" (we don't infer from session). */
  organizationId: string;
}

interface FormState {
  name: string;
  typeId: string;
  address: string;
  phone: string;
  email: string;
}

interface FieldErrors {
  name?: string | null;
  typeId?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  submit?: string | null;
}

const EMPTY_FORM: FormState = {
  name: "",
  typeId: "",
  address: "",
  phone: "",
  email: "",
};

export function OfficeFormDialog({
  open,
  onOpenChange,
  mode,
  office,
  organizationId,
}: OfficeFormDialogProps) {
  const activeTypesQuery = useOfficeTypes({ includeArchived: false });
  const allTypesQuery = useOfficeTypes({ includeArchived: true });

  const addOffice = useAddOffice();
  const updateOffice = useUpdateOffice();
  const archiveOffice = useArchiveOffice();
  const restoreOffice = useRestoreOffice();
  // Slice 6 / Phase 6 — actor for the opportunistic `office.archived`
  // audit emission. Resolved here (not threaded as a dialog prop) so the
  // dialog's public surface stays unchanged.
  const { currentUser } = useSession();

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dirty, setDirty] = useState(false);
  const [confirmingArchive, setConfirmingArchive] = useState<
    "archive" | "restore" | null
  >(null);

  // Hydrate the form whenever the dialog opens or the source office
  // changes. We re-hydrate on `open` (not only on mount) so reopening
  // the dialog after a Cancel reverts pending edits.
  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && office) {
      setForm({
        name: office.name,
        typeId: office.typeId,
        address: office.address,
        phone: office.phone ?? "",
        email: office.email ?? "",
      });
    } else {
      // Add mode: default the type to "Main Office" when active, else
      // first active type alphabetically, else empty (Save will block).
      const activeTypes = activeTypesQuery.data ?? [];
      const mainActive = activeTypes.find(
        (t) => t.id === MAIN_OFFICE_TYPE_ID,
      );
      const fallback = activeTypes
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))[0];
      const defaultTypeId = mainActive?.id ?? fallback?.id ?? "";
      setForm({ ...EMPTY_FORM, typeId: defaultTypeId });
    }
    setErrors({});
    setDirty(false);
    setConfirmingArchive(null);
  }, [open, mode, office, activeTypesQuery.data]);

  /** Dropdown options. In edit mode, if the currently linked type is
   *  archived, append it as a synthetic option with an "(Archived)"
   *  suffix so the user sees what they're linked to. New offices and
   *  re-edits cannot pick an archived type (matches AC-14). */
  const typeOptions = useMemo<
    Array<{ id: string; label: string; archived: boolean }>
  >(() => {
    const active = activeTypesQuery.data ?? [];
    const base = active.map((t) => ({
      id: t.id,
      label: t.name,
      archived: false,
    }));
    if (mode === "edit" && office) {
      const linkedIsActive = active.some((t) => t.id === office.typeId);
      if (!linkedIsActive) {
        const all = allTypesQuery.data ?? [];
        const linked = all.find((t) => t.id === office.typeId);
        if (linked) {
          base.push({
            id: linked.id,
            label: `${linked.name} (Archived)`,
            archived: true,
          });
        }
      }
    }
    return base;
  }, [
    activeTypesQuery.data,
    allTypesQuery.data,
    mode,
    office,
  ]);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (errors[key as keyof FieldErrors]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  function validate(): FieldErrors {
    return {
      name: requiredText(form.name, "Office name"),
      typeId: form.typeId ? null : "Office type is required.",
      address: requiredText(form.address, "Address"),
      phone: phoneField(form.phone, { required: false, label: "Phone" }),
      email: emailField(form.email, { required: false, label: "Email" }),
    };
  }

  async function handleSave() {
    const v = validate();
    setErrors(v);
    if (Object.values(v).some((m) => !!m)) return;

    try {
      if (mode === "add") {
        await addOffice.mutateAsync({
          organizationId,
          name: form.name.trim(),
          typeId: form.typeId,
          address: form.address.trim(),
          phone: form.phone.trim() || undefined,
          email: form.email.trim() || undefined,
        });
      } else if (office) {
        await updateOffice.mutateAsync({
          id: office.id,
          patch: {
            name: form.name.trim(),
            typeId: form.typeId,
            address: form.address.trim(),
            phone: form.phone.trim() || undefined,
            email: form.email.trim() || undefined,
          },
        });
      }
      toast.success("Office saved.");
      setDirty(false);
      onOpenChange(false);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not save the office. Please try again.",
      }));
    }
  }

  async function handleConfirmArchive() {
    if (!office) return;
    try {
      if (confirmingArchive === "archive") {
        await archiveOffice.mutateAsync({
          id: office.id,
          actorUserId: currentUser?.id ?? null,
        });
        toast.success("Office archived.");
      } else if (confirmingArchive === "restore") {
        await restoreOffice.mutateAsync(office.id);
        toast.success("Office restored.");
      }
      setConfirmingArchive(null);
      setDirty(false);
      onOpenChange(false);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not change the office's status. Please try again.",
      }));
      setConfirmingArchive(null);
    }
  }

  /** Wraps onOpenChange to guard the close path with a Discard prompt. */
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

  const isSaving = addOffice.isPending || updateOffice.isPending;
  const isArchiving = archiveOffice.isPending || restoreOffice.isPending;
  const isArchived = office?.status === "archived";

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent
        // Wider than the default sm:max-w-sm because the form has
        // multiple fields + a multi-line address textarea.
        // max-h + flex-col + inner overflow keeps the dialog inside
        // the viewport once the Phase-4 notes log starts to grow.
        className="flex max-h-[85vh] flex-col sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>
            {mode === "add" ? "Add office" : "Edit office"}
          </DialogTitle>
          <DialogDescription>
            {mode === "add"
              ? "Create a new office location for your organization."
              : "Update office details. You can also archive or restore it below."}
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex-1 space-y-4 overflow-y-auto px-1">
          {/* Office name */}
          <FieldRow
            label="Office name"
            htmlFor="office-name"
            required
          >
            <Input
              id="office-name"
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              aria-invalid={!!errors.name}
              placeholder="e.g. Headquarters, Houston Office"
              autoFocus={mode === "add"}
            />
            <FieldError message={errors.name} />
          </FieldRow>

          {/* Office type */}
          <FieldRow label="Office type" htmlFor="office-type" required>
            <Select
              value={form.typeId ?? ""}
              onValueChange={(v) => setField("typeId", (v as string) ?? "")}
              disabled={
                activeTypesQuery.isPending || typeOptions.length === 0
              }
            >
              <SelectTrigger id="office-type" className="w-full">
                <SelectValue placeholder="Choose a type" />
              </SelectTrigger>
              <SelectContent>
                {typeOptions.map((opt) => (
                  <SelectItem key={opt.id} value={opt.id}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={errors.typeId} />
          </FieldRow>

          {/* Address */}
          <FieldRow label="Address" htmlFor="office-address" required>
            <Textarea
              id="office-address"
              value={form.address}
              onChange={(e) => setField("address", e.target.value)}
              rows={3}
              aria-invalid={!!errors.address}
              placeholder="Street, city, state, ZIP"
            />
            <FieldError message={errors.address} />
          </FieldRow>

          {/* Phone + email side-by-side on wider viewports */}
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldRow label="Phone" htmlFor="office-phone" hint="Optional.">
              <Input
                id="office-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setField("phone", e.target.value)}
                aria-invalid={!!errors.phone}
                placeholder="e.g. (555) 123-4567"
              />
              <FieldError message={errors.phone} />
            </FieldRow>
            <FieldRow label="Email" htmlFor="office-email" hint="Optional.">
              <Input
                id="office-email"
                type="email"
                value={form.email}
                onChange={(e) => setField("email", e.target.value)}
                aria-invalid={!!errors.email}
                placeholder="office@example.com"
              />
              <FieldError message={errors.email} />
            </FieldRow>
          </div>

          {/* Status / archive / restore — Edit mode only */}
          {mode === "edit" && office ? (
            <StatusSection
              isArchived={isArchived}
              confirming={confirmingArchive}
              isBusy={isArchiving}
              onRequestArchive={() => setConfirmingArchive("archive")}
              onRequestRestore={() => setConfirmingArchive("restore")}
              onCancelConfirm={() => setConfirmingArchive(null)}
              onConfirm={handleConfirmArchive}
            />
          ) : null}

          {/* Notes log — Edit mode only. Append-only memory log per
              PRD §5.2 / locked decision #4. Notes do NOT count toward
              the form's dirty state (they commit immediately, separate
              from the Save trip). */}
          {mode === "edit" && office ? (
            <OfficeNotesLog officeId={office.id} />
          ) : null}

          {errors.submit ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {errors.submit}
            </div>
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
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isArchiving}
          >
            {isSaving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Helpers ---------------------------------------------------------

function FieldRow({
  label,
  htmlFor,
  required,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>
        {label}
        {required ? (
          <span className="text-destructive" aria-hidden>
            *
          </span>
        ) : null}
      </Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function StatusSection({
  isArchived,
  confirming,
  isBusy,
  onRequestArchive,
  onRequestRestore,
  onCancelConfirm,
  onConfirm,
}: {
  isArchived: boolean;
  confirming: "archive" | "restore" | null;
  isBusy: boolean;
  onRequestArchive: () => void;
  onRequestRestore: () => void;
  onCancelConfirm: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 px-3 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Status
          </p>
          <div>
            {isArchived ? (
              <Badge variant="outline" className="text-[10px] uppercase">
                Archived
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-[10px] uppercase">
                Active
              </Badge>
            )}
          </div>
        </div>
        {confirming ? (
          <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
            <span className="text-xs text-muted-foreground">
              {confirming === "archive"
                ? "Confirm archive?"
                : "Confirm restore?"}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={onCancelConfirm}
                disabled={isBusy}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={onConfirm}
                disabled={isBusy}
              >
                {isBusy ? "Working..." : "Confirm"}
              </Button>
            </div>
          </div>
        ) : isArchived ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onRequestRestore}
            disabled={isBusy}
          >
            Restore office
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onRequestArchive}
            disabled={isBusy}
          >
            Archive office
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {isArchived
          ? "Archived offices are hidden from active views and dropdowns. Restore brings them back."
          : "Archive hides this office from active views and dropdowns. Staff currently assigned stay assigned. You can restore it anytime."}
      </p>
    </div>
  );
}

// Re-export the OfficeType type for callers that may want to type-check
// a row payload they pass in. Currently unused externally; kept here as a
// hook for Phase 4.
export type { OfficeType };
