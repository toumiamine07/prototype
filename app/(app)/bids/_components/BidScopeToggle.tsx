// app/(app)/bids/_components/BidScopeToggle.tsx
//
// Slice 9 / Phase 3 — Global vs My-office scope toggle for the board.
//
// Per PRD §5.1 + §16.1: drives whether the board displays bids across
// every office ("Global view") or narrows to the viewer's office
// ("My office view"). When "My office" is active, the office filter
// Select is disabled and pinned to the viewer's `officeId`.
//
// Default selection (decided by parent):
//   - "Global" for Org Admin / Internal Myte Admin (no fixed office).
//   - "My office" for any user whose `User.officeId` is set.
//   - "Global" fallback if the viewer has no resolvable officeId.
//
// In Phase 3 BOTH modes are available to any user who passes the
// `canViewBids` route gate. PRD §5.1 notes a future gate
// ("hidden when user can't view all offices") which is deferred per
// the task spec.

"use client";

import { Button } from "@/components/ui/button";

export type BidScopeValue = "global" | "my_office";

interface BidScopeToggleProps {
  value: BidScopeValue;
  onValueChange: (next: BidScopeValue) => void;
  /** True when the viewer has no resolvable officeId — "My office"
   *  is disabled and a helper tooltip explains. */
  myOfficeDisabled?: boolean;
}

export function BidScopeToggle({
  value,
  onValueChange,
  myOfficeDisabled = false,
}: BidScopeToggleProps) {
  const myOfficeTitle = myOfficeDisabled
    ? "No office is set on your user profile — Global only."
    : undefined;

  return (
    <div
      className="inline-flex items-center rounded-md border bg-card p-0.5"
      role="group"
      aria-label="Bid board scope"
    >
      <Button
        type="button"
        size="sm"
        variant={value === "global" ? "default" : "ghost"}
        className="h-7 px-3 text-xs"
        onClick={() => onValueChange("global")}
        aria-pressed={value === "global"}
      >
        Global view
      </Button>
      <Button
        type="button"
        size="sm"
        variant={value === "my_office" ? "default" : "ghost"}
        className="h-7 px-3 text-xs"
        onClick={() => onValueChange("my_office")}
        aria-pressed={value === "my_office"}
        disabled={myOfficeDisabled}
        title={myOfficeTitle}
      >
        My office view
      </Button>
    </div>
  );
}
