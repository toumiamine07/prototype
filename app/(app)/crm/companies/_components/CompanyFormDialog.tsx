// app/(app)/crm/companies/_components/CompanyFormDialog.tsx
//
// Slice 7 / Phase 7 — Add Company dialog (M3).
//
// ADD-ONLY mode. Edit happens on the `/crm/companies/[id]` detail page
// via the Edit mode toggle (Slice 3 / Phase 4 contact pattern).
//
// Form fields per PRD §5.4:
//   - Name              required, unique case-insensitive
//   - Company types     required, MULTI-SELECT (checkbox list of 10 seeds)
//   - Main address      optional, multi-line textarea
//   - Main phone        optional, loose phone-format validated
//   - Main email        optional, email-format validated
//   - Website           optional, loose URL validated
//
// On Save:
//   1. useAddCompany mutation.
//   2. Toast "Company added."
//   3. Close dialog.
//   4. router.push(`/crm/companies/${newId}`).
//
// Cancel / ESC / backdrop close:
//   - If dirty → window.confirm("Discard changes?")
//   - If clean → close silently.
//
// Mirrors the ContactFormDialog shape (Phase 4) for consistency.

"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
import {
  emailField,
  phoneField,
  requiredText,
  urlField,
} from "@/app/(app)/onboarding/_lib/validators";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import { useAddCompany, useCompanies } from "@/lib/hooks/useCompanies";
import { useCompanyTypes } from "@/lib/hooks/useCompanyTypes";
import { useSession } from "@/components/app/session/SessionProvider";

interface CompanyFormDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  organizationId: string;
}

interface FormState {
  name: string;
  companyTypeIds: string[];
  mainAddress: string;
  mainPhone: string;
  mainEmail: string;
  website: string;
}

interface FieldErrors {
  name?: string | null;
  companyTypeIds?: string | null;
  mainPhone?: string | null;
  mainEmail?: string | null;
  website?: string | null;
  submit?: string | null;
}

const EMPTY_FORM: FormState = {
  name: "",
  companyTypeIds: [],
  mainAddress: "",
  mainPhone: "",
  mainEmail: "",
  website: "",
};

export function CompanyFormDialog({
  open,
  onOpenChange,
  organizationId,
}: CompanyFormDialogProps) {
  const router = useRouter();
  const { currentUser } = useSession();

  const companyTypesQuery = useCompanyTypes({ includeArchived: false });
  // Used for unique-name validation (across active + archived).
  const allCompaniesQuery = useCompanies({ includeArchived: true });
  const addCompany = useAddCompany();

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dirty, setDirty] = useState(false);

  const activeCompanyTypes = useMemo(() => {
    return (companyTypesQuery.data ?? [])
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [companyTypesQuery.data]);

  // Reset on open.
  useEffect(() => {
    if (!open) return;
    setForm(EMPTY_FORM);
    setErrors({});
    setDirty(false);
  }, [open]);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (errors[key as keyof FieldErrors]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  function toggleCompanyType(typeId: string, next: boolean) {
    setForm((prev) => {
      const set = new Set(prev.companyTypeIds);
      if (next) set.add(typeId);
      else set.delete(typeId);
      return { ...prev, companyTypeIds: Array.from(set) };
    });
    setDirty(true);
    if (errors.companyTypeIds) {
      setErrors((prev) => ({ ...prev, companyTypeIds: null }));
    }
  }

  function validate(): FieldErrors {
    const trimmedName = form.name.trim();
    let nameError: string | null = requiredText(form.name, "Name");
    if (!nameError) {
      const needle = trimmedName.toLowerCase();
      const duplicate = (allCompaniesQuery.data ?? []).some(
        (c) => c.name.toLowerCase() === needle,
      );
      if (duplicate) {
        nameError = "A company with this name already exists.";
      }
    }
    return {
      name: nameError,
      companyTypeIds:
        form.companyTypeIds.length === 0
          ? "Pick at least one company type."
          : null,
      mainPhone: phoneField(form.mainPhone, {
        required: false,
        label: "Main phone",
      }),
      mainEmail: emailField(form.mainEmail, {
        required: false,
        label: "Main email",
      }),
      website: urlField(form.website, {
        required: false,
        label: "Website",
      }),
    };
  }

  async function handleSave() {
    const v = validate();
    setErrors(v);
    if (Object.values(v).some((m) => !!m)) return;

    try {
      const created = await addCompany.mutateAsync({
        organizationId,
        name: form.name.trim(),
        companyTypeIds: form.companyTypeIds,
        mainAddress: form.mainAddress.trim() || undefined,
        mainPhone: form.mainPhone.trim() || undefined,
        mainEmail: form.mainEmail.trim() || undefined,
        website: form.website.trim() || undefined,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Company added.");
      setDirty(false);
      onOpenChange(false);
      router.push(`/crm/companies/${created.id}`);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not add the company. Please try again.",
      }));
    }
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

  const isSaving = addCompany.isPending;

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add company</DialogTitle>
          <DialogDescription>
            Create a new company record. You can add offices, email
            domains, and contacts after saving.
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex-1 space-y-4 overflow-y-auto px-1">
          <FieldRow label="Name" htmlFor="company-name" required>
            <Input
              id="company-name"
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              aria-invalid={!!errors.name}
              autoFocus
              placeholder="e.g. Apex Construction"
            />
            <FieldError message={errors.name} />
          </FieldRow>

          <FieldRow
            label="Company types"
            required
            hint="Pick one or more. A company can carry multiple types."
          >
            <div
              role="group"
              aria-label="Company types"
              className="max-h-48 space-y-1.5 overflow-y-auto rounded-md border bg-muted/20 px-3 py-2"
            >
              {companyTypesQuery.isPending ? (
                <p className="text-xs text-muted-foreground">
                  Loading types...
                </p>
              ) : activeCompanyTypes.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No active company types. Add one in Settings → Company
                  types.
                </p>
              ) : (
                activeCompanyTypes.map((t) => {
                  const checked = form.companyTypeIds.includes(t.id);
                  return (
                    <label
                      key={t.id}
                      className="flex cursor-pointer items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        className="size-4 rounded border-input accent-foreground"
                        checked={checked}
                        onChange={(e) =>
                          toggleCompanyType(t.id, e.target.checked)
                        }
                      />
                      <span className="text-foreground">{t.name}</span>
                    </label>
                  );
                })
              )}
            </div>
            <FieldError message={errors.companyTypeIds} />
          </FieldRow>

          <FieldRow
            label="Main address"
            htmlFor="company-main-address"
            hint="Optional. Multi-line is fine."
          >
            <Textarea
              id="company-main-address"
              value={form.mainAddress}
              onChange={(e) => setField("mainAddress", e.target.value)}
              rows={3}
              placeholder="123 Main St&#10;Suite 400&#10;Seattle, WA 98101"
            />
          </FieldRow>

          <div className="grid gap-4 sm:grid-cols-2">
            <FieldRow
              label="Main phone"
              htmlFor="company-main-phone"
              hint="Optional."
            >
              <Input
                id="company-main-phone"
                type="tel"
                value={form.mainPhone}
                onChange={(e) => setField("mainPhone", e.target.value)}
                aria-invalid={!!errors.mainPhone}
                placeholder="e.g. (555) 123-4567"
              />
              <FieldError message={errors.mainPhone} />
            </FieldRow>
            <FieldRow
              label="Main email"
              htmlFor="company-main-email"
              hint="Optional."
            >
              <Input
                id="company-main-email"
                type="email"
                value={form.mainEmail}
                onChange={(e) => setField("mainEmail", e.target.value)}
                aria-invalid={!!errors.mainEmail}
                placeholder="info@example.com"
              />
              <FieldError message={errors.mainEmail} />
            </FieldRow>
          </div>

          <FieldRow
            label="Website"
            htmlFor="company-website"
            hint="Optional."
          >
            <Input
              id="company-website"
              type="url"
              value={form.website}
              onChange={(e) => setField("website", e.target.value)}
              aria-invalid={!!errors.website}
              placeholder="https://example.com"
            />
            <FieldError message={errors.website} />
          </FieldRow>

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
          <Button type="button" onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Helpers --------------------------------------------------------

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
