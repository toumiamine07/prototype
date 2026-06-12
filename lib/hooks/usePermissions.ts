// lib/hooks/usePermissions.ts
//
// Slice 5 / Phase 0 — The load-bearing effective-permissions hook.
//
// Composes:
//   - the current user (or any target user)
//   - their permission template (if any)
//   - their direct overrides
//
// ...and runs the pure resolver from `lib/permissions/resolve.ts`.
//
// Phase 0 introduces the hook + uses it on `/debug` for verification.
// Phase 1 will refactor `lib/roles.ts` capability predicates to consume
// the resolved Map via this hook. Every Slice 1–4 surface that gates
// on a role will migrate.

"use client";

import { useMemo } from "react";
import { useSession } from "@/components/app/session/SessionProvider";
import { useUserById } from "@/lib/hooks/useUsers";
import { useTemplate } from "@/lib/hooks/useTemplates";
import { useUserPermissionOverrides } from "@/lib/hooks/usePermissionOverrides";
import { getEffectivePermissions } from "@/lib/permissions/resolve";
import type { EffectivePermission } from "@/lib/api/types";
import type { PermissionId } from "@/lib/api/permissions";

export interface UseEffectivePermissionsResult {
  /** The map of resolved permissions. `undefined` while data loads. */
  permissions: Map<PermissionId, EffectivePermission> | undefined;
  /** True if any of the underlying queries are still pending. */
  isLoading: boolean;
}

/**
 * Resolve effective permissions for an arbitrary user. Used by the S3
 * per-user matrix (an admin viewing another user's permissions) and by
 * Phase 0 verification on `/debug`.
 */
export function useEffectivePermissionsForUser(
  userId: string | undefined,
): UseEffectivePermissionsResult {
  const userQ = useUserById(userId);
  const templateId = userQ.data?.permissionTemplateId ?? undefined;
  const templateQ = useTemplate(templateId ?? undefined);
  const overridesQ = useUserPermissionOverrides(userId);

  const isLoading =
    !!userId &&
    (userQ.isPending ||
      (!!templateId && templateQ.isPending) ||
      overridesQ.isPending);

  const permissions = useMemo<
    Map<PermissionId, EffectivePermission> | undefined
  >(() => {
    if (!userQ.data) return undefined;
    return getEffectivePermissions({
      user: userQ.data,
      template: templateQ.data ?? undefined,
      overrides: overridesQ.data ?? [],
    });
  }, [userQ.data, templateQ.data, overridesQ.data]);

  return { permissions, isLoading };
}

/**
 * Convenience: resolve effective permissions for the currently
 * signed-in user. Returns `{ permissions: undefined, isLoading: false }`
 * when no one is signed in.
 *
 * Phase 1 will lift this into the `RouteGuard` mount so every
 * `(app)`-shell page reads the resolved Map without re-mounting the
 * underlying queries.
 */
export function useEffectivePermissions(): UseEffectivePermissionsResult {
  const { currentUserId } = useSession();
  return useEffectivePermissionsForUser(currentUserId ?? undefined);
}
