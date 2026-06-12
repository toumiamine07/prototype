// app/(app)/staff/_components/StaffFormDialog.tsx
//
// Slice 3 / Phase 3 — Add Staff dialog (M1).
//
// ADD-ONLY mode. Edit happens on the `/staff/[id]` detail page in
// Phase 5; this dialog is single-purpose by design (per per-slice PRD
// §5.1 and the Phase 3 brief). No `mode: 'edit'` variant.
//
// Form fields per PRD §5.1:
//   - First name      required
//   - Last name       required
//   - Email           optional, email-format validated
//   - Phone           optional, loose phone-format validated
//   - Job title       required, sourced from useStaffRoles({ includeArchived: false })
//   - Office          required, sourced from useOffices() filtered to active
//
// Defaults on open (documented):
//   - Job title → first ACTIVE role alphabetically by name. Predictable
//     across cold starts; no dependence on seed order.
//   - Office → the current signed-in user's `officeId` if it points at an
//     ACTIVE office; otherwise the first active office (insertion order
//     from useOffices(), which seeded "Main Office" first).
//
// Defensive zero-active-offices block per PRD §9.2: the form replaces
// itself with a "Add an active office before creating staff." panel +
// deep link to `/settings/offices`. Save is disabled in that state.
// (Should be unreachable post-onboarding; defensive only.)
//
// On Save:
//   1. useAddStaff mutation (handler resolves roleName from registry)
//   2. Toast "Staff added."
//   3. Close dialog
//   4. router.push(`/staff/${newId}`)
//      NOTE: Phase 4 hasn't shipped the detail page yet — the Phase-1
//      [id] route is a thin shell + the layout's StaffAccessGuard. So
//      the destination renders a 404-ish or shell state depending on
//      what Phase 1 left in place. This is intentional per the Phase 3
//      brief (Phase 4 lands the real destination).
//
// Cancel / ESC / backdrop click:
//   - If dirty → window.confirm("Discard changes?") (Slice 2 parity)
//   - If clean → close silently
//
// shadcn primitives used: Dialog, Input, Select, Label, Button. No new
// installs.
//
// AC mapping:
//   - AC-1 (create staff)
//
// Deviations from plan / brief:
//   - Job-title default: brief recommends "first alphabetical for
//     predictability" — followed. (Alternative was to default to
//     Estimator if the id exists; predictability won.)
//   - Office default: per brief, resolves via the signed-in user's
//     `officeId` (set on the seeded users at onboarding). Falls back to
//     the first active office. `useUsers()` not needed — `useSession()`
//     already carries the live `currentUser` with `officeId`.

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
import { Button, buttonVariants } from "@/components/ui/button";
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
import { useAddStaff } from "@/lib/hooks/useStaff";
import { useStaffRoles } from "@/lib/hooks/useStaffRoles";
import { useOffices } from "@/lib/hooks/useOffices";
import { useSession } from "@/components/app/session/SessionProvider";

interface StaffFormDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  /** Required for the new StaffContact's organizationId. */
  organizationId: string;
}

interface FormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  roleId: string;
  officeId: string;
}

interface FieldErrors {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  roleId?: string | null;
  officeId?: string | null;
  submit?: string | null;
}

const EMPTY_FORM: FormState = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  roleId: "",
  officeId: "",
};

export function StaffFormDialog({
  open,
  onOpenChange,
  organizationId,
}: StaffFormDialogProps) {
  const router = useRouter();
  const { currentUser } = useSession();

  const activeRolesQuery = useStaffRoles({ includeArchived: false });
  const officesQuery = useOffices();

  const addStaff = useAddStaff();

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dirty, setDirty] = useState(false);

  // Only ACTIVE offices are selectable per PRD §5.1 + §9.2.
  const activeOffices = useMemo(() => {
    const offices = officesQuery.data ?? [];
    return offices.filter((o) => o.status === "active");
  }, [officesQuery.data]);

  const activeRoles = useMemo(() => {
    const roles = activeRolesQuery.data ?? [];
    // Alphabetical sort for the dropdown + default-pick predictability.
    return roles
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [activeRolesQuery.data]);

  const zeroActiveOffices =
    !officesQuery.isPending && activeOffices.length === 0;

  // Hydrate defaults whenever the dialog opens (or the source lists
  // arrive). Re-hydrating on `open` toggle ensures a Cancel discards
  // any pending picks and reopening starts fresh.
  useEffect(() => {
    if (!open) return;

    // Default role: first active role alphabetically. Documented above.
    const defaultRoleId = activeRoles[0]?.id ?? "";

    // Default office: current user's officeId if it points at an active
    // office; otherwise the first active office.
    let defaultOfficeId = "";
    const sessionOfficeId = currentUser?.officeId;
    if (
      sessionOfficeId &&
      activeOffices.some((o) => o.id === sessionOfficeId)
    ) {
      defaultOfficeId = sessionOfficeId;
    } else if (activeOffices.length > 0) {
      defaultOfficeId = activeOffices[0].id;
    }

    setForm({
      ...EMPTY_FORM,
      roleId: defaultRoleId,
      officeId: defaultOfficeId,
    });
    setErrors({});
    setDirty(false);
  }, [open, activeRoles, activeOffices, currentUser?.officeId]);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (errors[key as keyof FieldErrors]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  function validate(): FieldErrors {
    return {
      firstName: requiredText(form.firstName, "First name"),
      lastName: requiredText(form.lastName, "Last name"),
      email: emailField(form.email, { required: false, label: "Email" }),
      phone: phoneField(form.phone, { required: false, label: "Phone" }),
      roleId: form.roleId ? null : "Role is required.",
      officeId: form.officeId ? null : "Office is required.",
    };
  }

  async function handleSave() {
    // Defensive — disabled in zero-active-offices state but the click
    // path is gated by the Save button's `disabled` prop too.
    if (zeroActiveOffices) return;

    const v = validate();
    setErrors(v);
    if (Object.values(v).some((m) => !!m)) return;

    try {
      const created = await addStaff.mutateAsync({
        organizationId,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
        officeId: form.officeId,
        roleId: form.roleId,
        // roleName resolved by the handler (R3 single-resolution point).
      });
      toast.success("Staff added.");
      setDirty(false);
      onOpenChange(false);
      // Route to the new detail page. Phase 4 will land the destination;
      // until then the [id] route renders the Phase-1 shell (documented
      // in the changelog).
      router.push(`/staff/${created.id}`);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not add the staff contact. Please try again.",
      }));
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

  const isSaving = addStaff.isPending;

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add staff</DialogTitle>
          <DialogDescription>
            Create a new staff contact for your organization.
          </DialogDescription>
        </DialogHeader>

        {zeroActiveOffices ? (
          <ZeroActiveOfficesPanel />
        ) : (
          <div className="-mx-1 flex-1 space-y-4 overflow-y-auto px-1">
            {/* First + last name side-by-side on wider viewports */}
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldRow
                label="First name"
                htmlFor="staff-first-name"
                required
              >
                <Input
                  id="staff-first-name"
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
                htmlFor="staff-last-name"
                required
              >
                <Input
                  id="staff-last-name"
                  value={form.lastName}
                  onChange={(e) => setField("lastName", e.target.value)}
                  aria-invalid={!!errors.lastName}
                  placeholder="e.g. Chen"
                />
                <FieldError message={errors.lastName} />
              </FieldRow>
            </div>

            {/* Email + phone side-by-side on wider viewports */}
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldRow
                label="Email"
                htmlFor="staff-email"
                hint="Optional. Some field staff may not have email."
              >
                <Input
                  id="staff-email"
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
                htmlFor="staff-phone"
                hint="Optional."
              >
                <Input
                  id="staff-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setField("phone", e.target.value)}
                  aria-invalid={!!errors.phone}
                  placeholder="e.g. (555) 123-4567"
                />
                <FieldError message={errors.phone} />
              </FieldRow>
            </div>

            {/* Role — Slice 9.8 unified the StaffRole + Template concepts
                under a single "Role" mental model. The field still binds
                to roleId; the renamed label removes the prior
                contradiction with the Invite dialog's "Permission
                template" wording. */}
            <FieldRow label="Role" htmlFor="staff-role" required>
              <Select
                value={form.roleId ?? ""}
                onValueChange={(v) => setField("roleId", (v as string) ?? "")}
                disabled={
                  activeRolesQuery.isPending || activeRoles.length === 0
                }
              >
                <SelectTrigger id="staff-role" className="w-full">
                  <SelectValue placeholder="Choose a role" />
                </SelectTrigger>
                <SelectContent>
                  {activeRoles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={errors.roleId} />
            </FieldRow>

            {/* Office */}
            <FieldRow label="Office" htmlFor="staff-office" required>
              <Select
                value={form.officeId ?? ""}
                onValueChange={(v) =>
                  setField("officeId", (v as string) ?? "")
                }
                disabled={
                  officesQuery.isPending || activeOffices.length === 0
                }
              >
                <SelectTrigger id="staff-office" className="w-full">
                  <SelectValue placeholder="Choose an office" />
                </SelectTrigger>
                <SelectContent>
                  {activeOffices.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={errors.officeId} />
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
        )}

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
            disabled={isSaving || zeroActiveOffices}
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

function ZeroActiveOfficesPanel() {
  return (
    <div className="flex-1 space-y-3 rounded-lg border border-dashed bg-muted/30 p-6 text-center">
      <p className="text-sm font-medium">
        You need at least one active office before adding staff.
      </p>
      <p className="text-xs text-muted-foreground">
        Add or restore an office in Settings, then come back to add staff.
      </p>
      <div className="pt-1">
        <Link
          href="/settings/offices"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Manage offices
        </Link>
      </div>
    </div>
  );
}
