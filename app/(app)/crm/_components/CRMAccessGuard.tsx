// app/(app)/crm/_components/CRMAccessGuard.tsx
//
// Slice 7 / Phase 2 — Capability gate for the /crm subtree. Mirrors the
// Slice 3 `StaffAccessGuard` pattern: reads effective permissions via
// `useEffectivePermissions()` and renders a friendly fallback panel
// when the viewer fails `canViewCRM(perms)`.
//
// Predicate: `canViewCRM(perms)` is true when the viewer has EITHER
// `crm.view_contacts` OR `crm.view_companies` allowed (PRD §3.2; see
// `lib/roles.ts` for the composition note — broader gates compose finer
// ones, so a viewer who can manage contacts always passes the route
// gate).
//
// Seeded-template coverage (Slice 7 Phase 0 fixtures):
//   - Org Admin (Jeff / Ahmed) — all 9 `crm.*` allowed → guard PASSES.
//   - Estimating Manager — all 9 `crm.*` allowed → guard PASSES.
//   - Sales Rep — view + add + edit + manage_relationships allowed → guard PASSES.
//   - Estimator (Marcus) — view-only allowed → guard PASSES.
//   - Linked User (Sarah / Toumi) — all denied → guard FAILS, fallback panel.
//
// Loading semantics: while perms resolve, render a soft loading state
// rather than the denial panel (avoids a mid-resolve flash). Same
// pattern as `StaffAccessGuard`.
//
// Lite mode: soft gate. No real auth, no audit emission on denial.
// Fallback panel keeps the viewer inside the (app) shell so they can
// Cmd+K to a permitted user or return home.

"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { RouteGuard } from "@/components/app/route-guard/RouteGuard";
import { buttonVariants } from "@/components/ui/button";
import { useSession } from "@/components/app/session/SessionProvider";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canViewCRM, roleLabelFor } from "@/lib/roles";

export function CRMAccessGuard({ children }: { children: ReactNode }) {
  const { permissions, isLoading: permsLoading } = useEffectivePermissions();

  if (permsLoading || !permissions) {
    return (
      <div className="px-6 py-10 text-sm text-muted-foreground">
        Loading permissions...
      </div>
    );
  }

  return (
    <RouteGuard
      predicate={() => canViewCRM(permissions)}
      redirectTo="/"
      fallback={<NoCRMPermissionPanel />}
    >
      {children}
    </RouteGuard>
  );
}

function NoCRMPermissionPanel() {
  const { currentUser } = useSession();
  const roleLabel = currentUser ? roleLabelFor(currentUser.role) : "this role";
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="rounded-xl border bg-card p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">
          You don&apos;t have permission to view the CRM
        </h1>
        <p className="text-sm text-muted-foreground">
          The CRM is only available to users whose permission template
          grants either{" "}
          <span className="font-medium text-foreground">View contacts</span>{" "}
          or{" "}
          <span className="font-medium text-foreground">View companies</span>.
          You are signed in as{" "}
          <span className="font-medium text-foreground">{roleLabel}</span>.
        </p>
        <p className="text-xs text-muted-foreground">
          Switch users with{" "}
          <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[10px]">
            {"⌘"}K
          </kbd>{" "}
          or return home.
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <Link href="/home" className={buttonVariants({ variant: "outline" })}>
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
