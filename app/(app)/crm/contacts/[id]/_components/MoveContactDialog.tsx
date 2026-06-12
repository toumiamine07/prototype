// app/(app)/crm/contacts/[id]/_components/MoveContactDialog.tsx
//
// Slice 7 / Phase 5 — Move Contact dialog (M2).
//
// First historical-relationship dialog in the prototype. The dialog covers
// three transition kinds in one surface (PRD §5.4):
//
//   - `'move'`  : contact had a current company AND picks a new one
//   - `'leave'` : contact had a current company AND picks the synthetic
//                 "(Leave company — no replacement)" option
//   - `'join'`  : contact had NO current company AND picks a new one
//                 (the "Set current company" CTA on the detail card)
//
// All three flow through a single `useMoveContact` mutation; the handler
// derives the transition kind from `from`/`to` presence (see handlers.ts).
//
// Form fields:
//   - New company       : Select over active companies + synthetic
//                         "(Leave company — no replacement)" option at
//                         the bottom (only shown when there's a current
//                         relationship; "join" path has no leave option
//                         because there's nothing to leave).
//   - New office        : Select over active offices of the picked
//                         company; disabled until a company is picked OR
//                         when the leave option is selected.
//   - Role at company   : Free text. Disabled when leave option picked.
//   - Effective date    : Native date input, default = today. Helper
//                         "When did this change take effect?". Backdating
//                         is supported per PRD §5.4 (no upper bound, no
//                         lower bound enforced beyond ISO format — the
//                         prototype keeps validation light per Lite SOP).
//
// Validation:
//   - Must select either a company OR the leave option. Save disabled
//     until the user makes an explicit choice.
//   - Office is optional even when a company is picked.
//
// Save semantics:
//   - Toast variants based on transitionKind:
//       move  : "{firstName} moved to {newCompany}."
//       leave : "{firstName} left {currentCompany}."
//       join  : "{firstName} joined {newCompany}."
//
// Cancel / ESC / backdrop:
//   - Dirty form (any field touched) → window.confirm("Discard changes?")
//   - Clean form → close silently.

"use client";

import { useMemo, useState } from "react";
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
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useCompanyOffices } from "@/lib/hooks/useCompanyOffices";
import { useMoveContact } from "@/lib/hooks/useContactRelationships";
import { useSession } from "@/components/app/session/SessionProvider";
import type {
  Company,
  Contact,
  ContactCompanyRelationship,
} from "@/lib/api/types";

/** Sentinel value for the "(Leave company — no replacement)" Select item.
 *  Picked so it can never collide with a real company id (those are
 *  slug-prefixed `company-*` in fixtures and `company-u-*` for user-added). */
const LEAVE_OPTION_VALUE = "__leave__";

interface MoveContactDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  contact: Contact;
  currentRelationship: ContactCompanyRelationship | null;
  currentCompany: Company | null;
}

interface FormState {
  /** Empty string = unset; LEAVE_OPTION_VALUE = leave path; otherwise a company id. */
  newCompanyChoice: string;
  newCompanyOfficeId: string;
  newRoleAtCompany: string;
  /** ISO date string (yyyy-MM-dd, native input value). */
  effectiveDate: string;
}

function todayDateInputValue(): string {
  // Browser-local YYYY-MM-DD for the native date input.
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function MoveContactDialog({
  open,
  onOpenChange,
  contact,
  currentRelationship,
  currentCompany,
}: MoveContactDialogProps) {
  const { currentUser } = useSession();
  const move = useMoveContact();
  const companiesQuery = useCompanies({ includeArchived: false });

  const [form, setForm] = useState<FormState>(() => ({
    newCompanyChoice: "",
    newCompanyOfficeId: "",
    newRoleAtCompany: "",
    effectiveDate: todayDateInputValue(),
  }));
  const [dirty, setDirty] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Tracks the last `open` boolean we observed so we can reset the form
  // exactly once on each open transition without a setState-in-effect.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      // Open transition — reset form for a fresh attempt.
      setForm({
        newCompanyChoice: "",
        newCompanyOfficeId: "",
        newRoleAtCompany: "",
        effectiveDate: todayDateInputValue(),
      });
      setDirty(false);
      setSubmitError(null);
    }
  }

  // Active companies sorted alphabetically. Exclude the current company
  // from the "new company" picker — moving to the same company is a no-op
  // and would confuse the audit trail.
  const activeCompanies = useMemo(() => {
    const list = (companiesQuery.data ?? [])
      .filter((c) => c.status === "active")
      .filter((c) => !currentCompany || c.id !== currentCompany.id)
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
    return list;
  }, [companiesQuery.data, currentCompany]);

  const isLeave = form.newCompanyChoice === LEAVE_OPTION_VALUE;
  const pickedCompanyId =
    form.newCompanyChoice && !isLeave ? form.newCompanyChoice : undefined;

  const officesQuery = useCompanyOffices(pickedCompanyId, {
    includeArchived: false,
  });
  const activeOffices = useMemo(() => {
    return (officesQuery.data ?? [])
      .filter((o) => o.status === "active")
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [officesQuery.data]);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  }

  // Company-choice setter: also clears stale office when the company
  // changes or when the user picks the leave option. Inlined here so the
  // synchronization stays in the event handler (no setState-in-effect).
  function setCompanyChoice(value: string) {
    setForm((prev) => ({
      ...prev,
      newCompanyChoice: value,
      newCompanyOfficeId: "",
      // Clear role when leaving — it's not applicable.
      newRoleAtCompany:
        value === LEAVE_OPTION_VALUE ? "" : prev.newRoleAtCompany,
    }));
    setDirty(true);
  }

  function attemptClose(next: boolean) {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (move.isPending) return;
    if (dirty) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    onOpenChange(false);
  }

  const firstName = contact.firstName;
  const hasCurrent = !!currentRelationship && !!currentCompany;

  // CTA copy + transition derivation.
  const transitionKind: "move" | "leave" | "join" = hasCurrent
    ? isLeave
      ? "leave"
      : "move"
    : "join";

  const saveLabel = isLeave ? "Leave company" : hasCurrent ? "Move" : "Set company";

  // Save is enabled when the user has made an explicit choice AND we're
  // not currently submitting.
  const canSave =
    !move.isPending &&
    !!form.newCompanyChoice &&
    !!form.effectiveDate &&
    // join path can't pick the leave option (no current to leave from).
    !(!hasCurrent && isLeave);

  async function handleSave() {
    if (!canSave) return;
    setSubmitError(null);

    // Convert the date input value to an ISO timestamp at start-of-day
    // local time. We don't have a sub-day-precise picker — a single ISO
    // is enough for the audit trail.
    const effective = form.effectiveDate
      ? new Date(`${form.effectiveDate}T00:00:00`).toISOString()
      : new Date().toISOString();

    try {
      const result = await move.mutateAsync({
        contactId: contact.id,
        newCompanyId: isLeave ? null : form.newCompanyChoice,
        newCompanyOfficeId: form.newCompanyOfficeId ?? "",
        newRoleAtCompany: form.newRoleAtCompany.trim() || undefined,
        effectiveDate: effective,
        actorUserId: currentUser?.id ?? null,
      });

      // Resolve display names for the toast.
      const newCompanyName = isLeave
        ? null
        : activeCompanies.find((c) => c.id === form.newCompanyChoice)?.name ??
          "the new company";
      const currentCompanyName = currentCompany?.name ?? "their company";

      const kind = result.transitionKind;
      if (kind === "move") {
        toast.success(`${firstName} moved to ${newCompanyName}.`);
      } else if (kind === "leave") {
        toast.success(`${firstName} left ${currentCompanyName}.`);
      } else {
        toast.success(`${firstName} joined ${newCompanyName}.`);
      }

      setDirty(false);
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not move this contact. Please try again.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {hasCurrent
              ? `Move ${firstName} to a new company`
              : `Set current company for ${firstName}`}
          </DialogTitle>
          <DialogDescription>
            {hasCurrent && currentCompany ? (
              <>
                {firstName} is currently at{" "}
                <span className="font-medium text-foreground">
                  {currentCompany.name}
                </span>
                . Where are they moving?
              </>
            ) : (
              <>
                {firstName} is currently unaffiliated. Add a company
                relationship below.
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex-1 space-y-4 overflow-y-auto px-1">
          {/* New company */}
          <FieldRow
            label="New company"
            htmlFor="move-new-company"
            required
            hint={
              hasCurrent
                ? "Pick a new company, or leave the company without a replacement."
                : undefined
            }
          >
            <Select
              value={form.newCompanyChoice ?? ""}
              onValueChange={(v) => setCompanyChoice((v as string) ?? "")}
              disabled={companiesQuery.isPending}
            >
              <SelectTrigger id="move-new-company" className="w-full">
                <SelectValue placeholder="Choose a company" />
              </SelectTrigger>
              <SelectContent>
                {activeCompanies.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
                {hasCurrent ? (
                  <SelectItem value={LEAVE_OPTION_VALUE}>
                    (Leave company — no replacement)
                  </SelectItem>
                ) : null}
              </SelectContent>
            </Select>
          </FieldRow>

          {/* Office */}
          <FieldRow
            label="New office"
            htmlFor="move-new-office"
            hint={
              isLeave
                ? "Not applicable when leaving without a replacement."
                : pickedCompanyId
                  ? "Optional."
                  : "Pick a company first."
            }
          >
            <Select
              value={form.newCompanyOfficeId ?? ""}
              onValueChange={(v) =>
                setField("newCompanyOfficeId", (v as string) ?? "")
              }
              disabled={
                isLeave ||
                !pickedCompanyId ||
                officesQuery.isPending ||
                activeOffices.length === 0
              }
            >
              <SelectTrigger id="move-new-office" className="w-full">
                <SelectValue
                  placeholder={
                    isLeave
                      ? "—"
                      : !pickedCompanyId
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

          {/* Role at new company */}
          <FieldRow
            label="Role at new company"
            htmlFor="move-new-role"
            hint={
              isLeave
                ? "Not applicable when leaving without a replacement."
                : "Optional. e.g. 'Senior Account Manager'."
            }
          >
            <Input
              id="move-new-role"
              value={form.newRoleAtCompany}
              onChange={(e) => setField("newRoleAtCompany", e.target.value)}
              disabled={isLeave || !pickedCompanyId}
              placeholder="e.g. Senior Account Manager"
            />
          </FieldRow>

          {/* Effective date */}
          <FieldRow
            label="Effective date"
            htmlFor="move-effective-date"
            required
            hint="When did this change take effect?"
          >
            <Input
              id="move-effective-date"
              type="date"
              value={form.effectiveDate}
              onChange={(e) => setField("effectiveDate", e.target.value)}
            />
          </FieldRow>

          {hasCurrent && currentCompany ? (
            <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              Their history at{" "}
              <span className="font-medium text-foreground">
                {currentCompany.name}
              </span>{" "}
              will be preserved.
            </p>
          ) : null}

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
            disabled={move.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            variant={transitionKind === "leave" ? "destructive" : "default"}
          >
            {move.isPending ? "Saving..." : saveLabel}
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
