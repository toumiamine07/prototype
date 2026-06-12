// lib/hooks/useRolesAndPermissions.ts
//
// Slice 9.8 — Helper hook layer for the unified Roles & Permissions
// surface. Composes the existing base mutations on `useStaffRoles` and
// `useTemplates` into role-shaped operations the new UI consumes
// (`useAddRole`, `useRenameRole`, `useArchiveRole`, `useRestoreRole`).
//
// Why a hooks module (Plan §4): the composite archive flow needs a
// rollback path when the second leg trips a guard. A helpers module
// would either duplicate the React-Query cache invalidation logic or
// force every caller to wrap its own `useMutation`. A hooks module
// composes naturally, keeps invalidation in one place, and reuses the
// existing mutation handlers verbatim (data model unchanged, Lite-SOP).
//
// Composite contract:
//   - useAddRole({ name }) — addStaffRole → createPermissionTemplate
//     → setTemplateDefaultForRole. Returns `{ roleId, templateId }` so
//     the caller can route to the new role detail. Step-2 failure leaves
//     an orphan StaffRole (acceptable per Plan §5 Phase 2 note).
//   - useRenameRole({ roleId, name }) — renameStaffRole only. The
//     linked template name stays stable (Plan §4 decision — template
//     names are internal in the unified view).
//   - useArchiveRole({ roleId }) — archiveStaffRole → archivePermission
//     Template. If step 2 throws (e.g. LAST_ACTIVE_PERMISSION_TEMPLATE
//     guard), the StaffRole is rolled back via restoreStaffRole and the
//     template-side error is re-thrown so the dialog can surface a
//     coherent toast. UI also gates archive on `lastActiveRoleId` as a
//     belt-and-braces preempt (Plan §5 risk register #1).
//   - useRestoreRole({ roleId }) — restoreStaffRole → restorePermission
//     Template. Restore is benign on both legs; no rollback needed. If
//     the template restore fails the role still ends up active, which is
//     the safer half-state vs. the archive direction.
//
// Cache invalidation discipline: every hook invalidates the union of
// staffRoleKeys.all / templateKeys.all / staffKeys.all / userKeys.all so
// every Roles & Permissions consumer (role list, members list, member
// detail, /staff list, /staff/[id]) re-reads after a mutation. This is
// the same posture as the existing per-domain mutation hooks; we just
// invalidate eagerly here because the composite touches multiple
// domains in one user action.

"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import type { PermissionId } from "@/lib/api/permissions";
import { overrideKeys } from "@/lib/hooks/usePermissionOverrides";
import { staffRoleKeys } from "@/lib/hooks/useStaffRoles";
import { templateKeys } from "@/lib/hooks/useTemplates";
import { userKeys } from "@/lib/hooks/useUsers";

// Local prefix to invalidate the staff list without importing
// `staffKeys` (avoids tugging on its cross-domain import graph in a
// new hooks module).
const STAFF_KEY = ["staff"] as const;

/** Helper — invalidate every query namespace the unified role surface
 *  reads from. Centralized so add/rename/archive/restore all stay in
 *  sync without drift. */
function invalidateRoleSurfaces(
  qc: ReturnType<typeof useQueryClient>,
): void {
  qc.invalidateQueries({ queryKey: staffRoleKeys.all });
  qc.invalidateQueries({ queryKey: templateKeys.all });
  qc.invalidateQueries({ queryKey: STAFF_KEY });
  qc.invalidateQueries({ queryKey: userKeys.all });
}

// ---------- useAddRole ---------------------------------------------------

export interface AddRoleInput {
  name: string;
}

export interface AddRoleResult {
  roleId: string;
  templateId: string;
}

/**
 * Composite add: creates the StaffRole, then a same-named
 * PermissionTemplate (all permissions default-denied), then links the
 * template as the role's default. Returns the new ids for routing.
 *
 * Failure modes:
 *   - Step 1 throws (duplicate role name) → re-thrown verbatim.
 *   - Step 2 throws (duplicate template name — hidden orphan templates
 *     can collide; Plan §5 risk #3) → re-thrown verbatim. Leaves an
 *     orphan StaffRole behind; acceptable in prototype Lite mode.
 *   - Step 3 throws → re-thrown; both records exist but the template is
 *     unlinked. The role detail page will show "no template" — admin
 *     can recover via the data-layer Settings flow.
 */
export function useAddRole() {
  const qc = useQueryClient();
  return useMutation<AddRoleResult, Error, AddRoleInput>({
    mutationFn: async ({ name }) => {
      const trimmed = name.trim();
      const role = await mockClient.addStaffRole({ name: trimmed });
      const { template } = await mockClient.createPermissionTemplate({
        name: trimmed,
      });
      await mockClient.setTemplateDefaultForRole({
        templateId: template.id,
        roleId: role.id,
      });
      return { roleId: role.id, templateId: template.id };
    },
    onSuccess: () => invalidateRoleSurfaces(qc),
  });
}

// ---------- useRenameRole ------------------------------------------------

export interface RenameRoleInput {
  roleId: string;
  name: string;
}

/**
 * Rename the StaffRole only. The linked template name stays as-is by
 * design (Plan §4): template names are internal to the unified surface
 * and stable template names simplify the future Phase 6 redirect of
 * `/settings/permission-templates/[id]`.
 *
 * Cascade: `renameStaffRole` is the single propagation site for the
 * denormalized `StaffContact.roleName` (handlers.ts:1269) — the staff
 * key invalidation downstream makes /staff rows re-render with the new
 * label.
 */
export function useRenameRole() {
  const qc = useQueryClient();
  return useMutation<void, Error, RenameRoleInput>({
    mutationFn: async ({ roleId, name }) => {
      await mockClient.renameStaffRole(roleId, name.trim());
    },
    onSuccess: () => invalidateRoleSurfaces(qc),
  });
}

// ---------- useArchiveRole -----------------------------------------------

export interface ArchiveRoleInput {
  roleId: string;
  /** Optional — caller passes the linked template id when known
   *  (resolved from the templates cache by the page). When omitted,
   *  archive becomes role-only. */
  templateId?: string | null;
}

/**
 * Composite archive with rollback (Plan §5 risk register #1 — HIGHEST).
 *
 * Sequence:
 *   1. archiveStaffRole(roleId) — may throw LAST_ACTIVE_STAFF_ROLE_ERROR.
 *      The page-level guard preempts the common case (last active role
 *      → kebab disabled), but the handler stays the source of truth.
 *   2. If a linked template id was passed → archivePermissionTemplate
 *      (templateId) — may throw LAST_ACTIVE_PERMISSION_TEMPLATE_ERROR.
 *
 * Rollback on partial failure: if step 2 throws, immediately call
 * restoreStaffRole(roleId) to undo step 1, then re-throw the template
 * error so the dialog surfaces the more informative failure.
 *
 * If the rollback ITSELF fails (the store is mock-only and won't, but
 * defensive), we surface the original template error to the user —
 * the rollback issue is a developer concern, not a PM-facing one.
 */
export function useArchiveRole() {
  const qc = useQueryClient();
  return useMutation<void, Error, ArchiveRoleInput>({
    mutationFn: async ({ roleId, templateId }) => {
      // Step 1: archive the StaffRole. If this throws, no rollback
      // needed — nothing changed.
      await mockClient.archiveStaffRole(roleId);

      // Step 2: archive the linked template, if one is linked.
      if (templateId) {
        try {
          await mockClient.archivePermissionTemplate(templateId);
        } catch (templateErr) {
          // ROLLBACK PATH — Plan §5 risk #1. Undo step 1 so the user
          // doesn't end up in a "role archived, permissions still
          // active" half-state. Re-throw the template error after
          // rollback so the dialog can surface it.
          try {
            await mockClient.restoreStaffRole(roleId);
          } catch {
            // Rollback failed — extremely unlikely in mock-only mode.
            // Swallow and re-throw the original template error: the
            // user needs to see why archive failed; the rollback issue
            // is a dev concern.
          }
          throw templateErr;
        }
      }
    },
    onSuccess: () => invalidateRoleSurfaces(qc),
    // Invalidate on error too — the rollback path may have re-flipped
    // the StaffRole to active, and the cached list still shows it
    // archived from the optimistic-ish read. Belt-and-braces.
    onError: () => invalidateRoleSurfaces(qc),
  });
}

// ---------- useRestoreRole -----------------------------------------------

export interface RestoreRoleInput {
  roleId: string;
  /** Optional — caller passes the linked archived template id when
   *  known. When omitted, restore is role-only. */
  templateId?: string | null;
}

/**
 * Composite restore. Restores the StaffRole then the linked template
 * (if any). No rollback needed: restore is always safe on both legs and
 * idempotent on errors (worst case: caller sees an error toast and re-
 * tries, which no-ops on the leg that already succeeded).
 *
 * Same invalidation set as archive so the list re-reads cleanly.
 */
export function useRestoreRole() {
  const qc = useQueryClient();
  return useMutation<void, Error, RestoreRoleInput>({
    mutationFn: async ({ roleId, templateId }) => {
      await mockClient.restoreStaffRole(roleId);
      if (templateId) {
        await mockClient.restorePermissionTemplate(templateId);
      }
    },
    onSuccess: () => invalidateRoleSurfaces(qc),
  });
}

// ---------- useToggleRolePermission -------------------------------------

export interface ToggleRolePermissionInput {
  /** Linked default template id for the role. The role detail page
   *  resolves this from the templates cache and passes it through; we
   *  intentionally don't re-resolve inside the hook so a stale cache
   *  can't surprise the caller. */
  templateId: string;
  permissionId: PermissionId;
  /** Target state — true → "allowed", false → "denied". */
  allow: boolean;
}

/**
 * Slice 9.8 / Phase 3 — single-permission toggle for the unified role
 * detail matrix. Wraps the existing `updatePermissionTemplate` mock
 * handler with a single-row patch payload (the handler accepts a
 * partial permissions map and only writes diffs, so a one-row patch
 * is the cheapest call and emits one `permission_template.updated`
 * AUDIT marker with `changedPermissionIds=[permissionId]`).
 *
 * Cache invalidation:
 *   - templateKeys.all so the underlying template re-fetches and the
 *     old `/settings/permission-templates/[id]` editor stays in sync.
 *   - userKeys.all so every user-effective-permissions resolver
 *     (used by the per-user matrix and any permission-gated UI)
 *     re-reads after a role-level change cascades into their access.
 *
 * No optimistic update layer here: the matrix UI re-renders fast
 * enough off the cache invalidation (mock handlers are sync); the
 * tiny one-frame flicker is acceptable per Plan §3 / Phase 3 brief
 * ("optimistic if the existing matrix already does, otherwise accept
 * the small flicker — query invalidation will catch up").
 *
 * Errors are re-thrown so the calling page can show a destructive
 * toast with the underlying message.
 */
export function useToggleRolePermission() {
  const qc = useQueryClient();
  return useMutation<void, Error, ToggleRolePermissionInput>({
    mutationFn: async ({ templateId, permissionId, allow }) => {
      await mockClient.updatePermissionTemplate({
        id: templateId,
        permissions: {
          [permissionId]: { state: allow ? "allowed" : "denied" },
        },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: templateKeys.all });
      qc.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

// ---------- useSetMemberRole --------------------------------------------

export interface SetMemberRoleInput {
  /** Staff contact id whose `roleId` will be patched. */
  staffId: string;
  /** New StaffRole id. The handler resolves the denormalized `roleName`
   *  from the staffRoleStore — caller doesn't pass a name. */
  newRoleId: string;
  /** Optional actor for the audit emission downstream. Mirrors the
   *  other staff mutation hooks. */
  actorUserId?: string | null;
}

/**
 * Slice 9.8 / Phase 4 — Unified-vocabulary wrapper over the existing
 * `updateStaff` mutation for the role-only patch case. The Members tab
 * change-role flow calls this so the page doesn't have to know that
 * "change member role" is internally a staff update.
 *
 * Why a wrapper instead of re-exporting `useUpdateStaff`:
 *   - Name discoverability — Phase 4 readers grep `useSetMemberRole`
 *     and find it next to `useSetMemberOverride` (Phase 5).
 *   - Invalidation set is wider than `useUpdateStaff`'s default: the
 *     Roles list's per-role member-count chip lives on `staffRoleKeys`
 *     (the list reads role-shaped data, not staff-shaped). We
 *     invalidate the role and user surfaces too so the Roles tab
 *     member-count badge refreshes immediately after a change-role
 *     action on the Members tab.
 *
 * Single-write-site: `updateStaff` already resolves `roleName` from
 * the registry when `roleId` changes (handlers.ts:935–941), so the
 * denormalized name on `StaffContact` stays consistent without the
 * caller passing one.
 */
export function useSetMemberRole() {
  const qc = useQueryClient();
  return useMutation<void, Error, SetMemberRoleInput>({
    mutationFn: async ({ staffId, newRoleId, actorUserId }) => {
      await mockClient.updateStaff(
        staffId,
        { roleId: newRoleId },
        actorUserId ?? null,
      );
    },
    onSuccess: () => {
      // Staff list (the source of the Members tab rows + denormalized
      // roleName).
      qc.invalidateQueries({ queryKey: STAFF_KEY });
      // Per-role member counts on the Roles tab read off role-shaped
      // queries (the list re-derives counts client-side from staff, but
      // we invalidate the role list too so any role-detail page that
      // is currently open re-resolves its "members on this role" panel).
      qc.invalidateQueries({ queryKey: staffRoleKeys.all });
      // The user's `staffRoleId` (and the linked-user resolver chain)
      // changed — refresh user surfaces.
      qc.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

// ---------- useSetMemberOverride / useClearMemberOverride ---------------

export interface SetMemberOverrideInput {
  userId: string;
  permissionId: PermissionId;
  /** true → "allowed" override; false → "denied" override. */
  allow: boolean;
  /** Actor for the override row's `setByUserId`. Required by the
   *  underlying handler — caller passes the signed-in admin's id. */
  setByUserId: string;
}

/**
 * Slice 9.8 / Phase 5 — Per-permission override set wrapper for the
 * unified Member detail matrix. Closes the deferred Slice 5 Phase 7
 * editor by giving the new surface a hook with the role-vocabulary
 * name (`useSetMemberOverride`) instead of the data-shaped name
 * (`useSetUserPermissionOverride`).
 *
 * Invalidation: the underlying `setUserPermissionOverride` mutation
 * already invalidates `overrideKeys.byUser(userId)` AND
 * `userKeys.byId(userId)` (the effective-permissions resolver re-runs
 * via the user detail cache). We additionally invalidate
 * `overrideKeys.all` so the Members tab aggregate count chip
 * refreshes after a single-row edit too (the aggregate query lives
 * under that prefix per `useAllUserOverrides`).
 *
 * No optimistic update: the mock handlers are synchronous, the matrix
 * re-renders within one frame after invalidation. Plan §2.D Phase 5
 * acceptance allows for the simple invalidate-only path.
 */
export function useSetMemberOverride() {
  const qc = useQueryClient();
  return useMutation<void, Error, SetMemberOverrideInput>({
    mutationFn: async ({ userId, permissionId, allow, setByUserId }) => {
      await mockClient.setUserPermissionOverride({
        userId,
        permissionId,
        state: allow ? "allowed" : "denied",
        setByUserId,
      });
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: overrideKeys.byUser(vars.userId) });
      qc.invalidateQueries({ queryKey: overrideKeys.all });
      qc.invalidateQueries({ queryKey: userKeys.byId(vars.userId) });
    },
  });
}

export interface ClearMemberOverrideInput {
  userId: string;
  permissionId: PermissionId;
}

/**
 * Slice 9.8 / Phase 5 — Per-permission override clear wrapper. Used
 * when the admin flips a row back to "Inherit" — removes the override
 * row so the resolver falls through to the role-derived template
 * state.
 *
 * Invalidation matches `useSetMemberOverride` so the Members tab
 * aggregate count chip refreshes after a clear too.
 */
export function useClearMemberOverride() {
  const qc = useQueryClient();
  return useMutation<void, Error, ClearMemberOverrideInput>({
    mutationFn: async ({ userId, permissionId }) => {
      await mockClient.clearUserPermissionOverride({ userId, permissionId });
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: overrideKeys.byUser(vars.userId) });
      qc.invalidateQueries({ queryKey: overrideKeys.all });
      qc.invalidateQueries({ queryKey: userKeys.byId(vars.userId) });
    },
  });
}

// ---------- useClearAllMemberOverrides ----------------------------------

export interface ClearAllMemberOverridesInput {
  userId: string;
}

export interface ClearAllMemberOverridesResult {
  /** Number of overrides successfully cleared. */
  clearedCount: number;
  /** Number that were attempted (i.e. existed at the start). */
  totalCount: number;
}

/**
 * Slice 9.8 / Phase 4 — "Reset overrides" fan-out from the Members tab
 * row kebab. Looks up the user's current overrides via the mock
 * handler, fires one `clearUserPermissionOverride` per row in parallel
 * (matches the `ResetOverridesDialog` pattern from
 * `/staff/[id]/permissions` — one audit marker per clear), then
 * invalidates the override and user caches once at the end so a single
 * re-render reflects the reset.
 *
 * Atomicity (Plan §4): not transactional. If any individual clear
 * throws, we surface a partial result via the return value so the
 * caller's toast can read "Cleared 3 of 5 — please retry." Mock
 * handlers don't actually fail today; this is defensive shape.
 *
 * Why we fetch overrides inside the mutation rather than passing them
 * in as args (which would mirror `ResetOverridesDialog`): the Members
 * tab kebab triggers from a row that only knows the override COUNT,
 * not the individual rows. The full list lives behind a per-user query
 * that the row doesn't subscribe to. Fetching here keeps the call site
 * a one-liner (`clear.mutateAsync({ userId })`).
 */
export function useClearAllMemberOverrides() {
  const qc = useQueryClient();
  return useMutation<
    ClearAllMemberOverridesResult,
    Error,
    ClearAllMemberOverridesInput
  >({
    mutationFn: async ({ userId }) => {
      const overrides = await mockClient.listUserPermissionOverrides(userId);
      const totalCount = overrides.length;
      if (totalCount === 0) {
        return { clearedCount: 0, totalCount: 0 };
      }
      const results = await Promise.allSettled(
        overrides.map((ov) =>
          mockClient.clearUserPermissionOverride({
            userId,
            permissionId: ov.permissionId,
          }),
        ),
      );
      const clearedCount = results.filter(
        (r) => r.status === "fulfilled",
      ).length;
      if (clearedCount < totalCount) {
        // Surface a meaningful failure to the caller; the partial
        // count is still in the resolved value above for any caller
        // that wants to render "Cleared X of Y."
        const firstRejection = results.find(
          (r): r is PromiseRejectedResult => r.status === "rejected",
        );
        const reason = firstRejection?.reason;
        throw reason instanceof Error
          ? reason
          : new Error(
              `Cleared ${clearedCount} of ${totalCount} overrides. Please retry.`,
            );
      }
      return { clearedCount, totalCount };
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: overrideKeys.byUser(vars.userId) });
      // The aggregate `useAllUserOverrides` query lives under
      // overrideKeys.all, so this prefix-invalidate refreshes both the
      // per-user query AND the Members tab aggregate in one call.
      qc.invalidateQueries({ queryKey: overrideKeys.all });
      qc.invalidateQueries({ queryKey: userKeys.byId(vars.userId) });
    },
    // On error we still invalidate so the aggregate count reflects any
    // partial success.
    onError: (_err, vars) => {
      qc.invalidateQueries({ queryKey: overrideKeys.byUser(vars.userId) });
      qc.invalidateQueries({ queryKey: overrideKeys.all });
      qc.invalidateQueries({ queryKey: userKeys.byId(vars.userId) });
    },
  });
}
