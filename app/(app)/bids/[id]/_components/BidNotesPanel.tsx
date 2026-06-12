// app/(app)/bids/[id]/_components/BidNotesPanel.tsx
//
// Slice 9 / Phase 7 — Notes panel (P5).
//
// Card wrapper around the BidNotesLog (the 8th instance of the
// polymorphic notes-log pattern). The log handles the composer +
// append-only list + permission gating.
//
// @-mention extraction lands in Phase 8 alongside the notification
// firing wire-up; the note record itself is captured here in Phase 7.

"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Bid } from "@/lib/api/types";
import { BidNotesLog } from "./BidNotesLog";

interface BidNotesPanelProps {
  bid: Bid;
}

export function BidNotesPanel({ bid }: BidNotesPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Notes</CardTitle>
        <CardDescription>
          Running log of free-form observations. For status updates use
          the follow-up bubbles panel below.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <BidNotesLog bidId={bid.id} />
      </CardContent>
    </Card>
  );
}
