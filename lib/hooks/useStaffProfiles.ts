// lib/hooks/useStaffProfiles.ts
//
// Slice 7 / Phase 0 — StaffProfile read hooks (the 1:1 extension table).

"use client";

import { useQuery } from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";

export const staffProfileKeys = {
  all: ["staffProfiles"] as const,
  list: () => [...staffProfileKeys.all, "list"] as const,
  detail: (id: string) => [...staffProfileKeys.all, "detail", id] as const,
  byLinkedUser: (userId: string) =>
    [...staffProfileKeys.all, "byLinkedUser", userId] as const,
};

export function useStaffProfiles() {
  return useQuery({
    queryKey: staffProfileKeys.list(),
    queryFn: () => mockClient.listStaffProfiles(),
  });
}

export function useStaffProfile(id: string | undefined) {
  return useQuery({
    queryKey: id
      ? staffProfileKeys.detail(id)
      : [...staffProfileKeys.all, "detail", "none"],
    queryFn: async () =>
      (await mockClient.getStaffProfile(id as string)) ?? null,
    enabled: !!id,
  });
}

export function useStaffProfileByLinkedUserId(userId: string | undefined) {
  return useQuery({
    queryKey: userId
      ? staffProfileKeys.byLinkedUser(userId)
      : [...staffProfileKeys.all, "byLinkedUser", "none"],
    queryFn: async () =>
      (await mockClient.getStaffProfileByLinkedUserId(userId as string)) ??
      null,
    enabled: !!userId,
  });
}
