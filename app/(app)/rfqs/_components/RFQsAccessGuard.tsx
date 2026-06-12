// app/(app)/rfqs/_components/RFQsAccessGuard.tsx
//
// Slice 8 / Phase 1 — Capability gate for the /rfqs subtree. Mirrors
// `CRMAccessGuard` exactly: reads effective permissions via
// `useEffectivePermissions()` and renders a friendly fallback panel
// when the viewer fails `canViewRFQs(perms)`.
//
// Predicate: `canViewRFQs(perms)` is true when the viewer has `rfq.view`
// allowed (PRD §3.2). Finer per-action predicates (`canDecideRFQs`,
// `canMatchRFQs`, `canManageOpportunities`, `canCreateBids`) gate
// inline affordances inside the route.
//
// Seeded-template coverage (Slice 8 Phase 0 fixture matrix):
//   - Org Admin (Jeff / Ahmed) — all 5 RFQ perms allowed → PASSES.
//   - Estimating Manager — all 5 allowed → PASSES.
//   - Sales Rep — view + decide + match allowed → PASSES.
//   - Estimator (Marcus) — view-only allowed → PASSES (read-only).
//   - Linked User (Sarah / Toumi) — all denied → FAILS, fallback panel.

"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { RouteGuard } from "@/components/app/route-guard/RouteGuard";
import { buttonVariants } from "@/components/ui/button";
import { useSession } from "@/components/app/session/SessionProvider";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canViewRFQs, roleLabelFor } from "@/lib/roles";

export function RFQsAccessGuard({ children }: { children: ReactNode }) {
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
      predicate={() => canViewRFQs(permissions)}
      redirectTo="/"
      fallback={<NoRFQsPermissionPanel />}
    >
      {children}
    </RouteGuard>
  );
}

function NoRFQsPermissionPanel() {
  const { currentUser } = useSession();
  const roleLabel = currentUser ? roleLabelFor(currentUser.role) : "this role";
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="rounded-xl border bg-card p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">
          You don&apos;t have permission to view RFQs
        </h1>
        <p className="text-sm text-muted-foreground">
          The RFQ inbox and opportunity board are only available to users
          whose permission template grants{" "}
          <span className="font-medium text-foreground">View RFQs</span>{" "}
          (<code className="text-xs">rfq.view</code>). You are signed in as{" "}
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
