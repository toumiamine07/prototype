// components/app/home/OnboardingBanner.tsx
//
// Slice 9.6 / Phase 2 — Soft onboarding banner.
//
// Self-contained: calls `useOnboardingProgress()` internally. Returns
// null when setup is already complete or while progress is still
// loading. Full-width banner above the /home page header per plan
// Section 2.5.
//
// No dismiss control — the banner stays visible until setup is done.

"use client";

import Link from "next/link";
import { Rocket } from "lucide-react";

import { useOnboardingProgress } from "@/lib/hooks/useOnboardingProgress";

const TOTAL_STEPS = 7;

export function OnboardingBanner() {
  const { isComplete, isLoading, hasDraft, resumeStep } =
    useOnboardingProgress();

  if (isLoading || isComplete) return null;

  // Completed-step count = (resumeStep - 1) when a draft exists,
  // otherwise 0 (cold-start, nothing done yet).
  const completed = hasDraft ? Math.max(0, resumeStep - 1) : 0;

  return (
    <Link
      href="/onboarding"
      className="flex items-center justify-between gap-4 rounded-md border border-primary/30 bg-primary/10 px-4 py-3 text-foreground transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-center gap-3">
        <Rocket className="size-4 text-primary" aria-hidden />
        <span className="text-sm">
          Finish setting up Red Cedar Steel — {completed} of {TOTAL_STEPS} steps
          complete
        </span>
      </div>
      <span className="text-sm font-medium text-primary">
        Continue setup →
      </span>
    </Link>
  );
}
