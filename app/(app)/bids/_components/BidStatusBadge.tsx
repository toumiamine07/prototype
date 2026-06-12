// app/(app)/bids/_components/BidStatusBadge.tsx
//
// Slice 9 / Phase 3 — Shared bid status chip.
// Slice 9.5 / Phase C — Now a thin delegate to the canonical
// `<StatusBadge kind="bid" />` so every bid status callsite picks up the
// shared tone-class system (won = green, lost = muted gray, in_progress
// = brand red, etc.) without touching any callsite. The public API
// (`{ status, className }`) is preserved verbatim.

"use client";

import { StatusBadge } from "@/components/app/status/StatusBadge";
import type { BidStatus } from "@/lib/api/types";

interface BidStatusBadgeProps {
  status: BidStatus;
  className?: string;
}

export function BidStatusBadge({ status, className }: BidStatusBadgeProps) {
  return <StatusBadge status={status} kind="bid" className={className} />;
}
