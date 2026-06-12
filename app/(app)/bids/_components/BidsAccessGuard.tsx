// app/(app)/bids/_components/BidsAccessGuard.tsx
//
// Slice 9 / Phase 2 — Capability gate for the /bids subtree. Mirrors
// `RFQsAccessGuard` / `CRMAccessGuard` exactly: reads effective
// permissions via `useEffectivePermissions()` and renders a friendly
// fallback panel when the viewer fails `canViewBids(perms)`.
//
// Predicate: `canViewBids(perms)` is true when the viewer has
// `bid.view` allowed (Slice 9 PRD §3.2 + Phase 0+1 template matrix).
// Finer per-action predicates (`canCreateBids`, future
// `canManageBidStatus`, `canEditBidDocuments`, etc.) gate inline
// affordances inside the route in later phases.
//
// Seeded-template coverage (Slice 9 Phase 0 fixture matrix):
//   - Org Admin (Jeff / Ahmed) — bid.view allowed → PASSES.
//   - Estimating Manager — bid.view allowed → PASSES.
//   - Sales Rep — bid.view allowed → PASSES (read-only board access).
//   - Estimator (Marcus) — bid.view allowed → PASSES (board + own bids).
//   - Linked User (Sarah / Toumi) — bid.view denied → FAILS, fallback panel.

"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { RouteGuard } from "@/components/app/route-guard/RouteGuard";
import { buttonVariants } from "@/components/ui/button";
import { useSession } from "@/components/app/session/SessionProvider";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canViewBids, roleLabelFor } from "@/lib/roles";

export function BidsAccessGuard({ children }: { children: ReactNode }) {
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
      predicate={() => canViewBids(permissions)}
      redirectTo="/"
      fallback={<NoBidsPermissionPanel />}
    >
      {children}
    </RouteGuard>
  );
}

function NoBidsPermissionPanel() {
  const { currentUser } = useSession();
  const roleLabel = currentUser ? roleLabelFor(currentUser.role) : "this role";
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="rounded-xl border bg-card p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">
          You don&apos;t have permission to view bids
        </h1>
        <p className="text-sm text-muted-foreground">
          The bid board and bid detail surfaces are only available to
          users whose permission template grants{" "}
          <span className="font-medium text-foreground">View bids</span>{" "}
          (<code className="text-xs">bid.view</code>). You are signed in as{" "}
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
