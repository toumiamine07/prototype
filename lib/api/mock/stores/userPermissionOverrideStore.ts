// lib/api/mock/stores/userPermissionOverrideStore.ts
//
// Slice 5 / Phase 0 — Per-user permission override store.
//
// Compound key: `(userId, permissionId)` is logically unique. `set(...)`
// is an upsert on that pair. `clear(...)` is a delete-row (overrides
// are a transient delta, not business data — the audit-marker stream
// preserves history).
//
// No cross-store sync needed: overrides do not denormalize anywhere.
// The resolver reads them fresh.

import type { UserPermissionOverride } from "@/lib/api/types";
import type { PermissionId } from "@/lib/api/permissions";
import { seedUserPermissionOverrides } from "@/lib/api/mock/fixtures/userPermissionOverrideFixtures";

let overrides: UserPermissionOverride[] = seedUserPermissionOverrides.map(
  (o) => ({ ...o }),
);

let nextOverrideSeq = overrides.length + 1;

function makeOverrideId(userId: string, permissionId: string): string {
  // Stable-ish id format `override-{seq}-{userId-short}-{permId-short}`
  // for grep-ability in /debug dumps.
  const id = `override-${String(nextOverrideSeq).padStart(3, "0")}-${userId}-${permissionId}`;
  nextOverrideSeq += 1;
  return id;
}

export interface SetOverrideInput {
  userId: string;
  permissionId: PermissionId;
  state: "allowed" | "denied";
  setByUserId: string;
}

export const userPermissionOverrideStore = {
  getAll(): UserPermissionOverride[] {
    return overrides;
  },
  listByUserId(userId: string): UserPermissionOverride[] {
    return overrides.filter((o) => o.userId === userId);
  },
  getOne(
    userId: string,
    permissionId: PermissionId,
  ): UserPermissionOverride | undefined {
    return overrides.find(
      (o) => o.userId === userId && o.permissionId === permissionId,
    );
  },
  /**
   * Upsert by compound key `(userId, permissionId)`. If a row exists,
   * its `state` + `setByUserId` + `setAt` are replaced. Otherwise a new
   * row is inserted.
   */
  set(input: SetOverrideInput): UserPermissionOverride {
    const now = new Date().toISOString();
    const existingIdx = overrides.findIndex(
      (o) => o.userId === input.userId && o.permissionId === input.permissionId,
    );
    if (existingIdx !== -1) {
      const next: UserPermissionOverride = {
        ...overrides[existingIdx],
        state: input.state,
        setByUserId: input.setByUserId,
        setAt: now,
      };
      overrides = [
        ...overrides.slice(0, existingIdx),
        next,
        ...overrides.slice(existingIdx + 1),
      ];
      return next;
    }
    const record: UserPermissionOverride = {
      id: makeOverrideId(input.userId, input.permissionId),
      userId: input.userId,
      permissionId: input.permissionId,
      state: input.state,
      setByUserId: input.setByUserId,
      setAt: now,
    };
    overrides = [...overrides, record];
    return record;
  },
  /**
   * Delete the override row for `(userId, permissionId)`. Returns true
   * if a row was deleted, false if nothing matched.
   */
  clear(userId: string, permissionId: PermissionId): boolean {
    const before = overrides.length;
    overrides = overrides.filter(
      (o) => !(o.userId === userId && o.permissionId === permissionId),
    );
    return overrides.length < before;
  },
  /**
   * Drop every override for a user. Used by future flows that need to
   * "reset to template defaults" — Phase 0 does NOT call this from
   * `setUserPermissionTemplate` (overrides are preserved on template
   * switch per PRD §5.7).
   */
  clearAllForUser(userId: string): number {
    const before = overrides.length;
    overrides = overrides.filter((o) => o.userId !== userId);
    return before - overrides.length;
  },
  __reset(): void {
    overrides = seedUserPermissionOverrides.map((o) => ({ ...o }));
    nextOverrideSeq = overrides.length + 1;
  },
};
