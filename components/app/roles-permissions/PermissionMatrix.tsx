// components/app/roles-permissions/PermissionMatrix.tsx
//
// Slice 9.8 / Phase 6 — Relocated from
// `app/(app)/settings/permission-templates/[id]/_components/` to a
// stable shared location so the unified Role detail page can consume
// it after the old permission-templates surfaces are retired.
//
// File contents unchanged from the Slice 5 / Phases 3 + 4 original.
//
// Walks `PERMISSION_CATEGORIES` (in order) then `getPermissionsByCategory`
// to render one Card per category, with one `PermissionMatrixRow` per
// permission. All 21 catalog permissions render — even if the template's
// `permissions` map is missing a key (forward-compat: a template that
// predates a future catalog growth still resolves, matching the
// resolver's default-deny posture on read).
//
// Phase 4 adds Edit mode:
//   - In view mode the matrix renders read-only badges + lock indicators
//     (Phase 3 behavior, unchanged).
//   - In edit mode the matrix renders Switch controls per row and threads
//     `onPermissionStateChange` / `onPermissionLockChange` callbacks
//     from the page-owned form state up.
//   - The form state is owned at the page level so dirty detection +
//     Save commit pipeline stay co-located with snapshot/cancel logic
//     (mirrors the staff detail page's edit-mode pattern).

"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PERMISSION_CATEGORIES,
  getPermissionsByCategory,
  type PermissionId,
} from "@/lib/api/permissions";
import type { PermissionState, PermissionTemplate } from "@/lib/api/types";
import { PermissionMatrixRow } from "./PermissionMatrixRow";

interface PermissionMatrixProps {
  template: PermissionTemplate;
  /** When "edit", per-row Switch controls are rendered. The form values
   * are pulled from `formPermissions` (if provided) so the page can
   * own the edit-mode state + dirty detection. */
  mode: "view" | "edit";
  /** Edit-mode form values keyed by permission id. Falls back to the
   * template's saved values when a key is missing. */
  formPermissions?: Record<string, PermissionState>;
  onPermissionStateChange?: (
    permissionId: PermissionId,
    next: "allowed" | "denied",
  ) => void;
  onPermissionLockChange?: (
    permissionId: PermissionId,
    next: boolean,
  ) => void;
}

export function PermissionMatrix({
  template,
  mode,
  formPermissions,
  onPermissionStateChange,
  onPermissionLockChange,
}: PermissionMatrixProps) {
  return (
    <div className="space-y-6">
      {PERMISSION_CATEGORIES.map((category) => {
        const perms = getPermissionsByCategory(category.key);

        return (
          <Card key={category.key}>
            <CardHeader>
              <CardTitle>{category.name}</CardTitle>
              <CardDescription>{category.description}</CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <ul className="divide-y">
                {perms.map((perm) => {
                  // Edit mode reads form values when present; view mode
                  // reads saved values. Forward-compat: a missing entry
                  // in either source defaults to denied / unlocked.
                  const source =
                    mode === "edit" && formPermissions
                      ? formPermissions
                      : template.permissions;
                  const row = source[perm.id] ?? {
                    state: "denied" as const,
                    locked: false,
                  };

                  return (
                    <PermissionMatrixRow
                      key={perm.id}
                      definition={perm}
                      state={row.state}
                      locked={row.locked}
                      mode={mode}
                      onStateChange={(next) =>
                        onPermissionStateChange?.(perm.id, next)
                      }
                      onLockChange={(next) =>
                        onPermissionLockChange?.(perm.id, next)
                      }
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
