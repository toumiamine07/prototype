// app/(app)/staff/_components/StaffAccessGuard.tsx
//
// Capability gate for the /staff subtree. Slice 5 / Phase 1: now
// consumes effective permissions instead of branching on `user.role`.
//
// The gate predicate is `canManageStaff` — true if ANY of
// `office.add_staff`, `office.edit_staff`, `office.invite_users` is
// allowed. This preserves Slice 1-4 behavior for the seeded users:
//   - Jeff (Org Admin default — all office.* allowed) → allowed
//   - Ahmed (Org Admin default) → allowed
//   - Toumi (Linked User default — no office.* allowed) → denied
//
// Loading semantics (Phase 1): while `useEffectivePermissions()` is
// still resolving, render a soft loading state rather than bouncing
// to the denial panel mid-resolve.
//
// Slice 5 / Phase 6 will add the per-user permission matrix on
// `/staff/[id]/permissions` with self-view fall-through (a user with
// no `office.*` allowed can still view their OWN permissions via the
// nested route). The hub gate stays here; self-view exception is
// handled inside that nested page.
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
import { canManageStaff, roleLabelFor } from "@/lib/roles";

export function StaffAccessGuard({ children }: { children: ReactNode }) {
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
      predicate={() => canManageStaff(permissions)}
      redirectTo="/"
      fallback={<NoStaffPermissionPanel />}
    >
      {children}
    </RouteGuard>
  );
}

function NoStaffPermissionPanel() {
  const { currentUser } = useSession();
  const roleLabel = currentUser ? roleLabelFor(currentUser.role) : "this role";
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="rounded-xl border bg-card p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">
          You don&apos;t have permission to manage Staff
        </h1>
        <p className="text-sm text-muted-foreground">
          Staff is only available to users whose permission template
          grants office staff management. You are signed in as{" "}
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
