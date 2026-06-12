// components/app/onboarding/StepChecklist.tsx
//
// Slice 9.6 Phase 1 — read-mostly checklist of the 7 onboarding wizard
// steps with status icons + a "Resume" link on the current row.
//
// Status derivation (per plan §1):
//   - if isComplete           → every row is "done"
//   - if currentStepId == null → every row is "pending" (cold start)
//   - otherwise per row:
//       step.id < currentStepId  → done
//       step.id === currentStepId → current
//       step.id > currentStepId  → pending
//
// Props:
//   - steps:         the canonical WIZARD_STEPS array (kept as a prop so
//                    the caller can pass a sliced/filtered list later).
//   - currentStepId: 1-based; null when complete or not started.
//   - isComplete:    overrides per-step status to "done" for every row.
//   - showResumeLink: hide the "Resume" affordance for read-only renders
//                    (used by home-other-owner / home-cannot-onboard).
//   - className:     layout overrides

"use client";

import Link from "next/link";
import { CheckCircle2, Circle, PlayCircle } from "lucide-react";
import {
  routeForStep,
  type WizardStepDef,
} from "@/app/(app)/onboarding/_lib/steps";
import { cn } from "@/lib/utils";

type StepStatus = "done" | "current" | "pending";

interface StepChecklistProps {
  steps: readonly WizardStepDef[];
  currentStepId: number | null;
  isComplete: boolean;
  showResumeLink?: boolean;
  className?: string;
}

export function StepChecklist({
  steps,
  currentStepId,
  isComplete,
  showResumeLink = true,
  className,
}: StepChecklistProps) {
  return (
    <ol className={cn("divide-y rounded-lg border bg-card", className)}>
      {steps.map((step) => {
        const status = statusFor(step.id, currentStepId, isComplete);
        return (
          <li
            key={step.id}
            className="flex items-start gap-3 px-4 py-3"
            aria-current={status === "current" ? "step" : undefined}
          >
            <StatusIcon status={status} />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2">
                <span
                  className={cn(
                    "text-xs font-mono tabular-nums",
                    status === "pending"
                      ? "text-muted-foreground"
                      : "text-foreground/70",
                  )}
                >
                  {step.id}.
                </span>
                <span
                  className={cn(
                    "text-sm font-medium",
                    status === "current" && "text-primary",
                    status === "pending" && "text-muted-foreground",
                  )}
                >
                  {step.label}
                </span>
              </div>
              <p
                className={cn(
                  "mt-0.5 text-xs",
                  status === "pending"
                    ? "text-muted-foreground/70"
                    : "text-muted-foreground",
                )}
              >
                {step.blurb}
              </p>
            </div>
            {status === "current" && showResumeLink ? (
              <Link
                href={routeForStep(step.id)}
                className="shrink-0 text-xs font-medium text-primary hover:underline"
              >
                Resume →
              </Link>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function statusFor(
  stepId: number,
  currentStepId: number | null,
  isComplete: boolean,
): StepStatus {
  if (isComplete) return "done";
  if (currentStepId == null) return "pending";
  if (stepId < currentStepId) return "done";
  if (stepId === currentStepId) return "current";
  return "pending";
}

function StatusIcon({ status }: { status: StepStatus }) {
  if (status === "done") {
    return (
      <CheckCircle2
        className="size-5 shrink-0 text-primary mt-0.5"
        aria-label="Complete"
      />
    );
  }
  if (status === "current") {
    return (
      <PlayCircle
        className="size-5 shrink-0 text-primary mt-0.5"
        aria-label="Current step"
      />
    );
  }
  return (
    <Circle
      className="size-5 shrink-0 text-muted-foreground mt-0.5"
      aria-label="Pending"
    />
  );
}
