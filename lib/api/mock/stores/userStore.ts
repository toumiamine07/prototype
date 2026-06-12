// lib/api/mock/stores/userStore.ts
//
// Module-scope user store. Per DEV-SOP-001 §Step 5 (Lite subset):
// in-memory array, no persistence, no module re-load survival.
// State lives for the lifetime of the SPA session only.
//
// R2 SINGLE-WRITE CONTRACT (Slice 3 doctrine, extended in Slice 4,
// migrated to staffProfileStore in Slice 7):
//   Every state-mutating helper MUST denormalize the linked staff's
//   `userAccountState` via `staffProfileStore.__setUserAccountState`. The
//   helpers below (`suspend`, `invite`, `activate`, `reactivate`) are
//   the single grep-able write sites for User.state transitions.
//
//   Slice 7 migration note: pre-Slice-7, the denormalization target was
//   `staffStore.__setUserAccountState`. Slice 7 retired `staffStore` and
//   moved the per-staff denormalized state onto `StaffProfile`, so the
//   single write site is now `staffProfileStore.__setUserAccountState`.
//   No behavioral change — the same contract; new implementation.

import type { User, UserState } from "@/lib/api/types";
import { seedUsers } from "@/lib/api/mock/fixtures/userFixtures";
import { staffProfileStore } from "@/lib/api/mock/stores/staffProfileStore";
import type { UserAccountState } from "@/lib/api/types";

let users: User[] = [...seedUsers];

/**
 * Find the staff profile linked to a user id (if any). Used by every
 * state-mutating helper to enforce the R2 single-write contract.
 */
function findLinkedStaffId(userId: string): string | undefined {
  return staffProfileStore.getByLinkedUserId(userId)?.id;
}

/**
 * Mirror a User.state transition onto the linked StaffProfile's
 * `userAccountState`. No-op if the user has no linked staff record.
 */
function syncLinkedStaffAccountState(
  userId: string,
  staffState: UserAccountState,
): void {
  const staffId = findLinkedStaffId(userId);
  if (staffId) {
    staffProfileStore.__setUserAccountState(staffId, staffState);
  }
}

export const userStore = {
  list(): User[] {
    return users;
  },
  getById(id: string): User | undefined {
    return users.find((u) => u.id === id);
  },
  getByEmail(email: string): User | undefined {
    return users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  },
  update(id: string, patch: Partial<User>): User | undefined {
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return undefined;
    const next: User = {
      ...users[idx],
      ...patch,
      id: users[idx].id,
      updatedAt: new Date().toISOString(),
    };
    users = [...users.slice(0, idx), next, ...users.slice(idx + 1)];
    return next;
  },
  transitionState(id: string, state: UserState): User | undefined {
    return userStore.update(id, { state });
  },
  /**
   * Slice 3 — `active → suspended`.
   *
   * R7 FIX (Slice 4 Phase 0): now denormalizes `staff.userAccountState`
   * to `'suspended'` for the linked staff. Previously only
   * `archiveStaffWithUserSuspension` handled the denormalization; a
   * standalone call (the Slice 4 "Suspend access" CTA, wired Phase 7)
   * would have drifted the R2 contract. The redundant external call
   * inside `archiveStaffWithUserSuspension` is now idempotent (same
   * value) — left in place for clarity-at-call-site.
   */
  suspend(id: string): User | undefined {
    const updated = userStore.update(id, { state: "suspended" });
    if (updated) {
      syncLinkedStaffAccountState(id, "suspended");
    }
    return updated;
  },
  /**
   * Slice 4 — `seeded | no_user → invited`. Used by the M1 Send handler.
   * Mirrors `userStore.suspend()` shape. R2: denormalizes the linked
   * staff's `userAccountState` to `'invited'`.
   */
  invite(id: string): User | undefined {
    const updated = userStore.update(id, { state: "invited" });
    if (updated) {
      syncLinkedStaffAccountState(id, "invited");
    }
    return updated;
  },
  /**
   * Slice 4 — `invited → activated`. Used by the S3 Save handler
   * (`completeUserProfile`). R2: denormalizes the linked staff's
   * `userAccountState` to `'active'`.
   */
  activate(id: string): User | undefined {
    const updated = userStore.update(id, { state: "activated" });
    if (updated) {
      syncLinkedStaffAccountState(id, "active");
    }
    return updated;
  },
  /**
   * Slice 4 — `suspended → activated`. Used by the Reactivate handler.
   * R2: denormalizes the linked staff's `userAccountState` to `'active'`.
   *
   * NOTE per Slice 4 AC-19: does NOT auto-restore an archived staff
   * contact. If the linked staff was archived, `staff.status` remains
   * `'archived'` — only the `userAccountState` field flips.
   */
  reactivate(id: string): User | undefined {
    const updated = userStore.update(id, { state: "activated" });
    if (updated) {
      syncLinkedStaffAccountState(id, "active");
    }
    return updated;
  },
  /**
   * Slice 4 — create a fresh User record at invitation time, for
   * staff that had no linked user before. Used by the M1 Send handler
   * when `staff.linkedUserId === null`.
   */
  add(input: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: User["role"];
    state: UserState;
    isInternalMyte?: boolean;
    // Slice 5 / Phase 8 — invite-time write of the picked template.
    // Set so the new User's effective permissions resolve from the
    // chosen template the moment the record exists (preview + post-
    // activation render).
    permissionTemplateId?: string | null;
  }): User {
    const now = new Date().toISOString();
    const record: User = {
      id: input.id,
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      role: input.role,
      state: input.state,
      isInternalMyte: input.isInternalMyte ?? false,
      permissionTemplateId: input.permissionTemplateId ?? null,
      createdAt: now,
      updatedAt: now,
    };
    users = [...users, record];
    return record;
  },
  /**
   * Slice 5 Phase 0 — set the user's permission template (M5 Change
   * template flow + invite-time write). Thin wrapper around `update`.
   * Per PRD §5.7 locked decision: this does NOT clear any direct
   * overrides on the user; overrides are preserved on template switch.
   */
  setPermissionTemplate(
    userId: string,
    templateId: string | null,
  ): User | undefined {
    return userStore.update(userId, { permissionTemplateId: templateId });
  },
  /** Test helper — resets to seeded fixtures. Not used in production code paths. */
  __reset(): void {
    users = [...seedUsers];
  },
};
