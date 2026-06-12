// app/(app)/rfqs/_components/RFQStatusBadge.tsx
//
// Slice 8 / Phase 3 — Shared RFQ status badge.
// Slice 9.5 / Phase C — Now a thin delegate to the canonical
// `<StatusBadge kind="rfq" />`. Every RFQ status callsite picks up the
// shared tone-class system without any callsite edits. Public API
// (`{ status, className }`) preserved.

"use client";

import { StatusBadge } from "@/components/app/status/StatusBadge";
import type { RFQStatus } from "@/lib/api/types";

interface RFQStatusBadgeProps {
  status: RFQStatus;
  className?: string;
}

export function RFQStatusBadge({ status, className }: RFQStatusBadgeProps) {
  return <StatusBadge status={status} kind="rfq" className={className} />;
}
