// app/(app)/bids/_components/BidFormDialog.tsx
//
// Slice 9 / Phase 4 — M1 Create-bid dialog.
//
// ADD-ONLY mode this phase. Inline edit on the detail page lands in
// Phase 5 (header + P1 metadata). No `mode: 'edit'` variant ships here.
//
// Form fields per PRD §15.1:
//   - Title                 required, text input
//   - Office                required, Select over active offices.
//                           Pre-fills to current user's officeId if set.
//   - Estimator             required, Select over staff filtered to
//                           Estimator / Estimating Manager roleName.
//   - Assistant estimator   optional, same source as Estimator
//   - Proposal recipients   multi-select via checkbox list over active
//                           NON-STAFF contacts; shows name + current
//                           company resolved via relationships
//   - Project city          optional text
//   - Project state         optional text
//   - Bid due date          optional HTML5 date input
//   - Estimated start date  optional HTML5 date input
//   - NDA protected         required toggle (shadcn Switch); explicit
//                           Yes/No labels per task spec
//   - Status                NOT shown — defaults to 'in_progress'
//
// Layout: Identity (title) → Assignment (office, estimator, assistant)
// → Recipients (multi-select) → Project (location + dates) → NDA footer.
//
// On Save:
//   1. useCreateBid mutation (writes Bid + emits bid.created AUDIT).
//   2. Toast "Bid created."
//   3. Close dialog.
//   4. router.push(`/bids/<newBid.id>`).
//
// Cancel / ESC / backdrop click:
//   - If dirty → window.confirm("Discard changes?") (Slice 3/7 parity).
//   - If clean → close silently.
//
// shadcn primitives only — Dialog, Input, Select, Label, Button, Switch.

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import { useCreateBid } from "@/lib/hooks/useBids";
import { useOffices } from "@/lib/hooks/useOffices";
import { useStaff } from "@/lib/hooks/useStaff";
import { useContacts } from "@/lib/hooks/useContacts";
import { useAllContactRelationships } from "@/lib/hooks/useContactRelationships";
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useSession } from "@/components/app/session/SessionProvider";
import { CONTACT_TYPE_STAFF_ID } from "@/lib/api/mock/fixtures/contactTypeFixtures";

interface BidFormDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
}

interface FormState {
  title: string;
  officeId: string;
  estimatorContactId: string;
  assistantEstimatorContactId: string; // "" = none
  proposalRecipientContactIds: string[];
  projectCity: string;
  projectState: string;
  bidDueDate: string; // YYYY-MM-DD from HTML5 date input
  estimatedStartDate: string;
  ndaProtected: boolean;
}

interface FieldErrors {
  title?: string | null;
  officeId?: string | null;
  estimatorContactId?: string | null;
  submit?: string | null;
}

const EMPTY_FORM: FormState = {
  title: "",
  officeId: "",
  estimatorContactId: "",
  assistantEstimatorContactId: "",
  proposalRecipientContactIds: [],
  projectCity: "",
  projectState: "",
  bidDueDate: "",
  estimatedStartDate: "",
  ndaProtected: false,
};

/** Estimator role names that qualify for the Estimator + Assistant
 *  selects per PRD §M1. Match by roleName (denormalized on StaffContact)
 *  to avoid coupling the dialog to the staff-role id constants. */
const ESTIMATOR_ROLE_NAMES = new Set(["Estimator", "Estimating Manager"]);

export function BidFormDialog({ open, onOpenChange }: BidFormDialogProps) {
  const router = useRouter();
  const { currentUser } = useSession();

  const officesQuery = useOffices();
  const staffQuery = useStaff({ includeArchived: false });
  const contactsQuery = useContacts({ includeArchived: false });
  const relationshipsQuery = useAllContactRelationships({
    includeEnded: false,
  });
  const companiesQuery = useCompanies({ includeArchived: true });
  const createBid = useCreateBid();

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dirty, setDirty] = useState(false);

  // ---- Derived option lists ---------------------------------------------

  const activeOffices = useMemo(() => {
    return (officesQuery.data ?? [])
      .filter((o) => o.status === "active")
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [officesQuery.data]);

  // Estimators + Estimating Managers, active only, sorted by full name.
  const estimatorStaff = useMemo(() => {
    return (staffQuery.data ?? [])
      .filter(
        (s) =>
          s.status === "active" && ESTIMATOR_ROLE_NAMES.has(s.roleName),
      )
      .slice()
      .sort((a, b) => {
        const an = `${a.firstName} ${a.lastName}`.trim();
        const bn = `${b.firstName} ${b.lastName}`.trim();
        return an.localeCompare(bn, undefined, { sensitivity: "base" });
      });
  }, [staffQuery.data]);

  // Non-staff contacts only — proposal recipients are external parties
  // (clients, GCs, etc.). Filter by `!contactTypeIds.includes(staff)`.
  const recipientContacts = useMemo(() => {
    return (contactsQuery.data ?? [])
      .filter(
        (c) =>
          c.status === "active" &&
          !c.contactTypeIds.includes(CONTACT_TYPE_STAFF_ID),
      )
      .slice()
      .sort((a, b) => {
        const an = `${a.firstName} ${a.lastName}`.trim();
        const bn = `${b.firstName} ${b.lastName}`.trim();
        return an.localeCompare(bn, undefined, { sensitivity: "base" });
      });
  }, [contactsQuery.data]);

  // Resolve each contact's current-company name (via relationships +
  // companies). Used for the recipient row label.
  const currentCompanyByContactId = useMemo(() => {
    const companyById = new Map(
      (companiesQuery.data ?? []).map((c) => [c.id, c]),
    );
    const map = new Map<string, string>();
    for (const rel of relationshipsQuery.data ?? []) {
      if (rel.endedAt) continue;
      if (map.has(rel.contactId)) continue; // first current wins
      const co = companyById.get(rel.companyId);
      if (co) map.set(rel.contactId, co.name);
    }
    return map;
  }, [relationshipsQuery.data, companiesQuery.data]);

  // ---- Reset on open + prefill office from current user ------------------

  useEffect(() => {
    if (!open) return;
    setForm({
      ...EMPTY_FORM,
      officeId: currentUser?.officeId ?? "",
    });
    setErrors({});
    setDirty(false);
  }, [open, currentUser?.officeId]);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (errors[key as keyof FieldErrors]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  function toggleRecipient(contactId: string, next: boolean) {
    setForm((prev) => {
      const set = new Set(prev.proposalRecipientContactIds);
      if (next) set.add(contactId);
      else set.delete(contactId);
      return { ...prev, proposalRecipientContactIds: Array.from(set) };
    });
    setDirty(true);
  }

  function validate(): FieldErrors {
    const next: FieldErrors = {
      title: form.title.trim() ? null : "Title is required.",
      officeId: form.officeId ? null : "Pick an office.",
      estimatorContactId: form.estimatorContactId
        ? null
        : "Pick an estimator.",
    };
    return next;
  }

  async function handleSave() {
    const v = validate();
    setErrors(v);
    if (Object.values(v).some((m) => !!m)) return;

    try {
      const created = await createBid.mutateAsync({
        title: form.title.trim(),
        officeId: form.officeId,
        estimatorContactId: form.estimatorContactId,
        assistantEstimatorContactId:
          form.assistantEstimatorContactId ?? "",
        proposalRecipientContactIds: form.proposalRecipientContactIds,
        projectCity: form.projectCity.trim() || undefined,
        projectState: form.projectState.trim() || undefined,
        bidDueDate: form.bidDueDate ?? "",
        estimatedStartDate: form.estimatedStartDate ?? "",
        ndaProtected: form.ndaProtected,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Bid created.");
      setDirty(false);
      onOpenChange(false);
      router.push(`/bids/${created.id}`);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not create the bid. Please try again.",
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

  const isSaving = createBid.isPending;
  const noActiveOffices =
    !officesQuery.isPending && activeOffices.length === 0;
  const noEstimators = !staffQuery.isPending && estimatorStaff.length === 0;

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="flex max-h-[88vh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create bid</DialogTitle>
          <DialogDescription>
            Add a new bid. Title, office, and estimator are required. You
            can fill in the rest now or edit on the bid detail page.
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex-1 space-y-6 overflow-y-auto px-1 py-1">
          {/* ---- Section: Identity ------------------------------------ */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Identity
            </h3>
            <FieldRow label="Title" htmlFor="bid-title" required>
              <Input
                id="bid-title"
                value={form.title}
                onChange={(e) => setField("title", e.target.value)}
                aria-invalid={!!errors.title}
                autoFocus
                placeholder="e.g. Apex Phoenix Plaza — Steel Erection"
              />
              <FieldError message={errors.title} />
            </FieldRow>
          </section>

          {/* ---- Section: Assignment ---------------------------------- */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Assignment
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldRow label="Office" htmlFor="bid-office" required>
                <Select
                  value={form.officeId ?? ""}
                  onValueChange={(v) => setField("officeId", v ?? "")}
                  disabled={officesQuery.isPending || noActiveOffices}
                >
                  <SelectTrigger id="bid-office" className="w-full">
                    <SelectValue
                      placeholder={
                        noActiveOffices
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
                <FieldError message={errors.officeId} />
              </FieldRow>

              <FieldRow
                label="Estimator"
                htmlFor="bid-estimator"
                required
                hint="Estimators + Estimating Managers only."
              >
                <Select
                  value={form.estimatorContactId ?? ""}
                  onValueChange={(v) =>
                    setField("estimatorContactId", v ?? "")
                  }
                  disabled={staffQuery.isPending || noEstimators}
                >
                  <SelectTrigger id="bid-estimator" className="w-full">
                    <SelectValue
                      placeholder={
                        noEstimators
                          ? "No active estimators"
                          : "Choose an estimator"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {estimatorStaff.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {`${s.firstName} ${s.lastName}`.trim()}
                        <span className="ml-1 text-muted-foreground">
                          {`(${s.roleName})`}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError message={errors.estimatorContactId} />
              </FieldRow>
            </div>

            <FieldRow
              label="Assistant estimator"
              htmlFor="bid-assistant"
              hint="Optional."
            >
              <Select
                value={form.assistantEstimatorContactId || "__none__"}
                onValueChange={(v) =>
                  setField(
                    "assistantEstimatorContactId",
                    !v || v === "__none__" ? "" : v,
                  )
                }
                disabled={staffQuery.isPending || noEstimators}
              >
                <SelectTrigger id="bid-assistant" className="w-full">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">
                    None (no assistant)
                  </SelectItem>
                  {estimatorStaff
                    .filter((s) => s.id !== form.estimatorContactId)
                    .map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {`${s.firstName} ${s.lastName}`.trim()}
                        <span className="ml-1 text-muted-foreground">
                          {`(${s.roleName})`}
                        </span>
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </FieldRow>
          </section>

          {/* ---- Section: Recipients ---------------------------------- */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Proposal recipients
            </h3>
            <p className="text-xs text-muted-foreground">
              External contacts (non-staff) who will receive this
              proposal. Pick zero or more — you can add/remove later.
            </p>
            <div
              role="group"
              aria-label="Proposal recipients"
              className="max-h-56 space-y-1.5 overflow-y-auto rounded-md border bg-muted/20 px-3 py-2"
            >
              {contactsQuery.isPending ? (
                <p className="text-xs text-muted-foreground">
                  Loading contacts...
                </p>
              ) : recipientContacts.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No active external contacts. Add some in CRM →
                  Contacts.
                </p>
              ) : (
                recipientContacts.map((c) => {
                  const checked = form.proposalRecipientContactIds.includes(
                    c.id,
                  );
                  const companyName = currentCompanyByContactId.get(c.id);
                  const fullName = `${c.firstName} ${c.lastName}`.trim();
                  return (
                    <label
                      key={c.id}
                      className="flex cursor-pointer items-start gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        className="mt-1 size-4 rounded border-input accent-foreground"
                        checked={checked}
                        onChange={(e) =>
                          toggleRecipient(c.id, e.target.checked)
                        }
                      />
                      <span className="flex flex-1 flex-wrap items-baseline gap-x-2">
                        <span className="text-foreground">{fullName}</span>
                        {companyName ? (
                          <span className="text-xs text-muted-foreground">
                            — {companyName}
                          </span>
                        ) : (
                          <span className="text-xs italic text-muted-foreground">
                            — no current company
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {form.proposalRecipientContactIds.length === 0
                ? "No recipients selected."
                : `${form.proposalRecipientContactIds.length} recipient(s) selected.`}
            </p>
          </section>

          {/* ---- Section: Project ------------------------------------- */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Project
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldRow label="Project city" htmlFor="bid-city" hint="Optional.">
                <Input
                  id="bid-city"
                  value={form.projectCity}
                  onChange={(e) => setField("projectCity", e.target.value)}
                  placeholder="e.g. Phoenix"
                />
              </FieldRow>
              <FieldRow label="Project state" htmlFor="bid-state" hint="Optional.">
                <Input
                  id="bid-state"
                  value={form.projectState}
                  onChange={(e) => setField("projectState", e.target.value)}
                  placeholder="e.g. AZ"
                />
              </FieldRow>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldRow label="Bid due date" htmlFor="bid-due-date" hint="Optional.">
                <Input
                  id="bid-due-date"
                  type="date"
                  value={form.bidDueDate}
                  onChange={(e) => setField("bidDueDate", e.target.value)}
                />
              </FieldRow>
              <FieldRow
                label="Estimated start date"
                htmlFor="bid-start-date"
                hint="Optional."
              >
                <Input
                  id="bid-start-date"
                  type="date"
                  value={form.estimatedStartDate}
                  onChange={(e) =>
                    setField("estimatedStartDate", e.target.value)
                  }
                />
              </FieldRow>
            </div>
          </section>

          {/* ---- Section: NDA ----------------------------------------- */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              NDA
            </h3>
            <div className="flex items-start justify-between gap-4 rounded-lg border bg-muted/10 px-3 py-3">
              <div className="space-y-0.5">
                <Label
                  htmlFor="bid-nda"
                  className="text-sm font-medium text-foreground"
                >
                  NDA protected
                </Label>
                <p className="text-xs text-muted-foreground">
                  When ON, only users with NDA-document view permission
                  can see this bid&apos;s documents. View activity is
                  audit-logged.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={
                    form.ndaProtected
                      ? "text-xs text-muted-foreground"
                      : "text-xs font-medium text-foreground"
                  }
                >
                  No
                </span>
                <Switch
                  id="bid-nda"
                  checked={form.ndaProtected}
                  onCheckedChange={(next) =>
                    setField("ndaProtected", Boolean(next))
                  }
                  aria-label="NDA protected"
                />
                <span
                  className={
                    form.ndaProtected
                      ? "text-xs font-medium text-foreground"
                      : "text-xs text-muted-foreground"
                  }
                >
                  Yes
                </span>
              </div>
            </div>
          </section>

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
