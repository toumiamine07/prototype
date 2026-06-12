// app/(app)/bids/[id]/_components/BidAuditHistoryPanel.tsx
//
// Slice 9 / Phase 9 — Audit history panel on bid detail (P9).
//
// Replaces the Phase 4 placeholder. Renders the most-recent audit
// events scoped to this bid + its children (documents, notes,
// follow-ups, reminders, status transitions).
//
// Visibility:
//   - Permission gate `canViewAuditLogs(perms)` is enforced upstream in
//     `app/(app)/bids/[id]/page.tsx` (Phase 4 conditional render). This
//     component therefore assumes the viewer has the predicate true.
//
// Data flow:
//   - `useAuditEvents()` fetches the unfiltered list (newest-first).
//   - Client-side filter narrows to events whose entity or metadata
//     references this bid. The audit hook does not natively support
//     parent-id child traversal, so we fold the predicate here per the
//     Phase 9 plan recommendation.
//
// Filter predicate — an event is "for this bid" iff ANY:
//   * `entityType === 'bid'           && entityId === bidId`            (bid mutations)
//   * `entityType === 'bid_status_transition' && metadata.bidId === bidId`
//   * `entityType === 'document'      && metadata.parentId === bidId`   (uploads)
//     OR `metadata.parentBidId === bidId`                               (archive / restore / nda_viewed / superseded)
//   * `entityType === 'reminder'      && metadata.parentId === bidId`
//   * `entityType === 'bid_note'      && metadata.bidId === bidId`      (defensive)
//   * `entityType === 'bid_followup'  && metadata.bidId === bidId`      (defensive)
//
// Notification events (`notification.created` / `notification.read`)
// are intentionally excluded from the panel — too noisy and not
// directly tied to a single bid action. They remain available in the
// global audit log.
//
// Limits:
//   - Cap displayed rows at 20 (newest-first).
//   - Empty state: "No activity yet on this bid."
//
// Footer link:
//   - "View full audit log →" routes to `/settings/audit-log`
//     unfiltered. The Slice 6 audit log filter bar does not currently
//     support URL pre-filtering by entity id (PRD §6.11 noted; cheap
//     extension deferred — documented in Phase 9 deviations). The user
//     can apply filters there manually if needed.
//
// Each row shows:
//   - relative timestamp (with native title tooltip for absolute time)
//   - action label resolved via `labelForKind`
//   - actor name (or "System" if no actor)
// Row click → routes to `/settings/audit-log/{eventId}` (Slice 6
// detail page).

"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuditEvents } from "@/lib/hooks/useAuditEvents";
import { useUsers } from "@/lib/hooks/useUsers";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import { labelForKind } from "@/app/(app)/settings/audit-log/_lib/actionLabels";
import type { AuditEvent } from "@/lib/api/types";

interface BidAuditHistoryPanelProps {
  bidId: string;
}

const MAX_ROWS = 20;

function isEventForBid(event: AuditEvent, bidId: string): boolean {
  const md = (event.metadata ?? {}) as Record<string, unknown>;
  const mdBidId =
    typeof md.bidId === "string" ? (md.bidId as string) : undefined;
  const mdParentBidId =
    typeof md.parentBidId === "string"
      ? (md.parentBidId as string)
      : undefined;
  const mdParentId =
    typeof md.parentId === "string" ? (md.parentId as string) : undefined;
  const mdParentType =
    typeof md.parentType === "string"
      ? (md.parentType as string)
      : undefined;

  switch (event.entityType) {
    case "bid":
      // Bid mutations + bid_note.added + bid_followup.added all use
      // entityType: 'bid' with entityId === bidId.
      return event.entityId === bidId;
    case "bid_status_transition":
      return mdBidId === bidId;
    case "document":
      // Uploads carry metadata.parentId; archive / restore / nda_viewed
      // / superseded carry metadata.parentBidId. Only count documents
      // whose parent is a bid (defensive — polymorphic store allows
      // other parents).
      if (mdParentBidId === bidId) return true;
      if (mdParentId === bidId && (mdParentType ?? "bid") === "bid") {
        return true;
      }
      return false;
    case "reminder":
      // Reminders are polymorphic; only bid-parented ones count.
      return mdParentId === bidId && (mdParentType ?? "bid") === "bid";
    case "bid_note":
    case "bid_followup":
      // Defensive — current handlers emit with entityType: 'bid', but
      // if a future kind switches to typed entities we still catch it.
      return mdBidId === bidId;
    default:
      return false;
  }
}

export function BidAuditHistoryPanel({ bidId }: BidAuditHistoryPanelProps) {
  // Pull the unfiltered audit stream and narrow client-side. The
  // newest-first ordering is preserved by the store.
  const eventsQuery = useAuditEvents();
  const usersQuery = useUsers();

  const userNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const u of usersQuery.data ?? []) {
      m.set(u.id, `${u.firstName} ${u.lastName}`);
    }
    return m;
  }, [usersQuery.data]);

  const scopedEvents = useMemo(() => {
    return (eventsQuery.data ?? [])
      .filter((e) => isEventForBid(e, bidId))
      .slice(0, MAX_ROWS);
  }, [eventsQuery.data, bidId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Audit history</CardTitle>
        <CardDescription>
          Recent activity on this bid, its documents, notes, follow-ups,
          and reminders.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {eventsQuery.isPending ? (
          <div className="space-y-2">
            <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
          </div>
        ) : scopedEvents.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No activity yet on this bid.
          </p>
        ) : (
          <ul className="divide-y rounded-md border bg-card">
            {scopedEvents.map((event) => {
              const actorName = event.actorUserId
                ? userNameById.get(event.actorUserId) ?? "Unknown user"
                : "System";
              return (
                <li key={event.id}>
                  <Link
                    href={`/settings/audit-log/${event.id}`}
                    className="block px-3 py-2 text-sm hover:bg-accent/40 focus-visible:bg-accent/40 focus-visible:outline-none"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-medium text-foreground">
                        {labelForKind(event.kind)}
                      </span>
                      <span
                        className="shrink-0 text-xs text-muted-foreground"
                        title={formatAbsoluteTime(event.timestamp)}
                      >
                        {formatRelativeTime(event.timestamp)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      by {actorName}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <div className="pt-1">
          <Link
            href="/settings/audit-log"
            className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
          >
            View full audit log →
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
