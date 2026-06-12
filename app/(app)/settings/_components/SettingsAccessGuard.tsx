// app/(app)/settings/_components/SettingsAccessGuard.tsx
//
// Capability gate for the /settings subtree. Slice 5 / Phase 1: now
// consumes effective permissions instead of branching on `user.role`.
//
// The gate predicate is `canManageOffices` (org.manage_offices allowed).
// This preserves Slice 1-4 behavior for the seeded users:
//   - Jeff (Org Admin default) → allowed
//   - Ahmed (Org Admin default) → allowed
//   - Toumi (Linked User default) → denied → fallback panel
//
// Loading semantics (Phase 1): while `useEffectivePermissions()` is
// still resolving (user query / template query / overrides query),
// render a soft loading state rather than bouncing to the "no
// permission" panel. The bounce would be visually jumpy and is the
// wrong default — perms-undefined is just "we don't know yet."
//
// Phase 2 of Slice 5 introduces the dedicated
// `canManagePermissionTemplates` predicate for the
// /settings/permission-templates subtree. The hub-level guard stays on
// `canManageOffices` for Slice 5 (the existing settings sections are
// all admin-only). If a future surface lets non-admins into a single
// Settings section, this guard composes with section-specific guards.
//
// Lite mode: this is a soft gate. No real auth, no audit emission, no
// 403 response. The fallback keeps the user inside the (app) shell so
// they can Cmd+K to a permitted user or sign out.

"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { RouteGuard } from "@/components/app/route-guard/RouteGuard";
import { buttonVariants } from "@/components/ui/button";
import { useSession } from "@/components/app/session/SessionProvider";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canManageOffices, roleLabelFor } from "@/lib/roles";

export function SettingsAccessGuard({ children }: { children: ReactNode }) {
  const { permissions, isLoading: permsLoading } = useEffectivePermissions();

  // While perms resolve, render a soft loading state. Don't bounce to
  // the denial panel mid-resolve — that would be jumpy.
  if (permsLoading || !permissions) {
    return (
      <div className="px-6 py-10 text-sm text-muted-foreground">
        Loading permissions...
      </div>
    );
  }

  return (
    <RouteGuard
      predicate={() => canManageOffices(permissions)}
      redirectTo="/"
      fallback={<NoSettingsPermissionPanel />}
    >
      {children}
    </RouteGuard>
  );
}

function NoSettingsPermissionPanel() {
  const { currentUser } = useSession();
  const roleLabel = currentUser ? roleLabelFor(currentUser.role) : "this role";
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="rounded-xl border bg-card p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">
          You don&apos;t have permission to manage Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Settings is only available to users whose permission template
          grants office management. You are signed in as{" "}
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
