// app/(app)/rfqs/[id]/_components/MatchRfqSenderDialog.tsx
//
// Slice 8 / Phase 4 — Match dialog (M1).
//
// Two tabs in one dialog:
//   - "Match to existing contact" — Select sourced from active contacts.
//   - "Match to existing company" — Select sourced from active companies.
//
// Either or both may be set. Manual matches always carry confidence
// 'exact' per PRD §5.4 (admin-verified, no fuzzy logic).
//
// On Save: fires `useMatchRfqSender` with whichever sides changed.
//   - rfq.matchedSenderContactId / matchedSenderCompanyId updated.
//   - If status was 'new' / 'needs_review' → 'matched'.
//   - Single `rfq.matched` audit event.
//
// Below each Select:
//   "+ Create new contact / company from this RFQ" links — these close
//   THIS dialog and signal the parent page to open the Create-from-RFQ
//   variant (parent owns dialog state).
//
// Dirty-cancel: window.confirm("Discard changes?") if any selection
// differs from the initial pre-fill.
//
// shadcn primitives only.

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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useContacts } from "@/lib/hooks/useContacts";
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useMatchRfqSender } from "@/lib/hooks/useRFQs";
import { useSession } from "@/components/app/session/SessionProvider";
import type { RFQ } from "@/lib/api/types";

interface MatchRfqSenderDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  rfq: RFQ;
  /** Called when the user clicks "+ Create new contact from this RFQ". */
  onSwitchToCreateContact?: () => void;
  /** Called when the user clicks "+ Create new company from this RFQ". */
  onSwitchToCreateCompany?: () => void;
}

type TabKey = "contact" | "company";

export function MatchRfqSenderDialog({
  open,
  onOpenChange,
  rfq,
  onSwitchToCreateContact,
  onSwitchToCreateCompany,
}: MatchRfqSenderDialogProps) {
  const { currentUser } = useSession();
  const contactsQ = useContacts({ includeArchived: false });
  const companiesQ = useCompanies({ includeArchived: false });
  const matchMutation = useMatchRfqSender();

  // Initial values come from the current RFQ match state.
  const initialContactId = rfq.matchedSenderContactId ?? "";
  const initialCompanyId = rfq.matchedSenderCompanyId ?? "";

  const [tab, setTab] = useState<TabKey>("contact");
  const [contactId, setContactId] = useState<string>(initialContactId);
  const [companyId, setCompanyId] = useState<string>(initialCompanyId);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Reset visible state on each (open, RFQ-match) transition using the
  // setState-during-render reset pattern (React docs:
  // "Resetting state when a prop changes"). Avoids the lint rule
  // forbidding setState in useEffect.
  const initSignature = `${open ? "o" : "c"}:${initialContactId}:${initialCompanyId}`;
  const [lastInitSig, setLastInitSig] = useState<string>("");
  if (open && lastInitSig !== initSignature) {
    setLastInitSig(initSignature);
    setTab("contact");
    setContactId(initialContactId);
    setCompanyId(initialCompanyId);
    setSubmitError(null);
  }

  const activeContacts = useMemo(() => {
    return (contactsQ.data ?? [])
      .filter((c) => c.status === "active")
      .slice()
      .sort((a, b) => {
        const an = `${a.firstName} ${a.lastName}`.trim();
        const bn = `${b.firstName} ${b.lastName}`.trim();
        return an.localeCompare(bn, undefined, { sensitivity: "base" });
      });
  }, [contactsQ.data]);

  const activeCompanies = useMemo(() => {
    return (companiesQ.data ?? [])
      .filter((c) => c.status === "active")
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [companiesQ.data]);

  const contactChanged = contactId !== initialContactId;
  const companyChanged = companyId !== initialCompanyId;
  const dirty = contactChanged || companyChanged;

  async function handleSave() {
    if (!dirty) return;
    setSubmitError(null);
    try {
      await matchMutation.mutateAsync({
        rfqId: rfq.id,
        contactId: contactChanged ? (contactId || null) : undefined,
        companyId: companyChanged ? (companyId || null) : undefined,
        confidence: "exact",
        source: "manual",
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Match saved.");
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not save the match. Please try again.",
      );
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

  function handleCreateContactLink() {
    if (dirty) {
      const ok = window.confirm(
        "Discard pending match changes and create a new contact?",
      );
      if (!ok) return;
    }
    onOpenChange(false);
    onSwitchToCreateContact?.();
  }

  function handleCreateCompanyLink() {
    if (dirty) {
      const ok = window.confirm(
        "Discard pending match changes and create a new company?",
      );
      if (!ok) return;
    }
    onOpenChange(false);
    onSwitchToCreateCompany?.();
  }

  const senderDisplay = rfq.senderName?.trim() || rfq.senderEmail;
  const isSaving = matchMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Match parties for {rfq.subject}</DialogTitle>
          <DialogDescription>
            Link this RFQ to known CRM records. You can match a contact, a
            company, or both.
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex-1 space-y-5 overflow-y-auto px-1">
          {/* Sender info subline (read-only context). */}
          <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            From{" "}
            <span className="font-medium text-foreground">
              {senderDisplay}
            </span>{" "}
            &lt;{rfq.senderEmail}&gt;
          </div>

          {/* Tab toggle (no Tabs primitive in repo — simple toggle buttons). */}
          <div
            role="tablist"
            aria-label="Match target"
            className="inline-flex rounded-md border bg-muted/30 p-1 text-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "contact"}
              onClick={() => setTab("contact")}
              className={`rounded px-3 py-1.5 transition ${
                tab === "contact"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Match to existing contact
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "company"}
              onClick={() => setTab("company")}
              className={`rounded px-3 py-1.5 transition ${
                tab === "company"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Match to existing company
            </button>
          </div>

          {/* Contact tab */}
          {tab === "contact" ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="match-contact-select">Contact</Label>
                <Select
                  value={contactId ?? ""}
                  onValueChange={(v) => setContactId(v ?? "")}
                  disabled={contactsQ.isPending}
                >
                  <SelectTrigger
                    id="match-contact-select"
                    className="w-full"
                  >
                    <SelectValue
                      placeholder={
                        contactsQ.isPending
                          ? "Loading contacts..."
                          : "Choose a contact"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {activeContacts.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.firstName} {c.lastName}
                        {c.email ? ` — ${c.email}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  Pick the CRM contact this RFQ should be linked to.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCreateContactLink}
                className="text-xs text-foreground underline-offset-2 hover:underline"
              >
                + Create new contact from this RFQ
              </button>
            </div>
          ) : null}

          {/* Company tab */}
          {tab === "company" ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="match-company-select">Company</Label>
                <Select
                  value={companyId ?? ""}
                  onValueChange={(v) => setCompanyId(v ?? "")}
                  disabled={companiesQ.isPending}
                >
                  <SelectTrigger
                    id="match-company-select"
                    className="w-full"
                  >
                    <SelectValue
                      placeholder={
                        companiesQ.isPending
                          ? "Loading companies..."
                          : "Choose a company"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {activeCompanies.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  Pick the CRM company this RFQ should be linked to.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCreateCompanyLink}
                className="text-xs text-foreground underline-offset-2 hover:underline"
              >
                + Create new company from this RFQ
              </button>
            </div>
          ) : null}

          {/* Pending changes summary */}
          {dirty ? (
            <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs">
              <p className="font-medium text-foreground">Pending changes</p>
              <ul className="mt-1 space-y-0.5 text-muted-foreground">
                {contactChanged ? (
                  <li>
                    Contact:{" "}
                    {contactId
                      ? activeContacts.find((c) => c.id === contactId)
                          ? `${
                              activeContacts.find(
                                (c) => c.id === contactId,
                              )?.firstName
                            } ${
                              activeContacts.find(
                                (c) => c.id === contactId,
                              )?.lastName
                            }`
                          : "(selected)"
                      : "(cleared)"}
                  </li>
                ) : null}
                {companyChanged ? (
                  <li>
                    Company:{" "}
                    {companyId
                      ? activeCompanies.find((c) => c.id === companyId)
                          ?.name ?? "(selected)"
                      : "(cleared)"}
                  </li>
                ) : null}
              </ul>
            </div>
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
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !dirty}
          >
            {isSaving ? "Saving..." : "Save match"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
