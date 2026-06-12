// app/(app)/home/_components/HomeGuard.tsx
//
// Slice 9.6 Phase 1 — Simplified guard.
//
// Old behavior: actively redirected mid-wizard owners INTO the wizard
// and treated `/home` as gated by org/draft state.
//
// New behavior: only the sign-in gate is enforced here. Mid-wizard
// owners (home-other-owner) and users who can't onboard (home-cannot-
// onboard) now stay on `/home` and see the soft onboarding banner.
// `routeForUser` is still consulted, but only to detect `no-session`.
//
// Lite mode: no audit emission.

"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/app/session/SessionProvider";

export function HomeGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { currentUser, isLoading: sessionLoading } = useSession();

  const noSession = !sessionLoading && !currentUser;

  useEffect(() => {
    if (noSession) {
      router.replace("/");
    }
  }, [noSession, router]);

  if (sessionLoading) {
    return (
      <div className="px-6 py-10 text-sm text-muted-foreground">
        Loading...
      </div>
    );
  }

  if (noSession) {
    // Redirect in flight; render nothing rather than flashing /home.
    return null;
  }

  return <>{children}</>;
}
