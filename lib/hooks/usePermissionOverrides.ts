// lib/hooks/usePermissionOverrides.ts
//
// Slice 5 / Phase 0 — Per-user permission override hooks.
//
// Cache invalidation: mutations cascade to `userKeys.detail(userId)`
// so any consumer reading the user's effective permissions
// (via useEffectivePermissionsForUser) re-resolves.

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import type { UserPermissionOverride } from "@/lib/api/types";
import type { PermissionId } from "@/lib/api/permissions";
import { userKeys } from "@/lib/hooks/useUsers";

export const overrideKeys = {
  all: ["userPermissionOverrides"] as const,
  byUser: (userId: string) => [...overrideKeys.all, "byUser", userId] as const,
};

export function useUserPermissionOverrides(userId: string | undefined) {
  return useQuery<UserPermissionOverride[]>({
    queryKey: userId
      ? overrideKeys.byUser(userId)
      : [...overrideKeys.all, "byUser", "none"],
    queryFn: () =>
      mockClient.listUserPermissionOverrides(userId as string),
    enabled: !!userId,
  });
}

/**
 * Slice 9.8 / Phase 4 — Aggregate fan-out across every user so the
 * Members tab can render override-count chips in one pass without a
 * `useQueries` loop. Mirrors the `useAllOverrides` private helper on
 * `useTelemetry` (kept private there; this is its first cross-tab
 * consumer so we lift it into `usePermissionOverrides` where the rest
 * of the override hooks live).
 *
 * Returns a flat list of every UserPermissionOverride across the org.
 * Callers bucket by `userId` for O(1) per-row lookups.
 *
 * Invalidation: the per-user override mutations
 * (`useSetUserPermissionOverride`, `useClearUserPermissionOverride`)
 * invalidate `overrideKeys.byUser(userId)`, which does NOT invalidate
 * this aggregate key. We therefore put this key under `overrideKeys.all`
 * so the byUser invalidation cascades up (React Query treats keys as
 * prefix-matched on invalidate). Verified pattern via overrideKeys.byUser
 * itself being `[...overrideKeys.all, "byUser", userId]`.
 */
export function useAllUserOverrides() {
  return useQuery<UserPermissionOverride[]>({
    queryKey: [...overrideKeys.all, "aggregate"] as const,
    queryFn: async () => {
      const users = await mockClient.listUsers();
      const lists = await Promise.all(
        users.map((u) => mockClient.listUserPermissionOverrides(u.id)),
      );
      return lists.flat();
    },
  });
}

export function useSetUserPermissionOverride() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      userId: string;
      permissionId: PermissionId;
      state: "allowed" | "denied";
      setByUserId: string;
    }) => mockClient.setUserPermissionOverride(args),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: overrideKeys.byUser(vars.userId) });
      // The user's effective permissions just changed — invalidate the
      // user detail cache so `useEffectivePermissionsForUser` re-runs.
      qc.invalidateQueries({ queryKey: userKeys.byId(vars.userId) });
    },
  });
}

export function useClearUserPermissionOverride() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { userId: string; permissionId: PermissionId }) =>
      mockClient.clearUserPermissionOverride(args),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: overrideKeys.byUser(vars.userId) });
      qc.invalidateQueries({ queryKey: userKeys.byId(vars.userId) });
    },
  });
}
