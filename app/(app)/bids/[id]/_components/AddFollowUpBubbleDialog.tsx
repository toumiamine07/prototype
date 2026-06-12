// app/(app)/bids/[id]/_components/AddFollowUpBubbleDialog.tsx
//
// Slice 9 / Phase 7 — Add follow-up bubble dialog (M10).
//
// Per PRD §5.9 + §18.2 + task spec:
//   - Category Select (required): 7 categories from BidFollowUpCategory.
//   - Body textarea (required, min 3 chars).
//   - Conditional sub-fields when category === 'lost_reason':
//     "Lost by approximate range" + "Who won if known" (both optional
//     text), bundled into the metadata blob.
//   - Cancel + Save buttons; dirty cancel via window.confirm.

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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSession } from "@/components/app/session/SessionProvider";
import { useAddBidFollowUpBubble } from "@/lib/hooks/useBidFollowUpBubbles";
import type { Bid, BidFollowUpCategory } from "@/lib/api/types";

interface AddFollowUpBubbleDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  bid: Bid;
}

const CATEGORY_OPTIONS: { value: BidFollowUpCategory; label: string }[] = [
  { value: "sent_proposal", label: "Sent proposal" },
  { value: "got_feedback", label: "Got feedback" },
  { value: "on_hold_reason", label: "On hold reason" },
  { value: "lost_reason", label: "Lost reason" },
  { value: "won_notes", label: "Won notes" },
  { value: "cancelled_reason", label: "Cancelled reason" },
  { value: "general_update", label: "General update" },
];

export function AddFollowUpBubbleDialog({
  open,
  onOpenChange,
  bid,
}: AddFollowUpBubbleDialogProps) {
  const { currentUser } = useSession();
  const addBubble = useAddBidFollowUpBubble();

  const [category, setCategory] = useState<BidFollowUpCategory | "">("");
  const [body, setBody] = useState("");
  const [lostByApproxRange, setLostByApproxRange] = useState("");
  const [whoWonIfKnown, setWhoWonIfKnown] = useState("");
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Reset on open transitions.
  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) {
    setLastOpen(true);
    setCategory("");
    setBody("");
    setLostByApproxRange("");
    setWhoWonIfKnown("");
    setCategoryError(null);
    setBodyError(null);
    setSubmitError(null);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  const dirty = useMemo(
    () =>
      category.length > 0 ||
      body.length > 0 ||
      lostByApproxRange.length > 0 ||
      whoWonIfKnown.length > 0,
    [category, body, lostByApproxRange, whoWonIfKnown],
  );

  function handleOpenChange(next: boolean) {
    if (!next && dirty && !addBubble.isPending) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    onOpenChange(next);
  }

  async function handleSave() {
    let valid = true;
    if (!category) {
      setCategoryError("Pick a category.");
      valid = false;
    } else {
      setCategoryError(null);
    }
    const trimmedBody = body.trim();
    if (trimmedBody.length < 3) {
      setBodyError("Body must be at least 3 characters.");
      valid = false;
    } else {
      setBodyError(null);
    }
    if (!valid || !currentUser) return;

    const metadata: Record<string, unknown> | undefined =
      category === "lost_reason"
        ? {
            ...(lostByApproxRange.trim()
              ? { lostByApproxRange: lostByApproxRange.trim() }
              : {}),
            ...(whoWonIfKnown.trim()
              ? { whoWonIfKnown: whoWonIfKnown.trim() }
              : {}),
          }
        : undefined;

    try {
      await addBubble.mutateAsync({
        bidId: bid.id,
        authorUserId: currentUser.id,
        category: category as BidFollowUpCategory,
        body: trimmedBody,
        metadata:
          metadata && Object.keys(metadata).length > 0 ? metadata : undefined,
        actorUserId: currentUser.id,
      });
      toast.success("Follow-up added.");
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not add the follow-up. Please try again.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{`Add follow-up to ${bid.title}`}</DialogTitle>
          <DialogDescription>
            Categorized status update. Used for later analysis (won/lost
            patterns, reasons for hold, etc.).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="followup-category">Category</Label>
            <Select
              value={category ?? ""}
              onValueChange={(v) => {
                setCategory((v ?? "") as BidFollowUpCategory | "");
                if (v) setCategoryError(null);
              }}
            >
              <SelectTrigger id="followup-category" className="w-full">
                <SelectValue placeholder="Pick a category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORY_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {categoryError ? (
              <p role="alert" className="text-xs text-destructive">
                {categoryError}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="followup-body">Update</Label>
            <Textarea
              id="followup-body"
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                if (bodyError && e.target.value.trim().length >= 3) {
                  setBodyError(null);
                }
              }}
              rows={3}
              placeholder="What happened?"
              aria-invalid={!!bodyError}
            />
            {bodyError ? (
              <p role="alert" className="text-xs text-destructive">
                {bodyError}
              </p>
            ) : null}
          </div>

          {category === "lost_reason" ? (
            <div className="space-y-3 rounded-md border bg-muted/30 px-3 py-2">
              <p className="text-[11px] font-medium text-muted-foreground">
                Lost reason details (optional)
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="followup-lost-by" className="text-xs">
                  Lost by approximate range
                </Label>
                <Input
                  id="followup-lost-by"
                  value={lostByApproxRange}
                  onChange={(e) => setLostByApproxRange(e.target.value)}
                  placeholder="e.g. $50k - $100k"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="followup-who-won" className="text-xs">
                  Who won if known
                </Label>
                <Input
                  id="followup-who-won"
                  value={whoWonIfKnown}
                  onChange={(e) => setWhoWonIfKnown(e.target.value)}
                  placeholder="e.g. Acme Steel"
                />
              </div>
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
            disabled={addBubble.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={addBubble.isPending}
          >
            {addBubble.isPending ? "Adding..." : "Add follow-up"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
