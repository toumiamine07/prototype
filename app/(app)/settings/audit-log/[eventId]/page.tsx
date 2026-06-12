// app/(app)/settings/audit-log/[eventId]/page.tsx
//
// Slice 6 / Phase 2 — Audit event detail page (S2) at
// `/settings/audit-log/[eventId]`.
//
// Replaces the Phase 1 placeholder. Renders the full event metadata via
// `AuditEventDetailPage`. For permission-change events, the
// `PermissionDiffCard` renders a Before/After diff per PRD §3.6. Read-
// only — audit events are immutable per PRD §13 #12.
//
// Access gating:
//   - Layout-level `SettingsAccessGuard` (`canManageOffices` per Slice 5
//     Phase 1) wraps every `/settings/*` route. Stops Internal Test User
//     at the parent boundary.
//   - Page-level fine-grained `canViewAuditLogs(perms)` gate inside the
//     page body. Mirrors the list page (Phase 1) gate composition.
//   - Unknown id → Next.js `notFound()`. Mirrors Slice 3's
//     `/staff/[id]/page.tsx` precedent + Slice 5's
//     `/settings/permission-templates/[id]/page.tsx` precedent.
//
// Patterns this page sets / inherits:
//   - First Slice 6 use of `notFound()` for invalid ids (Phase 1
//     placeholder explicitly did NOT 404; this phase switches the
//     contract).
//   - Reuses the `useAuditEvent(id)` hook from Phase 0 — single-event
//     query (cached separately from the list).
//
// Lite-mode boundary:
//   - No filter-state preservation on "Back to audit log" (URL search
//     params deferred per Phase 1 / Plan Q9).
//   - No edit / delete affordances anywhere — audit events are append-
//     only by doctrine.

"use client";

import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuditEvent } from "@/lib/hooks/useAuditEvents";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canViewAuditLogs } from "@/lib/roles";
import { AuditEventDetailPage } from "./_components/AuditEventDetailPage";

export default function AuditEventDetailRoute() {
  const params = useParams<{ eventId: string }>();
  const eventId = params?.eventId;

  const { permissions, isLoading: permsLoading } = useEffectivePermissions();
  const eventQuery = useAuditEvent(eventId);

  // ---- Permission gate (page-level fine grain) ---------------------------

  if (permsLoading || !permissions) {
    return (
      <main className="mx-auto max-w-4xl px-6 py-10 text-sm text-muted-foreground">
        Loading permissions...
      </main>
    );
  }

  if (!canViewAuditLogs(permissions)) {
    return <NoAuditLogPermissionPanel />;
  }

  // ---- Event load --------------------------------------------------------

  if (eventQuery.isPending) {
    return <DetailSkeleton />;
  }

  const event = eventQuery.data;

  // Unknown id → Next 404 inside the (app) shell + SettingsAccessGuard.
  if (!event) {
    notFound();
    // notFound() throws; explicit return narrows for TS in client comp.
    return null;
  }

  return <AuditEventDetailPage event={event} />;
}

// ---------- Loading skeleton ----------------------------------------------

function DetailSkeleton() {
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div className="h-3 w-40 animate-pulse rounded bg-muted" />
      <Card>
        <CardContent className="space-y-3 px-6 py-6">
          <div className="h-3 w-32 animate-pulse rounded bg-muted" />
          <div className="h-7 w-72 animate-pulse rounded bg-muted" />
          <div className="h-3 w-48 animate-pulse rounded bg-muted/70" />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-3 px-6 py-6">
          <div className="h-4 w-24 animate-pulse rounded bg-muted" />
          <div className="h-3 w-3/4 animate-pulse rounded bg-muted/70" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-muted/70" />
        </CardContent>
      </Card>
    </main>
  );
}

// ---------- Permission denial panel ---------------------------------------

function NoAuditLogPermissionPanel() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="rounded-xl border bg-card p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">
          You don&apos;t have permission to view audit logs
        </h1>
        <p className="text-sm text-muted-foreground">
          Viewing audit logs requires the{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 text-[11px]">
            org.view_audit_logs
          </code>{" "}
          permission. Other Settings sections may still be available to you.
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <Link
            href="/settings"
            className={buttonVariants({ variant: "outline" })}
          >
            Back to Settings
          </Link>
        </div>
      </div>
    </main>
  );
}
