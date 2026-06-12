// app/(app)/rfqs/opportunities/[id]/_components/RejectOpportunityDialog.tsx
//
// Slice 8 / Phase 7 — Reject opportunity dialog (M6 — cascade reject).
//
// Mirrors RejectRfqDialog (Phase 5) doctrine but adapts copy for the
// cascade case. Prominent banner at the top makes the cascade
// unmistakable: rejecting the opportunity also marks every linked RFQ
// (that isn't already terminal) as rejected. A row-per-RFQ summary
// shows current statuses so admin can see which rows will + won't be
// affected.
//
// Per PRD §M6 doctrine: cascade does NOT auto-draft per-RFQ reject
// emails. Admin must visit each RFQ individually to draft + send
// (system never sends email automatically). Helper copy makes this
// explicit so admins do not assume the cascade is "complete".
//
// On confirm: useRejectOpportunity → toast "Opportunity rejected. {N}
// RFQs cascade-rejected." → dialog closes → decision card re-renders
// with rejected summary.

"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { useRejectOpportunity } from "@/lib/hooks/useOpportunities";
import { useSession } from "@/components/app/session/SessionProvider";
import type { Opportunity, RFQ } from "@/lib/api/types";
import { RFQStatusBadge } from "@/app/(app)/rfqs/_components/RFQStatusBadge";

interface RejectOpportunityDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  opportunity: Opportunity;
  linkedRfqs: RFQ[];
}

export function RejectOpportunityDialog({
  open,
  onOpenChange,
  opportunity,
  linkedRfqs,
}: RejectOpportunityDialogProps) {
  const { currentUser } = useSession();
  const rejectOpp = useRejectOpportunity();

  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Reset state when the dialog opens fresh. Avoids setState-in-effect
  // (per repo eslint rule) — same lastOpen sentinel pattern as
  // RejectRfqDialog (Phase 5).
  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) {
    setLastOpen(true);
    setReason("");
    setReasonError(null);
    setSubmitError(null);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  // Split for the banner copy + the row summary.
  const { willCascade, alreadyTerminal } = useMemo(() => {
    const w: RFQ[] = [];
    const t: RFQ[] = [];
    for (const r of linkedRfqs) {
      if (r.status === "rejected" || r.status === "decided") {
        t.push(r);
      } else {
        w.push(r);
      }
    }
    return { willCascade: w, alreadyTerminal: t };
  }, [linkedRfqs]);

  const cascadeCount = willCascade.length;
  const totalCount = linkedRfqs.length;
  const reasonTrimmed = reason.trim();
  const isDirty = reasonTrimmed.length > 0;
  const canSubmit =
    reasonTrimmed.length >= 3 && !rejectOpp.isPending && !!currentUser;

  function handleOpenChange(next: boolean) {
    if (!next && isDirty && !rejectOpp.isPending) {
      const ok = window.confirm(
        "Discard changes? Your internal reason will be lost.",
      );
      if (!ok) return;
    }
    onOpenChange(next);
  }

  async function handleConfirm() {
    if (!currentUser) {
      setSubmitError("Sign in to reject this opportunity.");
      return;
    }
    if (reasonTrimmed.length < 3) {
      setReasonError("Add a short reason (3 characters minimum).");
      return;
    }
    try {
      await rejectOpp.mutateAsync({
        opportunityId: opportunity.id,
        reason: reasonTrimmed,
        actorUserId: currentUser.id,
      });
      toast.success(
        cascadeCount > 0
          ? `Opportunity rejected. ${cascadeCount} RFQ${
              cascadeCount === 1 ? "" : "s"
            } cascade-rejected.`
          : "Opportunity rejected.",
      );
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not reject the opportunity. Please try again.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Reject opportunity</DialogTitle>
          <DialogDescription>
            Mark this opportunity as rejected and cascade the decision to
            any linked RFQs that have not been decided yet.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Cascade banner — prominent. Mirrors RejectRfqDialog doctrine
              banner placement (above the action area so admin reads the
              cascade impact before filling in the reason). */}
          <div
            role="alert"
            aria-label="Cascade reject warning"
            className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 flex-shrink-0 text-destructive"
                aria-hidden
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Rejecting this opportunity will also reject{" "}
                  {cascadeCount === 0
                    ? "no additional RFQs"
                    : `${cascadeCount} linked RFQ${
                        cascadeCount === 1 ? "" : "s"
                      }`}
                  .
                </p>
                <p className="text-xs text-muted-foreground">
                  RFQs already decided or rejected will NOT be re-rejected.
                  We never send email automatically — after rejecting,
                  visit each individual RFQ to draft a reply email.
                </p>
              </div>
            </div>
          </div>

          {/* Linked RFQs summary table. */}
          {totalCount > 0 ? (
            <div className="rounded-md border bg-background">
              <div className="border-b bg-muted/40 px-3 py-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Linked RFQs ({totalCount})
                </p>
              </div>
              <ul className="divide-y">
                {linkedRfqs.map((r) => {
                  const cascading =
                    r.status !== "rejected" && r.status !== "decided";
                  return (
                    <li
                      key={r.id}
                      className="flex items-center justify-between gap-3 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate text-sm text-foreground"
                          title={r.subject}
                        >
                          {r.subject}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {r.senderName?.trim() || r.senderEmail}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <RFQStatusBadge status={r.status} />
                        <span
                          className={`text-[11px] ${
                            cascading
                              ? "text-destructive"
                              : "italic text-muted-foreground"
                          }`}
                        >
                          {cascading ? "Will reject" : "No change"}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {alreadyTerminal.length > 0 ? (
                <div className="border-t bg-muted/30 px-3 py-2">
                  <p className="text-[11px] italic text-muted-foreground">
                    {alreadyTerminal.length} RFQ
                    {alreadyTerminal.length === 1 ? "" : "s"} already in a
                    terminal state — skipped.
                  </p>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs italic text-muted-foreground">
              No RFQs are currently linked to this opportunity.
            </div>
          )}

          {/* Internal reason. */}
          <div className="space-y-2 rounded-md border bg-background px-4 py-3">
            <div>
              <Label
                htmlFor="reject-opp-reason"
                className="text-sm font-medium"
              >
                Why are we rejecting this opportunity?
              </Label>
              <p className="mt-0.5 text-xs text-muted-foreground">
                This stays internal. Used in the audit log and the
                cascade-decision history on each RFQ.
              </p>
            </div>
            <Textarea
              id="reject-opp-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (e.target.value.trim().length >= 3) {
                  setReasonError(null);
                }
              }}
              rows={3}
              placeholder="Wrong region, scope mismatch, conflict of interest, ..."
              aria-invalid={!!reasonError}
              aria-describedby={
                reasonError ? "reject-opp-reason-error" : undefined
              }
            />
            {reasonError ? (
              <p
                id="reject-opp-reason-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {reasonError}
              </p>
            ) : null}
          </div>

          {submitError ? (
            <p role="alert" className="text-xs text-destructive">
              {submitError}
            </p>
          ) : null}
        </div>

        <DialogFooter className="flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-muted-foreground sm:max-w-xs">
            Cascade rejects only update our system. Send any reply emails
            from your own client.
          </p>
          <div className="flex gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={rejectOpp.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirm}
              disabled={!canSubmit}
            >
              {rejectOpp.isPending
                ? "Rejecting..."
                : cascadeCount > 0
                  ? `Mark opportunity and ${cascadeCount} RFQ${
                      cascadeCount === 1 ? "" : "s"
                    } as rejected`
                  : "Mark opportunity as rejected"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
