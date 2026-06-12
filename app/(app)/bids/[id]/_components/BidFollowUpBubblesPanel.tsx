// app/(app)/bids/[id]/_components/BidFollowUpBubblesPanel.tsx
//
// Slice 9 / Phase 7 — Follow-up bubbles panel (P6).
//
// Card wrapper around the BidFollowUpBubblesLog + "Add follow-up" CTA
// that opens the M10 AddFollowUpBubbleDialog. Permission gating reuses
// `canAddBidNotes` per PRD §3.2 (the "notes" capability covers follow-up
// bubbles conceptually).

"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canAddBidNotes } from "@/lib/roles";
import type { Bid } from "@/lib/api/types";
import { BidFollowUpBubblesLog } from "./BidFollowUpBubblesLog";
import { AddFollowUpBubbleDialog } from "./AddFollowUpBubbleDialog";

interface BidFollowUpBubblesPanelProps {
  bid: Bid;
}

export function BidFollowUpBubblesPanel({ bid }: BidFollowUpBubblesPanelProps) {
  const { permissions } = useEffectivePermissions();
  const [open, setOpen] = useState(false);
  const canAdd = !!permissions && canAddBidNotes(permissions);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Follow-up updates</CardTitle>
        <CardDescription>
          Status updates after calls, emails, or events. Categorized for
          later analysis.
        </CardDescription>
        {canAdd ? (
          <CardAction>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Add follow-up
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>
        <BidFollowUpBubblesLog bidId={bid.id} />
      </CardContent>

      {canAdd ? (
        <AddFollowUpBubbleDialog open={open} onOpenChange={setOpen} bid={bid} />
      ) : null}
    </Card>
  );
}
