// app/(app)/bids/[id]/_components/BidStatusTimelinePanel.tsx
//
// Slice 9 / Phase 8 — Status timeline panel (P8).
//
// Renders the chronological history of `BidStatusTransition` records
// for the bid, oldest-first (so the reader sees the bid's progression
// top-to-bottom — natural reading order for a timeline).
//
// Each row:
//   - "{fromStatus} → {toStatus}" with an arrow icon. When fromStatus
//     is null (the initial creation transition), renders as
//     "Created → {toStatus}".
//   - Actor name + relative time (absolute tooltip).
//   - Context note in italic muted text when present.
//
// Empty state: "No status changes yet." (also covers the case where
// the bid has only the implicit creation marker but no transitions
// were ever seeded/written).

"use client";

import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useBidStatusTransitions } from "@/lib/hooks/useBidStatusTransitions";
import { useUsers } from "@/lib/hooks/useUsers";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { BidStatus, BidStatusTransition, User } from "@/lib/api/types";
import { StatusBadge } from "@/components/app/status/StatusBadge";

interface BidStatusTimelinePanelProps {
  bidId: string;
}

export function BidStatusTimelinePanel({ bidId }: BidStatusTimelinePanelProps) {
  const transitionsQuery = useBidStatusTransitions(bidId);
  const usersQuery = useUsers();

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of usersQuery.data ?? []) map.set(u.id, u);
    return map;
  }, [usersQuery.data]);

  // Newest-first comes from the store; flip to oldest-first for the
  // timeline reading order (top = oldest → bottom = newest).
  const transitions = useMemo(() => {
    const rows = transitionsQuery.data ?? [];
    return rows
      .slice()
      .sort((a, b) =>
        a.transitionedAt < b.transitionedAt
          ? -1
          : a.transitionedAt > b.transitionedAt
            ? 1
            : 0,
      );
  }, [transitionsQuery.data]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Status timeline</CardTitle>
        <CardDescription>
          Chronological history of status changes for this bid.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {transitionsQuery.isPending ? (
          <TimelineSkeleton />
        ) : transitions.length === 0 ? (
          <p className="text-xs italic text-muted-foreground">
            No status changes yet.
          </p>
        ) : (
          <ol className="space-y-2">
            {transitions.map((transition) => (
              <TimelineRow
                key={transition.id}
                transition={transition}
                actor={usersById.get(transition.actorUserId)}
              />
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

function TimelineRow({
  transition,
  actor,
}: {
  transition: BidStatusTransition;
  actor: User | undefined;
}) {
  const actorName = actor
    ? `${actor.firstName} ${actor.lastName}`.trim()
    : "Unknown user";
  const relative = formatRelativeTime(transition.transitionedAt);
  const absolute = formatAbsoluteTime(transition.transitionedAt);

  return (
    <li className="ml-3 border-l-2 border-border bg-muted/30 px-3 py-2">
      <div className="flex items-center gap-2">
        {transition.fromStatus === null ? (
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Created
          </span>
        ) : (
          <StatusBadge status={transition.fromStatus} kind="bid" />
        )}
        <ArrowRight className="size-3 text-muted-foreground" aria-hidden />
        <StatusBadge status={transition.toStatus} kind="bid" />
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <p className="text-[11px] text-muted-foreground">{actorName}</p>
        <time
          dateTime={transition.transitionedAt}
          title={absolute}
          className="text-[11px] text-muted-foreground"
        >
          {relative}
        </time>
      </div>
      {transition.contextNote ? (
        <p className="mt-1 text-xs italic text-muted-foreground">
          &ldquo;{transition.contextNote}&rdquo;
        </p>
      ) : null}
    </li>
  );
}

function TimelineSkeleton() {
  return (
    <div className="space-y-2">
      <div className="h-12 animate-pulse rounded-md border bg-muted/30" />
      <div className="h-12 animate-pulse rounded-md border bg-muted/30" />
    </div>
  );
}
