// app/(app)/rfqs/opportunities/_components/OpportunityStatusBadge.tsx
//
// Slice 8 / Phase 6 — Reusable opportunity status badge.
// Slice 9.5 / Phase C — Now a thin delegate to the canonical
// `<StatusBadge kind="opportunity" />`. Every opportunity status
// callsite picks up the shared tone-class system without callsite edits.
// Public API (`{ status, className }`) preserved.

"use client";

import { StatusBadge } from "@/components/app/status/StatusBadge";
import type { OpportunityStatus } from "@/lib/api/types";

interface OpportunityStatusBadgeProps {
  status: OpportunityStatus;
  className?: string;
}

export function OpportunityStatusBadge({
  status,
  className,
}: OpportunityStatusBadgeProps) {
  return (
    <StatusBadge status={status} kind="opportunity" className={className} />
  );
}
