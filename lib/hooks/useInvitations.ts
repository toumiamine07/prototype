// lib/hooks/useInvitations.ts
//
// Slice 4 — Invitations domain hooks. Same shape as `useUsers` /
// `useStaff`: query-key factory at top, useQuery for reads, useMutation
// for writes, invalidate affected caches on success. Calls `mockClient`
// directly (Lite mode — no ApiClient indirection).
//
// Cache-invalidation discipline: every Invitation mutation that may
// touch User.state and / or staff.userAccountState (R2 contract)
// invalidates `invitationKeys.all` + `userKeys.all` + `staffKeys.all`
// so badges anywhere in the app re-resolve. Resend is the one
// exception — token + records are reused; no state change — but the
// invitation list re-renders the `resentAt` audit-display value, so
// `invitationKeys.all` still invalidates.

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import { userKeys } from "@/lib/hooks/useUsers";
import { staffKeys } from "@/lib/hooks/useStaff";

export const invitationKeys = {
  all: ["invitations"] as const,
  list: () => [...invitationKeys.all, "list"] as const,
  byToken: (token: string) =>
    [...invitationKeys.all, "byToken", token] as const,
  byUserId: (userId: string) =>
    [...invitationKeys.all, "byUserId", userId] as const,
};

export function useInvitations() {
  return useQuery({
    queryKey: invitationKeys.list(),
    queryFn: () => mockClient.listInvitations(),
  });
}

export function useInvitationByToken(token: string | undefined) {
  return useQuery({
    queryKey: token
      ? invitationKeys.byToken(token)
      : [...invitationKeys.all, "byToken", "none"],
    queryFn: () => mockClient.getInvitationByToken(token as string),
    enabled: !!token,
  });
}

export function useInvitationByUserId(userId: string | undefined) {
  return useQuery({
    queryKey: userId
      ? invitationKeys.byUserId(userId)
      : [...invitationKeys.all, "byUserId", "none"],
    queryFn: () => mockClient.getInvitationByUserId(userId as string),
    enabled: !!userId,
  });
}

/**
 * Slice 4 M1 Send — creates an Invitation + (optionally) a fresh User,
 * transitions User.state to 'invited', denormalizes staff.userAccountState.
 * Returns { invitation, user } so the caller can route to the preview URL.
 */
export function useCreateInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      staffContactId: string;
      invitedToEmail: string;
      invitedByUserId: string;
      // Slice 5 / Phase 8 — the picked permission template id from the
      // active invite-dialog Select. The handler persists it on both
      // the new User AND the new Invitation so the resolver returns
      // the right effective permissions immediately.
      permissionTemplateId?: string;
    }) => mockClient.createInvitation(args),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: invitationKeys.all });
      qc.invalidateQueries({ queryKey: userKeys.all });
      qc.invalidateQueries({ queryKey: staffKeys.all });
    },
  });
}

export function useCancelInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) =>
      mockClient.cancelInvitation(invitationId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: invitationKeys.all });
      qc.invalidateQueries({ queryKey: userKeys.all });
      qc.invalidateQueries({ queryKey: staffKeys.all });
    },
  });
}

export function useResendInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) =>
      mockClient.resendInvitation(invitationId),
    onSuccess: () => {
      // Resend mutates `resentAt` only — no User / Staff change. The
      // list still re-renders the audit-display value.
      qc.invalidateQueries({ queryKey: invitationKeys.all });
    },
  });
}

export function useAcceptInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => mockClient.acceptInvitation(token),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: invitationKeys.all });
      qc.invalidateQueries({ queryKey: userKeys.all });
      // Staff badge does not change at Accept (still 'invited' until S3).
      // Invalidate anyway for safety — list reads are cheap.
      qc.invalidateQueries({ queryKey: staffKeys.all });
    },
  });
}
