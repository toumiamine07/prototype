// components/app/notifications/NotificationRow.tsx
//
// Slice 9 / Phase 8 — Single notification row inside the dropdown.
//
// Switches on `notification.kind` to render the right icon + sentence:
//   - bid.assigned_estimator → "Assigned as estimator on {bidTitle}"
//   - bid.mentioned_in_note  → "New activity in note on {bidTitle}"
//   - bid.status_changed     → "Status changed to {toStatus} on {bidTitle}"
//   - bid.recipient_added    → "Recipients updated on {bidTitle}"
//   - reminder.due           → "Reminder due: {title}" (or "Reminder assigned"
//                              when payload.event === 'assigned')
//
// Read/unread indicator: small dot on the left edge for unread rows.
//
// Click handler:
//   1. Calls `useMarkNotificationRead` if the row is unread.
//   2. Calls `onSelect(notificationId, bidId)` which the parent uses
//      to close the dropdown + route to the related entity.
//
// Defensive: when `payload.bidTitle` is missing (e.g. an older seeded
// record), falls back to "this bid".

"use client";

import { useCallback } from "react";
import {
  AlarmClock,
  ArrowRight,
  FileText,
  MessageSquare,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import { useMarkNotificationRead } from "@/lib/hooks/useNotifications";
import type { Notification, NotificationKind } from "@/lib/api/types";

interface NotificationRowProps {
  notification: Notification;
  currentUserId: string;
  /**
   * Called after the row is clicked. The parent uses this to close the
   * dropdown + route. `bidId` is the related entity to route to (may
   * be null when the related entity isn't a bid).
   */
  onSelect: (notificationId: string, bidId: string | null) => void;
}

interface RowLabel {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
}

const STATUS_TEXT: Record<string, string> = {
  in_progress: "In progress",
  submitted: "Submitted",
  in_negotiations: "In negotiations",
  won: "Won",
  lost: "Lost",
  on_hold: "On hold",
  cancelled: "Cancelled",
};

function formatRowLabel(notification: Notification): RowLabel {
  const payload = (notification.payload ?? {}) as Record<string, unknown>;
  const bidTitle =
    typeof payload.bidTitle === "string" ? payload.bidTitle : "this bid";

  switch (notification.kind as NotificationKind) {
    case "bid.assigned_estimator": {
      const role =
        payload.kind === "assistant"
          ? "assistant estimator"
          : "estimator";
      return {
        icon: UserPlus,
        title: `Assigned as ${role} on ${bidTitle}`,
      };
    }
    case "bid.mentioned_in_note": {
      const category =
        typeof payload.bubbleCategory === "string"
          ? payload.bubbleCategory
          : null;
      const preview =
        typeof payload.bodyPreview === "string" ? payload.bodyPreview : "";
      if (category) {
        return {
          icon: MessageSquare,
          title: `Follow-up logged on ${bidTitle}`,
          subtitle: preview,
        };
      }
      return {
        icon: MessageSquare,
        title: `New note on ${bidTitle}`,
        subtitle: preview,
      };
    }
    case "bid.status_changed": {
      const toStatus =
        typeof payload.toStatus === "string"
          ? STATUS_TEXT[payload.toStatus] ?? payload.toStatus
          : "a new status";
      return {
        icon: ArrowRight,
        title: `Status changed to ${toStatus} on ${bidTitle}`,
      };
    }
    case "bid.recipient_added": {
      const change = payload.change === "removed" ? "removed" : "added";
      return {
        icon: Users,
        title: `Recipient ${change} on ${bidTitle}`,
      };
    }
    case "reminder.due": {
      const event =
        typeof payload.event === "string" ? payload.event : "due";
      const title =
        typeof payload.title === "string" ? payload.title : "Reminder";
      if (event === "assigned") {
        return {
          icon: AlarmClock,
          title: `Reminder assigned: ${title}`,
          subtitle: bidTitle === "this bid" ? undefined : bidTitle,
        };
      }
      return {
        icon: AlarmClock,
        title: `Reminder due: ${title}`,
        subtitle: bidTitle === "this bid" ? undefined : bidTitle,
      };
    }
    default: {
      return {
        icon: FileText,
        title: "Notification",
      };
    }
  }
}

function extractBidId(notification: Notification): string | null {
  // Most notifications relate to a bid directly.
  if (notification.relatedEntityType === "bid") {
    return notification.relatedEntityId;
  }
  // Reminder notifications relate to a reminder but carry the parent
  // bid id in payload.bidId or payload.parentBidId for routing.
  const payload = (notification.payload ?? {}) as Record<string, unknown>;
  if (typeof payload.bidId === "string") return payload.bidId;
  if (typeof payload.parentBidId === "string") return payload.parentBidId;
  return null;
}

export function NotificationRow({
  notification,
  currentUserId,
  onSelect,
}: NotificationRowProps) {
  const markRead = useMarkNotificationRead();
  const { icon: Icon, title, subtitle } = formatRowLabel(notification);
  const isUnread = !notification.readAt;
  const relative = formatRelativeTime(notification.createdAt);
  const absolute = formatAbsoluteTime(notification.createdAt);
  const bidId = extractBidId(notification);

  const handleClick = useCallback(() => {
    if (isUnread && currentUserId) {
      markRead.mutate({
        id: notification.id,
        recipientUserId: currentUserId,
        actorUserId: currentUserId,
      });
    }
    onSelect(notification.id, bidId);
  }, [
    isUnread,
    currentUserId,
    markRead,
    notification.id,
    bidId,
    onSelect,
  ]);

  return (
    <li>
      <button
        type="button"
        onClick={handleClick}
        className={
          "flex w-full items-start gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/50 focus:bg-muted/50 focus:outline-none " +
          (isUnread ? "bg-muted/20" : "")
        }
      >
        {/* Unread dot / spacer */}
        <span
          aria-hidden
          className={
            "mt-1.5 inline-block size-2 shrink-0 rounded-full " +
            (isUnread ? "bg-primary" : "bg-transparent")
          }
        />
        {/* Icon */}
        <Icon
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
        {/* Body */}
        <div className="min-w-0 flex-1">
          <p
            className={
              "truncate " + (isUnread ? "font-medium" : "text-muted-foreground")
            }
          >
            {title}
          </p>
          {subtitle ? (
            <p className="truncate text-[11px] text-muted-foreground">
              {subtitle}
            </p>
          ) : null}
          <time
            dateTime={notification.createdAt}
            title={absolute}
            className="text-[10px] text-muted-foreground"
          >
            {relative}
          </time>
        </div>
      </button>
    </li>
  );
}
