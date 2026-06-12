// app/(app)/onboarding/layout.tsx
//
// Wizard subtree layout. Two layered guards:
//   1) OnboardingAccessGuard — capability check (canOnboardOrganization).
//      Internal Test User hits the fallback panel and is told they don't
//      have access; they keep the sticky AppHeader so they can Cmd+K or
//      Sign out.
//   2) OnboardingGuard — state check (org complete? draft owned by someone
//      else?). Redirects to /home when the wizard isn't the right place.
//
// We layer rather than merge because they answer different questions
// (role capability vs. routing state) and the call sites for the state
// check live in three places (this guard, HomeGuard, and the /onboarding
// index page) — all read from `lib/session/routeForUser.ts`.
//
// The actual wizard chrome (progress bar, Back/Next) lives in
// WizardShell and is mounted per-step page — that way the index route
// (which just redirects) does not flash any chrome.

import type { ReactNode } from "react";
import { OnboardingAccessGuard } from "@/app/(app)/onboarding/_components/OnboardingAccessGuard";
import { OnboardingGuard } from "@/app/(app)/onboarding/_components/OnboardingGuard";

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <OnboardingAccessGuard>
      <OnboardingGuard>{children}</OnboardingGuard>
    </OnboardingAccessGuard>
  );
}
