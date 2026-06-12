// app/(app)/rfqs/opportunities/[id]/_components/ConvertOpportunityToBidDialog.tsx
//
// Slice 8 / Phase 7 — Convert opportunity to bid (S5 "Create Bid from
// this opportunity").
//
// Confirms the bid name (pre-filled from opportunity.name), then calls
// `useCreateBidFromOpportunity` which:
//   - creates a placeholder Bid (Slice 9 fleshes out the shape),
//   - links opportunity.bidId,
//   - flips opportunity.status to 'converted_to_bid',
//   - emits bid.created_from_opportunity + opportunity.converted_to_bid.
//
// On confirm, toast surfaces the Slice 9 handoff: bid detail page lands
// in Bundled Slice 9 (no router push in Phase 7 — the page would 404).
// The decision card on the opportunity detail surface re-renders to
// show the "Bid created" summary.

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
import { useCreateBidFromOpportunity } from "@/lib/hooks/useOpportunities";
import { useSession } from "@/components/app/session/SessionProvider";
import type { Opportunity } from "@/lib/api/types";

interface ConvertOpportunityToBidDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  opportunity: Opportunity;
}

export function ConvertOpportunityToBidDialog({
  open,
  onOpenChange,
  opportunity,
}: ConvertOpportunityToBidDialogProps) {
  const { currentUser } = useSession();
  const createBid = useCreateBidFromOpportunity();

  const [name, setName] = useState(opportunity.name);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Reset state when the dialog opens fresh (avoid setState-in-effect).
  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) {
    setLastOpen(true);
    setName(opportunity.name);
    setSubmitError(null);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  const trimmed = name.trim();
  const isDirty = trimmed !== opportunity.name;
  const canSubmit = trimmed.length > 0 && !createBid.isPending;

  function handleOpenChange(next: boolean) {
    if (!next && isDirty && !createBid.isPending) {
      const ok = window.confirm("Discard changes? Your bid name edit will be lost.");
      if (!ok) return;
    }
    onOpenChange(next);
  }

  async function handleConfirm() {
    if (!canSubmit) return;
    try {
      await createBid.mutateAsync({
        opportunityId: opportunity.id,
        name: trimmed,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success(
        "Bid created from opportunity. (Bid detail page lands in Bundled Slice 9.)",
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
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create bid from this opportunity</DialogTitle>
          <DialogDescription>
            A placeholder bid record is created and linked to this
            opportunity. The full bid detail page ships in Bundled Slice 9.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="convert-bid-name">Bid name</Label>
            <Input
              id="convert-bid-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Pre-filled from opportunity name"
            />
            <p className="text-[11px] text-muted-foreground">
              Pre-filled from the opportunity name. Edit if needed.
            </p>
          </div>

          <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            Linked RFQs ({opportunity.rfqIds.length}) stay grouped under this
            opportunity. The opportunity status flips to{" "}
            <span className="font-medium text-foreground">
              Converted to bid
            </span>
            .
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
