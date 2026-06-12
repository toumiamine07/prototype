// app/(app)/rfqs/[id]/_components/CreateCompanyFromRfqDialog.tsx
//
// Slice 8 / Phase 4 — Create-new-company-from-RFQ dialog (M2 company).
//
// Mirrors Slice 7's CompanyFormDialog shape, plus:
//   - The sender's email domain is extracted from `rfq.senderEmail` and
//     surfaced in helper copy ("We'll automatically add 'newco.example.com'
//     as an email domain so future RFQs from this domain match to this
//     company.").
//   - Main email is pre-filled with `info@<domain>` as a suggestion.
//   - Website is pre-filled with `https://<domain>` as a suggestion.
//   - Name is left blank (no reliable heuristic to derive it from email).
//
// Atomic flow on Save:
//   1. useAddCompany() → fires `company.created` (Slice 7).
//   2. useAddCompanyDomain() with the extracted domain → fires
//      `company_domain.added` (Slice 7). Silently swallows
//      DuplicateDomainError in the rare case the domain already exists.
//   3. useMatchRfqSender() with the new company id → fires `rfq.matched`.
//   4. Toast "Company created and linked to RFQ."
//   5. Close dialog.
//
// PRD §6.12 marker-baseline-minimal: no `company.created_from_rfq` kind.
//
// Dirty-cancel via window.confirm.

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
import { useAddCompanyDomain } from "@/lib/hooks/useCompanyDomains";
import { useCompanyTypes } from "@/lib/hooks/useCompanyTypes";
import { useMatchRfqSender } from "@/lib/hooks/useRFQs";
import { useSession } from "@/components/app/session/SessionProvider";
import type { RFQ } from "@/lib/api/types";

interface CreateCompanyFromRfqDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  rfq: RFQ;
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

/** Extract the lowercased domain from an email address, or null. */
function extractDomain(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at === -1 || at === email.length - 1) return null;
  const host = email.slice(at + 1).trim().toLowerCase();
  return host.length > 0 ? host : null;
}

function buildInitialForm(rfq: RFQ): FormState {
  const domain = extractDomain(rfq.senderEmail);
  return {
    name: "",
    companyTypeIds: [],
    mainAddress: "",
    mainPhone: "",
    mainEmail: domain ? `info@${domain}` : "",
    website: domain ? `https://${domain}` : "",
  };
}

export function CreateCompanyFromRfqDialog({
  open,
  onOpenChange,
  rfq,
  organizationId,
}: CreateCompanyFromRfqDialogProps) {
  const { currentUser } = useSession();

  const companyTypesQ = useCompanyTypes({ includeArchived: false });
  const allCompaniesQ = useCompanies({ includeArchived: true });
  const addCompany = useAddCompany();
  const addCompanyDomain = useAddCompanyDomain();
  const matchMutation = useMatchRfqSender();

  const extractedDomain = useMemo(
    () => extractDomain(rfq.senderEmail),
    [rfq.senderEmail],
  );

  const [form, setForm] = useState<FormState>(() => buildInitialForm(rfq));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dirty, setDirty] = useState(false);

  const activeCompanyTypes = useMemo(() => {
    return (companyTypesQ.data ?? [])
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [companyTypesQ.data]);

  useEffect(() => {
    if (!open) return;
    setForm(buildInitialForm(rfq));
    setErrors({});
    setDirty(false);
  }, [open, rfq]);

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
      const duplicate = (allCompaniesQ.data ?? []).some(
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

      // Best-effort: add the sender's domain to the new company. Tolerate
      // duplicate-domain or invalid-domain errors — the company + match
      // succeed regardless.
      if (extractedDomain) {
        try {
          await addCompanyDomain.mutateAsync({
            companyId: created.id,
            domain: extractedDomain,
            actorUserId: currentUser?.id ?? null,
          });
        } catch {
          // Domain add failed (already exists elsewhere, invalid shape).
          // Continue — the company + match are the load-bearing writes.
        }
      }

      // Wire the match.
      await matchMutation.mutateAsync({
        rfqId: rfq.id,
        companyId: created.id,
        confidence: "exact",
        source: "create_from_rfq",
        actorUserId: currentUser?.id ?? null,
      });

      toast.success("Company created and linked to RFQ.");
      setDirty(false);
      onOpenChange(false);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not create the company. Please try again.",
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

  const isSaving =
    addCompany.isPending ||
    addCompanyDomain.isPending ||
    matchMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create new company from {rfq.subject}</DialogTitle>
          <DialogDescription>
            We&apos;ve pre-filled what we can from the RFQ sender. Add
            the company name and confirm the details before saving.
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex-1 space-y-4 overflow-y-auto px-1">
          {extractedDomain ? (
            <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              We&apos;ll automatically add{" "}
              <span className="font-medium text-foreground">
                {extractedDomain}
              </span>{" "}
              as an email domain so future RFQs from this domain match to
              this company.
            </div>
          ) : (
            <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs">
              No valid domain could be extracted from the RFQ sender. You
              can add an email domain after saving from the company detail
              page.
            </div>
          )}

          <FieldRow label="Name" htmlFor="rfq-company-name" required>
            <Input
              id="rfq-company-name"
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              aria-invalid={!!errors.name}
              autoFocus
              placeholder="e.g. Acme Construction"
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
              {companyTypesQ.isPending ? (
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
            htmlFor="rfq-company-main-address"
            hint="Optional. Multi-line is fine."
          >
            <Textarea
              id="rfq-company-main-address"
              value={form.mainAddress}
              onChange={(e) => setField("mainAddress", e.target.value)}
              rows={3}
              placeholder="123 Main St&#10;Suite 400&#10;Seattle, WA 98101"
            />
          </FieldRow>

          <div className="grid gap-4 sm:grid-cols-2">
            <FieldRow
              label="Main phone"
              htmlFor="rfq-company-main-phone"
              hint="Optional."
            >
              <Input
                id="rfq-company-main-phone"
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
              htmlFor="rfq-company-main-email"
              hint={
                extractedDomain
                  ? "Pre-filled from sender domain — edit as needed."
                  : "Optional."
              }
            >
              <Input
                id="rfq-company-main-email"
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
            htmlFor="rfq-company-website"
            hint={
              extractedDomain
                ? "Pre-filled from sender domain — edit as needed."
                : "Optional."
            }
          >
            <Input
              id="rfq-company-website"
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
