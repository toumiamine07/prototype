// app/(app)/settings/roles-and-permissions/_components/MemberPermissionMatrix.tsx
//
// Slice 9.8 / Phase 5 — Unified per-member effective-permissions matrix
// with override editing.
//
// Layout decision (Plan §2.D): single effective matrix with a source
// label per row. Justification:
//   - admins ask "what does this person have, and where does each
//     permission come from?" — a single matrix with a source line is
//     the answer in one glance.
//   - a split view (inherited vs overrides) is more accurate to the
//     data model but forces the admin to mentally merge two grids of
//     ~45 rows each. The single-matrix shape stays scannable and
//     keeps the override controls colocated with their effective
//     state.
//
// Per row the matrix delegates rendering to MemberPermissionRow which
// owns the 3-state segmented control and the source label. This
// component owns:
//   - grouping by PERMISSION_CATEGORIES (one Card per category, same
//     shell as the role detail matrix for visual unity)
//   - the override lookup by permissionId
//   - the click handlers that call the helper hooks
//   - toast-on-success (lite — admins toggle many)
//   - read-only / locked-row fan-out

"use client";

import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  PERMISSION_CATEGORIES,
  getPermissionsByCategory,
  type PermissionId,
} from "@/lib/api/permissions";
import {
  useClearMemberOverride,
  useSetMemberOverride,
} from "@/lib/hooks/useRolesAndPermissions";
import type {
  EffectivePermission,
  PermissionTemplate,
  UserPermissionOverride,
} from "@/lib/api/types";
import {
  MemberPermissionRow,
  type OverrideRowState,
} from "./MemberPermissionRow";

interface MemberPermissionMatrixProps {
  /** Target user — drives the mutation `userId`. */
  userId: string;
  /** Effective permissions for the target user (post-resolver). Keyed
   *  by PermissionId. */
  effective: Map<PermissionId, EffectivePermission>;
  /** Role-derived default template for the target user. Used to
   *  classify "Override matches template" + to read lock flags. */
  template: PermissionTemplate;
  /** Active overrides on this user. */
  overrides: UserPermissionOverride[];
  /** Role name driving the template — surfaced in "From {role}". */
  roleName: string;
  /** Viewer's id — recorded as the override's `setByUserId`. */
  viewerUserId: string;
  /** When false the matrix renders read-only (no segmented control). */
  canEdit: boolean;
}

export function MemberPermissionMatrix({
  userId,
  effective,
  template,
  overrides,
  roleName,
  viewerUserId,
  canEdit,
}: MemberPermissionMatrixProps) {
  const setOverride = useSetMemberOverride();
  const clearOverride = useClearMemberOverride();

  // Bucket overrides for O(1) per-row lookups.
  const overrideByPermissionId = new Map<PermissionId, UserPermissionOverride>();
  for (const ov of overrides) {
    overrideByPermissionId.set(ov.permissionId, ov);
  }

  async function handleSetAllow(permissionId: PermissionId) {
    try {
      await setOverride.mutateAsync({
        userId,
        permissionId,
        allow: true,
        setByUserId: viewerUserId,
      });
      toast.success("Override set to Allow.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not set override. Please try again.",
      );
    }
  }

  async function handleSetDeny(permissionId: PermissionId) {
    try {
      await setOverride.mutateAsync({
        userId,
        permissionId,
        allow: false,
        setByUserId: viewerUserId,
      });
      toast.success("Override set to Deny.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not set override. Please try again.",
      );
    }
  }

  async function handleClearOverride(permissionId: PermissionId) {
    try {
      await clearOverride.mutateAsync({ userId, permissionId });
      toast.success("Override removed.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not remove override. Please try again.",
      );
    }
  }

  const isPending = setOverride.isPending || clearOverride.isPending;

  return (
    <div className="space-y-6">
      {PERMISSION_CATEGORIES.map((category) => {
        const perms = getPermissionsByCategory(category.key);
        if (perms.length === 0) return null;
        return (
          <Card key={category.key}>
            <CardHeader>
              <CardTitle>{category.name}</CardTitle>
              <CardDescription>{category.description}</CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <ul className="divide-y">
                {perms.map((def) => {
                  const override = overrideByPermissionId.get(def.id);
                  const overrideState: OverrideRowState = override
                    ? override.state === "allowed"
                      ? "allow"
                      : "deny"
                    : null;

                  const effectiveRow = effective.get(def.id) ?? {
                    state: "denied" as const,
                    source: "default-deny" as const,
                  };

                  // What the role-derived template would produce for
                  // this row, ignoring overrides. Used to classify
                  // "Override matches template" + lock surfacing.
                  const templateRow = template.permissions[def.id] ?? {
                    state: "denied" as const,
                    locked: false,
                  };
                  const templateAllows = templateRow.state === "allowed";
                  const isLocked = templateRow.locked === true;

                  return (
                    <MemberPermissionRow
                      key={def.id}
                      definition={def}
                      overrideState={overrideState}
                      effectiveState={effectiveRow.state}
                      templateAllows={templateAllows}
                      isLocked={isLocked}
                      roleName={roleName}
                      canEdit={canEdit}
                      isPending={isPending}
                      onSetAllow={handleSetAllow}
                      onSetDeny={handleSetDeny}
                      onClearOverride={handleClearOverride}
                    />
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
