// app/(app)/onboarding/organization/page.tsx
//
// Wizard Step 2 — Organization Info (Phase 4b). PRD §4.3 field set:
//   - name (required)
//   - legal name (optional)
//   - main address (required; single multi-line field for Slice 1)
//   - main phone (optional; loose format)
//   - main email (optional; valid email if filled)
//   - website (optional; valid URL if filled)
//   - default timezone (required; curated shortlist — see _lib/orgOptions.ts)
//   - default country/state (optional; country is a shortlist, state is free text)
//   - default units (required; Imperial default — radio)
//   - default currency (required; curated shortlist — USD default)
//
// Form pattern: controlled inputs + manual validation. Pre-fills from the
// current Organization record so going Back to S1 and forward again
// preserves entered values.
//
// Submit (Next): writes via useUpsertOrganization (mock handler carries the
// `// AUDIT: kind=org.updated` marker from Phase 1) and advances via
// useWizardNav.next().

"use client";

import { useEffect, useMemo, useState } from "react";
import { useOrganization, useUpsertOrganization } from "@/lib/hooks/useOrganization";
import { WizardShell } from "@/components/app/wizard/WizardShell";
import { getStepBySlug } from "@/app/(app)/onboarding/_lib/steps";
import { useWizardNav } from "@/app/(app)/onboarding/_lib/useWizardNav";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import {
  emailField,
  phoneField,
  requiredText,
  urlField,
} from "@/app/(app)/onboarding/_lib/validators";
import {
  COUNTRY_OPTIONS,
  CURRENCY_OPTIONS,
  DEFAULT_COUNTRY,
  DEFAULT_CURRENCY,
  DEFAULT_TIMEZONE,
  TIMEZONE_OPTIONS,
} from "@/app/(app)/onboarding/_lib/orgOptions";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { DefaultUnits } from "@/lib/api/types";

interface OrgFormState {
  name: string;
  legalName: string;
  mainAddress: string;
  mainPhone: string;
  mainEmail: string;
  website: string;
  defaultTimezone: string;
  defaultCountry: string;
  defaultState: string;
  defaultUnits: DefaultUnits;
  defaultCurrency: string;
}

interface OrgErrors {
  name?: string | null;
  mainAddress?: string | null;
  mainPhone?: string | null;
  mainEmail?: string | null;
  website?: string | null;
  defaultTimezone?: string | null;
  defaultCurrency?: string | null;
  submit?: string | null;
}

const STEP = getStepBySlug("organization")!;

const EMPTY_FORM: OrgFormState = {
  name: "",
  legalName: "",
  mainAddress: "",
  mainPhone: "",
  mainEmail: "",
  website: "",
  defaultTimezone: "",
  defaultCountry: DEFAULT_COUNTRY,
  defaultState: "",
  defaultUnits: "imperial",
  defaultCurrency: DEFAULT_CURRENCY,
};

export default function OrganizationStepPage() {
  const orgQuery = useOrganization();
  const upsert = useUpsertOrganization();
  const nav = useWizardNav(STEP);

  const [form, setForm] = useState<OrgFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<OrgErrors>({});
  const [hydrated, setHydrated] = useState(false);

  // Hydrate once from the live org record. Fields the user hasn't filled
  // yet stay at the EMPTY_FORM defaults (timezone empty, units imperial,
  // currency USD, country US).
  useEffect(() => {
    if (hydrated) return;
    if (!orgQuery.data) return;
    const o = orgQuery.data;
    setForm({
      name: o.name ?? "",
      legalName: o.legalName ?? "",
      mainAddress: o.mainAddress ?? "",
      mainPhone: o.mainPhone ?? "",
      mainEmail: o.mainEmail ?? "",
      website: o.website ?? "",
      defaultTimezone: o.defaultTimezone ?? "",
      defaultCountry: o.defaultCountry ?? DEFAULT_COUNTRY,
      defaultState: o.defaultState ?? "",
      defaultUnits: o.defaultUnits ?? "imperial",
      defaultCurrency: o.defaultCurrency ?? DEFAULT_CURRENCY,
    });
    setHydrated(true);
  }, [orgQuery.data, hydrated]);

  function setField<K extends keyof OrgFormState>(
    key: K,
    value: OrgFormState[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key as keyof OrgErrors]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  function validate(): OrgErrors {
    return {
      name: requiredText(form.name, "Organization name"),
      mainAddress: requiredText(form.mainAddress, "Main address"),
      mainPhone: phoneField(form.mainPhone, {
        required: false,
        label: "Main phone",
      }),
      mainEmail: emailField(form.mainEmail, {
        required: false,
        label: "Main email",
      }),
      website: urlField(form.website, { required: false, label: "Website" }),
      defaultTimezone: form.defaultTimezone
        ? null
        : "Default timezone is required.",
      defaultCurrency: form.defaultCurrency
        ? null
        : "Default currency is required.",
    };
  }

  async function handleNext() {
    const v = validate();
    setErrors(v);
    if (Object.values(v).some((m) => !!m)) return;

    try {
      await upsert.mutateAsync({
        name: form.name.trim(),
        legalName: form.legalName.trim() || undefined,
        mainAddress: form.mainAddress.trim(),
        mainPhone: form.mainPhone.trim() || undefined,
        mainEmail: form.mainEmail.trim() || undefined,
        website: form.website.trim() || undefined,
        defaultTimezone: form.defaultTimezone,
        defaultCountry: form.defaultCountry || undefined,
        defaultState: form.defaultState.trim() || undefined,
        defaultUnits: form.defaultUnits,
        defaultCurrency: form.defaultCurrency,
      });
      await nav.next();
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not save organization details. Please try again.",
      }));
    }
  }

  const isSaving = upsert.isPending || nav.isPending;

  const timezoneHint = useMemo(() => {
    if (form.defaultTimezone) return undefined;
    return `Suggested default: ${DEFAULT_TIMEZONE}.`;
  }, [form.defaultTimezone]);

  return (
    <WizardShell
      current={STEP}
      onBack={nav.back}
      onNext={handleNext}
      nextDisabled={isSaving || orgQuery.isPending}
    >
      {orgQuery.isPending ? (
        <p className="text-sm text-muted-foreground">
          Loading organization details...
        </p>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Identity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <Field label="Organization name" htmlFor="org-name" required>
                <Input
                  id="org-name"
                  value={form.name}
                  onChange={(e) => setField("name", e.target.value)}
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "org-name-error" : undefined}
                  placeholder="e.g. Red Cedar"
                />
                <FieldError id="org-name-error" message={errors.name} />
              </Field>

              <Field
                label="Legal name"
                htmlFor="org-legal"
                hint="Optional. The registered business name if different from above."
              >
                <Input
                  id="org-legal"
                  value={form.legalName}
                  onChange={(e) => setField("legalName", e.target.value)}
                />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <Field label="Main address" htmlFor="org-address" required>
                <Textarea
                  id="org-address"
                  value={form.mainAddress}
                  onChange={(e) => setField("mainAddress", e.target.value)}
                  rows={3}
                  aria-invalid={!!errors.mainAddress}
                  aria-describedby={
                    errors.mainAddress ? "org-address-error" : undefined
                  }
                  placeholder="Street, city, state, ZIP"
                />
                <FieldError
                  id="org-address-error"
                  message={errors.mainAddress}
                />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Main phone"
                  htmlFor="org-phone"
                  hint="Optional."
                >
                  <Input
                    id="org-phone"
                    type="tel"
                    value={form.mainPhone}
                    onChange={(e) => setField("mainPhone", e.target.value)}
                    aria-invalid={!!errors.mainPhone}
                    aria-describedby={
                      errors.mainPhone ? "org-phone-error" : undefined
                    }
                    placeholder="e.g. (555) 123-4567"
                  />
                  <FieldError
                    id="org-phone-error"
                    message={errors.mainPhone}
                  />
                </Field>

                <Field label="Main email" htmlFor="org-email" hint="Optional.">
                  <Input
                    id="org-email"
                    type="email"
                    value={form.mainEmail}
                    onChange={(e) => setField("mainEmail", e.target.value)}
                    aria-invalid={!!errors.mainEmail}
                    aria-describedby={
                      errors.mainEmail ? "org-email-error" : undefined
                    }
                    placeholder="hello@example.com"
                  />
                  <FieldError
                    id="org-email-error"
                    message={errors.mainEmail}
                  />
                </Field>
              </div>

              <Field
                label="Website"
                htmlFor="org-website"
                hint="Optional. Include https:// or we'll assume it."
              >
                <Input
                  id="org-website"
                  type="url"
                  value={form.website}
                  onChange={(e) => setField("website", e.target.value)}
                  aria-invalid={!!errors.website}
                  aria-describedby={
                    errors.website ? "org-website-error" : undefined
                  }
                  placeholder="https://redcedar.example"
                />
                <FieldError id="org-website-error" message={errors.website} />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Defaults</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <Field
                label="Default timezone"
                htmlFor="org-tz-trigger"
                required
                hint={timezoneHint}
              >
                <Select
                  value={form.defaultTimezone ?? ""}
                  onValueChange={(v) =>
                    setField("defaultTimezone", (v as string) ?? "")
                  }
                >
                  <SelectTrigger id="org-tz-trigger" className="w-full">
                    <SelectValue placeholder="Choose a timezone" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIMEZONE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError message={errors.defaultTimezone} />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Default country"
                  htmlFor="org-country-trigger"
                  hint="Optional."
                >
                  <Select
                    value={form.defaultCountry ?? ""}
                    onValueChange={(v) =>
                      setField("defaultCountry", (v as string) ?? "")
                    }
                  >
                    <SelectTrigger
                      id="org-country-trigger"
                      className="w-full"
                    >
                      <SelectValue placeholder="Choose a country" />
                    </SelectTrigger>
                    <SelectContent>
                      {COUNTRY_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field
                  label="Default state / region"
                  htmlFor="org-state"
                  hint="Optional. Free text."
                >
                  <Input
                    id="org-state"
                    value={form.defaultState}
                    onChange={(e) => setField("defaultState", e.target.value)}
                    placeholder="e.g. Texas"
                  />
                </Field>
              </div>

              <Field label="Default units" required>
                <RadioGroup
                  value={form.defaultUnits}
                  onValueChange={(v) =>
                    setField("defaultUnits", v as DefaultUnits)
                  }
                  className="grid-cols-2"
                >
                  <UnitOption
                    id="units-imperial"
                    value="imperial"
                    title="Imperial"
                    sub="ft, in, lb. Default for US construction."
                  />
                  <UnitOption
                    id="units-metric"
                    value="metric"
                    title="Metric"
                    sub="m, cm, kg."
                  />
                </RadioGroup>
              </Field>

              <Field
                label="Default currency"
                htmlFor="org-currency-trigger"
                required
              >
                <Select
                  value={form.defaultCurrency ?? ""}
                  onValueChange={(v) =>
                    setField("defaultCurrency", (v as string) ?? "")
                  }
                >
                  <SelectTrigger
                    id="org-currency-trigger"
                    className="w-full"
                  >
                    <SelectValue placeholder="Choose a currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCY_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError message={errors.defaultCurrency} />
              </Field>
            </CardContent>
          </Card>

          {errors.submit ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {errors.submit}
            </div>
          ) : null}
        </div>
      )}
    </WizardShell>
  );
}

function Field({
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

function UnitOption({
  id,
  value,
  title,
  sub,
}: {
  id: string;
  value: DefaultUnits;
  title: string;
  sub: string;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start gap-3 rounded-lg border border-input bg-card p-3 transition-colors hover:bg-accent/30 has-[[data-checked]]:border-primary has-[[data-checked]]:bg-primary/5"
    >
      <RadioGroupItem id={id} value={value} className="mt-0.5" />
      <span className="space-y-0.5">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{sub}</span>
      </span>
    </label>
  );
}
