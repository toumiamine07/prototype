// app/(app)/settings/errors/page.tsx
//
// Slice 6 / Phase 4 — Error log viewer (S4) at `/settings/errors`.
//
// Internal Myte Admin only. The layout-level role gate
// (`app/(app)/settings/errors/layout.tsx`) is the binding access check;
// by the time this page renders, the viewer is guaranteed to be
// Internal Myte Admin. This is the DELIBERATE dual-gating crux of
// Slice 6 (PRD §3.4 / §11 Q2 / plan R2):
//   - Audit log + Telemetry use PERMISSION-based gating
//     (`canViewAuditLogs(perms)`).
//   - Errors use ROLE-based gating (`canViewErrorLogs(viewer)`).
//   - Errors are a Myte support concern, NOT delegatable through the
//     org permission matrix.
//
// Filter state (Phase 4 minimum: in-memory):
//   - Severity / Source: "All" by default.
//   - Date range: "Last 30 days" by default (matches the audit log
//     viewer's default for muscle-memory consistency).
//
// Pagination (mirrors the Phase 1 audit log viewer):
//   - 50 rows per page; "Load more" appends another 50.
//   - With the empty cold-start error fixture, pagination never surfaces
//     until Phase 5 (ImageDropzone integration) starts populating rows.
//
// Cold-start state: error fixture is empty, so a friendly empty-state
// card renders. Errors populate organically via `captureError(...)` —
// Phase 5 wires the first real source (`ImageDropzone` size/MIME
// validation failures); console smoke test in the Phase 4 PR description
// covers the read path.

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useErrorLogs } from "@/lib/hooks/useErrorLogs";
import { ErrorLogTable } from "./_components/ErrorLogTable";
import {
  ErrorLogFilters,
  type ErrorLogFiltersState,
  FILTERS_DEFAULT,
  FILTER_ALL,
} from "./_components/ErrorLogFilters";

const PAGE_SIZE = 50;

function dateRangeSince(range: ErrorLogFiltersState["dateRange"]): string | undefined {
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

export default function ErrorLogsPage() {
  const [filters, setFilters] = useState<ErrorLogFiltersState>(FILTERS_DEFAULT);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE);

  const serverFilters = useMemo(() => {
    return {
      severity:
        filters.severity === FILTER_ALL
          ? undefined
          : (filters.severity as "info" | "warning" | "error"),
      source: filters.source === FILTER_ALL ? undefined : filters.source,
      since: dateRangeSince(filters.dateRange),
    };
  }, [filters]);

  const errorsQuery = useErrorLogs(serverFilters);

  const allEvents = errorsQuery.data ?? [];
  const total = allEvents.length;
  const visible = allEvents.slice(0, pageSize);
  const canLoadMore = total > pageSize;

  // Reset pagination whenever filters change — paging into a list and
  // then narrowing filters can otherwise leave the viewer in a confusing
  // "showing 50 of 3" state.
  const handleFiltersChange = (next: ErrorLogFiltersState) => {
    setFilters(next);
    setPageSize(PAGE_SIZE);
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      <Link
        href="/settings"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        ← Back to Settings
      </Link>

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Error logs</h1>
        <p className="text-sm text-muted-foreground">
          System errors captured by the prototype. Internal Myte Admin only.
        </p>
      </header>

      <ErrorLogFilters state={filters} onChange={handleFiltersChange} />

      {errorsQuery.isPending ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          Loading errors...
        </div>
      ) : total === 0 ? (
        <EmptyState hasFilters={hasNonDefaultFilters(filters)} />
      ) : (
        <>
          <ErrorLogTable errors={visible} />

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              Showing {visible.length} of {total}{" "}
              {total === 1 ? "error" : "errors"}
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

function hasNonDefaultFilters(state: ErrorLogFiltersState): boolean {
  return (
    state.severity !== FILTERS_DEFAULT.severity ||
    state.source !== FILTERS_DEFAULT.source ||
    state.dateRange !== FILTERS_DEFAULT.dateRange
  );
}

function EmptyState({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div className="rounded-xl border bg-card p-8 text-center">
      <p className="text-sm text-muted-foreground">
        {hasFilters
          ? "No errors match your filters. Try widening the date range or resetting filters."
          : "No errors logged yet. Errors will appear here as they're captured."}
      </p>
    </div>
  );
}
