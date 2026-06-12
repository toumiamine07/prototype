// lib/hooks/useStaff.ts
//
// Staff CRM hooks (Slice 3 — REWIRED in Slice 7 / Phase 1).
//
// External API of every hook below is PRESERVED VERBATIM from Slice 3.
// Internals now read from `contactStore` + `staffProfileStore` via the
// `mockClient.listStaff` / `getStaff` handlers (which project the
// StaffContact shape from the two new stores).
//
// Cache-invalidation discipline (R14): every staff mutation invalidates
// BOTH `staffKeys.*` AND the new `contactKeys.*` namespace so the
// `/crm/contacts` directory live-updates when staff are added / edited
// / archived via `/staff/*`.

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import type { StaffContact } from "@/lib/api/types";
import type {
  AddStaffInput,
  UpdateStaffPatch,
} from "@/lib/api/mock/handlers";
import { staffRoleKeys } from "@/lib/hooks/useStaffRoles";
import { userKeys } from "@/lib/hooks/useUsers";
import { contactKeys } from "@/lib/hooks/useContacts";
import { staffProfileKeys } from "@/lib/hooks/useStaffProfiles";

export const staffKeys = {
  all: ["staff"] as const,
  list: (includeArchived: boolean = true) =>
    [...staffKeys.all, "list", { includeArchived }] as const,
  detail: (id: string) => [...staffKeys.all, "detail", id] as const,
};

/** Cross-namespace invalidation helper — every staff mutation calls this
 *  so the new `/crm/contacts` directory + Slice 5 permission matrix
 *  surfaces re-resolve. */
function invalidateStaffAndCrm(
  qc: ReturnType<typeof useQueryClient>,
  staffContactId?: string,
) {
  qc.invalidateQueries({ queryKey: staffKeys.all });
  if (staffContactId) {
    qc.invalidateQueries({ queryKey: staffKeys.detail(staffContactId) });
  }
  // R14: cross-namespace invalidation — the new contactKeys + staff
  // profile namespaces.
  qc.invalidateQueries({ queryKey: contactKeys.all });
  qc.invalidateQueries({ queryKey: staffProfileKeys.all });
  // Role usage counts on /settings/staff-roles change when a staff's
  // roleId changes; invalidating unconditionally keeps the hook simple.
  qc.invalidateQueries({ queryKey: staffRoleKeys.all });
}

export function useStaff(options?: { includeArchived?: boolean }) {
  const includeArchived = options?.includeArchived ?? true;
  return useQuery({
    queryKey: staffKeys.list(includeArchived),
    queryFn: () => mockClient.listStaff({ includeArchived }),
  });
}

export function useStaffById(
  id: string | undefined,
  options?: Omit<UseQueryOptions<StaffContact | undefined>, "queryKey" | "queryFn">,
) {
  return useQuery({
    queryKey: id ? staffKeys.detail(id) : [...staffKeys.all, "detail", "none"],
    queryFn: () => mockClient.getStaff(id as string),
    enabled: !!id,
    ...options,
  });
}

export function useAddStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: Omit<AddStaffInput, "roleName"> & {
        roleName?: string;
        actorUserId?: string | null;
      },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.addStaff(rest, actorUserId ?? null);
    },
    onSuccess: (data) => {
      invalidateStaffAndCrm(qc, data?.id);
    },
  });
}

export function useUpdateStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      patch: UpdateStaffPatch;
      actorUserId?: string | null;
    }) => mockClient.updateStaff(args.id, args.patch, args.actorUserId ?? null),
    onSuccess: (_data, vars) => {
      invalidateStaffAndCrm(qc, vars.id);
    },
  });
}

export function useArchiveStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      arg: string | { id: string; actorUserId?: string | null },
    ) => {
      if (typeof arg === "string") return mockClient.archiveStaff(arg);
      return mockClient.archiveStaff(arg.id, arg.actorUserId ?? null);
    },
    onSuccess: (_data, arg) => {
      const id = typeof arg === "string" ? arg : arg.id;
      invalidateStaffAndCrm(qc, id);
    },
  });
}

/**
 * Slice 3 / Phase 7 — dual-store mutation hook. Wraps the handler-layer
 * `archiveStaffWithUserSuspension` and invalidates BOTH the staff and
 * the user caches because both stores were touched.
 *
 * Slice 7 Phase 1: also invalidates the new contactKeys namespace.
 */
export function useArchiveStaffWithUserSuspension() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      staffContactId: string;
      suspendUser: boolean;
      actorUserId?: string | null;
    }) => mockClient.archiveStaffWithUserSuspension(args),
    onSuccess: (_data, vars) => {
      invalidateStaffAndCrm(qc, vars.staffContactId);
      // Linked user account state changed (or might have) — refresh
      // every user query so badges anywhere in the app re-resolve.
      qc.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useRestoreStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      arg: string | { id: string; actorUserId?: string | null },
    ) => {
      if (typeof arg === "string") return mockClient.restoreStaff(arg);
      return mockClient.restoreStaff(arg.id, arg.actorUserId ?? null);
    },
    onSuccess: (_data, arg) => {
      const id = typeof arg === "string" ? arg : arg.id;
      invalidateStaffAndCrm(qc, id);
    },
  });
}

export function useSetStaffInactive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      arg: string | { id: string; actorUserId?: string | null },
    ) => {
      if (typeof arg === "string") return mockClient.setStaffInactive(arg);
      return mockClient.setStaffInactive(arg.id, arg.actorUserId ?? null);
    },
    onSuccess: (_data, arg) => {
      const id = typeof arg === "string" ? arg : arg.id;
      invalidateStaffAndCrm(qc, id);
    },
  });
}
