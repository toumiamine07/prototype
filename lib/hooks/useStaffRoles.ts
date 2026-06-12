// lib/hooks/useStaffRoles.ts
//
// Staff-role registry hooks. Mutations invalidate BOTH the staff-roles
// list AND the staff list — `renameStaffRole` propagates the new name
// into every linked staff's denormalized `roleName` (R3), so the staff
// list must be re-read to pick up the change. Archive/restore likewise
// affects what the staff list shows (the synthetic "(Archived)" suffix
// on the linked role label) and which roles appear in the M1 / detail-
// page edit dropdowns.

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";

export const staffRoleKeys = {
  all: ["staffRoles"] as const,
  list: (includeArchived: boolean = true) =>
    [...staffRoleKeys.all, "list", { includeArchived }] as const,
};

export function useStaffRoles(options?: { includeArchived?: boolean }) {
  const includeArchived = options?.includeArchived ?? true;
  return useQuery({
    queryKey: staffRoleKeys.list(includeArchived),
    queryFn: () => mockClient.listStaffRoles({ includeArchived }),
  });
}

// Local key — avoids importing staffKeys from useStaff which would
// create a circular dependency (useStaff imports staffRoleKeys from
// this file).
const STAFF_KEY = ["staff"] as const;

export function useAddStaffRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string }) => mockClient.addStaffRole(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: staffRoleKeys.all });
    },
  });
}

export function useRenameStaffRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; name: string }) =>
      mockClient.renameStaffRole(args.id, args.name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: staffRoleKeys.all });
      // Rename propagation updates `StaffContact.roleName` everywhere —
      // refresh the staff list so `/staff` rows + any open detail page
      // re-render the new label.
      qc.invalidateQueries({ queryKey: STAFF_KEY });
    },
  });
}

export function useArchiveStaffRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mockClient.archiveStaffRole(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: staffRoleKeys.all });
      // Linked staff may show an "(Archived)" indicator beside the role
      // label — re-render them too.
      qc.invalidateQueries({ queryKey: STAFF_KEY });
    },
  });
}

export function useRestoreStaffRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mockClient.restoreStaffRole(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: staffRoleKeys.all });
      qc.invalidateQueries({ queryKey: STAFF_KEY });
    },
  });
}
