// app/(app)/onboarding/_components/OnboardingAccessGuard.tsx
//
// Capability gate for the wizard subtree. Wraps children in the generic
// RouteGuard with `canOnboardOrganization` as the predicate, and renders
// a friendly "no permission" panel for users who lack the capability
// (today: the Internal Test User and any Linked User).
//
// Slice 5 / Phase 1 note: `canOnboardOrganization` is INTENTIONALLY
// preserved as a role-string check (not migrated to the permission
// catalog). Org onboarding is a one-time bootstrap gate — the org
// doesn't exist yet at this point, so there's no template to resolve
// against. See `lib/roles.ts` header for the full preserved-predicate
// rationale.
//
// Lite mode: this is a soft gate — no real auth, no audit emission, no
// 403 response. The fallback keeps the user inside the (app) shell so
// they can Cmd+K to a permitted user or sign out.

"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { RouteGuard } from "@/components/app/route-guard/RouteGuard";
import { buttonVariants } from "@/components/ui/button";
import { useSession } from "@/components/app/session/SessionProvider";
import { canOnboardOrganization, roleLabelFor } from "@/lib/roles";

export function OnboardingAccessGuard({ children }: { children: ReactNode }) {
  return (
    <RouteGuard
      predicate={canOnboardOrganization}
      redirectTo="/"
      fallback={<NoOnboardingPermissionPanel />}
    >
      {children}
    </RouteGuard>
  );
}

function NoOnboardingPermissionPanel() {
  const { currentUser } = useSession();
  const roleLabel = currentUser ? roleLabelFor(currentUser.role) : "this role";
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="rounded-xl border bg-card p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">
          You don&apos;t have onboarding permission
        </h1>
        <p className="text-sm text-muted-foreground">
          Organization onboarding is only available to the Client Org Admin
          and the Internal Myte Admin. You are signed in as{" "}
          <span className="font-medium text-foreground">{roleLabel}</span>.
        </p>
        <p className="text-xs text-muted-foreground">
          Switch users with{" "}
          <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[10px]">
            {"⌘"}K
          </kbd>{" "}
          or return to the sign-in screen.
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Back to sign-in
          </Link>
        </div>
      </div>
    </main>
  );
}
