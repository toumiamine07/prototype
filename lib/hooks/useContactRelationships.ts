// lib/hooks/useContactRelationships.ts
//
// Slice 7 / Phase 0 — Historical contact ↔ company relationship reads.

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mockClient,
  type MoveContactInput,
} from "@/lib/api/mock/handlers";
import { contactKeys } from "@/lib/hooks/useContacts";
import { staffKeys } from "@/lib/hooks/useStaff";

export const contactRelationshipKeys = {
  all: ["contactRelationships"] as const,
  byContact: (contactId: string, includeEnded: boolean = true) =>
    [
      ...contactRelationshipKeys.all,
      "byContact",
      contactId,
      { includeEnded },
    ] as const,
  currentByContact: (contactId: string) =>
    [...contactRelationshipKeys.all, "currentByContact", contactId] as const,
  /** All-rows key for the Contact directory's per-row current-company
   *  resolution (Phase 3). Avoids N parallel queries. */
  listAll: (includeEnded: boolean = true) =>
    [...contactRelationshipKeys.all, "listAll", { includeEnded }] as const,
};

export function useContactRelationships(
  contactId: string | undefined,
  options?: { includeEnded?: boolean },
) {
  const includeEnded = options?.includeEnded ?? true;
  return useQuery({
    queryKey: contactId
      ? contactRelationshipKeys.byContact(contactId, includeEnded)
      : [...contactRelationshipKeys.all, "byContact", "none"],
    queryFn: () =>
      mockClient.listContactRelationships(contactId as string, {
        includeEnded,
      }),
    enabled: !!contactId,
  });
}

/** Phase 3 — Fetch all relationships in one query. Used by the Contact
 *  directory to compute per-row current company/office without firing N
 *  parallel queries (the contact list typically has < 50 rows but we
 *  still want one round-trip). */
export function useAllContactRelationships(options?: {
  includeEnded?: boolean;
}) {
  const includeEnded = options?.includeEnded ?? true;
  return useQuery({
    queryKey: contactRelationshipKeys.listAll(includeEnded),
    queryFn: () =>
      mockClient.listAllContactRelationships({ includeEnded }),
  });
}

export function useCurrentRelationship(contactId: string | undefined) {
  return useQuery({
    queryKey: contactId
      ? contactRelationshipKeys.currentByContact(contactId)
      : [...contactRelationshipKeys.all, "currentByContact", "none"],
    queryFn: () =>
      mockClient.getCurrentRelationshipForContact(contactId as string),
    enabled: !!contactId,
  });
}

/**
 * Slice 7 / Phase 5 — Atomic move-contact mutation.
 *
 * First historical-relationship mutation hook. Calls the polymorphic
 * `mockClient.moveContact(...)` which:
 *   - Ends the contact's current relationship (if any).
 *   - Optionally creates a new current relationship.
 *   - Emits a single `contact.relationship_changed` audit event with
 *     `from` + `to` metadata + `transitionKind`.
 *
 * Cache invalidation crosses three namespaces because a move can affect:
 *   - the relationship list for this contact (always),
 *   - the contact's detail / list rows (current-company column),
 *   - the staff projection (when a staff-typed contact is touched —
 *     defensive, since `/staff/*` doesn't expose the Move dialog but
 *     the projection rows still surface a "current company" via the
 *     CRM directory's staff-as-contact paths).
 */
export function useMoveContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: MoveContactInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.moveContact(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      // Relationship lists (per-contact + listAll).
      qc.invalidateQueries({ queryKey: contactRelationshipKeys.all });
      // Contact detail + list — current-company column changes.
      qc.invalidateQueries({ queryKey: contactKeys.all });
      qc.invalidateQueries({
        queryKey: contactKeys.detail(vars.contactId),
      });
      // Staff projection — defensive.
      qc.invalidateQueries({ queryKey: staffKeys.all });
    },
  });
}
