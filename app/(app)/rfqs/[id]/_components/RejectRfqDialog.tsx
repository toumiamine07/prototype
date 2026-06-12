// app/(app)/rfqs/[id]/_components/RejectRfqDialog.tsx
//
// Slice 8 / Phase 5 — Reject RFQ dialog (M3).
//
// PM-REVIEW GATE per Slice 8 plan §R6:
//   The "we never send email automatically" doctrine MUST be visually
//   unmistakable. This is the most-PM-walked decision in Slice 8.
//
// Layout (top → bottom):
//   1. DOCTRINE BANNER — prominent Card with bg-muted, mail/arrow icon,
//      heading "We never send email automatically.", body explaining
//      that the system only updates internal state. NON-DISMISSABLE,
//      sits ABOVE the email draft so admin sees it before reading the
//      drafted reply.
//   2. Drafted email card — editable subject + body (pre-filled via
//      `composeRejectEmail` pure helper) + "Copy email text" button.
//   3. Internal reason card — REQUIRED textarea, stays internal, used
//      in audit log + decision history.
//   4. Footer — Cancel + "Mark RFQ as rejected" (destructive variant).
//      Helper text near the button reinforces the doctrine one more
//      time: "This only updates our system. Remember to copy and send
//      the email from your own client."
//
// On Confirm:
//   - useRejectRfq({ rfqId, reason, draftedEmailSubject, draftedEmailBody })
//   - Toast: "RFQ rejected."
//   - Dialog closes; detail page re-renders with rejected decision card.
//
// Dirty cancel:
//   - If reason filled OR draft edited from initial template → window.confirm.

"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Mail, ArrowRight } from "lucide-react";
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
import { useRejectRfq } from "@/lib/hooks/useRFQs";
import { useSession } from "@/components/app/session/SessionProvider";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { composeRejectEmail } from "@/lib/rfq/rejectDraft";
import type { RFQ } from "@/lib/api/types";

interface RejectRfqDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  rfq: RFQ;
}

export function RejectRfqDialog({
  open,
  onOpenChange,
  rfq,
}: RejectRfqDialogProps) {
  const { currentUser } = useSession();
  const organizationQuery = useOrganization();
  const organization = organizationQuery.data ?? null;
  const rejectRfq = useRejectRfq();

  // Compute the initial draft once per open. Edits track separately so
  // we can detect dirty state on cancel.
  const initialDraft = useMemo(
    () =>
      composeRejectEmail({
        rfq,
        currentUser: currentUser
          ? { firstName: currentUser.firstName, lastName: currentUser.lastName }
          : null,
        organization: organization
          ? { name: organization.name, legalName: organization.legalName }
          : null,
      }),
    [rfq, currentUser, organization],
  );

  // Track the open/close transition via a derived signal so we reset
  // state during render when the dialog opens fresh (e.g. closed then
  // reopened for a different RFQ, or session-switch via Cmd+K
  // mid-flow). Avoids setState-in-effect.
  const [lastOpen, setLastOpen] = useState(false);
  const [subject, setSubject] = useState(initialDraft.subject);
  const [body, setBody] = useState(initialDraft.body);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (open && !lastOpen) {
    setLastOpen(true);
    setSubject(initialDraft.subject);
    setBody(initialDraft.body);
    setReason("");
    setReasonError(null);
    setSubmitError(null);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  const reasonTrimmed = reason.trim();
  const isDirty =
    reasonTrimmed.length > 0 ||
    subject !== initialDraft.subject ||
    body !== initialDraft.body;
  const canSubmit =
    reasonTrimmed.length >= 3 && !rejectRfq.isPending && !!currentUser;

  function handleOpenChange(next: boolean) {
    if (!next && isDirty) {
      const ok = window.confirm(
        "Discard changes? Your edits to the drafted email and the internal reason will be lost.",
      );
      if (!ok) return;
    }
    onOpenChange(next);
  }

  async function handleCopyEmail() {
    const text = `Subject: ${subject}\n\n${body}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard.");
    } catch {
      toast.error("Could not copy to clipboard. Select the text manually.");
    }
  }

  async function handleConfirm() {
    if (!currentUser) {
      setSubmitError("Sign in to mark this RFQ as rejected.");
      return;
    }
    if (reasonTrimmed.length < 3) {
      setReasonError("Add a short reason (3 characters minimum).");
      return;
    }
    try {
      await rejectRfq.mutateAsync({
        rfqId: rfq.id,
        reason: reasonTrimmed,
        draftedEmailSubject: subject,
        draftedEmailBody: body,
        actorUserId: currentUser.id,
      });
      toast.success("RFQ rejected.");
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not mark the RFQ as rejected. Please try again.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Reject {rfq.subject}</DialogTitle>
          <DialogDescription>
            Mark this RFQ as rejected and capture the internal reason. The
            drafted reply email below is for your reference only.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* (1) Doctrine banner — PM-REVIEW GATE.
              Sits ABOVE the email draft on purpose: admin reads "we
              never send email automatically" before being tempted to
              treat the drafted text as outbound. */}
          <div
            role="note"
            aria-label="Email-sending doctrine reminder"
            className="rounded-md border border-border bg-muted px-4 py-3"
          >
            <div className="flex items-start gap-3">
              <div className="flex flex-shrink-0 items-center gap-1 pt-0.5 text-foreground">
                <Mail className="h-4 w-4" aria-hidden />
                <ArrowRight className="h-3 w-3" aria-hidden />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  We never send email automatically.
                </p>
                <p className="text-sm text-muted-foreground">
                  Below is a drafted reply email. Review or edit it, then
                  copy and send from your own email client when you&apos;re
                  ready.
                </p>
              </div>
            </div>
          </div>

          {/* (2) Drafted email card. */}
          <div className="space-y-3 rounded-md border bg-background px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Drafted reply email
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="reject-subject">Subject</Label>
              <Input
                id="reject-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reject-body">Body</Label>
              <Textarea
                id="reject-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={12}
              />
            </div>
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopyEmail}
              >
                Copy email text
              </Button>
            </div>
          </div>

          {/* (3) Internal reason card. */}
          <div className="space-y-2 rounded-md border bg-background px-4 py-3">
            <div>
              <Label htmlFor="reject-reason" className="text-sm font-medium">
                Why are we rejecting this RFQ?
              </Label>
              <p className="mt-0.5 text-xs text-muted-foreground">
                This stays internal. Used in audit log and decision history.
              </p>
            </div>
            <Textarea
              id="reject-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (e.target.value.trim().length >= 3) {
                  setReasonError(null);
                }
              }}
              rows={3}
              placeholder="Outside our service area, low signal, wrong scope, ..."
              aria-invalid={!!reasonError}
              aria-describedby={reasonError ? "reject-reason-error" : undefined}
            />
            {reasonError ? (
              <p
                id="reject-reason-error"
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
            This only updates our system. Remember to copy and send the
            email from your own client.
          </p>
          <div className="flex gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={rejectRfq.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirm}
              disabled={!canSubmit}
            >
              {rejectRfq.isPending ? "Rejecting..." : "Mark RFQ as rejected"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
