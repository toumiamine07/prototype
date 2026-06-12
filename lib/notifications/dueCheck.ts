// lib/notifications/dueCheck.ts
//
// Slice 9 / Phase 8 — Lazy reminder due-check.
//
// =====================================================================
// R7 — IDEMPOTENCY (no duplicate `reminder.due` notifications)
// =====================================================================
// Per PRD §5.14 the due-check runs LAZILY — there is no setInterval
// poller (Charter Lite mode forbids real-time push). The check runs
// on two surfaces:
//
//   1. NotificationBell click — checks before opening the dropdown so
//      newly-due reminders surface inline.
//   2. (forward-compat) BidDetailPage mount — Phase 9 polish hook.
//
// Each call:
//   - Reads `reminderStore.findDueForRecipient({ recipientUserId })`
//     (active + not-completed + dueAt <= now).
//   - For each due reminder, calls
//     `notificationStore.findReminderDueNotification(reminderId, userId)`
//     and SKIPS if a prior `reminder.due` notification already exists
//     for the pair.
//   - Otherwise fires a `reminder.due` notification via the standard
//     `fireNotification` helper (R4 channel filter applies).
//
// Idempotency guarantee: re-mounting the bell 10 times will never
// produce 10 duplicate notifications. A reminder fires AT MOST ONE
// `reminder.due` notification per recipient for its lifetime. If the
// admin extends the dueAt later (Phase 7 `updateReminder`), the prior
// notification still satisfies the idempotency check — by design, no
// "re-due" alert until the prior notification is read/archived (deferred
// polish per PRD §11 Q15).
//
// Team-reminder simplification (plan §2.5 + PRD §5.14):
//   Team-owned reminders are NOT included in the lazy due-check. They
//   only get a `reminder.due` if the team-member is the personal owner
//   somewhere else, or if a future polish phase ships a bid-team join.
//   This keeps the Phase 8 surface scoped — Phase 7 already fires
//   `reminder.created` notifications to team members at create time;
//   the lazy due-check personal-only narrows the scope cleanly.
//
//   (Implementation note: `reminderStore.findDueForRecipient` already
//   filters personal-owner by recipientUserId; team reminders never
//   match this query, so the simplification is enforced at the store
//   layer, not here.)

import type { Notification } from "@/lib/api/types";
import { reminderStore } from "@/lib/api/mock/stores/reminderStore";
import { notificationStore } from "@/lib/api/mock/stores/notificationStore";
import { bidStore } from "@/lib/api/mock/stores/bidStore";
import { fireNotification } from "@/lib/notifications/fire";

/**
 * Run the lazy due-check for a given recipient. Returns the array of
 * newly-fired `reminder.due` notifications (may be empty if no
 * reminders are newly due, or all due reminders already have prior
 * notifications).
 *
 * Safe to call repeatedly — R7 idempotency check ensures no duplicates.
 */
export function checkDueRemindersForUser(
  userId: string | null | undefined,
): Notification[] {
  if (!userId) return [];

  const dueReminders = reminderStore.findDueForRecipient({
    recipientUserId: userId,
  });

  const fired: Notification[] = [];
  for (const reminder of dueReminders) {
    // R7 — IDEMPOTENCY CHECK. Skip if a prior `reminder.due`
    // notification already exists for this (reminderId, userId).
    const existing = notificationStore.findReminderDueNotification(
      reminder.id,
      userId,
    );
    if (existing) continue;

    // Defensive: don't fire for reminders whose parent bid is archived.
    // The user can still see the reminder but a new notification would
    // be noise. Personal-owner reminders on active bids only.
    if (reminder.parentType === "bid") {
      const parentBid = bidStore.getById(reminder.parentId);
      if (parentBid?.archivedAt) continue;
    }

    const notification = fireNotification({
      kind: "reminder.due",
      relatedEntityType: "reminder",
      relatedEntityId: reminder.id,
      recipientUserId: userId,
      payload: {
        reminderId: reminder.id,
        parentType: reminder.parentType,
        parentBidId: reminder.parentId,
        title: reminder.title,
        dueAt: reminder.dueAt,
      },
    });
    if (notification) fired.push(notification);
  }
  return fired;
}
