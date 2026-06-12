// app/(app)/bids/[id]/_components/ChangeBidStatusDialog.tsx
//
// Slice 9 / Phase 5 — M3 Change bid status dialog.
//
// Per PRD §15.2:
//   - Title: "Change status for {bid.title}"
//   - Helper: "Current status: {currentStatus}"
//   - Select for new status (all 7 statuses).
//   - Context note textarea — optional but RECOMMENDED for Lost /
//     Cancelled / On Hold transitions (helper copy surfaces this).
//   - Confirm button is destructive for Lost / Cancelled (visual cue).
//   - Dirty cancel via window.confirm.
//
// Lite-mode policy (per plan / task spec): handler accepts ANY
// transition. UI does not strictly hide disallowed targets — admin can
// reverse a mistaken Won, etc.

"use client";

import { useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useChangeBidStatus } from "@/lib/hooks/useBids";
import { useSession } from "@/components/app/session/SessionProvider";
import type { Bid, BidStatus } from "@/lib/api/types";

const BID_STATUS_OPTIONS: { value: BidStatus; label: string }[] = [
  { value: "in_progress", label: "In progress" },
  { value: "submitted", label: "Submitted" },
  { value: "in_negotiations", label: "In negotiations" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
  { value: "on_hold", label: "On hold" },
  { value: "cancelled", label: "Cancelled" },
];

/**
 * Slice 10 / Phase B — Reason note is REQUIRED when transitioning to
 * Cancelled or Lost (symmetry: both are terminal-ish states with
 * material business meaning and dedicated follow-up bubble categories).
 * On hold remains "recommended only".
 */
const NOTE_REQUIRED: ReadonlySet<BidStatus> = new Set<BidStatus>([
  "lost",
  "cancelled",
]);

/** Statuses where the context note is strongly recommended (helper copy). */
const NOTE_RECOMMENDED: ReadonlySet<BidStatus> = new Set<BidStatus>([
  "on_hold",
]);

/** Statuses that get the destructive button styling. */
const DESTRUCTIVE_TARGETS: ReadonlySet<BidStatus> = new Set([
  "lost",
  "cancelled",
]);

interface ChangeBidStatusDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  bid: Bid;
}

export function ChangeBidStatusDialog({
  open,
  onOpenChange,
  bid,
}: ChangeBidStatusDialogProps) {
  const { currentUser } = useSession();
  const changeStatus = useChangeBidStatus();

  const [toStatus, setToStatus] = useState<BidStatus>(bid.status);
  const [contextNote, setContextNote] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Reset on each open (sentinel pattern — repo lint forbids setState in
  // useEffect for trivial sync state).
  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) {
    setLastOpen(true);
    setToStatus(bid.status);
    setContextNote("");
    setSubmitError(null);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  const noteRequired = NOTE_REQUIRED.has(toStatus);
  const noteRecommended = NOTE_RECOMMENDED.has(toStatus);
  const isDestructive = DESTRUCTIVE_TARGETS.has(toStatus);
  const unchanged = toStatus === bid.status;
  const dirty = contextNote.trim().length > 0 || !unchanged;
  const noteMissing = noteRequired && contextNote.trim().length === 0;
  const targetLabel =
    BID_STATUS_OPTIONS.find((o) => o.value === toStatus)?.label ?? toStatus;

  function handleOpenChange(next: boolean) {
    if (!next && dirty && !changeStatus.isPending) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    onOpenChange(next);
  }

  async function handleConfirm() {
    if (unchanged) {
      onOpenChange(false);
      return;
    }
    // Slice 10 / Phase B — Hard validation: Cancelled/Lost require a
    // reason note. Confirm button is also disabled below, but this
    // catches programmatic submits.
    if (noteMissing) {
      setSubmitError(
        `A reason is required when marking this bid as ${targetLabel}.`,
      );
      return;
    }
    try {
      const result = await changeStatus.mutateAsync({
        id: bid.id,
        toStatus,
        contextNote: contextNote.trim() || undefined,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success(`Status changed to ${targetLabel}.`);
      // Slice 10 / Phase B — surface soft warning if the auto-bubble
      // side effect failed (status change still persisted).
      if (result?.bubbleWarning) {
        toast.warning(result.bubbleWarning);
      }
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not change the status. Please try again.",
      );
    }
  }

  const currentLabel =
    BID_STATUS_OPTIONS.find((o) => o.value === bid.status)?.label ??
    bid.status;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change status for {bid.title}</DialogTitle>
          <DialogDescription>
            Current status:{" "}
            <span className="font-medium text-foreground">{currentLabel}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bid-status-select">New status</Label>
            <Select
              value={toStatus}
              onValueChange={(v) => {
                if (v) setToStatus(v as BidStatus);
              }}
            >
              <SelectTrigger id="bid-status-select" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BID_STATUS_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                    {o.value === bid.status ? (
                      <span className="ml-2 text-muted-foreground">
                        (current)
                      </span>
                    ) : null}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bid-status-note">
              {noteRequired
                ? "Reason note (required)"
                : "Context note (optional)"}
            </Label>
            <Textarea
              id="bid-status-note"
              value={contextNote}
              onChange={(e) => {
                setContextNote(e.target.value);
                if (submitError) setSubmitError(null);
              }}
              rows={3}
              aria-invalid={noteMissing && submitError ? true : undefined}
              placeholder={
                noteRequired
                  ? `Why is this bid being marked ${targetLabel}?`
                  : noteRecommended
                    ? "Why is this changing? (recommended for On hold)"
                    : "Add context for the team (optional)."
              }
            />
            {noteRequired ? (
              <p className="text-xs text-muted-foreground">
                This reason will be saved as a follow-up bubble on the bid.
              </p>
            ) : noteRecommended ? (
              <p className="text-xs text-muted-foreground">
                Context note is recommended — captures reason for future
                learning.
              </p>
            ) : null}
          </div>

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
            disabled={changeStatus.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={isDestructive ? "destructive" : "default"}
            onClick={handleConfirm}
            disabled={changeStatus.isPending || unchanged || noteMissing}
          >
            {changeStatus.isPending ? "Changing..." : "Change status"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
