// components/app/route-guard/RouteGuard.tsx
//
// Lite-mode RouteGuard per DEV-SOP-001 §Step 7 (Lite subset).
// Predicate-based gating only — no auth, no roles wired through middleware.
// Wrap any route subtree that requires a capability. If the predicate returns
// false, render the supplied fallback (which is expected to be a small
// "no permission" panel, never a hard 403). The fallback runs INSIDE the
// (app) shell so the user can still navigate via Cmd+K or Sign out.
//
// Optional behavior:
//   - `redirectTo` (string) — if the user has no session at all, push them
//     to this route instead of rendering the fallback.

"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/app/session/SessionProvider";
import type { User } from "@/lib/api/types";

interface RouteGuardProps {
  /** Capability predicate. Receives the active user; null/undefined means
   * not signed in. Return true to allow render. */
  predicate: (user: User | null | undefined) => boolean;
  /** Rendered when predicate is false AND there IS an active user. */
  fallback: ReactNode;
  /** Where to push when there is no active user. Defaults to "/". */
  redirectTo?: string;
  children: ReactNode;
}

export function RouteGuard({
  predicate,
  fallback,
  redirectTo = "/",
  children,
}: RouteGuardProps) {
  const { currentUser, isLoading } = useSession();
  const router = useRouter();
  const hasSession = !!currentUser;

  useEffect(() => {
    if (isLoading) return;
    if (!hasSession) {
      router.replace(redirectTo);
    }
  }, [hasSession, isLoading, redirectTo, router]);

  if (isLoading) {
    return (
      <div className="px-6 py-10 text-sm text-muted-foreground">
        Loading session...
      </div>
    );
  }

  if (!hasSession) {
    // useEffect above is in flight; render nothing rather than a flash of
    // either the children or the fallback.
    return null;
  }

  if (!predicate(currentUser)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
