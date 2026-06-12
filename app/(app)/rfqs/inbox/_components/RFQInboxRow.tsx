// app/(app)/rfqs/inbox/_components/RFQInboxRow.tsx
//
// Slice 8 / Phase 2 — single row in the RFQ Inbox directory.
//
// Mirrors `ContactRow` interaction shape:
//   - Whole row is clickable via `router.push('/rfqs/${id}')` (Phase 3
//     destination; currently 404s — expected).
//   - `role="link"` + `tabIndex={0}` + Enter/Space activate.
//   - Nested Sender contact / Company / Opportunity links stop
//     propagation so they navigate to their own targets without firing
//     the row's RFQ navigation.
//   - Archived rows keep clickable + muted treatment.
//
// Columns (per task spec):
//   1. Subject      — prominent, truncate with `title` hover
//   2. Sender       — name (parsed `senderName` or email fallback) +
//                     email below in muted text. Link to
//                     `/crm/contacts/[id]` if matched.
//   3. Company      — matched company name link to
//                     `/crm/companies/[id]`; "(Archived)" suffix if
//                     archived; "(Unmatched)" muted if no match.
//   4. Received     — relative time + absolute via native `title`.
//   5. Status badge — RFQ status.
//   6. Match        — `<RFQMatchBadge />`.
//   7. Opportunity  — name link to `/rfqs/opportunities/[id]` (Phase 6
//                     destination) or "—" muted.

"use client";

import { useRouter } from "next/navigation";
import type { KeyboardEvent, MouseEvent } from "react";
import Link from "next/link";
import { TableCell, TableRow } from "@/components/ui/table";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { RFQ } from "@/lib/api/types";
import { RFQMatchBadge } from "./RFQMatchBadge";
import { RFQStatusBadge } from "@/app/(app)/rfqs/_components/RFQStatusBadge";

interface RFQInboxRowProps {
  rfq: RFQ;
  /** Resolved sender contact display name, or null when unmatched. */
  matchedContactName: string | null;
  /** Resolved sender company name, or null when unmatched. */
  matchedCompanyName: string | null;
  /** True when the matched company is archived. */
  matchedCompanyArchived: boolean;
  /** Resolved opportunity name, or null. */
  opportunityName: string | null;
}

export function RFQInboxRow({
  rfq,
  matchedContactName,
  matchedCompanyName,
  matchedCompanyArchived,
  opportunityName,
}: RFQInboxRowProps) {
  const router = useRouter();
  const isArchived = rfq.status === "archived";

  const href = `/rfqs/${rfq.id}`;

  function handleClick() {
    router.push(href);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTableRowElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      router.push(href);
    }
  }

  function stopRowClick(e: MouseEvent) {
    e.stopPropagation();
  }

  // Prefer parsed senderName; fall back to email when missing.
  const senderDisplay = rfq.senderName?.trim() || rfq.senderEmail;

  return (
    <TableRow
      role="link"
      tabIndex={0}
      aria-label={`Open RFQ: ${rfq.subject}`}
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
      {/* Subject */}
      <TableCell className="py-2">
        <span
          className={
            isArchived
              ? "block max-w-[28ch] truncate font-medium text-muted-foreground"
              : "block max-w-[28ch] truncate font-medium text-foreground"
          }
          title={rfq.subject}
        >
          {rfq.subject}
        </span>
      </TableCell>

      {/* Sender (name on top, email below) */}
      <TableCell className="py-2">
        <div className="flex flex-col gap-0.5">
          {rfq.matchedSenderContactId ? (
            <Link
              href={`/crm/contacts/${rfq.matchedSenderContactId}`}
              onClick={stopRowClick}
              className="text-sm text-foreground underline-offset-2 hover:underline"
            >
              {matchedContactName ?? senderDisplay}
            </Link>
          ) : (
            <span className="text-sm text-foreground">{senderDisplay}</span>
          )}
          <span className="text-[11px] text-muted-foreground">
            {rfq.senderEmail}
          </span>
        </div>
      </TableCell>

      {/* Company */}
      <TableCell className="py-2">
        {rfq.matchedSenderCompanyId && matchedCompanyName ? (
          <Link
            href={`/crm/companies/${rfq.matchedSenderCompanyId}`}
            onClick={stopRowClick}
            className="text-sm text-foreground underline-offset-2 hover:underline"
          >
            {matchedCompanyName}
            {matchedCompanyArchived ? (
              <span className="ml-1 italic text-muted-foreground">
                (Archived)
              </span>
            ) : null}
          </Link>
        ) : (
          <span className="text-xs italic text-muted-foreground">
            (Unmatched)
          </span>
        )}
      </TableCell>

      {/* Received */}
      <TableCell className="py-2 tabular-nums">
        <span
          className="text-sm text-muted-foreground"
          title={formatAbsoluteTime(rfq.receivedAt)}
        >
          {formatRelativeTime(rfq.receivedAt)}
        </span>
      </TableCell>

      {/* Status */}
      <TableCell className="py-2">
        <RFQStatusBadge status={rfq.status} />
      </TableCell>

      {/* Match confidence */}
      <TableCell className="py-2">
        <RFQMatchBadge confidence={rfq.matchedSenderConfidence} />
      </TableCell>

      {/* Opportunity */}
      <TableCell className="py-2">
        {rfq.opportunityId && opportunityName ? (
          <Link
            href={`/rfqs/opportunities/${rfq.opportunityId}`}
            onClick={stopRowClick}
            className="text-sm text-foreground underline-offset-2 hover:underline"
          >
            {opportunityName}
          </Link>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>
    </TableRow>
  );
}

// `RFQStatusBadge` was lifted to `app/(app)/rfqs/_components/RFQStatusBadge.tsx`
// in Phase 3 so the RFQ detail header can mount the same chip.
