// app/(app)/rfqs/[id]/_components/AcceptRfqIntoOpportunityDialog.tsx
//
// Slice 8 / Phase 5 — Accept RFQ into opportunity dialog (M4).
//
// Two modes:
//   - "Add to existing opportunity" — Select sourced from active
//     opportunities (status != archived/rejected).
//   - "Create new opportunity" — name (required, smart pre-fill from
//     matched company + first words of RFQ subject), project
//     description (optional), scope notes (optional), deadline
//     (optional). Sender company + contact derived from RFQ match.
//
// Grouping suggestion banner:
//   - Calls `suggestGrouping({ rfq, existingRfqs, existingOpportunities })`.
//   - If a suggestion is returned: banner reads "Suggested: Add to
//     opportunity '{name}'" with the reason text. Pre-selects "Add to
//     existing" mode + the suggested opportunity.
//   - If null: defaults to "Add to existing" with the first option (or
//     "Create new" if no opportunities exist).
//
// On Confirm (existing path):
//   - useAcceptRfqIntoOpportunity({ rfqId, opportunityId, isNewOpportunity: false })
//   - Toast "RFQ added to opportunity '{name}'."
//
// On Confirm (new path):
//   1. useAddOpportunity(...) returns the new opportunity.
//   2. useAcceptRfqIntoOpportunity({ rfqId, opportunityId: newOpp.id, isNewOpportunity: true })
//   - Toast "Opportunity created and RFQ added."
//   - Audit cascade: opportunity.created + rfq.accepted + rfq.added_to_opportunity.
//
// Dirty cancel via window.confirm.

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
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useAcceptRfqIntoOpportunity,
} from "@/lib/hooks/useRFQs";
import {
  useAddOpportunity,
  useOpportunities,
} from "@/lib/hooks/useOpportunities";
import { useRFQs } from "@/lib/hooks/useRFQs";
import { useCompany } from "@/lib/hooks/useCompanies";
import { useSession } from "@/components/app/session/SessionProvider";
import { suggestGrouping } from "@/lib/rfq/grouping";
import type { Opportunity, RFQ } from "@/lib/api/types";

type Mode = "existing" | "new";

interface AcceptRfqIntoOpportunityDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  rfq: RFQ;
  organizationId: string;
}

function firstWordsOfSubject(subject: string, n: number): string {
  return subject
    .trim()
    .replace(/^\s*(re|fwd?|fw)\s*:\s*/i, "")
    .split(/\s+/)
    .slice(0, n)
    .join(" ");
}

export function AcceptRfqIntoOpportunityDialog({
  open,
  onOpenChange,
  rfq,
  organizationId,
}: AcceptRfqIntoOpportunityDialogProps) {
  const { currentUser } = useSession();
  const allRfqsQuery = useRFQs({ includeArchived: true });
  const opportunitiesQuery = useOpportunities({ includeArchived: false });
  const matchedCompanyQuery = useCompany(rfq.matchedSenderCompanyId);

  const acceptRfq = useAcceptRfqIntoOpportunity();
  const addOpportunity = useAddOpportunity();

  const activeOpportunities = useMemo<Opportunity[]>(
    () =>
      (opportunitiesQuery.data ?? []).filter(
        (o) => o.status !== "archived" && o.status !== "rejected",
      ),
    [opportunitiesQuery.data],
  );

  const suggestion = useMemo(() => {
    const rfqs = allRfqsQuery.data ?? [];
    const opps = opportunitiesQuery.data ?? [];
    if (rfqs.length === 0 && opps.length === 0) return null;
    return suggestGrouping({
      rfq,
      existingRfqs: rfqs,
      existingOpportunities: opps,
    });
  }, [allRfqsQuery.data, opportunitiesQuery.data, rfq]);

  const suggestedOpportunity = useMemo(() => {
    if (!suggestion) return null;
    return (
      (opportunitiesQuery.data ?? []).find(
        (o) => o.id === suggestion.opportunityId,
      ) ?? null
    );
  }, [suggestion, opportunitiesQuery.data]);

  const matchedCompany = matchedCompanyQuery.data ?? null;
  const namePrefill = useMemo(() => {
    const subjectFragment = firstWordsOfSubject(rfq.subject, 4);
    if (matchedCompany) {
      return `${matchedCompany.name} — ${subjectFragment}`.trim();
    }
    return subjectFragment;
  }, [matchedCompany, rfq.subject]);

  // Reset on open via render-phase signal (avoids setState-in-effect).
  const [lastOpen, setLastOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("existing");
  const [existingOpportunityId, setExistingOpportunityId] = useState<string>(
    "",
  );
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newScope, setNewScope] = useState("");
  const [newDeadline, setNewDeadline] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  // Sync defaults whenever dialog opens (RFQ/suggestion may change
  // between opens; matchedCompany resolves async).
  if (open && !lastOpen) {
    setLastOpen(true);
    if (suggestedOpportunity) {
      setMode("existing");
      setExistingOpportunityId(suggestedOpportunity.id);
    } else if (activeOpportunities.length > 0) {
      setMode("existing");
      setExistingOpportunityId(activeOpportunities[0].id);
    } else {
      setMode("new");
      setExistingOpportunityId("");
    }
    setNewName(namePrefill);
    setNewDescription("");
    setNewScope("");
    setNewDeadline("");
    setSubmitError(null);
    setNameError(null);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  const isPending = acceptRfq.isPending || addOpportunity.isPending;

  const isDirty =
    (mode === "new" &&
      (newName.trim() !== namePrefill.trim() ||
        newDescription.trim().length > 0 ||
        newScope.trim().length > 0 ||
        newDeadline.length > 0)) ||
    (mode === "existing" &&
      suggestedOpportunity != null &&
      existingOpportunityId !== suggestedOpportunity.id);

  function handleOpenChange(next: boolean) {
    if (!next && isDirty) {
      const ok = window.confirm(
        "Discard changes? Your edits to this acceptance flow will be lost.",
      );
      if (!ok) return;
    }
    onOpenChange(next);
  }

  async function handleConfirm() {
    if (!currentUser) {
      setSubmitError("Sign in to accept this RFQ.");
      return;
    }
    setSubmitError(null);

    try {
      if (mode === "existing") {
        if (!existingOpportunityId) {
          setSubmitError("Pick an opportunity to add this RFQ to.");
          return;
        }
        const opp = activeOpportunities.find(
          (o) => o.id === existingOpportunityId,
        );
        await acceptRfq.mutateAsync({
          rfqId: rfq.id,
          opportunityId: existingOpportunityId,
          isNewOpportunity: false,
          actorUserId: currentUser.id,
        });
        toast.success(
          opp
            ? `RFQ added to opportunity '${opp.name}'.`
            : "RFQ added to opportunity.",
        );
        onOpenChange(false);
        return;
      }

      // mode === "new"
      const trimmedName = newName.trim();
      if (trimmedName.length === 0) {
        setNameError("Name the new opportunity.");
        return;
      }

      const newOpp = await addOpportunity.mutateAsync({
        organizationId,
        name: trimmedName,
        senderCompanyId: rfq.matchedSenderCompanyId,
        senderContactIds: rfq.matchedSenderContactId
          ? [rfq.matchedSenderContactId]
          : [],
        rfqIds: [],
        projectDescription: newDescription.trim() || undefined,
        scopeNotes: newScope.trim() || undefined,
        deadline: newDeadline ?? "",
        createdByUserId: currentUser.id,
        actorUserId: currentUser.id,
      });

      await acceptRfq.mutateAsync({
        rfqId: rfq.id,
        opportunityId: newOpp.id,
        isNewOpportunity: true,
        actorUserId: currentUser.id,
      });

      toast.success("Opportunity created and RFQ added.");
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not accept this RFQ. Please try again.",
      );
    }
  }

  const hasAnyActiveOpps = activeOpportunities.length > 0;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Accept RFQ into opportunity</DialogTitle>
          <DialogDescription>
            Group this RFQ under an opportunity so estimating can plan
            the bid. You can add it to an existing opportunity or create
            a new one.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Suggestion banner. */}
          {suggestion && suggestedOpportunity ? (
            <div
              role="note"
              className="rounded-md border border-border bg-muted px-4 py-3"
            >
              <p className="text-sm font-semibold text-foreground">
                Suggested: Add to opportunity &lsquo;
                {suggestedOpportunity.name}&rsquo;
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {suggestion.reason}.
              </p>
            </div>
          ) : null}

          {/* Mode toggle. */}
          <RadioGroup
            value={mode}
            onValueChange={(v) => setMode(v as Mode)}
            className="grid gap-2"
          >
            <label
              htmlFor="mode-existing"
              className={`flex items-start gap-3 rounded-md border bg-background px-3 py-2 ${
                !hasAnyActiveOpps ? "opacity-60" : ""
              }`}
            >
              <RadioGroupItem
                id="mode-existing"
                value="existing"
                className="mt-0.5"
                disabled={!hasAnyActiveOpps}
              />
              <div className="space-y-0.5">
                <p className="text-sm font-medium">
                  Add to existing opportunity
                </p>
                <p className="text-xs text-muted-foreground">
                  {hasAnyActiveOpps
                    ? "Group this RFQ under one of your active opportunities."
                    : "No active opportunities yet — create one below."}
                </p>
              </div>
            </label>
            <label
              htmlFor="mode-new"
              className="flex items-start gap-3 rounded-md border bg-background px-3 py-2"
            >
              <RadioGroupItem
                id="mode-new"
                value="new"
                className="mt-0.5"
              />
              <div className="space-y-0.5">
                <p className="text-sm font-medium">Create new opportunity</p>
                <p className="text-xs text-muted-foreground">
                  Start a fresh opportunity record for this RFQ.
                </p>
              </div>
            </label>
          </RadioGroup>

          {/* Existing-mode picker. */}
          {mode === "existing" ? (
            <div className="space-y-1.5">
              <Label htmlFor="existing-opp">Opportunity</Label>
              <Select
                value={existingOpportunityId ?? ""}
                onValueChange={(v) => setExistingOpportunityId(v ?? "")}
              >
                <SelectTrigger id="existing-opp">
                  <SelectValue placeholder="Pick an opportunity" />
                </SelectTrigger>
                <SelectContent>
                  {activeOpportunities.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.name}
                      <span className="ml-2 text-xs text-muted-foreground">
                        {o.status} · {o.rfqIds.length} RFQ
                        {o.rfqIds.length === 1 ? "" : "s"} · rank {o.rank}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {/* New-mode form. */}
          {mode === "new" ? (
            <div className="space-y-3 rounded-md border bg-background px-4 py-3">
              <div className="space-y-1.5">
                <Label htmlFor="new-opp-name">Name</Label>
                <Input
                  id="new-opp-name"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (e.target.value.trim().length > 0) setNameError(null);
                  }}
                  aria-invalid={!!nameError}
                />
                {nameError ? (
                  <p role="alert" className="text-xs text-destructive">
                    {nameError}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-opp-description">
                  Project description{" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id="new-opp-description"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  rows={2}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-opp-scope">
                  Scope notes{" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id="new-opp-scope"
                  value={newScope}
                  onChange={(e) => setNewScope(e.target.value)}
                  rows={2}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-opp-deadline">
                  Deadline{" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="new-opp-deadline"
                  type="date"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                />
              </div>
              {matchedCompany ? (
                <p className="text-[11px] text-muted-foreground">
                  Sender company derived from match:{" "}
                  <span className="font-medium text-foreground">
                    {matchedCompany.name}
                  </span>
                  .
                </p>
              ) : null}
            </div>
          ) : null}

          {submitError ? (
            <p role="alert" className="text-xs text-destructive">
              {submitError}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={isPending}>
            {isPending
              ? "Working..."
              : mode === "existing"
                ? "Add to opportunity"
                : "Create opportunity and add RFQ"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
