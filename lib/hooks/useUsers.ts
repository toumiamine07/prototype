// lib/hooks/useUsers.ts
//
// Users domain hooks. Per DEV-SOP-001 §Step 6 (Lite subset): query-key
// factory at top, useQuery for reads, useMutation for writes, invalidate
// affected queries on mutation success. Calls mockClient directly (Lite
// mode — no ApiClient indirection).

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import type {
  User,
  UserNotificationPreferences,
  UserState,
} from "@/lib/api/types";

// Cache-key prefix constants for cross-domain invalidations. Reference
// the prefix arrays directly (avoid cross-importing key factories from
// `useStaff` / `useInvitations` to keep the import graph acyclic — both
// of those modules already import `userKeys` from here).
const STAFF_KEY_PREFIX = ["staff"] as const;
const INVITATION_KEY_PREFIX = ["invitations"] as const;
const OVERRIDE_KEY_PREFIX = ["userPermissionOverrides"] as const;

export const userKeys = {
  all: ["users"] as const,
  list: () => [...userKeys.all, "list"] as const,
  byId: (id: string) => [...userKeys.all, "byId", id] as const,
  byEmail: (email: string) => [...userKeys.all, "byEmail", email] as const,
};

export function useUsers() {
  return useQuery({
    queryKey: userKeys.list(),
    queryFn: () => mockClient.listUsers(),
  });
}

export function useUserById(
  id: string | undefined,
  options?: Omit<UseQueryOptions<User | undefined>, "queryKey" | "queryFn">,
) {
  return useQuery({
    queryKey: id ? userKeys.byId(id) : [...userKeys.all, "byId", "none"],
    queryFn: () => mockClient.getUserById(id as string),
    enabled: !!id,
    ...options,
  });
}

export function useUpdateUserProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      patch: Pick<
        Partial<User>,
        "firstName" | "lastName" | "email" | "phone" | "profilePictureUrl"
      >;
    }) => mockClient.updateUserProfile(args.id, args.patch),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: userKeys.list() });
      qc.invalidateQueries({ queryKey: userKeys.byId(vars.id) });
    },
  });
}

export function useTransitionUserState() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; state: UserState }) =>
      mockClient.transitionUserState(args.id, args.state),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: userKeys.list() });
      qc.invalidateQueries({ queryKey: userKeys.byId(vars.id) });
    },
  });
}

/**
 * Slice 4 — Standalone "Suspend access" mutation hook. Wraps the
 * (now-R7-fixed) `suspendUser` handler. The handler's `userStore.suspend`
 * call now denormalizes `staff.userAccountState` to `'suspended'`, so
 * invalidating the staff cache here is required to refresh badges.
 */
export function useSuspendUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mockClient.suspendUser(id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: userKeys.list() });
      qc.invalidateQueries({ queryKey: userKeys.byId(id) });
      qc.invalidateQueries({ queryKey: STAFF_KEY_PREFIX });
    },
  });
}

/**
 * Slice 4 — Reactivate handler hook. Transitions `suspended → activated`
 * + denormalizes staff.userAccountState to `'active'`.
 *
 * Per AC-19: does NOT auto-restore an archived staff. The linked-user
 * card surfaces the inline note when the linked staff is archived.
 */
export function useReactivateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mockClient.reactivateUser(id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: userKeys.list() });
      qc.invalidateQueries({ queryKey: userKeys.byId(id) });
      qc.invalidateQueries({ queryKey: STAFF_KEY_PREFIX });
    },
  });
}

/**
 * Slice 4 — S3 Save handler hook. Persists profile fields, transitions
 * `User.state: invited → activated`, mirrors fields to the linked staff,
 * denormalizes `staff.userAccountState` to `'active'`.
 *
 * Lives on `useUsers` rather than `useStaff` because the primary
 * action is User-state-completion; the staff mirror is a side-effect
 * (PRD §5.7 one-way sync). Invalidates both caches, plus the
 * invitation cache (the invitation's User just activated).
 */
export function useCompleteUserProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      userId: string;
      firstName?: string;
      lastName?: string;
      phone?: string;
      profilePictureUrl?: string;
      notificationPreferences: UserNotificationPreferences;
    }) => mockClient.completeUserProfile(args),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: userKeys.list() });
      qc.invalidateQueries({ queryKey: userKeys.byId(vars.userId) });
      qc.invalidateQueries({ queryKey: STAFF_KEY_PREFIX });
      qc.invalidateQueries({ queryKey: INVITATION_KEY_PREFIX });
    },
  });
}

/**
 * Slice 5 — M5 Change template hook. Sets `User.permissionTemplateId`.
 * Direct overrides on the user are PRESERVED per PRD §5.7 — this hook
 * does NOT clear them. Invalidates users + the user's overrides query
 * (in case any consumer is reading both side-by-side).
 */
export function useSetUserPermissionTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { userId: string; templateId: string | null }) =>
      mockClient.setUserPermissionTemplate(args),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: userKeys.list() });
      qc.invalidateQueries({ queryKey: userKeys.byId(vars.userId) });
      qc.invalidateQueries({ queryKey: STAFF_KEY_PREFIX });
      qc.invalidateQueries({ queryKey: OVERRIDE_KEY_PREFIX });
    },
  });
}
