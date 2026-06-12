// components/app/home/MyWorkPanel.tsx
//
// Slice 9.6 / Phase 2 — "My Work" panel on /home.
//
// Single wrapper Card that composes three file-local sub-components:
//   - MyBidsList       (bids assigned to me, sorted by due date asc)
//   - MyRemindersList  (active reminders owned by me, sorted by due asc)
//   - MyMentionsList   (unread @-mention notifications)
//
// Hook field-name deviations from the plan (verified against
// lib/api/types.ts before wiring):
//   - Reminder.ownerUserId (not `recipientUserId`) for personal owners.
//   - Notification.kind === "bid.mentioned_in_note" (not `"mention"`).
//   - Bid has no direct `assignedEstimatorUserId`; the closest
//     identifier on a User is the linked staff/contact pair. Since
//     `User` does not currently expose `contactId`, "my bids" falls
//     back to `createdByUserId === currentUser.id` per the plan's
//     stated fallback (Section 2.2 line 162).

"use client";

import { useMemo } from "react";
import Link from "next/link";

import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { EmptyState } from "@/components/app/empty-state/EmptyState";
import { StatusBadge } from "@/components/app/status/StatusBadge";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import { useSession } from "@/components/app/session/SessionProvider";
import { useBids } from "@/lib/hooks/useBids";
import { useRemindersForRecipient } from "@/lib/hooks/useReminders";
import { useNotifications } from "@/lib/hooks/useNotifications";
import { useUsers } from "@/lib/hooks/useUsers";
import type { Bid, Reminder, Notification } from "@/lib/api/types";

const MENTION_KIND = "bid.mentioned_in_note";
const PANEL_CAP = 5;

export function MyWorkPanel({ className }: { className?: string }) {
  return (
    <Card className={className}>
      <CardContent className="space-y-6 p-6">
        <MyBidsList />
        <Separator />
        <MyRemindersList />
        <Separator />
        <MyMentionsList />
      </CardContent>
    </Card>
  );
}

// ---- shared header --------------------------------------------------------

function SectionHeader({
  title,
  count,
  viewAllHref,
}: {
  title: string;
  count: number;
  viewAllHref?: string;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </h3>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
          {count}
        </span>
      </div>
      {viewAllHref ? (
        <Link
          href={viewAllHref}
          className="text-xs font-medium text-primary hover:underline"
        >
          View all →
        </Link>
      ) : null}
    </div>
  );
}

// ---- My Bids -------------------------------------------------------------

function MyBidsList() {
  const { currentUser } = useSession();
  const bidsQuery = useBids();
  const bids = bidsQuery.data ?? [];

  const rows = useMemo<Bid[]>(() => {
    if (!currentUser) return [];
    const mine = bids.filter(
      (b) => !b.archivedAt && b.createdByUserId === currentUser.id,
    );
    mine.sort((a, b) => {
      const aDue = a.bidDueDate ? new Date(a.bidDueDate).getTime() : Infinity;
      const bDue = b.bidDueDate ? new Date(b.bidDueDate).getTime() : Infinity;
      if (aDue !== bDue) return aDue - bDue;
      return (
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
    });
    return mine.slice(0, PANEL_CAP);
  }, [bids, currentUser]);

  return (
    <section>
      <SectionHeader title="My bids" count={rows.length} viewAllHref="/bids" />
      {rows.length === 0 ? (
        <EmptyState
          title="No bids assigned to you"
          description="Bids you create or own will appear here."
          className="py-6"
        />
      ) : (
        <ul className="space-y-2">
          {rows.map((b) => (
            <li key={b.id}>
              <Link
                href={`/bids/${b.id}`}
                className="flex items-center justify-between gap-3 rounded-md border border-border bg-card px-3 py-2 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {b.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {relativeDue(b.bidDueDate)}
                  </p>
                </div>
                <StatusBadge status={b.status} kind="bid" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---- My Reminders --------------------------------------------------------

function MyRemindersList() {
  const { currentUser } = useSession();
  const remindersQuery = useRemindersForRecipient(currentUser?.id);
  const all = (remindersQuery.data ?? []) as Reminder[];

  const rows = useMemo(() => {
    const open = all.filter((r) => !r.completedAt && r.status !== "archived");
    open.sort(
      (a, b) =>
        new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime(),
    );
    return open.slice(0, PANEL_CAP);
  }, [all]);

  return (
    <section>
      <SectionHeader title="My reminders" count={rows.length} />
      {rows.length === 0 ? (
        <EmptyState
          title="No open reminders"
          description="Reminders you own on bids will appear here."
          className="py-6"
        />
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => {
            const overdue = new Date(r.dueAt).getTime() < Date.now();
            return (
              <li key={r.id}>
                <Link
                  href={`/${r.parentType}s/${r.parentId}`}
                  className={[
                    "block rounded-md border px-3 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    overdue
                      ? "border-destructive/30 bg-destructive/5 hover:bg-destructive/10"
                      : "border-border bg-card hover:bg-accent/40",
                  ].join(" ")}
                >
                  <p className="truncate text-sm font-medium text-foreground">
                    {r.title}
                  </p>
                  <p
                    className={[
                      "text-xs",
                      overdue
                        ? "text-destructive"
                        : "text-muted-foreground",
                    ].join(" ")}
                    title={formatAbsoluteTime(r.dueAt)}
                  >
                    {overdue ? "Overdue · " : "Due "}
                    {formatRelativeTime(r.dueAt)}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ---- My Mentions ---------------------------------------------------------

function MyMentionsList() {
  const { currentUser } = useSession();
  const notifQuery = useNotifications(currentUser?.id, { includeRead: false });
  const usersQuery = useUsers();
  const notes = (notifQuery.data ?? []) as Notification[];
  const users = usersQuery.data ?? [];

  const rows = useMemo(() => {
    return notes.filter((n) => n.kind === MENTION_KIND).slice(0, PANEL_CAP);
  }, [notes]);

  return (
    <section>
      <SectionHeader title="My mentions" count={rows.length} />
      {rows.length === 0 ? (
        <EmptyState
          title="No mentions"
          description="You'll see @mentions on bid notes here."
          className="py-6"
        />
      ) : (
        <ul className="space-y-2">
          {rows.map((n) => {
            const actor = n.actorUserId
              ? users.find((u) => u.id === n.actorUserId)
              : null;
            const actorName = actor
              ? `${actor.firstName} ${actor.lastName}`
              : "Someone";
            const bidTitle =
              (n.payload?.bidTitle as string | undefined) ?? "a bid";
            const href =
              n.relatedEntityType === "bid"
                ? `/bids/${n.relatedEntityId}`
                : "#";
            return (
              <li key={n.id}>
                <Link
                  href={href}
                  className="block rounded-md border border-border bg-card px-3 py-2 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <p className="truncate text-sm text-foreground">
                    <span className="font-medium">{actorName}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      mentioned you on{" "}
                    </span>
                    <span className="font-medium">{bidTitle}</span>
                  </p>
                  <p
                    className="text-xs text-muted-foreground"
                    title={formatAbsoluteTime(n.createdAt)}
                  >
                    {formatRelativeTime(n.createdAt)}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ---- helpers -------------------------------------------------------------

function relativeDue(iso?: string): string {
  if (!iso) return "No due date";
  const due = new Date(iso).getTime();
  if (Number.isNaN(due)) return "No due date";
  const now = Date.now();
  const diffMs = due - now;
  const DAY = 24 * 60 * 60 * 1000;
  if (diffMs < 0) {
    const days = Math.max(1, Math.round(-diffMs / DAY));
    return `Overdue ${days}d`;
  }
  const days = Math.max(0, Math.round(diffMs / DAY));
  if (days === 0) return "Due today";
  if (days === 1) return "Due in 1d";
  return `Due in ${days}d`;
}
