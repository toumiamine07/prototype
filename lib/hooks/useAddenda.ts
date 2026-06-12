// lib/hooks/useAddenda.ts
//
// Slice 10 / Phase C — Addendum + AddendumFile hooks.
//
// Phase C ships the data layer only; Phases D + E consume these hooks
// (D for the Review Queue + detail page, E for the bid-detail Addendum
// panel + upload dialog).
//
// CACHE INVALIDATION DISCIPLINE:
//   - Addendum mutations invalidate `addendaKeys.all` + `auditKeys.all`
//     (each mutation emits a real audit event).
//   - File uploads also invalidate the per-bid + per-addendum file query
//     keys (the bid panel + the detail page both read them).
//   - The suggestion query is invalidated alongside the addendum list so
//     a confirmed match immediately empties the queue.

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mockClient,
  type ListAddendaFilters,
  type UploadAddendumFileHandlerInput,
} from "@/lib/api/mock/handlers";
import { auditKeys } from "@/lib/hooks/useAuditEvents";

const ORG_ID = "org-001";

export const addendaKeys = {
  all: ["addenda"] as const,
  list: (filters: ListAddendaFilters = {}) =>
    [...addendaKeys.all, "list", filters] as const,
  detail: (id: string) => [...addendaKeys.all, "detail", id] as const,
  suggestions: (id: string) =>
    [...addendaKeys.all, "suggestions", id] as const,
  filesByBid: (bidId: string) =>
    [...addendaKeys.all, "filesByBid", bidId] as const,
  filesByAddendum: (addendumId: string) =>
    [...addendaKeys.all, "filesByAddendum", addendumId] as const,
};

// ---------- Read hooks ----------------------------------------------------

export function useAddenda(filters: ListAddendaFilters = {}) {
  return useQuery({
    queryKey: addendaKeys.list(filters),
    queryFn: () => mockClient.listAddenda(ORG_ID, filters),
  });
}

export function useAddendum(id: string | undefined) {
  return useQuery({
    queryKey: id
      ? addendaKeys.detail(id)
      : [...addendaKeys.all, "detail", "none"],
    queryFn: () => mockClient.getAddendum(id as string),
    enabled: !!id,
  });
}

export function useAddendumFilesByBid(bidId: string | undefined) {
  return useQuery({
    queryKey: bidId
      ? addendaKeys.filesByBid(bidId)
      : [...addendaKeys.all, "filesByBid", "none"],
    queryFn: () => mockClient.listAddendumFilesByBid(bidId as string),
    enabled: !!bidId,
  });
}

export function useAddendumFilesByAddendum(addendumId: string | undefined) {
  return useQuery({
    queryKey: addendumId
      ? addendaKeys.filesByAddendum(addendumId)
      : [...addendaKeys.all, "filesByAddendum", "none"],
    queryFn: () =>
      mockClient.listAddendumFilesByAddendum(addendumId as string),
    enabled: !!addendumId,
  });
}

export function useSuggestedBidsForAddendum(addendumId: string | undefined) {
  return useQuery({
    queryKey: addendumId
      ? addendaKeys.suggestions(addendumId)
      : [...addendaKeys.all, "suggestions", "none"],
    queryFn: () =>
      mockClient.suggestMatchingBidsForAddendum(addendumId as string),
    enabled: !!addendumId,
  });
}

// ---------- Mutation hooks -----------------------------------------------

function invalidateAddendumCaches(
  qc: ReturnType<typeof useQueryClient>,
  ids?: { addendumId?: string; bidId?: string },
) {
  qc.invalidateQueries({ queryKey: addendaKeys.all });
  qc.invalidateQueries({ queryKey: auditKeys.all });
  if (ids?.addendumId) {
    qc.invalidateQueries({ queryKey: addendaKeys.detail(ids.addendumId) });
    qc.invalidateQueries({
      queryKey: addendaKeys.suggestions(ids.addendumId),
    });
    qc.invalidateQueries({
      queryKey: addendaKeys.filesByAddendum(ids.addendumId),
    });
  }
  if (ids?.bidId) {
    qc.invalidateQueries({ queryKey: addendaKeys.filesByBid(ids.bidId) });
  }
}

export interface ConfirmAddendumMatchInput {
  addendumId: string;
  bidId: string;
  actorUserId: string;
}

export function useConfirmAddendumMatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ConfirmAddendumMatchInput) =>
      mockClient.confirmAddendumMatch(
        input.addendumId,
        input.bidId,
        input.actorUserId,
      ),
    onSuccess: (_data, vars) => {
      invalidateAddendumCaches(qc, {
        addendumId: vars.addendumId,
        bidId: vars.bidId,
      });
    },
  });
}

export interface DismissAddendumInput {
  addendumId: string;
  actorUserId: string;
  reason?: string;
}

export function useDismissAddendum() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: DismissAddendumInput) =>
      mockClient.dismissAddendum(
        input.addendumId,
        input.actorUserId,
        input.reason,
      ),
    onSuccess: (_data, vars) => {
      invalidateAddendumCaches(qc, { addendumId: vars.addendumId });
    },
  });
}

export interface RematchAddendumInput {
  addendumId: string;
  newBidId: string;
  actorUserId: string;
}

export function useRematchAddendum() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RematchAddendumInput) =>
      mockClient.rematchAddendum(
        input.addendumId,
        input.newBidId,
        input.actorUserId,
      ),
    onSuccess: (_data, vars) => {
      invalidateAddendumCaches(qc, {
        addendumId: vars.addendumId,
        bidId: vars.newBidId,
      });
    },
  });
}

export function useUploadAddendumFile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UploadAddendumFileHandlerInput) =>
      mockClient.uploadAddendumFile(input),
    onSuccess: (file) => {
      invalidateAddendumCaches(qc, {
        addendumId: file.addendumId,
        bidId: file.bidId,
      });
    },
  });
}
