// lib/notifications/fire.ts
//
// Slice 9 / Phase 8 — Notification fire helper.
//
// =====================================================================
// R4 — IN-APP CHANNEL HARD FILTER (PM decision #3 — non-negotiable)
// =====================================================================
// In Slice 9 ONLY the `'in-app'` channel creates Notification records.
// The `Notification.channel` type union also covers `'email'` and
// `'sms'` for forward-compat with the production build, but no records
// of those channels may be created from any handler in Slice 9.
//
// This helper enforces that contract at the *handler* layer. Any caller
// that passes a non-in-app channel is REJECTED with a console warning
// and the call returns `undefined` (no record written, no audit
// emitted). The notification store itself does not enforce — it accepts
// any channel for forward-compat with future test paths — so this
// helper is the single point of policy enforcement.
//
// Future channels (email + sms) would call an external service here
// instead of writing a Notification record directly.
//
// Every successful fire ALSO emits a `notification.created` audit
// event so the audit log captures the recipient + kind + related
// entity. The audit emit is internal to this helper — handlers calling
// `fireNotification` do NOT need a paired `// AUDIT: kind=...` comment
// marker because the kind appears here.
//
// Convenience: `fireNotificationToMany` accepts an array of inputs and
// returns the array of created notifications, filtering out any that
// were rejected (null linkedUserId, duplicate recipient, etc.).

import type { Notification, NotificationKind } from "@/lib/api/types";
import { notificationStore } from "@/lib/api/mock/stores/notificationStore";
import { emitAudit } from "@/lib/audit/emit";

const ORG_ID = "org-001";

export interface FireNotificationInput {
  kind: NotificationKind;
  relatedEntityType: string;
  relatedEntityId: string;
  recipientUserId: string;
  /** Optional — actor who triggered the notification (e.g. note author). */
  actorUserId?: string | null;
  /** Free-form payload for row formatter (bidTitle, fromStatus, etc.). */
  payload?: Record<string, unknown>;
  /**
   * Forward-compat only — defaults to `'in-app'`. Any non-in-app value
   * is REJECTED per R4 (returns `undefined`).
   */
  channel?: Notification["channel"];
}

/**
 * Fire a single in-app notification. Returns the created notification,
 * or `undefined` if the input was rejected (non-in-app channel, empty
 * recipientUserId, etc.).
 *
 * Slice 9 / Phase 8 — R4 channel filter enforced HERE. Any non-in-app
 * channel returns undefined with a console.warn so the developer sees
 * the rejection during demo.
 */
export function fireNotification(
  input: FireNotificationInput,
): Notification | undefined {
  // R4 — IN-APP CHANNEL HARD FILTER.
  // Slice 9 only writes 'in-app' notifications. Any non-in-app channel
  // is rejected. Future channels (email/sms) would call an external
  // service here instead of writing a Notification record.
  const channel = input.channel ?? "in-app";
  if (channel !== "in-app") {
    if (typeof console !== "undefined") {
      console.warn(
        `[fireNotification] Rejected non-in-app channel '${channel}' (R4 in-app-only policy).`,
      );
    }
    return undefined;
  }

  // Defensive: empty recipient — no-op.
  if (!input.recipientUserId) return undefined;

  const now = new Date().toISOString();
  const notification = notificationStore.add({
    organizationId: ORG_ID,
    kind: input.kind,
    relatedEntityType: input.relatedEntityType,
    relatedEntityId: input.relatedEntityId,
    recipientUserId: input.recipientUserId,
    channel,
    deliveryStatus: "delivered", // in-app records are immediately delivered
    actorUserId: input.actorUserId ?? undefined,
    payload: input.payload,
    createdAt: now,
    sentAt: now,
  });

  // AUDIT: kind=notification.created
  // Single audit emission site for every notification fire across the
  // codebase. Counted as 1 unique kind + 1 emitAudit call site in
  // handlers.ts is NOT correct — this lives in lib/notifications/fire.ts.
  // Marker baseline grep targets handlers.ts only; this audit kind
  // appears in fire.ts and the audit-log filter labels reference it.
  emitAudit({
    kind: "notification.created",
    actorUserId: input.actorUserId ?? null,
    entityType: "notification",
    entityId: notification.id,
    source: "notifications",
    organizationId: ORG_ID,
    metadata: {
      kind: input.kind,
      recipientUserId: input.recipientUserId,
      relatedEntityType: input.relatedEntityType,
      relatedEntityId: input.relatedEntityId,
    },
  });

  return notification;
}

/**
 * Fire multiple notifications. Filters out rejections (returns only
 * the records that were actually written). Useful for "notify the bid
 * team" patterns where some recipients may not have a linked user.
 */
export function fireNotificationToMany(
  inputs: FireNotificationInput[],
): Notification[] {
  const out: Notification[] = [];
  for (const input of inputs) {
    const fired = fireNotification(input);
    if (fired) out.push(fired);
  }
  return out;
}
