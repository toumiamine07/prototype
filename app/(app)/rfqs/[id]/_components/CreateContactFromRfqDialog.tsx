// app/(app)/rfqs/[id]/_components/CreateContactFromRfqDialog.tsx
//
// Slice 8 / Phase 4 — Create-new-contact-from-RFQ dialog (M2 contact).
//
// Mirrors Slice 7's ContactFormDialog shape but with RFQ-pre-fill:
//   - First + Last name: parsed from `rfq.senderName` (split on first
//     space). Blank if no senderName.
//   - Email: `rfq.senderEmail` (pre-filled, editable for typo cleanup).
//   - Current company: pre-selected if RFQ already has
//     `matchedSenderCompanyId` (likely-match domain hit).
//   - Contact types: empty; admin must pick at least one (default
//     intent is "Client Contact" but we don't auto-check — admin
//     confirms).
//
// Atomic flow on Save:
//   1. useAddContact() with form values  → fires `contact.created` (Slice 7).
//   2. useMatchRfqSender() with the new contact id + form.companyId
//      → fires `rfq.matched` (Slice 8).
//   3. Toast "Contact created and linked to RFQ."
//   4. Close dialog. Detail page re-renders via cache invalidation.
//
// PRD §6.12 marker-baseline-minimal: no `contact.created_from_rfq`
// kind. The Slice 7 `contact.created` event suffices; metadata could be
// extended with `createdFromRfqId` if disambiguation is later required.
//
// Dirty-cancel via window.confirm.

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
import { useAddContact } from "@/lib/hooks/useContacts";
import { useContactTypes } from "@/lib/hooks/useContactTypes";
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useCompanyOffices } from "@/lib/hooks/useCompanyOffices";
import { useMatchRfqSender } from "@/lib/hooks/useRFQs";
import { useSession } from "@/components/app/session/SessionProvider";
import { CONTACT_TYPE_STAFF_ID } from "@/lib/api/mock/fixtures/contactTypeFixtures";
import type { RFQ } from "@/lib/api/types";

interface CreateContactFromRfqDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  rfq: RFQ;
  organizationId: string;
}

interface FormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  contactTypeIds: string[];
  currentCompanyId: string; // "" = none
  currentCompanyOfficeId: string; // "" = none
  roleAtCompany: string;
}

interface FieldErrors {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  contactTypeIds?: string | null;
  submit?: string | null;
}

function parseSenderNameParts(senderName: string | undefined): {
  firstName: string;
  lastName: string;
} {
  const raw = (senderName ?? "").trim();
  if (!raw) return { firstName: "", lastName: "" };
  const idx = raw.indexOf(" ");
  if (idx === -1) return { firstName: raw, lastName: "" };
  return {
    firstName: raw.slice(0, idx).trim(),
    lastName: raw.slice(idx + 1).trim(),
  };
}

function buildInitialForm(rfq: RFQ): FormState {
  const { firstName, lastName } = parseSenderNameParts(rfq.senderName);
  return {
    firstName,
    lastName,
    email: rfq.senderEmail ?? "",
    phone: "",
    contactTypeIds: [],
    currentCompanyId: rfq.matchedSenderCompanyId ?? "",
    currentCompanyOfficeId: "",
    roleAtCompany: "",
  };
}

export function CreateContactFromRfqDialog({
  open,
  onOpenChange,
  rfq,
  organizationId,
}: CreateContactFromRfqDialogProps) {
  const { currentUser } = useSession();

  const contactTypesQ = useContactTypes({ includeArchived: false });
  const companiesQ = useCompanies({ includeArchived: false });
  const addContact = useAddContact();
  const matchMutation = useMatchRfqSender();

  const [form, setForm] = useState<FormState>(() => buildInitialForm(rfq));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dirty, setDirty] = useState(false);

  const activeCompanies = useMemo(() => {
    return (companiesQ.data ?? [])
      .filter((c) => c.status === "active")
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [companiesQ.data]);

  const officesQ = useCompanyOffices(form.currentCompanyId ?? "");
  const activeOffices = useMemo(() => {
    return (officesQ.data ?? [])
      .filter((o) => o.status === "active")
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [officesQ.data]);

  const activeContactTypes = useMemo(() => {
    return (contactTypesQ.data ?? [])
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [contactTypesQ.data]);

  // Reset form on (re)open with fresh pre-fill from the RFQ.
  useEffect(() => {
    if (!open) return;
    setForm(buildInitialForm(rfq));
    setErrors({});
    setDirty(false);
  }, [open, rfq]);

  // Clear office when company cleared.
  useEffect(() => {
    if (!form.currentCompanyId && form.currentCompanyOfficeId) {
      setForm((prev) => ({ ...prev, currentCompanyOfficeId: "" }));
    }
  }, [form.currentCompanyId, form.currentCompanyOfficeId]);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (errors[key as keyof FieldErrors]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  function toggleContactType(typeId: string, next: boolean) {
    setForm((prev) => {
      const set = new Set(prev.contactTypeIds);
      if (next) set.add(typeId);
      else set.delete(typeId);
      return { ...prev, contactTypeIds: Array.from(set) };
    });
    setDirty(true);
    if (errors.contactTypeIds) {
      setErrors((prev) => ({ ...prev, contactTypeIds: null }));
    }
  }

  const staffTypeSelected = form.contactTypeIds.includes(
    CONTACT_TYPE_STAFF_ID,
  );

  function validate(): FieldErrors {
    return {
      firstName: requiredText(form.firstName, "First name"),
      lastName: requiredText(form.lastName, "Last name"),
      email: emailField(form.email, { required: false, label: "Email" }),
      phone: phoneField(form.phone, { required: false, label: "Phone" }),
      contactTypeIds:
        form.contactTypeIds.length === 0
          ? "Pick at least one contact type."
          : staffTypeSelected
            ? "Staff contacts are added via the Staff Directory. Remove the Staff type to continue."
            : null,
    };
  }

  async function handleSave() {
    const v = validate();
    setErrors(v);
    if (Object.values(v).some((m) => !!m)) return;

    try {
      const created = await addContact.mutateAsync({
        organizationId,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
        contactTypeIds: form.contactTypeIds,
        currentCompany: form.currentCompanyId
          ? {
              companyId: form.currentCompanyId,
              companyOfficeId: form.currentCompanyOfficeId ?? "",
              roleAtCompany: form.roleAtCompany.trim() || undefined,
            }
          : undefined,
        actorUserId: currentUser?.id ?? null,
      });

      // Wire the match — new contact + (optional) company pre-fill.
      await matchMutation.mutateAsync({
        rfqId: rfq.id,
        contactId: created.id,
        // Only set companyId if user picked one; otherwise leave RFQ's
        // existing match company in place.
        companyId: form.currentCompanyId ?? "",
        confidence: "exact",
        source: "create_from_rfq",
        actorUserId: currentUser?.id ?? null,
      });

      toast.success("Contact created and linked to RFQ.");
      setDirty(false);
      onOpenChange(false);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not create the contact. Please try again.",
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

  const isSaving = addContact.isPending || matchMutation.isPending;
  const noActiveCompanies =
    !companiesQ.isPending && activeCompanies.length === 0;

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create new contact from {rfq.subject}</DialogTitle>
          <DialogDescription>
            We&apos;ve pre-filled this from the RFQ sender. Review and
            complete the fields before saving. The new contact will be
            linked to this RFQ automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex-1 space-y-4 overflow-y-auto px-1">
          {/* Name */}
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldRow
              label="First name"
              htmlFor="rfq-contact-first-name"
              required
            >
              <Input
                id="rfq-contact-first-name"
                value={form.firstName}
                onChange={(e) => setField("firstName", e.target.value)}
                aria-invalid={!!errors.firstName}
                autoFocus
                placeholder="e.g. Sarah"
              />
              <FieldError message={errors.firstName} />
            </FieldRow>
            <FieldRow
              label="Last name"
              htmlFor="rfq-contact-last-name"
              required
            >
              <Input
                id="rfq-contact-last-name"
                value={form.lastName}
                onChange={(e) => setField("lastName", e.target.value)}
                aria-invalid={!!errors.lastName}
                placeholder="e.g. Wilson"
              />
              <FieldError message={errors.lastName} />
            </FieldRow>
          </div>

          {/* Email + phone */}
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldRow
              label="Email"
              htmlFor="rfq-contact-email"
              hint="Pre-filled from the RFQ sender."
            >
              <Input
                id="rfq-contact-email"
                type="email"
                value={form.email}
                onChange={(e) => setField("email", e.target.value)}
                aria-invalid={!!errors.email}
                placeholder="name@example.com"
              />
              <FieldError message={errors.email} />
            </FieldRow>
            <FieldRow
              label="Phone"
              htmlFor="rfq-contact-phone"
              hint="Optional."
            >
              <Input
                id="rfq-contact-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setField("phone", e.target.value)}
                aria-invalid={!!errors.phone}
                placeholder="e.g. (555) 123-4567"
              />
              <FieldError message={errors.phone} />
            </FieldRow>
          </div>

          {/* Contact types */}
          <FieldRow
            label="Contact types"
            required
            hint="Pick one or more. A contact can carry multiple types."
          >
            <div
              role="group"
              aria-label="Contact types"
              className="max-h-48 space-y-1.5 overflow-y-auto rounded-md border bg-muted/20 px-3 py-2"
            >
              {contactTypesQ.isPending ? (
                <p className="text-xs text-muted-foreground">
                  Loading types...
                </p>
              ) : activeContactTypes.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No active contact types. Add one in Settings → Contact
                  types.
                </p>
              ) : (
                activeContactTypes.map((t) => {
                  const checked = form.contactTypeIds.includes(t.id);
                  const isStaff = t.id === CONTACT_TYPE_STAFF_ID;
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
                          toggleContactType(t.id, e.target.checked)
                        }
                      />
                      <span
                        className={
                          isStaff
                            ? "text-muted-foreground"
                            : "text-foreground"
                        }
                      >
                        {t.name}
                        {isStaff ? (
                          <span className="ml-1 text-xs italic">
                            (use Staff Directory)
                          </span>
                        ) : null}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
            <FieldError message={errors.contactTypeIds} />
            {staffTypeSelected ? (
              <div
                role="alert"
                className="mt-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs"
              >
                Staff contacts are managed via the{" "}
                <Link
                  href="/staff"
                  className="font-medium underline-offset-2 hover:underline"
                >
                  Staff Directory
                </Link>
                . Uncheck the Staff type to add a non-staff contact here.
              </div>
            ) : null}
          </FieldRow>

          {/* Current company */}
          <FieldRow
            label="Current company"
            htmlFor="rfq-contact-current-company"
            hint={
              rfq.matchedSenderCompanyId
                ? "Pre-filled from the RFQ's likely-match domain."
                : "Optional. Link this contact to a known company."
            }
          >
            <Select
              value={form.currentCompanyId ?? ""}
              onValueChange={(v) =>
                setField("currentCompanyId", (v as string) ?? "")
              }
              disabled={companiesQ.isPending || noActiveCompanies}
            >
              <SelectTrigger
                id="rfq-contact-current-company"
                className="w-full"
              >
                <SelectValue placeholder="No current company" />
              </SelectTrigger>
              <SelectContent>
                {activeCompanies.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {noActiveCompanies ? (
              <p className="text-[11px] text-muted-foreground">
                No active companies yet. Add one in CRM → Companies.
              </p>
            ) : null}
          </FieldRow>

          {/* Office */}
          <FieldRow
            label="Office"
            htmlFor="rfq-contact-current-office"
            hint={
              form.currentCompanyId
                ? "Optional."
                : "Pick a current company first."
            }
          >
            <Select
              value={form.currentCompanyOfficeId ?? ""}
              onValueChange={(v) =>
                setField("currentCompanyOfficeId", (v as string) ?? "")
              }
              disabled={
                !form.currentCompanyId ||
                officesQ.isPending ||
                activeOffices.length === 0
              }
            >
              <SelectTrigger
                id="rfq-contact-current-office"
                className="w-full"
              >
                <SelectValue
                  placeholder={
                    !form.currentCompanyId
                      ? "Pick a company first"
                      : activeOffices.length === 0
                        ? "No active offices"
                        : "Choose an office"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {activeOffices.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FieldRow>

          {/* Role */}
          <FieldRow
            label="Role at company"
            htmlFor="rfq-contact-role"
            hint="Optional. e.g. 'Senior Estimator', 'Project Lead'."
          >
            <Input
              id="rfq-contact-role"
              value={form.roleAtCompany}
              onChange={(e) => setField("roleAtCompany", e.target.value)}
              disabled={!form.currentCompanyId}
              placeholder="e.g. Senior Estimator"
            />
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
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving || staffTypeSelected}
          >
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
