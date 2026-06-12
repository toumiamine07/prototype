// components/app/wizard/WizardShell.tsx
//
// Visual + interaction shell for the org-onboarding wizard. Renders:
//   - segmented numbered progress (1..7) with the active step highlighted
//   - step heading (label + blurb)
//   - content slot (the step screen)
//   - footer with Back / Next (Next swaps to "Finish" on S7)
//
// Stateless: the parent owns currentStep + nav handlers. Lite mode — no
// animated transitions, no per-step validation surface (each step page
// owns its own form + can disable Next via the `nextDisabled` prop).

"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import {
  TOTAL_WIZARD_STEPS,
  WIZARD_STEPS,
  type WizardStepDef,
} from "@/app/(app)/onboarding/_lib/steps";

interface WizardShellProps {
  current: WizardStepDef;
  onBack?: () => void;
  onNext?: () => void;
  /** Disable Next (per-step validation hook). Defaults to false. */
  nextDisabled?: boolean;
  /** Override the Next label (defaults to "Next", "Finish" on S7). */
  nextLabel?: string;
  /** Override the Back label (defaults to "Back"). */
  backLabel?: string;
  /** Hide the footer entirely (e.g. step screen renders its own CTA). */
  hideFooter?: boolean;
  children: ReactNode;
}

export function WizardShell({
  current,
  onBack,
  onNext,
  nextDisabled = false,
  nextLabel,
  backLabel = "Back",
  hideFooter = false,
  children,
}: WizardShellProps) {
  const isFirst = current.id === 1;
  const isLast = current.id === TOTAL_WIZARD_STEPS;
  const resolvedNextLabel = nextLabel ?? (isLast ? "Finish" : "Next");
  const pct = Math.round((current.id / TOTAL_WIZARD_STEPS) * 100);

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-8">
      <WizardProgress currentId={current.id} pct={pct} />

      <header className="mt-8 space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Step {current.id} of {TOTAL_WIZARD_STEPS}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {current.label}
        </h1>
        <p className="text-sm text-muted-foreground">{current.blurb}</p>
      </header>

      <section className="mt-6">{children}</section>

      {hideFooter ? null : (
        <footer className="mt-8 flex items-center justify-between border-t pt-4">
          <Button
            variant="outline"
            onClick={onBack}
            disabled={isFirst || !onBack}
          >
            {backLabel}
          </Button>
          <Button onClick={onNext} disabled={nextDisabled || !onNext}>
            {resolvedNextLabel}
          </Button>
        </footer>
      )}
    </div>
  );
}

function WizardProgress({
  currentId,
  pct,
}: {
  currentId: number;
  pct: number;
}) {
  return (
    <div className="space-y-3">
      {/* Linear progress bar — coarse-grained completion signal. */}
      <Progress value={pct} aria-label="Onboarding progress" />

      {/* Segmented step dots — fine-grained step-by-step indicator. */}
      <ol className="flex items-center gap-2">
        {WIZARD_STEPS.map((s) => {
          const isCurrent = s.id === currentId;
          const isPast = s.id < currentId;
          return (
            <li
              key={s.id}
              className="flex items-center gap-2"
              aria-current={isCurrent ? "step" : undefined}
            >
              <span
                className={cn(
                  "inline-flex size-6 items-center justify-center rounded-full border text-xs font-medium",
                  isCurrent
                    ? "border-primary bg-primary text-primary-foreground"
                    : isPast
                      ? "border-primary/60 bg-primary/10 text-primary"
                      : "border-border bg-background text-muted-foreground",
                )}
                title={s.label}
              >
                {s.id}
              </span>
              <span
                className={cn(
                  "hidden text-xs sm:inline",
                  isCurrent
                    ? "font-medium text-foreground"
                    : "text-muted-foreground",
                )}
              >
                {s.label}
              </span>
              {s.id < TOTAL_WIZARD_STEPS ? (
                <span className="hidden h-px w-3 bg-border sm:inline-block" />
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
