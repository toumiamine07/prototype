// app/(app)/settings/errors/_components/ErrorLogTable.tsx
//
// Slice 6 / Phase 4 — Error log table.
//
// Columns:
//   - Timestamp : relative label + native `title` tooltip with the
//                 absolute (long-form) timestamp. Mirrors the Phase 1
//                 audit log table for visual consistency.
//   - Severity  : Color-tinted Badge per severity:
//                   info    → outline (muted neutral)
//                   warning → secondary (subtle attention)
//                   error   → destructive (semantic Tailwind token —
//                             bg-destructive/10 + text-destructive
//                             inherited from the `destructive` variant)
//                 Semantic Tailwind variants only — no hex literals.
//   - Source    : Small `outline` Badge with the source string.
//   - Message   : Truncated to `max-w-md` with a native `title` tooltip
//                 showing the full message. Lite-mode trade-off: a real
//                 shadcn Tooltip would be richer but adds wiring;
//                 `title=` mirrors the audit log's Timestamp tooltip
//                 pattern and is good enough for the prototype.
//   - Details   : "Show details" / "Hide details" toggle. Click expands
//                 the row inline with a `<pre>` block rendering
//                 `JSON.stringify(metadata, null, 2)`. No detail page
//                 in Phase 4 scope — inline expand keeps the
//                 walkthrough single-screen.
//
// Sort: parent slices the (already-newest-first) data. This component
// assumes `errors.length > 0`; the empty state lives in `page.tsx`.

"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { ErrorLog } from "@/lib/api/types";

interface ErrorLogTableProps {
  errors: ErrorLog[];
}

type SeverityVariant = "outline" | "secondary" | "destructive";

const SEVERITY_VARIANT: Record<ErrorLog["severity"], SeverityVariant> = {
  info: "outline",
  warning: "secondary",
  error: "destructive",
};

export function ErrorLogTable({ errors }: ErrorLogTableProps) {
  // Per-row expansion state. Multiple rows may be expanded simultaneously
  // — feels more support-friendly than auto-collapsing siblings.
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const toggle = (id: string) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[160px]">Timestamp</TableHead>
            <TableHead className="w-[110px]">Severity</TableHead>
            <TableHead className="w-[150px]">Source</TableHead>
            <TableHead>Message</TableHead>
            <TableHead className="w-[130px] text-right">Details</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {errors.map((event) => {
            const isExpanded = !!expanded[event.id];
            const hasMetadata =
              event.metadata !== undefined &&
              event.metadata !== null &&
              Object.keys(event.metadata).length > 0;
            return (
              <ErrorRow
                key={event.id}
                event={event}
                isExpanded={isExpanded}
                hasMetadata={hasMetadata}
                onToggle={() => toggle(event.id)}
              />
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

interface ErrorRowProps {
  event: ErrorLog;
  isExpanded: boolean;
  hasMetadata: boolean;
  onToggle: () => void;
}

function ErrorRow({ event, isExpanded, hasMetadata, onToggle }: ErrorRowProps) {
  return (
    <>
      <TableRow>
        {/* Timestamp */}
        <TableCell
          className="align-top"
          title={formatAbsoluteTime(event.timestamp)}
        >
          <span className="block text-sm">
            {formatRelativeTime(event.timestamp)}
          </span>
        </TableCell>

        {/* Severity */}
        <TableCell className="align-top">
          <Badge
            variant={SEVERITY_VARIANT[event.severity]}
            className="capitalize"
          >
            {event.severity}
          </Badge>
        </TableCell>

        {/* Source */}
        <TableCell className="align-top">
          <Badge variant="outline" className="text-xs">
            {event.source}
          </Badge>
        </TableCell>

        {/* Message — truncated with full text in title */}
        <TableCell className="align-top">
          <span
            className="block max-w-md truncate text-sm"
            title={event.message}
          >
            {event.message}
          </span>
        </TableCell>

        {/* Details toggle */}
        <TableCell className="align-top text-right">
          {hasMetadata ? (
            <button
              type="button"
              onClick={onToggle}
              className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:underline"
              aria-expanded={isExpanded}
              aria-controls={`error-details-${event.id}`}
            >
              {isExpanded ? "Hide details" : "Show details"}
            </button>
          ) : (
            <span className="text-xs text-muted-foreground/60">No details</span>
          )}
        </TableCell>
      </TableRow>

      {/* Expanded metadata row */}
      {isExpanded && hasMetadata ? (
        <TableRow
          id={`error-details-${event.id}`}
          className="bg-muted/20 hover:bg-muted/20"
        >
          <TableCell colSpan={5} className="py-3">
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Metadata
              </p>
              <pre className="overflow-x-auto rounded-lg border bg-card p-3 text-xs leading-relaxed">
                {safeStringify(event.metadata)}
              </pre>
            </div>
          </TableCell>
        </TableRow>
      ) : null}
    </>
  );
}

/**
 * Defensive JSON stringify — protects against circular references that
 * might sneak into a metadata blob from a handler catch block (rare in
 * the prototype but cheap to guard).
 */
function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "(metadata could not be serialized)";
  }
}
