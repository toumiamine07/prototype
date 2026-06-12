// lib/api/mock/stores/permissionTemplateStore.ts
//
// Slice 5 / Phase 0 — Permission template registry store.
//
// Mirrors the shape of `officeTypeStore` + `staffRoleStore`: module-scope
// array, seeded from `permissionTemplateFixtures`, deterministic id
// generation for user-added rows, `__reset()` for the /debug round trip.
//
// Cross-store reads:
//   - `countUsersOnTemplate(templateId)` reads `userStore` to count
//     active users currently bound to the template. Used by the S1 list
//     row chip + by the M3 "in use" archive confirm copy. Read-only —
//     no write side-effect.
//
// Single-write discipline:
//   - All mutations bump `updatedAt`.
//   - `setPermissionState(id, permId, state)` flips state WITHOUT
//     changing the lock flag. `setPermissionLock(id, permId, locked)`
//     flips lock WITHOUT changing state. The S2 Save handler uses these
//     as building blocks AND emits one consolidated `permission_template.updated`
//     marker per Save with the changed-permission-ids array (PRD §6.9 +
//     §11 Q11).
//   - `setDefaultRole(id, roleId | null)`: conflict-clearing (if another
//     template currently has `defaultForRoleId === roleId`, silently
//     clears it) lives in the handler layer, not the store, so the store
//     mutation stays a single-record write.

import type {
  PermissionTemplate,
  PermissionState,
} from "@/lib/api/types";
import {
  PERMISSION_CATALOG,
  type PermissionId,
} from "@/lib/api/permissions";
import { seedPermissionTemplates } from "@/lib/api/mock/fixtures/permissionTemplateFixtures";
import { userStore } from "@/lib/api/mock/stores/userStore";

// Deep-clone the seeded templates so callers can't accidentally mutate
// the shared fixture array via store mutations.
function cloneTemplate(t: PermissionTemplate): PermissionTemplate {
  return {
    ...t,
    permissions: { ...t.permissions },
  };
}

let templates: PermissionTemplate[] = seedPermissionTemplates.map(cloneTemplate);

let nextUserAddedSeq = 1;

function makeUserAddedId(): string {
  const id = `tmpl-u-${String(nextUserAddedSeq).padStart(3, "0")}`;
  nextUserAddedSeq += 1;
  return id;
}

const ORG_ID = "org-001";

/** Default `PermissionState` for a permission with no explicit setting. */
function deniedDefault(): PermissionState {
  return { state: "denied", locked: false };
}

/**
 * Produce a fresh `Record<PermissionId, PermissionState>` populated with
 * `{ state: 'denied', locked: false }` for every catalog permission.
 * Used as the M1 "Start from scratch" seed.
 */
function emptyPermissionMap(): Record<PermissionId, PermissionState> {
  const map = {} as Record<PermissionId, PermissionState>;
  for (const def of PERMISSION_CATALOG) {
    map[def.id] = deniedDefault();
  }
  return map;
}

/**
 * Deep-clone a permissions map. Used by `createPermissionTemplate` when
 * copying from an existing template.
 */
function clonePermissionMap(
  source: Record<PermissionId, PermissionState>,
): Record<PermissionId, PermissionState> {
  const map = emptyPermissionMap();
  for (const def of PERMISSION_CATALOG) {
    const row = source[def.id];
    if (row) {
      map[def.id] = { state: row.state, locked: row.locked };
    }
  }
  return map;
}

export interface AddTemplateInput {
  name: string;
  /** When set, deep-clones the source template's permissions. */
  copyFromTemplateId?: string;
}

export const permissionTemplateStore = {
  /**
   * List templates. Defaults to ALL (active + archived) for parity with
   * the Slice 2 / Slice 3 store list signatures.
   */
  getAll(options?: { includeArchived?: boolean }): PermissionTemplate[] {
    const includeArchived = options?.includeArchived ?? true;
    if (includeArchived) return templates;
    return templates.filter((t) => t.status === "active");
  },
  getById(id: string): PermissionTemplate | undefined {
    return templates.find((t) => t.id === id);
  },
  getByName(name: string): PermissionTemplate | undefined {
    const needle = name.trim().toLowerCase();
    return templates.find((t) => t.name.toLowerCase() === needle);
  },
  /**
   * First active template (if any) whose `defaultForRoleId` matches the
   * given role id. Used by the invite-time auto-suggest (Phase 8) and
   * by M4 conflict detection.
   */
  getByDefaultRoleId(roleId: string): PermissionTemplate | undefined {
    return templates.find(
      (t) => t.status === "active" && t.defaultForRoleId === roleId,
    );
  },
  /** Count of active templates. Backs the last-active guard. */
  countActive(): number {
    return templates.filter((t) => t.status === "active").length;
  },
  /**
   * Count users currently bound to this template (active users only).
   * Cross-store read into `userStore.list()`. Read-only; no mutation
   * happens on the user side here.
   */
  countUsersOnTemplate(templateId: string): number {
    return userStore
      .list()
      .filter(
        (u) =>
          u.permissionTemplateId === templateId &&
          // Exclude archived users from the chip count — they don't
          // exercise the template's permissions in any signed-in path.
          u.state !== "archived",
      ).length;
  },
  add(input: AddTemplateInput): PermissionTemplate {
    const now = new Date().toISOString();
    let permissions: Record<PermissionId, PermissionState>;
    if (input.copyFromTemplateId) {
      const source = templates.find((t) => t.id === input.copyFromTemplateId);
      permissions = source
        ? clonePermissionMap(source.permissions)
        : emptyPermissionMap();
    } else {
      permissions = emptyPermissionMap();
    }
    const record: PermissionTemplate = {
      id: makeUserAddedId(),
      organizationId: ORG_ID,
      name: input.name.trim(),
      status: "active",
      isSeeded: false,
      defaultForRoleId: null,
      permissions,
      createdAt: now,
      updatedAt: now,
    };
    templates = [...templates, record];
    return record;
  },
  update(
    id: string,
    patch: Partial<Pick<PermissionTemplate, "name" | "defaultForRoleId">>,
  ): PermissionTemplate | undefined {
    const idx = templates.findIndex((t) => t.id === id);
    if (idx === -1) return undefined;
    const next: PermissionTemplate = {
      ...templates[idx],
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.defaultForRoleId !== undefined
        ? { defaultForRoleId: patch.defaultForRoleId }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    templates = [...templates.slice(0, idx), next, ...templates.slice(idx + 1)];
    return next;
  },
  setStatus(
    id: string,
    status: "active" | "archived",
  ): PermissionTemplate | undefined {
    const idx = templates.findIndex((t) => t.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const next: PermissionTemplate = {
      ...templates[idx],
      status,
      ...(status === "archived"
        ? { archivedAt: now }
        : { archivedAt: undefined, archivedByUserId: undefined }),
      updatedAt: now,
    };
    templates = [...templates.slice(0, idx), next, ...templates.slice(idx + 1)];
    return next;
  },
  /**
   * Flip a single permission's allow/deny state WITHOUT touching the
   * lock flag. Used by the S2 Save handler's diff loop.
   */
  setPermissionState(
    id: string,
    permissionId: PermissionId,
    state: "allowed" | "denied",
  ): PermissionTemplate | undefined {
    const idx = templates.findIndex((t) => t.id === id);
    if (idx === -1) return undefined;
    const current = templates[idx];
    const row = current.permissions[permissionId] ?? deniedDefault();
    const nextRow: PermissionState = { state, locked: row.locked };
    const next: PermissionTemplate = {
      ...current,
      permissions: { ...current.permissions, [permissionId]: nextRow },
      updatedAt: new Date().toISOString(),
    };
    templates = [...templates.slice(0, idx), next, ...templates.slice(idx + 1)];
    return next;
  },
  /**
   * Flip a single permission's lock flag WITHOUT touching the
   * allow/deny state.
   */
  setPermissionLock(
    id: string,
    permissionId: PermissionId,
    locked: boolean,
  ): PermissionTemplate | undefined {
    const idx = templates.findIndex((t) => t.id === id);
    if (idx === -1) return undefined;
    const current = templates[idx];
    const row = current.permissions[permissionId] ?? deniedDefault();
    const nextRow: PermissionState = { state: row.state, locked };
    const next: PermissionTemplate = {
      ...current,
      permissions: { ...current.permissions, [permissionId]: nextRow },
      updatedAt: new Date().toISOString(),
    };
    templates = [...templates.slice(0, idx), next, ...templates.slice(idx + 1)];
    return next;
  },
  /**
   * Set (or clear) `defaultForRoleId` on a template. Caller handles
   * conflict clearing — if another template currently has this same
   * role default, the caller silently clears it via a second call.
   */
  setDefaultRole(
    id: string,
    roleId: string | null,
  ): PermissionTemplate | undefined {
    return permissionTemplateStore.update(id, { defaultForRoleId: roleId });
  },
  /**
   * Documentation-only no-op parallel to `staffStore.__renameRoleAcrossStaff`.
   * Template name is NOT denormalized onto User records — the
   * "On template: …" subtitle resolves fresh on every render (PRD §6.10).
   * Kept here for parity with Slice 2 / Slice 3 doctrine so a future
   * reader looking for the propagation point finds the explicit no-op.
   */
  __renameTemplateAcrossUsers(id: string, newName: string): void {
    // intentional no-op — see PRD §6.10
    void id;
    void newName;
  },
  __reset(): void {
    templates = seedPermissionTemplates.map(cloneTemplate);
    nextUserAddedSeq = 1;
  },
};
