// lib/hooks/useBids.ts
//
// Slice 9 / Phase 0 — Bid read hooks (extended from Slice 8 placeholder).
//
// Slice 9 Phase 0 ships the read hooks + a thin office-scoped query for
// the board (lands in Phase 3). Mutation hooks (`useCreateBid`,
// `useUpdateBid`, `useTransitionBidStatus`, etc.) land in Phases 4-5
// alongside their UI surfaces.

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mockClient,
  type AddBidRecipientHandlerInput,
  type ArchiveBidHandlerInput,
  type AssignBidAssistantEstimatorHandlerInput,
  type AssignBidEstimatorHandlerInput,
  type ChangeBidStatusHandlerInput,
  type CreateBidHandlerInput,
  type RemoveBidRecipientHandlerInput,
  type RestoreBidHandlerInput,
  type UpdateBidHandlerInput,
} from "@/lib/api/mock/handlers";
import { auditKeys } from "@/lib/hooks/useAuditEvents";
// Slice 10 / Phase B — changeBidStatus may auto-create a follow-up
// bubble (cancelled_reason / lost_reason). Invalidate the bubble
// namespace so the bid's Activity log refreshes.
import { bidFollowUpKeys } from "@/lib/hooks/useBidFollowUpBubbles";
// Slice 9 / Phase 8 — Notification cross-namespace cache invalidation
// (R14). Bid mutations may fire in-app notifications via the
// fireNotification helper; invalidating the notification namespace on
// every bid mutation ensures the header bell badge updates live for
// any signed-in recipient without a page reload.
import { notificationKeys } from "@/lib/hooks/useNotifications";

export const bidKeys = {
  all: ["bids"] as const,
  list: () => [...bidKeys.all, "list"] as const,
  byOffice: (officeId: string) =>
    [...bidKeys.all, "byOffice", officeId] as const,
  detail: (id: string) => [...bidKeys.all, "detail", id] as const,
  statusTimeline: (id: string) =>
    [...bidKeys.all, "statusTimeline", id] as const,
};

export function useBids() {
  return useQuery({
    queryKey: bidKeys.list(),
    queryFn: () => mockClient.listBids(),
  });
}

/**
 * Slice 9 Phase 0 — office-scoped bid query.
 * Client-side filter on top of `listBids` since the mock client doesn't
 * have a server-side `byOffice` filter yet. Phase 3 board may swap to a
 * handler-side filter for parity with the global vs office-scoped board
 * toggle.
 */
export function useBidsByOffice(officeId: string | undefined) {
  return useQuery({
    queryKey: officeId
      ? bidKeys.byOffice(officeId)
      : [...bidKeys.all, "byOffice", "none"],
    queryFn: async () => {
      const all = await mockClient.listBids();
      return all.filter((b) => b.officeId === officeId);
    },
    enabled: !!officeId,
  });
}

export function useBid(id: string | undefined) {
  return useQuery({
    queryKey: id ? bidKeys.detail(id) : [...bidKeys.all, "detail", "none"],
    queryFn: () => mockClient.getBid(id as string),
    enabled: !!id,
  });
}

/**
 * Slice 9 / Phase 4 — M1 Create-bid mutation hook.
 *
 * Invokes `mockClient.createBid` which writes the new Bid + emits the
 * Slice 9 `bid.created` AUDIT marker. Invalidates the bid namespace +
 * audit namespace so the board / detail / audit log surfaces all
 * refresh together. The dialog returns the created Bid for the router
 * push to `/bids/[newId]`.
 *
 * Phases 5-8 will add: useUpdateBid, useArchiveBid, useRestoreBid,
 * useChangeBidEstimator, useTransitionBidStatus, etc.
 */
export function useCreateBid() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: CreateBidHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.createBid(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bidKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
      // R14 — bid mutations may have fired notifications via
      // fireNotification; refresh the bell badge for any signed-in
      // recipient.
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

/**
 * Slice 9 / Phase 5 — generic bid edit mutation (title + metadata).
 * Invalidates the bid namespace + audit namespace.
 */
export function useUpdateBid() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: UpdateBidHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.updateBid(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bidKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
      // R14 — bid mutations may have fired notifications via
      // fireNotification; refresh the bell badge for any signed-in
      // recipient.
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

/**
 * Slice 9 / Phase 5 — change bid status (M3).
 * Atomic: updates bid.status + appends a BidStatusTransition row. The
 * handler emits `bid.status_changed` AUDIT.
 */
export function useChangeBidStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: ChangeBidStatusHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.changeBidStatus(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bidKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
      // Slice 10 / Phase B — Cancelled/Lost transitions auto-create a
      // follow-up bubble; refresh the bubble namespace so the bid's
      // Activity log surfaces it immediately.
      qc.invalidateQueries({ queryKey: bidFollowUpKeys.all });
      // R14 — bid mutations may have fired notifications via
      // fireNotification; refresh the bell badge for any signed-in
      // recipient.
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useArchiveBid() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: ArchiveBidHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.archiveBid(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bidKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
      // R14 — bid mutations may have fired notifications via
      // fireNotification; refresh the bell badge for any signed-in
      // recipient.
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useRestoreBid() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: RestoreBidHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.restoreBid(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bidKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
      // R14 — bid mutations may have fired notifications via
      // fireNotification; refresh the bell badge for any signed-in
      // recipient.
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useAssignBidEstimator() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AssignBidEstimatorHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.assignBidEstimator(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bidKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
      // R14 — bid mutations may have fired notifications via
      // fireNotification; refresh the bell badge for any signed-in
      // recipient.
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useAssignBidAssistantEstimator() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AssignBidAssistantEstimatorHandlerInput & {
        actorUserId?: string | null;
      },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.assignBidAssistantEstimator(
        rest,
        actorUserId ?? null,
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bidKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
      // R14 — bid mutations may have fired notifications via
      // fireNotification; refresh the bell badge for any signed-in
      // recipient.
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useAddBidRecipient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AddBidRecipientHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.addBidRecipient(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bidKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
      // R14 — bid mutations may have fired notifications via
      // fireNotification; refresh the bell badge for any signed-in
      // recipient.
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useRemoveBidRecipient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: RemoveBidRecipientHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.removeBidRecipient(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bidKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
      // R14 — bid mutations may have fired notifications via
      // fireNotification; refresh the bell badge for any signed-in
      // recipient.
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
