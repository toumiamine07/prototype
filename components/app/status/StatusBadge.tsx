// components/app/status/StatusBadge.tsx
//
// Slice 9.5 / Phase C — Canonical status badge.
//
// Single source of truth for rendering a Bid / Opportunity / RFQ status as
// a tone-coded chip. Replaces the ad-hoc shadcn <Badge variant=...> calls
// scattered across the three domain-specific helpers (`BidStatusBadge`,
// `RFQStatusBadge`, `OpportunityStatusBadge`) — those helpers now delegate
// here, preserving every callsite verbatim while giving them the new
// status color tokens (`bg-status-won`, `bg-status-lost`, etc.).
//
// API:
//   <StatusBadge status="in_progress" kind="bid" />
//
// Status strings are normalized internally (`_` → `-`) before lookup, so
// callers pass the raw store value. Unknown statuses fall back to the
// `neutral` tone (no throw — keeps the UI tolerant of future enum drift).

import type {
  AddendumStatus,
  BidStatus,
  OpportunityStatus,
  RFQStatus,
} from "@/lib/api/types";

type StatusTone =
  | "won"
  | "lost"
  | "in-progress"
  | "draft"
  | "warning"
  | "info"
  | "neutral";

const TONE_CLASSES: Record<StatusTone, string> = {
  won: "bg-status-won/15 text-status-won border-status-won/30",
  lost: "bg-status-lost/15 text-status-lost border-status-lost/30",
  "in-progress":
    "bg-status-in-progress/15 text-status-in-progress border-status-in-progress/30",
  draft:
    "bg-status-draft text-status-draft-foreground border-border",
  warning:
    "bg-status-warning/15 text-status-warning border-status-warning/40",
  info: "bg-status-info/15 text-status-info border-status-info/30",
  neutral: "bg-muted text-muted-foreground border-border",
};

// ---- per-kind mapping tables -------------------------------------------------
// Keys are the normalized form (snake_case → kebab-case via .replace).

const BID_TONE: Record<string, StatusTone> = {
  "in-progress": "in-progress",
  submitted: "info",
  "in-negotiations": "warning",
  won: "won",
  lost: "lost",
  "on-hold": "warning",
  cancelled: "neutral",
  // Plan-listed forward-compat values (not currently in the BidStatus
  // union but tolerated for forward compat):
  draft: "draft",
  withdrawn: "neutral",
};

const OPPORTUNITY_TONE: Record<string, StatusTone> = {
  new: "info",
  "under-review": "in-progress",
  "partially-accepted": "warning",
  accepted: "won",
  rejected: "lost",
  "converted-to-bid": "won",
  archived: "neutral",
  "on-hold": "warning",
  // Plan-listed forward-compat values:
  qualifying: "info",
  quoted: "in-progress",
  negotiating: "warning",
  won: "won",
  lost: "lost",
  stalled: "warning",
};

// Slice 10 / Phase D — Addendum review queue chip vocabulary.
//   unmatched → warning (amber — needs admin attention)
//   matched   → won     (green — review queue work is done)
//   dismissed → neutral (gray — out of the work queue, retrievable)
const ADDENDUM_TONE: Record<string, StatusTone> = {
  unmatched: "warning",
  matched: "won",
  dismissed: "neutral",
};

const RFQ_TONE: Record<string, StatusTone> = {
  new: "info",
  "needs-review": "warning",
  matched: "in-progress",
  "in-opportunity": "info",
  decided: "won",
  rejected: "lost",
  archived: "neutral",
  // Plan-listed forward-compat values:
  triaging: "in-progress",
  accepted: "won",
  declined: "lost",
  expired: "neutral",
  duplicate: "neutral",
  spam: "neutral",
};

interface StatusBadgeProps {
  status:
    | BidStatus
    | OpportunityStatus
    | RFQStatus
    | AddendumStatus
    | string;
  kind: "bid" | "opportunity" | "rfq" | "addendum";
  className?: string;
}

const BASE_CLASSES =
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide tabular-nums whitespace-nowrap";

export function StatusBadge({ status, kind, className }: StatusBadgeProps) {
  const normalized = String(status).replace(/_/g, "-").toLowerCase();
  const table =
    kind === "bid"
      ? BID_TONE
      : kind === "opportunity"
        ? OPPORTUNITY_TONE
        : kind === "addendum"
          ? ADDENDUM_TONE
          : RFQ_TONE;
  const tone: StatusTone = table[normalized] ?? "neutral";
  const toneClass = TONE_CLASSES[tone];
  const label = String(status).replace(/_/g, " ");

  return (
    <span
      className={[BASE_CLASSES, toneClass, className].filter(Boolean).join(" ")}
    >
      {label}
    </span>
  );
}
