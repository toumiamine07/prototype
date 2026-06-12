// app/(app)/settings/telemetry/_components/TelemetryPage.tsx
//
// Slice 6 / Phase 3 — `/settings/telemetry` page body. The route file
// (`../page.tsx`) handles the page-level `canViewAuditLogs` gate +
// renders this when allowed.
//
// What this component owns:
//   - `useTelemetry()` snapshot (computed across users / staff /
//     invitations / templates / overrides / offices / audit / errors).
//   - The "Last update {relative}" indicator.
//   - The Refresh button — invalidates every query that contributes to
//     the snapshot via the shared `useQueryClient()` instance so the
//     counters recompute against fresh store reads.
//
// Refresh behavior:
//   The snapshot is derived from many query keys; rather than tracking
//   every contributing key individually (which would silently rot when
//   `useTelemetry` adds dependencies), Refresh invalidates the
//   well-known top-level keys covering everything `useTelemetry`
//   touches. That's broader than necessary but cheap (in-memory mocks)
//   and resilient against future telemetry additions.
//
// Visual rhythm:
//   Header → helper → card grid → footer ("Last update X" + Refresh).
//   Refresh sits in the footer (not the header) because it is a
//   secondary action — the page already auto-refetches on mount.

"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useTelemetry } from "@/lib/hooks/useTelemetry";
import { formatRelativeTime, formatAbsoluteTime } from "@/lib/format/relativeTime";
import { TelemetryCardGrid } from "./TelemetryCardGrid";

// Top-level query keys that the telemetry snapshot reads from. Keeping
// them as string-prefix keys keeps invalidation broad-but-correct; any
// query under each prefix gets marked stale.
const TELEMETRY_QUERY_PREFIXES: ReadonlyArray<readonly unknown[]> = [
  ["users"],
  ["staff"],
  ["offices"],
  ["templates"],
  ["invitations"],
  ["auditEvents"],
  ["errorLogs"],
  ["telemetry", "allOverrides"],
];

export function TelemetryPage() {
  const qc = useQueryClient();
  const telemetry = useTelemetry();
  // The Refresh button updates this when clicked so the "Last update"
  // label reflects the most recent user-driven recompute, not the
  // first-mount timestamp held inside the snapshot.
  const [lastRefreshAt, setLastRefreshAt] = useState<string>(
    telemetry.lastUpdate,
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  async function handleRefresh() {
    setIsRefreshing(true);
    try {
      await Promise.all(
        TELEMETRY_QUERY_PREFIXES.map((prefix) =>
          qc.invalidateQueries({ queryKey: prefix }),
        ),
      );
      setLastRefreshAt(new Date().toISOString());
    } finally {
      setIsRefreshing(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
      <a
        href="/settings"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        ← Back to Settings
      </a>

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Telemetry</h1>
        <p className="text-sm text-muted-foreground">
          High-level system activity. Counters refresh when you visit this
          page or click Refresh.
        </p>
      </header>

      {telemetry.isLoading ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          Loading counters...
        </div>
      ) : (
        <TelemetryCardGrid telemetry={telemetry} />
      )}

      <footer className="flex flex-col items-start gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p
          className="text-xs text-muted-foreground"
          title={formatAbsoluteTime(lastRefreshAt)}
        >
          Last update {formatRelativeTime(lastRefreshAt)}
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isRefreshing || telemetry.isLoading}
        >
          {isRefreshing ? "Refreshing..." : "Refresh"}
        </Button>
      </footer>
    </main>
  );
}
