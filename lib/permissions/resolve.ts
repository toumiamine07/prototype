// lib/permissions/resolve.ts
//
// Slice 5 / Phase 0 — Effective permission resolver.
//
// PURE FUNCTION. No I/O, no React, no hooks, no side effects. Called
// with the same `(user, template, overrides)` inputs it returns
// identical `Map` contents every time. (AC-34.)
//
// Resolution order (per permission in PERMISSION_CATALOG order):
//
//   1. If template defines the permission AND `locked === true`
//        → { state: template[permId].state, source: 'locked' }
//   2. Else if user has a direct override for this permission
//        → { state: override.state,
//            source: override.state === 'allowed'
//              ? 'direct-allow'
//              : 'direct-deny' }
//   3. Else if template defines the permission
//        → { state: template[permId].state, source: 'template' }
//   4. Else
//        → { state: 'denied', source: 'default-deny' }
//
// Summary: `locked → direct → template → default-deny`. See per-slice
// PRD §6.8 + AC-15 through AC-19 for the verbatim algorithm.
//
// FORWARD-COMPAT: if a template was authored before a catalog growth
// and is missing entries for new permissions, those rows fall through
// to step 4 (default-deny) for that permission only — the rest of the
// template resolves normally. The resolver never throws.
//
// STALE-OVERRIDE TOLERANCE: overrides for permission ids not in the
// current catalog are silently ignored (PRD §11 Q10). The resolver
// only iterates `PERMISSION_CATALOG`; stale overrides never surface.
//
// INSERTION ORDER: the returned Map preserves PERMISSION_CATALOG order
// for stable UI rendering — the per-user matrix can iterate the Map
// without sorting and rows render in catalog order (Org → Office → Self).

import type {
  EffectivePermission,
  PermissionTemplate,
  User,
  UserPermissionOverride,
} from "@/lib/api/types";
import {
  PERMISSION_CATALOG,
  type PermissionId,
} from "@/lib/api/permissions";

export interface ResolveArgs {
  user: User;
  template: PermissionTemplate | undefined;
  overrides: UserPermissionOverride[];
}

/**
 * Resolve effective permissions for a user. Returns a Map keyed by
 * `PermissionId` in catalog order.
 *
 * Pure: same inputs → same outputs. Safe to call on every render; the
 * `useEffectivePermissions` hook memoizes the call site.
 */
export function getEffectivePermissions(
  args: ResolveArgs,
): Map<PermissionId, EffectivePermission> {
  const { template, overrides } = args;

  // Index overrides by permissionId for O(1) lookup. Defensive: if
  // multiple overrides exist for the same permission (shouldn't happen
  // post-Phase 0 because the store enforces upsert), the LAST one wins.
  const overrideByPermissionId = new Map<PermissionId, UserPermissionOverride>();
  for (const ov of overrides) {
    overrideByPermissionId.set(ov.permissionId, ov);
  }

  const result = new Map<PermissionId, EffectivePermission>();

  for (const def of PERMISSION_CATALOG) {
    const permId = def.id;
    const templateRow = template?.permissions[permId];
    const override = overrideByPermissionId.get(permId);

    // Step 1 — locked.
    if (templateRow && templateRow.locked === true) {
      result.set(permId, {
        state: templateRow.state,
        source: "locked",
      });
      continue;
    }

    // Step 2 — direct override.
    if (override) {
      result.set(permId, {
        state: override.state,
        source: override.state === "allowed" ? "direct-allow" : "direct-deny",
      });
      continue;
    }

    // Step 3 — template (unlocked).
    if (templateRow) {
      result.set(permId, {
        state: templateRow.state,
        source: "template",
      });
      continue;
    }

    // Step 4 — default deny. Either no template assigned at all OR the
    // template is missing this permission key (forward-compat).
    result.set(permId, {
      state: "denied",
      source: "default-deny",
    });
  }

  return result;
}

/**
 * Convenience: resolve a single permission. Phase 1's capability
 * predicates will use this for one-shot checks like
 * `canManageOffices(user, effective)`.
 *
 * Returns the boolean-style state only ('allowed' | 'denied'); the
 * `source` distinction is interesting for tooltips, not gates.
 */
export function getEffectivePermissionState(
  args: ResolveArgs,
  permissionId: PermissionId,
): "allowed" | "denied" {
  const resolved = getEffectivePermissions(args);
  return resolved.get(permissionId)?.state ?? "denied";
}
