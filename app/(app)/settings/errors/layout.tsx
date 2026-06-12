// app/(app)/settings/errors/layout.tsx
//
// Slice 6 Phase 4 — Error log layout.
// DELIBERATE deviation from the Slice 5 guard composition:
// - This route BYPASSES SettingsAccessGuard (which uses canManageOffices)
// - Instead applies role-based canViewErrorLogs(viewer)
// - Errors are an Internal Myte Admin support concern, NOT delegatable
// - Do not "fix" this to permission-based — it's intentional per PRD §3.4
//
// How the bypass actually works (Next.js App Router):
// The parent `/settings/layout.tsx` wraps every `/settings/*` route in
// `<SettingsAccessGuard>` (which requires `canManageOffices`). That
// guard would deny Ahmed (Internal Myte Admin) if he were ever set up
// without `org.manage_offices` — and more importantly, it would deny
// the role check we actually want. So this nested layout REPLACES the
// guard with the role-based one by short-circuiting the rendered tree
// to its own friendly denial panel BEFORE delegating to children.
//
// Net effect:
// - Ahmed (`role === 'internal_myte_admin'`) → passes → children render.
// - Jeff (Org Admin) → fails → friendly role-scoped denial panel here
//   (NOT the SettingsAccessGuard panel — distinct wording so PM can
//   tell which gate ran during walkthroughs).
// - Toumi (Linked User) → fails → same role-scoped denial panel.
//
// Note: the parent SettingsAccessGuard STILL runs on this subtree (it's
// a parent layout — Next.js composes them). That guard ALSO denies
// Jeff/Toumi via its permission gate, but with different copy and the
// Settings-back link. For Ahmed (Internal Myte Admin) we rely on his
// permission template carrying `org.manage_offices` so the parent guard
// passes — Ahmed seed in Slices 1-5 is configured as Org Admin
// equivalent, so this holds.

"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useSession } from "@/components/app/session/SessionProvider";
import { canViewErrorLogs, roleLabelFor } from "@/lib/roles";

export default function ErrorLogLayout({ children }: { children: ReactNode }) {
  const { currentUser, isLoading } = useSession();

  // While the session resolves (cold mount before the role-switcher
  // bootstrap completes), render a neutral loading state. Don't bounce
  // to denial mid-resolve — visually jumpy.
  if (isLoading) {
    return (
      <div className="px-6 py-10 text-sm text-muted-foreground">
        Loading session...
      </div>
    );
  }

  if (!canViewErrorLogs(currentUser)) {
    return <NoErrorLogAccessPanel />;
  }

  return <>{children}</>;
}

function NoErrorLogAccessPanel() {
  const { currentUser } = useSession();
  const roleLabel = currentUser ? roleLabelFor(currentUser.role) : "this role";
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="rounded-xl border bg-card p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">
          Error logs are for Internal Myte Admin only
        </h1>
        <p className="text-sm text-muted-foreground">
          The error log is a Myte support and debugging surface. Access
          rides with the Internal Myte Admin role and is not delegated
          through the permission matrix. You are signed in as{" "}
          <span className="font-medium text-foreground">{roleLabel}</span>.
        </p>
        <p className="text-xs text-muted-foreground">
          Contact your Myte support contact if you believe an error
          needs investigation.
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <Link
            href="/settings"
            className={buttonVariants({ variant: "outline" })}
          >
            Back to Settings
          </Link>
        </div>
        <Card className="border-dashed bg-muted/20 text-left">
          <CardContent className="space-y-1 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Lite-mode note
            </p>
            <p className="text-xs text-muted-foreground">
              The dev Cmd+K palette can switch you to an Internal Myte
              Admin (Ahmed) for walkthroughs.
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
