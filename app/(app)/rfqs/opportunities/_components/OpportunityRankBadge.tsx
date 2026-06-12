// app/(app)/rfqs/opportunities/_components/OpportunityRankBadge.tsx
//
// Slice 8 / Phase 6 — Reusable opportunity rank chip.
//
// Used on the opportunity board (cards) and on the opportunity detail
// header. Maps a 0..100 numeric rank to a low/medium/high tier and a
// shadcn Badge variant (no hex codes — token-only).
//
// Tier thresholds (judgment call documented per task brief):
//   - 0..33   → low      → outline + muted text
//   - 34..66  → medium   → secondary
//   - 67..100 → high     → default (primary positive)
//
// We expose `rank` as the source-of-truth label so admins always see
// the precise number (e.g. "95 · High") even when sorting collapses
// many opportunities into the same tier.

"use client";

import { Badge } from "@/components/ui/badge";

export type OpportunityRankTier = "low" | "medium" | "high";

interface OpportunityRankBadgeProps {
  rank: number;
  className?: string;
  /** When true, only the tier label renders (no numeric prefix). */
  hideNumber?: boolean;
}

export function tierForRank(rank: number): OpportunityRankTier {
  const clamped = Math.max(0, Math.min(100, Math.round(rank)));
  if (clamped <= 33) return "low";
  if (clamped <= 66) return "medium";
  return "high";
}

export function OpportunityRankBadge({
  rank,
  className,
  hideNumber,
}: OpportunityRankBadgeProps) {
  const tier = tierForRank(rank);
  const number = Math.max(0, Math.min(100, Math.round(rank)));
  const base = "text-[10px] uppercase tracking-wide";
  const cls = className ? `${base} ${className}` : base;
  const label = hideNumber
    ? tierLabel(tier)
    : `${number} · ${tierLabel(tier)}`;

  switch (tier) {
    case "high":
      return (
        <Badge
          variant="default"
          className={cls}
          title={`Rank ${number} — high priority`}
        >
          {label}
        </Badge>
      );
    case "medium":
      return (
        <Badge
          variant="secondary"
          className={cls}
          title={`Rank ${number} — standard priority`}
        >
          {label}
        </Badge>
      );
    case "low":
    default:
      return (
        <Badge
          variant="outline"
          className={`${cls} text-muted-foreground`}
          title={`Rank ${number} — low priority`}
        >
          {label}
        </Badge>
      );
  }
}

function tierLabel(tier: OpportunityRankTier): string {
  switch (tier) {
    case "high":
      return "High";
    case "medium":
      return "Medium";
    case "low":
    default:
      return "Low";
  }
}
