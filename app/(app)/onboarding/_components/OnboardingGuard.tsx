// app/(app)/onboarding/_components/OnboardingGuard.tsx
//
// State guard for the wizard subtree. Layers INSIDE OnboardingAccessGuard
// (which is the capability check). This guard answers a different question:
// "Given org + draft state, should THIS step page render right now?"
//
// We layer rather than merge because the two checks have different
// purposes and different decision surfaces:
//   - OnboardingAccessGuard → role capability (does this user have the
//     `canOnboardOrganization` predicate?). Renders a "no permission" panel.
//   - OnboardingGuard → state routing (is the wizard the right place for
//     this user right now?). Redirects elsewhere.
// Layering keeps each one short and removable.
//
// Decisions consulted (via `routeForUser`):
//   - org complete → redirect to /home (no wizard after Finish)
//   - draft owned by someone else → redirect to /home (single-tenant guard)
//   - otherwise → render children
//
// Lite mode: this guard does NOT validate per-step navigation. It only
// guards the *entry* to a step page. Step-to-step navigation goes through
// `useWizardNav` and bypasses this guard's redirect logic on purpose.

"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/components/app/session/SessionProvider";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { useOnboardingDraft } from "@/lib/hooks/useOnboarding";
import { routeForUser } from "@/lib/session/routeForUser";

/**
 * Two bypasses keep this guard out of the way of legitimate index-page
 * access while still gating the step pages:
 *
 *   1. INDEX ROUTE BYPASS — when the user is on `/onboarding` (the
 *      Slice 9.6 index), the guard never redirects. The index renders
 *      its own state-aware view (Setup complete / Resume / Start /
 *      Other-owner / Cannot-onboard) inline. Without this bypass the
 *      guard hijacks the page on complete-org sessions and the index
 *      never gets a chance to render.
 *
 *   2. DEMO QUERY BYPASS — when `?demo=true` is on the URL, the guard
 *      does NOT redirect away even if the org is complete or owned by
 *      someone else. This is a deliberate Lite-mode affordance so the
 *      wizard can be walked on a fully-seeded prototype mid-meeting
 *      without touching seed state. `useWizardNav` propagates the
 *      param across step transitions.
 *
 * The `no-session` redirect is NEVER bypassed — that's a safety gate,
 * not a state-routing gate.
 */
const DEMO_PARAM = "demo";
const DEMO_PARAM_VALUE = "true";
const INDEX_ROUTE = "/onboarding";

export function OnboardingGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isIndexRoute = pathname === INDEX_ROUTE;
  const isDemoMode = searchParams?.get(DEMO_PARAM) === DEMO_PARAM_VALUE;
  const { currentUser, isLoading: sessionLoading } = useSession();
  const orgQuery = useOrganization();
  const draftQuery = useOnboardingDraft();

  const loading =
    sessionLoading || orgQuery.isPending || draftQuery.isPending;

  const decision = routeForUser({
    currentUser,
    organization: orgQuery.data,
    onboardingDraft: draftQuery.data,
  });

  // Decision kinds that should redirect away when this isn't the right
  // place. Both bypasses (index route, demo mode) suppress the
  // state-routing kinds; only `no-session` is unconditional.
  const stateRedirect =
    !isIndexRoute &&
    !isDemoMode &&
    (decision.kind === "home-complete" ||
      decision.kind === "home-other-owner" ||
      decision.kind === "home-cannot-onboard");
  const shouldRedirect = decision.kind === "no-session" || stateRedirect;

  useEffect(() => {
    if (loading) return;
    if (shouldRedirect) {
      router.replace(decision.route);
    }
  }, [loading, shouldRedirect, decision.route, router]);

  if (loading) {
    return (
      <div className="px-6 py-10 text-sm text-muted-foreground">
        Loading onboarding...
      </div>
    );
  }

  // While the redirect is in flight, render nothing rather than flashing
  // a step page that's about to be replaced.
  if (shouldRedirect) {
    return null;
  }

  return <>{children}</>;
}
