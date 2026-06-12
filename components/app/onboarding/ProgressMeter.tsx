// components/app/onboarding/ProgressMeter.tsx
//
// Slice 9.6 Phase 1 — horizontal progress bar + textual label for the
// onboarding index page. Tailwind-only, semantic tokens, no chart lib.
//
// Props:
//   - completedCount: 0..totalCount
//   - totalCount:     denominator (7 for the wizard, but kept generic)
//   - label:          override the default "X of Y steps complete"
//   - className:      layout overrides
//
// Used by:
//   - app/(app)/onboarding/page.tsx (hero panel)
//   - (future) home/OnboardingBanner.tsx may reuse the bar fragment

"use client";

import { cn } from "@/lib/utils";

interface ProgressMeterProps {
  completedCount: number;
  totalCount: number;
  label?: string;
  className?: string;
}

export function ProgressMeter({
  completedCount,
  totalCount,
  label,
  className,
}: ProgressMeterProps) {
  const safeTotal = totalCount > 0 ? totalCount : 1;
  const safeCompleted = Math.max(0, Math.min(completedCount, safeTotal));
  const pct = Math.round((safeCompleted / safeTotal) * 100);
  const displayLabel =
    label ?? `${safeCompleted} of ${safeTotal} steps complete`;

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{displayLabel}</span>
        <span className="text-muted-foreground">{pct}%</span>
      </div>
      <div
        className="h-2 w-full rounded-full bg-muted overflow-hidden"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeTotal}
        aria-valuenow={safeCompleted}
        aria-label={displayLabel}
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
