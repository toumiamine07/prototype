// app/(app)/onboarding/office/page.tsx
//
// Wizard Step 4 — Add office (Phase 4d). PRD §4.2 step 5 + Slice 1 locked
// decision #3:
//   - Minimal only: name + address.
//   - Office type silently defaults to "Main Office" (not shown in UI).
//   - No picklist management, no archive, no status flip — all deferred to
//     Slice 2.
//   - "Add office locations" is plural in the PRD step copy, so Slice 1
//     allows adding multiple offices. The full multi-office UX (types,
//     archive, edit) lives in Slice 2.
//
// Behavior
//   - Zero offices on entry: render the add form directly.
//   - One or more offices on entry: render a summary card per office +
//     "Add another" button to open the form, + per-row "Edit" affordance.
//   - Next is blocked until at least one office exists (PRD §4.5 bullet 5,
//     AC-12).
//   - Edit pre-fills the form, submits via useUpdateOffice
//     (`// AUDIT: kind=office.updated` marker on the handler).
//   - Add submits via useAddOffice (`// AUDIT: kind=office.created` marker;
//     officeStore auto-sets type to "Main Office" when omitted).

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  useAddOffice,
  useOffices,
  useUpdateOffice,
} from "@/lib/hooks/useOffices";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { WizardShell } from "@/components/app/wizard/WizardShell";
import { getStepBySlug } from "@/app/(app)/onboarding/_lib/steps";
import { useWizardNav } from "@/app/(app)/onboarding/_lib/useWizardNav";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import { requiredText } from "@/app/(app)/onboarding/_lib/validators";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Office } from "@/lib/api/types";

const STEP = getStepBySlug("office")!;

interface OfficeFormState {
  name: string;
  address: string;
}

interface OfficeFormErrors {
  name?: string | null;
  address?: string | null;
  submit?: string | null;
}

type FormMode =
  | { kind: "closed" }
  | { kind: "add" }
  | { kind: "edit"; officeId: string };

const EMPTY_FORM: OfficeFormState = { name: "", address: "" };

export default function OfficeStepPage() {
  const orgQuery = useOrganization();
  const officesQuery = useOffices();
  const addOffice = useAddOffice();
  const updateOffice = useUpdateOffice();
  const nav = useWizardNav(STEP);

  const offices = officesQuery.data ?? [];
  const hasOffices = offices.length > 0;

  // Form is open by default when there are no offices yet; otherwise
  // closed (summary mode).
  const [mode, setMode] = useState<FormMode>(
    hasOffices ? { kind: "closed" } : { kind: "add" },
  );
  const [form, setForm] = useState<OfficeFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<OfficeFormErrors>({});
  const [globalError, setGlobalError] = useState<string | null>(null);

  // If the offices list resolves from pending → with rows, switch out of
  // the default "add" form into summary mode (unless the user already
  // started typing).
  useEffect(() => {
    if (officesQuery.isPending) return;
    if (hasOffices && mode.kind === "add" && !form.name && !form.address) {
      setMode({ kind: "closed" });
    }
    if (!hasOffices && mode.kind === "closed") {
      setMode({ kind: "add" });
    }
    // We deliberately exclude `form` from deps — we only want this to react
    // to the initial resolution, not to the user typing in the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [officesQuery.isPending, hasOffices]);

  function setField<K extends keyof OfficeFormState>(
    key: K,
    value: OfficeFormState[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key as keyof OfficeFormErrors]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  function validate(): OfficeFormErrors {
    return {
      name: requiredText(form.name, "Office name"),
      address: requiredText(form.address, "Office address"),
    };
  }

  function openAdd() {
    setForm(EMPTY_FORM);
    setErrors({});
    setMode({ kind: "add" });
  }

  function openEdit(office: Office) {
    setForm({ name: office.name, address: office.address });
    setErrors({});
    setMode({ kind: "edit", officeId: office.id });
  }

  function cancelForm() {
    setForm(EMPTY_FORM);
    setErrors({});
    setMode(hasOffices ? { kind: "closed" } : { kind: "add" });
  }

  async function handleSaveForm() {
    setGlobalError(null);
    const v = validate();
    setErrors(v);
    if (Object.values(v).some((m) => !!m)) return;

    const orgId = orgQuery.data?.id;
    if (!orgId) {
      setErrors((prev) => ({
        ...prev,
        submit: "Organization not loaded yet. Try again in a moment.",
      }));
      return;
    }

    try {
      if (mode.kind === "edit") {
        await updateOffice.mutateAsync({
          id: mode.officeId,
          patch: {
            name: form.name.trim(),
            address: form.address.trim(),
          },
        });
      } else if (mode.kind === "add") {
        await addOffice.mutateAsync({
          organizationId: orgId,
          name: form.name.trim(),
          address: form.address.trim(),
          // type omitted → store auto-defaults to "Main Office" per
          // Slice 1 locked decision #3.
        });
      }
      setForm(EMPTY_FORM);
      setErrors({});
      setMode({ kind: "closed" });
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

  async function handleNext() {
    setGlobalError(null);
    // If a form is open and dirty, ask the user to save or discard first
    // rather than silently losing input.
    if (mode.kind !== "closed" && (form.name.trim() || form.address.trim())) {
      setGlobalError(
        "You have unsaved office details. Save this office or cancel before continuing.",
      );
      return;
    }
    if (!hasOffices) {
      setGlobalError("Add at least one office before continuing.");
      return;
    }
    try {
      await nav.next();
    } catch (err) {
      setGlobalError(
        err instanceof Error
          ? err.message
          : "Could not advance the wizard. Please try again.",
      );
    }
  }

  const isFormSaving = addOffice.isPending || updateOffice.isPending;
  const isAdvancing = nav.isPending;
  const nextDisabled = isFormSaving || isAdvancing || officesQuery.isPending;

  // Inline note describing why Next is blocked when no offices exist.
  // (Distinct from `globalError` which is set on click.)
  const nextBlockedReason = useMemo(() => {
    if (!hasOffices && mode.kind === "closed") {
      return "Add an office to continue.";
    }
    return null;
  }, [hasOffices, mode.kind]);

  return (
    <WizardShell
      current={STEP}
      onBack={nav.back}
      onNext={handleNext}
      nextDisabled={nextDisabled}
    >
      {officesQuery.isPending ? (
        <p className="text-sm text-muted-foreground">Loading offices...</p>
      ) : (
        <div className="space-y-6">
          {hasOffices ? (
            <OfficeSummaryList
              offices={offices}
              onEdit={openEdit}
              editingOfficeId={
                mode.kind === "edit" ? mode.officeId : undefined
              }
            />
          ) : null}

          {mode.kind === "closed" ? (
            <div className="flex items-center justify-between rounded-lg border border-dashed bg-muted/20 p-4">
              <p className="text-sm text-muted-foreground">
                Need more than one location? You can add additional offices
                here too.
              </p>
              <Button type="button" variant="outline" onClick={openAdd}>
                Add another office
              </Button>
            </div>
          ) : (
            <OfficeFormCard
              mode={mode}
              form={form}
              errors={errors}
              isSaving={isFormSaving}
              onChangeField={setField}
              onSave={handleSaveForm}
              onCancel={cancelForm}
              hideCancel={!hasOffices && mode.kind === "add"}
            />
          )}

          {nextBlockedReason ? (
            <p className="text-xs text-muted-foreground">
              {nextBlockedReason}
            </p>
          ) : null}

          {globalError ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {globalError}
            </div>
          ) : null}
        </div>
      )}
    </WizardShell>
  );
}

// ---------- summary list -------------------------------------------------

function OfficeSummaryList({
  offices,
  onEdit,
  editingOfficeId,
}: {
  offices: Office[];
  onEdit: (office: Office) => void;
  editingOfficeId?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Office locations</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {offices.map((o) => {
          const isEditing = o.id === editingOfficeId;
          return (
            <div
              key={o.id}
              className="flex items-start justify-between gap-3 rounded-lg border bg-card p-3"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-medium">{o.name}</p>
                <p className="whitespace-pre-line text-xs text-muted-foreground">
                  {o.address}
                </p>
                <p className="pt-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                  {o.typeName}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onEdit(o)}
                disabled={isEditing}
              >
                {isEditing ? "Editing" : "Edit"}
              </Button>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

// ---------- form card ----------------------------------------------------

function OfficeFormCard({
  mode,
  form,
  errors,
  isSaving,
  onChangeField,
  onSave,
  onCancel,
  hideCancel,
}: {
  mode: FormMode;
  form: OfficeFormState;
  errors: OfficeFormErrors;
  isSaving: boolean;
  onChangeField: <K extends keyof OfficeFormState>(
    key: K,
    value: OfficeFormState[K],
  ) => void;
  onSave: () => void;
  onCancel: () => void;
  hideCancel?: boolean;
}) {
  const isEdit = mode.kind === "edit";
  return (
    <Card>
      <CardHeader>
        <CardTitle>{isEdit ? "Edit office" : "Add an office"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="office-name">
            Office name
            <span className="text-destructive" aria-hidden>
              *
            </span>
          </Label>
          <Input
            id="office-name"
            value={form.name}
            onChange={(e) => onChangeField("name", e.target.value)}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "office-name-error" : undefined}
            placeholder="e.g. Headquarters, Main Office, Austin Office"
          />
          <FieldError id="office-name-error" message={errors.name} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="office-address">
            Office address
            <span className="text-destructive" aria-hidden>
              *
            </span>
          </Label>
          <Textarea
            id="office-address"
            value={form.address}
            onChange={(e) => onChangeField("address", e.target.value)}
            rows={3}
            aria-invalid={!!errors.address}
            aria-describedby={
              errors.address ? "office-address-error" : undefined
            }
            placeholder="Street, city, state, ZIP"
          />
          <FieldError id="office-address-error" message={errors.address} />
        </div>

        {errors.submit ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {errors.submit}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {hideCancel ? null : (
            <Button
              type="button"
              variant="ghost"
              onClick={onCancel}
              disabled={isSaving}
            >
              Cancel
            </Button>
          )}
          <Button type="button" onClick={onSave} disabled={isSaving}>
            {isSaving
              ? "Saving..."
              : isEdit
                ? "Save changes"
                : "Save office"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
