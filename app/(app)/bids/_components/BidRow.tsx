// app/(app)/bids/_components/BidRow.tsx
//
// Slice 9 / Phase 3 — single row in the bid board table.
//
// Mirrors `RFQInboxRow` interaction shape:
//   - Whole row is clickable via `router.push('/bids/${id}')` (still
//     the Slice 8 friendly placeholder in Phase 3 — Phase 4 replaces
//     it with the real detail page).
//   - `role="link"` + `tabIndex={0}` + Enter/Space activate.
//   - Archived rows keep clickable + muted treatment.
//
// Columns (per Phase-3 task spec):
//   1. Title     — prominent, truncate with `title` hover
//   2. Office    — resolved office name; "—" if unset
//   3. Estimator — resolved estimator full name; "—" if unset
//   4. Status    — `<BidStatusBadge />`
//   5. Due date  — relative ("Due in 3 days" / "Overdue 5 days") +
//                  absolute via native `title`. "—" if unset.
//                  Overdue rows tinted red via utility classes (no
//                  hex codes).
//   6. Client    — primary recipient's current company name; "—" if
//                  no recipients OR no current company relationship
//   7. NDA       — `<BidNDABadge />` (renders nothing if not flagged)
//   8. Updated   — relative time + absolute via `title`

"use client";

import { useRouter } from "next/navigation";
import type { KeyboardEvent } from "react";
import { TableCell, TableRow } from "@/components/ui/table";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { Bid } from "@/lib/api/types";
import { BidStatusBadge } from "./BidStatusBadge";
import { BidNDABadge } from "./BidNDABadge";

interface BidRowProps {
  bid: Bid;
  /** Resolved office name (best effort). Null when bid has no officeId. */
  officeName: string | null;
  /** Resolved estimator display name. Null when bid has no estimatorContactId. */
  estimatorName: string | null;
  /** Resolved client (primary recipient's current company) name. */
  clientName: string | null;
}

export function BidRow({
  bid,
  officeName,
  estimatorName,
  clientName,
}: BidRowProps) {
  const router = useRouter();
  const isArchived = bid.archivedAt != null;
  const href = `/bids/${bid.id}`;

  function handleClick() {
    router.push(href);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTableRowElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      router.push(href);
    }
  }

  // ---- Due-date formatting --------------------------------------------
  // "Due in N days" / "Due today" / "Overdue N days" + absolute tooltip.
  // Tints overdue + non-terminal rows red so urgency reads at a glance.

  const dueDateDisplay = formatBidDueDate(bid.bidDueDate);
  const terminal =
    bid.status === "won" ||
    bid.status === "lost" ||
    bid.status === "cancelled";
  const overdueEmphasis =
    dueDateDisplay?.kind === "overdue" && !terminal && !isArchived;

  return (
    <TableRow
      role="link"
      tabIndex={0}
      aria-label={`Open bid: ${bid.title}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={[
        "cursor-pointer border-b border-border/60 transition-colors",
        "hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none",
        isArchived ? "bg-muted/20 text-muted-foreground" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Title */}
      <TableCell className="py-2">
        <span
          className={
            isArchived
              ? "block max-w-[34ch] truncate font-medium text-muted-foreground"
              : "block max-w-[34ch] truncate font-medium text-foreground"
          }
          title={bid.title}
        >
          {bid.title || "(Untitled bid)"}
        </span>
        {isArchived ? (
          <span className="mt-0.5 block text-[10px] uppercase tracking-wide text-muted-foreground">
            Archived
          </span>
        ) : null}
      </TableCell>

      {/* Office */}
      <TableCell className="py-2">
        {officeName ? (
          <span className="text-sm text-foreground">{officeName}</span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>

      {/* Estimator */}
      <TableCell className="py-2">
        {estimatorName ? (
          <span className="text-sm text-foreground">{estimatorName}</span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>

      {/* Status */}
      <TableCell className="py-2">
        <BidStatusBadge status={bid.status} />
      </TableCell>

      {/* Due date */}
      <TableCell className="py-2 tabular-nums">
        {dueDateDisplay ? (
          <span
            className={
              overdueEmphasis
                ? "text-sm font-medium text-destructive"
                : "text-sm text-muted-foreground"
            }
            title={dueDateDisplay.absolute}
          >
            {dueDateDisplay.label}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>

      {/* Client */}
      <TableCell className="py-2">
        {clientName ? (
          <span className="text-sm text-foreground">{clientName}</span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>

      {/* NDA */}
      <TableCell className="py-2">
        {bid.ndaProtected ? (
          <BidNDABadge ndaProtected={true} />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>

      {/* Updated */}
      <TableCell className="py-2 tabular-nums">
        <span
          className="text-sm text-muted-foreground"
          title={formatAbsoluteTime(bid.updatedAt)}
        >
          {formatRelativeTime(bid.updatedAt)}
        </span>
      </TableCell>
    </TableRow>
  );
}

// ---------- helpers ------------------------------------------------------

/**
 * Format a bid due date relative to "now" with PM-friendly copy:
 *   - same day            → "Due today"
 *   - future ≥ 1 day      → "Due in N day(s)"
 *   - past ≥ 1 day        → "Overdue N day(s)"
 * Returns null when `iso` is undefined / unparseable.
 */
function formatBidDueDate(iso: string | undefined): {
  label: string;
  absolute: string;
  kind: "today" | "future" | "overdue";
} | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const now = Date.now();
  // Diff in days, rounded toward zero so 23h "future" stays "today".
  const diffMs = t - now;
  const dayMs = 24 * 60 * 60 * 1000;
  const diffDays = Math.round(diffMs / dayMs);
  const absolute = formatAbsoluteTime(iso);
  if (diffDays === 0) {
    return { label: "Due today", absolute, kind: "today" };
  }
  if (diffDays > 0) {
    const word = diffDays === 1 ? "day" : "days";
    return { label: `Due in ${diffDays} ${word}`, absolute, kind: "future" };
  }
  const n = Math.abs(diffDays);
  const word = n === 1 ? "day" : "days";
  return { label: `Overdue ${n} ${word}`, absolute, kind: "overdue" };
}
