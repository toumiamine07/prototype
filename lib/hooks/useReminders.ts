// lib/hooks/useReminders.ts
//
// Slice 9 / Phase 0 — Reminder read hooks (per-parent + per-recipient).
// Slice 9 / Phase 7 — Mutation hooks (create / complete / uncomplete /
// update) alongside the P7 reminders panel + M9 dialog.

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mockClient,
  type CompleteReminderHandlerInput,
  type CreateReminderHandlerInput,
  type UncompleteReminderHandlerInput,
  type UpdateReminderHandlerInput,
} from "@/lib/api/mock/handlers";
import { auditKeys } from "@/lib/hooks/useAuditEvents";
// Slice 9 / Phase 8 — reminder.created fires notifications to
// assigned owner / team; refresh the bell badge cross-namespace.
import { notificationKeys } from "@/lib/hooks/useNotifications";

export const reminderKeys = {
  all: ["reminders"] as const,
  byParent: (
    parentType: "bid",
    parentId: string,
    opts?: { includeCompleted?: boolean; includeArchived?: boolean },
  ) =>
    [
      ...reminderKeys.all,
      "byParent",
      parentType,
      parentId,
      opts ?? {},
    ] as const,
  forRecipient: (userId: string) =>
    [...reminderKeys.all, "forRecipient", userId] as const,
};

export function useReminders(args: {
  parentType: "bid";
  parentId: string | undefined;
  includeCompleted?: boolean;
  includeArchived?: boolean;
}) {
  const enabled = !!args.parentId;
  return useQuery({
    queryKey: enabled
      ? reminderKeys.byParent(args.parentType, args.parentId as string, {
          includeCompleted: args.includeCompleted,
          includeArchived: args.includeArchived,
        })
      : [...reminderKeys.all, "byParent", "none"],
    queryFn: () =>
      mockClient.listRemindersByParent({
        parentType: args.parentType,
        parentId: args.parentId as string,
        includeCompleted: args.includeCompleted,
        includeArchived: args.includeArchived,
      }),
    enabled,
  });
}

/**
 * Slice 9 Phase 0 — recipient-scoped reminder query (used by Phase 8
 * lazy due-check on notification panel mount). Returns ALL active
 * reminders the user owns OR is part of a team for on bids they're on.
 * Phase 0 ships only the personal-owner filter; team scoping joins
 * through the bid team in Phase 8.
 */
export function useRemindersForRecipient(userId: string | undefined) {
  return useQuery({
    queryKey: userId
      ? reminderKeys.forRecipient(userId)
      : [...reminderKeys.all, "forRecipient", "none"],
    queryFn: () => mockClient.listRemindersForRecipient(userId as string),
    enabled: !!userId,
  });
}

/**
 * Slice 9 / Phase 7 — Create a per-bid reminder. Emits `reminder.created`.
 */
export function useCreateReminder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: CreateReminderHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.createReminder(rest, actorUserId ?? null);
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: reminderKeys.all });
      qc.invalidateQueries({
        queryKey: reminderKeys.byParent(vars.parentType, vars.parentId),
      });
      qc.invalidateQueries({ queryKey: auditKeys.all });
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

/**
 * Slice 9 / Phase 7 — Mark a reminder completed. Emits
 * `reminder.completed`.
 */
export function useCompleteReminder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: CompleteReminderHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.completeReminder(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: reminderKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
    },
  });
}

/**
 * Slice 9 / Phase 7 — Reopen a completed reminder. Emits
 * `reminder.uncompleted`.
 */
export function useUncompleteReminder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: UncompleteReminderHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.uncompleteReminder(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: reminderKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
    },
  });
}

/**
 * Slice 9 / Phase 7 — Edit a reminder (title / description / due / owner).
 * Emits `reminder.updated`.
 */
export function useUpdateReminder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: UpdateReminderHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.updateReminder(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: reminderKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
    },
  });
}
