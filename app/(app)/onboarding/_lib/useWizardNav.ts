// app/(app)/onboarding/_lib/useWizardNav.ts
//
// Wizard navigation controller. Single source of truth for "advance" and
// "go back" from any step screen — keeps the draft's currentStep + completed
// list in sync with the URL.
//
// Lite mode caveats:
//   - On a forward move, we treat the *current* step as completed; we do
//     not validate here (each step page validates its own form before
//     calling next()).
//   - On a backward move, we update currentStep but DO NOT trim
//     completedSteps — re-visiting a past step does not "un-complete" it.
//   - The draft is created lazily on first navigation. ownerUserId is
//     taken from the active session.

"use client";

import { useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/components/app/session/SessionProvider";
import { useUpsertOnboardingDraft } from "@/lib/hooks/useOnboarding";
import type { OnboardingStep } from "@/lib/api/types";
import {
  nextStepId,
  prevStepId,
  routeForStep,
  type WizardStepDef,
} from "@/app/(app)/onboarding/_lib/steps";

/**
 * Slice 13 — demo bypass param. When the user entered the wizard via the
 * "Walk wizard (demo)" affordance on `/onboarding`, the URL carries
 * `?demo=true`. We preserve that query string on every step-to-step
 * navigation so OnboardingGuard's bypass remains active through the
 * whole wizard walk. Real users never see this param.
 */
const DEMO_PARAM = "demo";
const DEMO_PARAM_VALUE = "true";

function withDemoParamIfActive(
  route: string,
  searchParams: URLSearchParams | null,
): string {
  if (searchParams?.get(DEMO_PARAM) === DEMO_PARAM_VALUE) {
    return `${route}?${DEMO_PARAM}=${DEMO_PARAM_VALUE}`;
  }
  return route;
}

export interface UseWizardNavResult {
  /** Advance to step + 1 and persist completion of the current step. */
  next: () => Promise<void>;
  /** Go back to step - 1 (no-op on step 1). */
  back: () => Promise<void>;
  /** Jump to an explicit step (used by resume-redirect). */
  goTo: (target: OnboardingStep) => Promise<void>;
  isPending: boolean;
}

export function useWizardNav(current: WizardStepDef): UseWizardNavResult {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currentUserId } = useSession();
  const upsertDraft = useUpsertOnboardingDraft();

  const persistAndRoute = useCallback(
    async (
      target: OnboardingStep,
      opts: { markCurrentComplete: boolean },
    ) => {
      const targetRoute = withDemoParamIfActive(
        routeForStep(target),
        searchParams,
      );
      if (!currentUserId) {
        // No session — should not happen because the wizard sits behind a
        // RouteGuard that redirects to /. Bail silently.
        router.push(targetRoute);
        return;
      }
      await upsertDraft.mutateAsync({
        ownerUserId: currentUserId,
        currentStep: target,
        // We do not read prior completedSteps here (avoids a flicker race);
        // the store merges by replacing this array if provided. Keep it
        // simple: write the union of [1..max(seen)] = [1..current] when
        // moving forward; leave as-is when moving backward.
        ...(opts.markCurrentComplete
          ? {
              completedSteps: Array.from(
                { length: current.id },
                (_, i) => (i + 1) as OnboardingStep,
              ),
            }
          : {}),
      });
      router.push(targetRoute);
    },
    [currentUserId, current.id, router, searchParams, upsertDraft],
  );

  const next = useCallback(async () => {
    const target = nextStepId(current.id);
    if (target === null) return; // S7 Finish is handled by the step page
    await persistAndRoute(target, { markCurrentComplete: true });
  }, [current.id, persistAndRoute]);

  const back = useCallback(async () => {
    const target = prevStepId(current.id);
    if (target === null) return;
    await persistAndRoute(target, { markCurrentComplete: false });
  }, [current.id, persistAndRoute]);

  const goTo = useCallback(
    async (target: OnboardingStep) => {
      await persistAndRoute(target, { markCurrentComplete: false });
    },
    [persistAndRoute],
  );

  return {
    next,
    back,
    goTo,
    isPending: upsertDraft.isPending,
  };
}
