// app/(app)/settings/telemetry/page.tsx
//
// Slice 6 / Phase 3 — Telemetry viewer (S3) at `/settings/telemetry`.
//
// Layout-level gate (broad): the existing `SettingsAccessGuard`
// (`canManageOffices`) on `app/(app)/settings/layout.tsx` passes
// Jeff + Ahmed; denies Toumi at the layout level.
//
// Page-level gate (narrow): `canViewAuditLogs(perms)` — SAME predicate
// the audit log viewer uses (Slice 6 PRD §3.3: "telemetry and audit
// log are the same 'governance viewer' concern from a permission
// standpoint"). Anyone passing the broad guard but failing this check
// gets the friendly denial panel below (e.g., a hypothetical Office
// Admin with `office.manage_office_users` but no `org.view_audit_logs`).
//
// The actual counter grid + refresh wiring lives in `TelemetryPage`
// (the `_components/` neighbor) to keep this file thin and the gating
// readable. Same composition pattern as the audit log page.
//
// Phase 3 deliberately reuses Phase 1's denial-panel copy structure
// for consistency across the governance viewer set.

"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canViewAuditLogs } from "@/lib/roles";
import { TelemetryPage } from "./_components/TelemetryPage";

export default function TelemetryRoute() {
  const { permissions, isLoading: permsLoading } = useEffectivePermissions();

  if (permsLoading || !permissions) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-10 text-sm text-muted-foreground">
        Loading permissions...
      </main>
    );
  }

  if (!canViewAuditLogs(permissions)) {
    return <NoTelemetryPermissionPanel />;
  }

  return <TelemetryPage />;
}

function NoTelemetryPermissionPanel() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="rounded-xl border bg-card p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">
          You don&apos;t have permission to view telemetry
        </h1>
        <p className="text-sm text-muted-foreground">
          Viewing telemetry requires the{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 text-[11px]">
            org.view_audit_logs
          </code>{" "}
          permission. Telemetry shares its gate with the audit log — the
          two are a single &ldquo;governance viewer&rdquo; capability.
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
              The dev Cmd+K palette can switch you to a user with the
              required permission for walkthroughs.
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
