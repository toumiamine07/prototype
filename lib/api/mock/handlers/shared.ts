// lib/api/mock/handlers/shared.ts
//
// Shared helpers used by every per-domain handler module. Split out of
// the original handlers.ts monolith so per-domain files don't all
// redeclare the same helpers.
//
// `ok<T>` wraps any sync return value into a resolved Promise so the
// hooks layer (TanStack Query) treats handler returns like real async
// network calls. Lite mode default: no artificial delay.
//
// `resolveLinkedUserIdForContact` / `resolveBidTeamUserIds` walk the
// StaffProfile join to translate Contact ids on a bid (estimator,
// assistant) into the linked User ids needed by the notifications-fire
// helper. Lifted here because both `bids.ts` and `notifications.ts`
// depend on them.

import { staffProfileStore } from "@/lib/api/mock/stores/staffProfileStore";

export function ok<T>(value: T): Promise<T> {
  return Promise.resolve(value);
}

/**
 * Slice 9 / Phase 8 — Resolve a Contact id (e.g. a bid's estimator) to
 * the linked User id by walking the staffProfile join. Returns
 * `undefined` if the contact has no staff profile or the profile has
 * no linked user (e.g. seeded Marcus). Callers MUST guard against
 * undefined — `fireNotification` rejects empty recipientUserId.
 */
export function resolveLinkedUserIdForContact(
  contactId: string | null | undefined,
): string | undefined {
  if (!contactId) return undefined;
  const profile = staffProfileStore.getById(contactId);
  return profile?.linkedUserId ?? undefined;
}

/**
 * Slice 9 / Phase 8 — Resolve the bid team's linked user ids
 * (estimator + assistant). Filters out contacts without linked users
 * and de-duplicates. Used by status-change + note + follow-up firing
 * paths to deliver "notify the team" notifications.
 */
export function resolveBidTeamUserIds(bid: {
  estimatorContactId?: string;
  assistantEstimatorContactId?: string;
}): string[] {
  const ids = new Set<string>();
  const primary = resolveLinkedUserIdForContact(bid.estimatorContactId);
  if (primary) ids.add(primary);
  const assistant = resolveLinkedUserIdForContact(
    bid.assistantEstimatorContactId,
  );
  if (assistant) ids.add(assistant);
  return Array.from(ids);
}
