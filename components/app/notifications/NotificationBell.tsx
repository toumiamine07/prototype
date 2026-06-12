// components/app/notifications/NotificationBell.tsx
//
// Slice 9 / Phase 8 — Header notification bell + dropdown panel (M12).
//
// Behavior:
//   - Bell icon (lucide `Bell`) mounted in `AppHeader` to the right of
//     the user menu. Visible to every signed-in user (all 5 seeded
//     permission templates have `notifications.view` Allowed).
//   - Unread badge ("99+" cap per Q-impl-I) overlays the bell when
//     unreadCount > 0.
//   - Click bell → trigger the lazy reminder due-check FIRST (R7
//     idempotent) so any newly-due reminders surface inline. Then open
//     the dropdown showing the last 20 notifications newest-first.
//   - Per-row click → mark read + route to the related entity (bid
//     detail). Closes dropdown.
//   - "Mark all read" footer link → marks every unread; emits one
//     `notification.read` AUDIT per record (per Q-impl-F).
//   - Empty state: "No notifications yet."
//
// Hidden when no `currentUser` is in session (e.g. signed out). All
// other permission checks are deferred — `notifications.view` is
// Allowed by default across every seeded template.
//
// Cross-namespace cache invalidation (R14): mark-read mutations
// invalidate notificationKeys.* AND auditKeys.all so the bell updates
// without a page reload.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSession } from "@/components/app/session/SessionProvider";
import {
  useMarkAllNotificationsRead,
  useNotifications,
  useRunReminderDueCheck,
  useUnreadNotificationCount,
} from "@/lib/hooks/useNotifications";
import { NotificationRow } from "./NotificationRow";

const NOTIFICATION_LIST_LIMIT = 20;

export function NotificationBell() {
  const { currentUser } = useSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const userId = currentUser?.id;
  const unreadCountQuery = useUnreadNotificationCount(userId);
  const listQuery = useNotifications(userId, {
    includeRead: true,
    limit: NOTIFICATION_LIST_LIMIT,
  });
  const markAllRead = useMarkAllNotificationsRead();
  const runDueCheck = useRunReminderDueCheck();

  const unreadCount = unreadCountQuery.data ?? 0;
  const notifications = listQuery.data ?? [];
  const hasUnread = unreadCount > 0;

  // Cap badge display at "99+" per Q-impl-I.
  const badgeLabel = unreadCount > 99 ? "99+" : String(unreadCount);

  // Hide bell entirely when signed out.
  if (!currentUser) return null;

  async function handleOpenChange(nextOpen: boolean) {
    if (nextOpen && userId) {
      // Lazy due-check (R7) BEFORE showing the dropdown so newly-due
      // reminders surface inline. Fire-and-forget — if the user opens
      // the dropdown faster than the mutation resolves, the list will
      // refresh on the subsequent query refetch.
      runDueCheck.mutate({ userId });
    }
    setOpen(nextOpen);
  }

  function handleRowClick(notificationId: string, bidId: string | null) {
    setOpen(false);
    if (bidId) {
      router.push(`/bids/${bidId}`);
    }
    // markRead happens inside NotificationRow.
    void notificationId;
  }

  async function handleMarkAllRead() {
    if (!userId || !hasUnread) return;
    try {
      const result = await markAllRead.mutateAsync({
        userId,
        actorUserId: userId,
      });
      if (result.count > 0) {
        toast.success(
          result.count === 1
            ? "1 notification marked read."
            : `${result.count} notifications marked read.`,
        );
      }
    } catch {
      toast.error("Could not mark all read. Please try again.");
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger
        aria-label={
          hasUnread
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        className="relative inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[popup-open]:bg-accent data-[popup-open]:text-foreground"
      >
        <Bell className="size-4" aria-hidden />
        {hasUnread ? (
          <span
            aria-hidden
            className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium leading-none text-destructive-foreground"
          >
            {badgeLabel}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <div>
            <p className="text-sm font-medium">Notifications</p>
            <p className="text-[11px] text-muted-foreground">
              {hasUnread
                ? `${unreadCount} unread`
                : "All caught up"}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={handleMarkAllRead}
            disabled={!hasUnread || markAllRead.isPending}
          >
            Mark all read
          </Button>
        </div>

        <div className="max-h-96 overflow-y-auto py-1">
          {listQuery.isPending ? (
            <NotificationListSkeleton />
          ) : notifications.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs italic text-muted-foreground">
              No notifications yet.
            </p>
          ) : (
            <ul className="space-y-0">
              {notifications.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  notification={notification}
                  currentUserId={userId ?? ""}
                  onSelect={handleRowClick}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="border-t px-3 py-2 text-[11px] text-muted-foreground">
          Showing the latest {NOTIFICATION_LIST_LIMIT} notifications.
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotificationListSkeleton() {
  return (
    <div className="space-y-1 px-2 py-1">
      <div className="h-10 animate-pulse rounded-md bg-muted/50" />
      <div className="h-10 animate-pulse rounded-md bg-muted/50" />
      <div className="h-10 animate-pulse rounded-md bg-muted/50" />
    </div>
  );
}
