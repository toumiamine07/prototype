// app/(app)/rfqs/[id]/_components/CreateBidFromRfqDialog.tsx
//
// Slice 8 / Phase 5 — Create Bid directly from RFQ dialog (M5).
//
// Direct bid path — skips the opportunity grouping step. Use when an
// RFQ is clearly a standalone bid candidate and grouping into an
// opportunity adds no value.
//
// Layout:
//   - Helper text explaining the direct path.
//   - Bid name (required, pre-filled from RFQ subject).
//   - Helper note: "The bid detail page lands in Bundled Slice 9."
//   - Cancel + "Create bid" footer.
//
// On Confirm:
//   - useCreateBidFromRfq({ rfqId, name })
//   - Toast "Bid created from RFQ. (Bid detail page lands in Bundled Slice 9.)"
//   - Dialog closes; RFQ detail page now shows Bid Created decision.
//
// Note: routing to /bids/[id] is OUT of scope this phase. Stay on RFQ
// detail with the updated decision card.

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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateBidFromRfq } from "@/lib/hooks/useRFQs";
import { useSession } from "@/components/app/session/SessionProvider";
import type { RFQ } from "@/lib/api/types";

interface CreateBidFromRfqDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  rfq: RFQ;
}

export function CreateBidFromRfqDialog({
  open,
  onOpenChange,
  rfq,
}: CreateBidFromRfqDialogProps) {
  const { currentUser } = useSession();
  const createBid = useCreateBidFromRfq();

  // Reset on open via render-phase signal (avoids setState-in-effect).
  const [lastOpen, setLastOpen] = useState(false);
  const [name, setName] = useState(rfq.subject);
  const [nameError, setNameError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (open && !lastOpen) {
    setLastOpen(true);
    setName(rfq.subject);
    setNameError(null);
    setSubmitError(null);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  const isDirty = name.trim() !== rfq.subject.trim();
  const trimmed = name.trim();
  const canSubmit =
    trimmed.length > 0 && !createBid.isPending && !!currentUser;

  function handleOpenChange(next: boolean) {
    if (!next && isDirty) {
      const ok = window.confirm(
        "Discard changes? Your edits to the bid name will be lost.",
      );
      if (!ok) return;
    }
    onOpenChange(next);
  }

  async function handleConfirm() {
    if (!currentUser) {
      setSubmitError("Sign in to create a bid.");
      return;
    }
    if (trimmed.length === 0) {
      setNameError("Name the bid.");
      return;
    }
    try {
      await createBid.mutateAsync({
        rfqId: rfq.id,
        name: trimmed,
        actorUserId: currentUser.id,
      });
      toast.success(
        "Bid created from RFQ. (Bid detail page lands in Bundled Slice 9.)",
      );
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not create the bid. Please try again.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create bid directly</DialogTitle>
          <DialogDescription>
            Create a bid directly from this RFQ without grouping it into
            an opportunity first. Use this when the RFQ is clearly a
            standalone bid candidate.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="bid-name">Bid name</Label>
            <Input
              id="bid-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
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
          <p className="text-[11px] text-muted-foreground">
            The bid detail page lands in Bundled Slice 9. For now, the
            bid record will be created with a placeholder status.
          </p>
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
            disabled={createBid.isPending}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={!canSubmit}>
            {createBid.isPending ? "Creating..." : "Create bid"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
