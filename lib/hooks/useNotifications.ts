// lib/hooks/useNotifications.ts
//
// Slice 9 / Phase 0 — Notification read hooks.
// Slice 9 / Phase 8 — Mark-read mutations + lazy due-check trigger
// added alongside the NotificationBell + dropdown panel (M12).

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import { auditKeys } from "@/lib/hooks/useAuditEvents";

export const notificationKeys = {
  all: ["notifications"] as const,
  list: (
    userId: string,
    opts?: { includeRead?: boolean; limit?: number },
  ) => [...notificationKeys.all, "list", userId, opts ?? {}] as const,
  unreadCount: (userId: string) =>
    [...notificationKeys.all, "unreadCount", userId] as const,
};

export function useNotifications(
  userId: string | undefined,
  options?: { includeRead?: boolean; limit?: number },
) {
  return useQuery({
    queryKey: userId
      ? notificationKeys.list(userId, options)
      : [...notificationKeys.all, "list", "none"],
    queryFn: () =>
      mockClient.listNotificationsForRecipient(userId as string, options),
    enabled: !!userId,
  });
}

export function useUnreadNotificationCount(userId: string | undefined) {
  return useQuery({
    queryKey: userId
      ? notificationKeys.unreadCount(userId)
      : [...notificationKeys.all, "unreadCount", "none"],
    queryFn: () => mockClient.unreadNotificationCount(userId as string),
    enabled: !!userId,
  });
}

/**
 * Slice 9 / Phase 8 — Mark a single notification as read.
 *
 * Invalidates list + unread-count queries for the recipient + audit
 * namespace so the bell badge updates live (R14 cross-namespace cache
 * invalidation).
 */
export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      id: string;
      recipientUserId: string;
      actorUserId?: string | null;
    }) =>
      mockClient.markNotificationRead(
        { id: vars.id },
        vars.actorUserId ?? null,
      ),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: notificationKeys.all });
      qc.invalidateQueries({
        queryKey: notificationKeys.unreadCount(vars.recipientUserId),
      });
      qc.invalidateQueries({ queryKey: auditKeys.all });
    },
  });
}

/**
 * Slice 9 / Phase 8 — Mark every unread notification for the user as
 * read. Emits one `notification.read` audit event per flipped record
 * (per Q-impl-F: per-record emission for filter parity).
 */
export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { userId: string; actorUserId?: string | null }) =>
      mockClient.markAllNotificationsRead(
        { userId: vars.userId },
        vars.actorUserId ?? null,
      ),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: notificationKeys.all });
      qc.invalidateQueries({
        queryKey: notificationKeys.unreadCount(vars.userId),
      });
      qc.invalidateQueries({ queryKey: auditKeys.all });
    },
  });
}

/**
 * Slice 9 / Phase 8 — Trigger the lazy reminder due-check for the
 * current user. R7 idempotency lives in dueCheck — re-invoking this
 * mutation will not produce duplicate `reminder.due` notifications.
 *
 * Invoked on NotificationBell click BEFORE opening the dropdown so
 * newly-due reminders show inline.
 */
export function useRunReminderDueCheck() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { userId: string }) =>
      mockClient.runReminderDueCheck(vars.userId),
    onSuccess: (data, vars) => {
      if (data.fired.length > 0) {
        qc.invalidateQueries({ queryKey: notificationKeys.all });
        qc.invalidateQueries({
          queryKey: notificationKeys.unreadCount(vars.userId),
        });
        qc.invalidateQueries({ queryKey: auditKeys.all });
      }
    },
  });
}
