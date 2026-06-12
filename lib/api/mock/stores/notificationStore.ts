// lib/api/mock/stores/notificationStore.ts
//
// Slice 9 / Phase 0 — First-class in-app notification store per PRD §6.7.
//
// CHANNEL FORWARD-COMPAT (R4 — PM decision #3):
//   The `Notification.channel` type union covers `'in-app' | 'email' |
//   'sms'`. Only `'in-app'` channel records are written in Slice 9.
//   The `fireNotification` helper (lib/notifications/fire.ts, lands in
//   later phase) hard-filters non-in-app channels before calling
//   `add()`. The store ITSELF does not enforce — it accepts any channel
//   the caller passes for forward-compat with future test paths.

import type { Notification, NotificationKind } from "@/lib/api/types";
// Slice 9 / Phase 8 — seed cold-start notifications so Jeff's bell
// shows an unread badge on first load (badge "3" = 2 unread Slice 9
// + 1 read demo row).
import { seedNotifications } from "@/lib/api/mock/fixtures/bidDemoFixtures";

let notifications: Notification[] = seedNotifications.map((n) => ({ ...n }));
let nextSeq = 1;

function makeNotificationId(): string {
  const id = `notif-u-${String(nextSeq).padStart(3, "0")}`;
  nextSeq += 1;
  return id;
}

const ORG_ID = "org-001";

export interface AddNotificationInput {
  id?: string;
  organizationId?: string;
  kind: NotificationKind;
  relatedEntityType: string;
  relatedEntityId: string;
  recipientUserId: string;
  channel?: Notification["channel"];
  deliveryStatus?: Notification["deliveryStatus"];
  actorUserId?: string;
  payload?: Record<string, unknown>;
  createdAt?: string;
  sentAt?: string;
}

export const notificationStore = {
  getAll(): Notification[] {
    return notifications;
  },
  list(): Notification[] {
    return notifications;
  },
  getById(id: string): Notification | undefined {
    return notifications.find((n) => n.id === id);
  },
  /** Newest-first by `createdAt`. Defaults to all (read + unread). */
  getByRecipient(
    userId: string,
    options?: { includeRead?: boolean; limit?: number },
  ): Notification[] {
    const includeRead = options?.includeRead ?? true;
    const rows = notifications
      .filter((n) => n.recipientUserId === userId)
      .filter((n) => includeRead || !n.readAt)
      .slice()
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return options?.limit ? rows.slice(0, options.limit) : rows;
  },
  unreadCount(userId: string): number {
    return notifications.filter(
      (n) => n.recipientUserId === userId && !n.readAt,
    ).length;
  },
  add(input: AddNotificationInput): Notification {
    const now = input.createdAt ?? new Date().toISOString();
    const notif: Notification = {
      id: input.id ?? makeNotificationId(),
      organizationId: input.organizationId ?? ORG_ID,
      kind: input.kind,
      relatedEntityType: input.relatedEntityType,
      relatedEntityId: input.relatedEntityId,
      recipientUserId: input.recipientUserId,
      channel: input.channel ?? "in-app",
      deliveryStatus: input.deliveryStatus ?? "delivered",
      actorUserId: input.actorUserId,
      payload: input.payload,
      createdAt: now,
      sentAt: input.sentAt ?? now,
    };
    notifications = [...notifications, notif];
    return notif;
  },
  markRead(id: string): Notification | undefined {
    const idx = notifications.findIndex((n) => n.id === id);
    if (idx === -1) return undefined;
    if (notifications[idx].readAt) return notifications[idx];
    const next: Notification = {
      ...notifications[idx],
      readAt: new Date().toISOString(),
    };
    notifications = [
      ...notifications.slice(0, idx),
      next,
      ...notifications.slice(idx + 1),
    ];
    return next;
  },
  /**
   * Slice 9 / Phase 8 — R7 IDEMPOTENCY CHECK.
   *
   * Returns the existing `reminder.due` notification for the given
   * reminder + recipient pair, or `undefined` if none exists. The lazy
   * due-check (lib/notifications/dueCheck.ts) consults this before
   * firing so each reminder fires AT MOST ONE `reminder.due`
   * notification per recipient, regardless of how many times the user
   * opens the bell or remounts a bid detail page.
   */
  findReminderDueNotification(
    reminderId: string,
    recipientUserId: string,
  ): Notification | undefined {
    return notifications.find(
      (n) =>
        n.kind === "reminder.due" &&
        n.relatedEntityType === "reminder" &&
        n.relatedEntityId === reminderId &&
        n.recipientUserId === recipientUserId,
    );
  },
  /** Returns the ids that were actually flipped (already-read rows are not counted). */
  markAllReadForUser(userId: string): string[] {
    const now = new Date().toISOString();
    const flipped: string[] = [];
    notifications = notifications.map((n) => {
      if (n.recipientUserId === userId && !n.readAt) {
        flipped.push(n.id);
        return { ...n, readAt: now };
      }
      return n;
    });
    return flipped;
  },
  __reset(): void {
    notifications = seedNotifications.map((n) => ({ ...n }));
    nextSeq = 1;
  },
};
