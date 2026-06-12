// app/(app)/settings/audit-log/page.tsx
//
// Slice 6 / Phase 1 — Audit log viewer (S1) at `/settings/audit-log`.
//
// Layout-level gate (broad): the existing `SettingsAccessGuard`
// (`canManageOffices`) on `app/(app)/settings/layout.tsx` passes
// Jeff + Ahmed; denies Toumi.
//
// Page-level gate (narrow): `canViewAuditLogs(perms)` — added inert in
// Slice 5 Phase 1, activated here. Anyone passing the broad guard but
// failing this check gets the friendly "no permission" panel below
// (e.g., a hypothetical Office Admin with `office.manage_office_users`
// but no `org.view_audit_logs`).
//
// Filter state (Phase 1 minimum: in-memory):
//   - Entity type / Actor / Source: "All" by default.
//   - Date range: "Last 30 days" by default (per PRD §6.1 — keeps the
//     ~12 seeded events visible on cold start; the demo override at
//     ~3 days remains inside the "Last 7 days" filter too).
//   URL search-param persistence is recommended in the plan but
//   deferred for Phase 1 readability; in-memory is acceptable per
//   PRD §6.1 last paragraph + Plan Q9 minimum.
//
// Pagination (PRD §6.1 + plan):
//   - 50 rows per page; "Load more" appends another 50.
//   - With 12 seeded events the pagination control does not surface.
//
// Detail-page routing: clicking a row links to
// `/settings/audit-log/[eventId]`. Phase 1 ships a placeholder
// destination so the link resolves cleanly; Phase 2 builds the real
// detail page.

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuditEvents } from "@/lib/hooks/useAuditEvents";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canViewAuditLogs } from "@/lib/roles";
import { AuditLogTable } from "./_components/AuditLogTable";
import {
  ACTOR_SYSTEM,
  AuditLogFilters,
  type AuditLogFiltersState,
  FILTERS_DEFAULT,
  FILTER_ALL,
} from "./_components/AuditLogFilters";

const PAGE_SIZE = 50;

function dateRangeSince(range: AuditLogFiltersState["dateRange"]): string | undefined {
  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  switch (range) {
    case "7d":
      return new Date(now - 7 * DAY).toISOString();
    case "30d":
      return new Date(now - 30 * DAY).toISOString();
    case "90d":
      return new Date(now - 90 * DAY).toISOString();
    case "all":
      return undefined;
  }
}

export default function AuditLogPage() {
  const { permissions, isLoading: permsLoading } = useEffectivePermissions();

  const [filters, setFilters] = useState<AuditLogFiltersState>(FILTERS_DEFAULT);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE);

  // Build the server-side filter shape from the UI state. The Actor
  // filter has two non-"All" values: ACTOR_SYSTEM (null actorUserId)
  // and any real user id. The handler's `getFiltered` only knows
  // `actorUserId === <id>`, so the ACTOR_SYSTEM case is applied
  // client-side after the fetch.
  const serverFilters = useMemo(() => {
    return {
      entityType:
        filters.entityType === FILTER_ALL ? undefined : filters.entityType,
      actorUserId:
        filters.actorUserId === FILTER_ALL || filters.actorUserId === ACTOR_SYSTEM
          ? undefined
          : filters.actorUserId,
      source: filters.source === FILTER_ALL ? undefined : filters.source,
      since: dateRangeSince(filters.dateRange),
    };
  }, [filters]);

  const eventsQuery = useAuditEvents(serverFilters);

  // Client-side "system actor" refinement — applied after the server
  // filter. The store doesn't have a "null actorUserId" filter token;
  // doing this client-side avoids a handler-signature change in Phase 1.
  // Read `eventsQuery.data` inside the memo (rather than via a
  // mid-render `?? []` alias) so the dependency stays stable across
  // renders where the query has not refetched.
  const filteredEvents = useMemo(() => {
    const all = eventsQuery.data ?? [];
    if (filters.actorUserId === ACTOR_SYSTEM) {
      return all.filter((e) => e.actorUserId === null);
    }
    return all;
  }, [eventsQuery.data, filters.actorUserId]);

  const total = filteredEvents.length;
  const visible = filteredEvents.slice(0, pageSize);
  const canLoadMore = total > pageSize;

  // Reset pagination whenever the filter changes (otherwise paging
  // into a list, switching filters, and ending up with fewer rows feels
  // confusing).
  const handleFiltersChange = (next: AuditLogFiltersState) => {
    setFilters(next);
    setPageSize(PAGE_SIZE);
  };

  // -------- Gate handling ------------------------------------------------

  if (permsLoading || !permissions) {
    return (
      <main className="mx-auto max-w-6xl px-6 py-10 text-sm text-muted-foreground">
        Loading permissions...
      </main>
    );
  }

  if (!canViewAuditLogs(permissions)) {
    return <NoAuditLogPermissionPanel />;
  }

  // -------- Main viewer --------------------------------------------------

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      <Link
        href="/settings"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        ← Back to Settings
      </Link>

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
        <p className="text-sm text-muted-foreground">
          Track every change in the system. Filter by entity, actor,
          source, or date range.
        </p>
      </header>

      <AuditLogFilters state={filters} onChange={handleFiltersChange} />

      {eventsQuery.isPending ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          Loading events...
        </div>
      ) : total === 0 ? (
        <EmptyState />
      ) : (
        <>
          <AuditLogTable events={visible} />

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              Showing {visible.length} of {total}{" "}
              {total === 1 ? "event" : "events"}
            </p>
            {canLoadMore ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPageSize((n) => n + PAGE_SIZE)}
              >
                Load more
              </Button>
            ) : null}
          </div>
        </>
      )}
    </main>
  );
}

function EmptyState() {
  return (
    <div className="rounded-xl border bg-card p-8 text-center">
      <p className="text-sm text-muted-foreground">
        No events match your filters. Try widening the date range.
      </p>
    </div>
  );
}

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
