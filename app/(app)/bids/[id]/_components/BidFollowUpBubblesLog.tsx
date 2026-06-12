// app/(app)/bids/[id]/_components/BidFollowUpBubblesLog.tsx
//
// Slice 9 / Phase 7 — Categorized follow-up bubbles list (P6).
//
// Renders the per-bid list of `BidFollowUpBubble` records sorted
// newest-first. Each row carries a color-coded category badge, the
// body text, and (for lost_reason) sub-metadata.

"use client";

import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { useUsers } from "@/lib/hooks/useUsers";
import { useBidFollowUpBubbles } from "@/lib/hooks/useBidFollowUpBubbles";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type {
  BidFollowUpBubble,
  BidFollowUpCategory,
  User,
} from "@/lib/api/types";

interface BidFollowUpBubblesLogProps {
  bidId: string;
}

interface CategoryStyle {
  label: string;
  /** Tailwind utility classes (semantic tokens — no hex). */
  className: string;
}

// Color palette uses semantic Tailwind tokens only. Categories with
// strong product meaning (won/lost) get tinted variants; others get
// neutral / informational tints.
const CATEGORY_STYLES: Record<BidFollowUpCategory, CategoryStyle> = {
  sent_proposal: {
    label: "Sent proposal",
    className: "bg-blue-100 text-blue-900 hover:bg-blue-100",
  },
  got_feedback: {
    label: "Got feedback",
    className: "bg-sky-100 text-sky-900 hover:bg-sky-100",
  },
  on_hold_reason: {
    label: "On hold",
    className: "bg-amber-100 text-amber-900 hover:bg-amber-100",
  },
  lost_reason: {
    label: "Lost reason",
    className: "bg-red-100 text-red-900 hover:bg-red-100",
  },
  won_notes: {
    label: "Won",
    className: "bg-green-100 text-green-900 hover:bg-green-100",
  },
  cancelled_reason: {
    label: "Cancelled",
    className: "bg-muted text-muted-foreground hover:bg-muted",
  },
  general_update: {
    label: "General",
    className: "bg-secondary text-secondary-foreground hover:bg-secondary",
  },
};

export function BidFollowUpBubblesLog({ bidId }: BidFollowUpBubblesLogProps) {
  const bubblesQuery = useBidFollowUpBubbles(bidId);
  const usersQuery = useUsers();

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of usersQuery.data ?? []) map.set(u.id, u);
    return map;
  }, [usersQuery.data]);

  if (bubblesQuery.isPending) {
    return (
      <div className="space-y-2">
        <div className="h-16 animate-pulse rounded-md border bg-muted/30" />
        <div className="h-16 animate-pulse rounded-md border bg-muted/30" />
      </div>
    );
  }

  const bubbles = bubblesQuery.data ?? [];
  if (bubbles.length === 0) {
    return (
      <p className="text-xs italic text-muted-foreground">
        No follow-up updates yet. Use &ldquo;Add follow-up&rdquo; to capture
        status events.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {bubbles.map((bubble) => (
        <BubbleEntry
          key={bubble.id}
          bubble={bubble}
          author={usersById.get(bubble.authorUserId)}
        />
      ))}
    </div>
  );
}

function BubbleEntry({
  bubble,
  author,
}: {
  bubble: BidFollowUpBubble;
  author: User | undefined;
}) {
  const style = CATEGORY_STYLES[bubble.category];
  const authorName = author
    ? `${author.firstName} ${author.lastName}`.trim()
    : "Unknown user";
  const relative = formatRelativeTime(bubble.createdAt);
  const absolute = formatAbsoluteTime(bubble.createdAt);

  const meta = bubble.metadata ?? {};
  const lostByApproxRange =
    typeof meta["lostByApproxRange"] === "string"
      ? (meta["lostByApproxRange"] as string)
      : null;
  const whoWonIfKnown =
    typeof meta["whoWonIfKnown"] === "string"
      ? (meta["whoWonIfKnown"] as string)
      : null;

  return (
    <article className="rounded-md border bg-muted/30 px-3 py-2">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant="secondary" className={style.className}>
          {style.label}
        </Badge>
        <time
          dateTime={bubble.createdAt}
          title={absolute}
          className="text-[11px] text-muted-foreground"
        >
          {authorName} {"·"} {relative}
        </time>
      </header>
      <p className="mt-1.5 whitespace-pre-wrap break-words text-sm">
        {bubble.body}
      </p>
      {bubble.category === "lost_reason" &&
      (lostByApproxRange || whoWonIfKnown) ? (
        <dl className="mt-2 grid grid-cols-1 gap-1 text-[11px] text-muted-foreground sm:grid-cols-2">
          {lostByApproxRange ? (
            <div>
              <dt className="inline font-medium">Lost by ~</dt>
              <dd className="inline">{lostByApproxRange}</dd>
            </div>
          ) : null}
          {whoWonIfKnown ? (
            <div>
              <dt className="inline font-medium">Won by </dt>
              <dd className="inline">{whoWonIfKnown}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </article>
  );
}
