// app/(app)/crm/contacts/_components/ContactFormDialog.tsx
//
// Slice 7 / Phase 4 — Add Contact dialog (M1).
//
// ADD-ONLY mode. Edit happens on the `/crm/contacts/[id]` detail page
// via the Edit mode toggle (Slice 3 pattern). No `mode: 'edit'` variant.
//
// Form fields per PRD §5.2:
//   - First name          required
//   - Last name           required
//   - Email               optional, email-format validated
//   - Phone               optional, loose phone-format validated
//   - Contact types       required, MULTI-SELECT (checkbox list)
//   - Current company     optional, single Select over active companies
//   - Current company     optional, only enabled when current company set;
//     office              single Select over that company's offices
//   - Role at company     optional text input
//
// Multi-type picker: a stack of checkboxes (one per active ContactType).
// Why not a Popover/MultiSelect? Fewest moving parts for the prototype;
// matches the Slice 3 staff registry's settings-table aesthetic and
// stays accessible without a custom Combobox. Visual cap inside a
// scrollable container so 12 types remain compact.
//
// Staff-type block (per PRD assumption — staff are added via the Staff
// Directory, not this dialog):
//   - If the user checks `CONTACT_TYPE_STAFF_ID`, an inline notice
//     surfaces under the picker: "Staff contacts are managed via the
//     Staff Directory. Use that flow instead." + a quick-link to /staff.
//   - Save is BLOCKED while Staff type is selected (validation error).
//
// On Save:
//   1. useAddContact mutation (atomic Contact + optional initial
//      relationship via handler).
//   2. Toast "Contact added."
//   3. Close dialog.
//   4. router.push(`/crm/contacts/${newId}`).
//
// Cancel / ESC / backdrop click:
//   - If dirty → window.confirm("Discard changes?") (Slice 2/3 parity).
//   - If clean → close silently.
//
// shadcn primitives used: Dialog, Input, Select, Label, Button,
// Checkbox. Checkbox already lives under `components/ui/checkbox`
// (Slice 1 installed it).

"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
import { useSession } from "@/components/app/session/SessionProvider";
import { CONTACT_TYPE_STAFF_ID } from "@/lib/api/mock/fixtures/contactTypeFixtures";

interface ContactFormDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  /** Required for the new Contact's organizationId. */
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

const EMPTY_FORM: FormState = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  contactTypeIds: [],
  currentCompanyId: "",
  currentCompanyOfficeId: "",
  roleAtCompany: "",
};

export function ContactFormDialog({
  open,
  onOpenChange,
  organizationId,
}: ContactFormDialogProps) {
  const router = useRouter();
  const { currentUser } = useSession();

  const contactTypesQuery = useContactTypes({ includeArchived: false });
  const companiesQuery = useCompanies({ includeArchived: false });
  const addContact = useAddContact();

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dirty, setDirty] = useState(false);

  // Active companies sorted alphabetically for the Select.
  const activeCompanies = useMemo(() => {
    return (companiesQuery.data ?? [])
      .filter((c) => c.status === "active")
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [companiesQuery.data]);

  // Offices for the chosen current company (only fetched when one's picked).
  const officesQuery = useCompanyOffices(form.currentCompanyId ?? "");
  const activeOffices = useMemo(() => {
    return (officesQuery.data ?? [])
      .filter((o) => o.status === "active")
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [officesQuery.data]);

  // Active contact types sorted alphabetically for the picker.
  const activeContactTypes = useMemo(() => {
    return (contactTypesQuery.data ?? [])
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [contactTypesQuery.data]);

  // Reset form on open (Slice 3 parity — fresh dialog each time).
  useEffect(() => {
    if (!open) return;
    setForm(EMPTY_FORM);
    setErrors({});
    setDirty(false);
  }, [open]);

  // If the user clears the current company, also clear the office.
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
    const next: FieldErrors = {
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
    return next;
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
      toast.success("Contact added.");
      setDirty(false);
      onOpenChange(false);
      router.push(`/crm/contacts/${created.id}`);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not add the contact. Please try again.",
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

  const isSaving = addContact.isPending;
  const companiesLoading = companiesQuery.isPending;
  const noActiveCompanies = !companiesLoading && activeCompanies.length === 0;

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add contact</DialogTitle>
          <DialogDescription>
            Add a new external contact. To add a staff member, use the{" "}
            <Link
              href="/staff"
              className="underline-offset-2 hover:underline"
            >
              Staff Directory
            </Link>
            .
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex-1 space-y-4 overflow-y-auto px-1">
          {/* First + last name */}
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldRow
              label="First name"
              htmlFor="contact-first-name"
              required
            >
              <Input
                id="contact-first-name"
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
              htmlFor="contact-last-name"
              required
            >
              <Input
                id="contact-last-name"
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
              htmlFor="contact-email"
              hint="Optional."
            >
              <Input
                id="contact-email"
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
              htmlFor="contact-phone"
              hint="Optional."
            >
              <Input
                id="contact-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setField("phone", e.target.value)}
                aria-invalid={!!errors.phone}
                placeholder="e.g. (555) 123-4567"
              />
              <FieldError message={errors.phone} />
            </FieldRow>
          </div>

          {/* Contact types — multi-select checkbox list */}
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
              {contactTypesQuery.isPending ? (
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
                          isStaff ? "text-muted-foreground" : "text-foreground"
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
                . Use that flow instead — uncheck the Staff type to add a
                non-staff contact here.
              </div>
            ) : null}
          </FieldRow>

          {/* Current company */}
          <FieldRow
            label="Current company"
            htmlFor="contact-current-company"
            hint="Optional. Link this contact to a company they currently work at."
          >
            <Select
              value={form.currentCompanyId ?? ""}
              onValueChange={(v) =>
                setField("currentCompanyId", (v as string) ?? "")
              }
              disabled={companiesLoading || noActiveCompanies}
            >
              <SelectTrigger id="contact-current-company" className="w-full">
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

          {/* Current company office — only when a company is picked */}
          <FieldRow
            label="Office"
            htmlFor="contact-current-office"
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
                officesQuery.isPending ||
                activeOffices.length === 0
              }
            >
              <SelectTrigger id="contact-current-office" className="w-full">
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

          {/* Role at company */}
          <FieldRow
            label="Role at company"
            htmlFor="contact-role-at-company"
            hint="Optional. e.g. 'Senior Estimator', 'Project Lead'."
          >
            <Input
              id="contact-role-at-company"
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
