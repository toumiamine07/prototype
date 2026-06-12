// lib/hooks/useTemplates.ts
//
// Slice 5 / Phase 0 — Permission template hooks.
//
// Named `useTemplates` (not `usePermissionTemplates`) per the per-slice
// PRD §6.6 scope-bound rename, to avoid colliding with future template
// concepts in other domains. Local in this slice it refers
// unambiguously to permission templates.
//
// Cache invalidation discipline: any mutation that touches a template's
// permissions map or its `defaultForRoleId` cascades to `userKeys.all`
// because every user's effective permissions may have just changed.
// Renames + archive/restore only invalidate `templateKeys.all` (the
// list rows + S2 header re-render; resolver output is unchanged).

"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import type {
  PermissionState,
  PermissionTemplate,
} from "@/lib/api/types";
import type { PermissionId } from "@/lib/api/permissions";
import { userKeys } from "@/lib/hooks/useUsers";
import { staffRoleKeys } from "@/lib/hooks/useStaffRoles";

export const templateKeys = {
  all: ["permissionTemplates"] as const,
  list: (includeArchived: boolean = true) =>
    [...templateKeys.all, "list", { includeArchived }] as const,
  detail: (id: string) => [...templateKeys.all, "detail", id] as const,
};

export function useTemplates(options?: { includeArchived?: boolean }) {
  const includeArchived = options?.includeArchived ?? true;
  return useQuery<PermissionTemplate[]>({
    queryKey: templateKeys.list(includeArchived),
    queryFn: () => mockClient.listPermissionTemplates({ includeArchived }),
  });
}

export function useTemplate(id: string | undefined) {
  return useQuery<PermissionTemplate | undefined>({
    queryKey: id ? templateKeys.detail(id) : [...templateKeys.all, "detail", "none"],
    queryFn: () => mockClient.getPermissionTemplate(id as string),
    enabled: !!id,
  });
}

export function useCreateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { name: string; copyFromTemplateId?: string }) =>
      mockClient.createPermissionTemplate(args),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

export function useRenameTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; name: string }) =>
      mockClient.renamePermissionTemplate(args.id, args.name),
    onSuccess: () => {
      // Name-only change — no permission resolution impact, but the
      // template name appears as the "On template: …" subtitle on the
      // per-user matrix, so invalidate users too for label freshness.
      qc.invalidateQueries({ queryKey: templateKeys.all });
      qc.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useArchiveTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mockClient.archivePermissionTemplate(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

export function useRestoreTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mockClient.restorePermissionTemplate(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

export function useUpdateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      permissions?: Partial<Record<PermissionId, Partial<PermissionState>>>;
    }) => mockClient.updatePermissionTemplate(args),
    onSuccess: () => {
      // Permission changes can flip every user-on-this-template's
      // effective permissions — invalidate users too.
      qc.invalidateQueries({ queryKey: templateKeys.all });
      qc.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useSetTemplateLock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      permissionId: PermissionId;
      locked: boolean;
    }) => mockClient.setPermissionTemplateLock(args),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: templateKeys.all });
      qc.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useSetTemplateDefaultForRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { templateId: string; roleId: string | null }) =>
      mockClient.setTemplateDefaultForRole(args),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: templateKeys.all });
      // Role chip on `/settings/staff-roles` re-renders.
      qc.invalidateQueries({ queryKey: staffRoleKeys.all });
    },
  });
}
