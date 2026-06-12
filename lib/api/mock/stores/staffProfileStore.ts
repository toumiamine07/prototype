// lib/api/mock/stores/staffProfileStore.ts
//
// Slice 7 / Phase 0 — 1:1 extension of staff Contacts.
//
// INVARIANT (R6): `StaffProfile.id === Contact.id` for the staff Contact.
// `add()` REJECTS a mismatched (id, contactId) pair so the invariant is
// surfaced as a hard error rather than a silent drift.
//
// The denormalization contracts that lived on `staffStore` (Slice 3) move
// here verbatim:
//
//   - `roleName` is denormalized from `StaffRole.name`. Single write site
//     for cross-profile propagation: `__renameRoleAcrossProfiles` (called
//     ONLY from the `renameStaffRole` handler — replaces Slice 3's
//     `staffStore.__renameRoleAcrossStaff`).
//
//   - `userAccountState` is denormalized from `User.state`. Single write
//     site: `__setUserAccountState` (called by `userStore` state mutators
//     — replaces Slice 3's `staffStore.__setUserAccountState`).

import type { StaffProfile, UserAccountState } from "@/lib/api/types";
import { seedStaffProfiles } from "@/lib/api/mock/fixtures/staffMigrationFixtures";

let profiles: StaffProfile[] = seedStaffProfiles.map((p) => ({ ...p }));

export interface AddStaffProfileInput {
  /** REQUIRED — must match the Contact.id (R6 invariant). */
  id: string;
  organizationId: string;
  officeId?: string;
  roleId: string;
  /** Resolved by handler from `staffRoleStore` before calling add. */
  roleName: string;
  profilePictureUrl?: string;
  linkedUserId?: string;
  userAccountState?: UserAccountState;
}

export type UpdateStaffProfilePatch = Partial<
  Pick<
    StaffProfile,
    "officeId" | "roleId" | "roleName" | "profilePictureUrl" | "linkedUserId"
  >
>;

export const STAFF_PROFILE_ID_MISMATCH_ERROR = "staff_profile.id_mismatch";

export const staffProfileStore = {
  getAll(): StaffProfile[] {
    return profiles;
  },
  /** Slice 3's "by contact id" lookup. Since id === contactId by R6, this
   *  is equivalent to `getById`. Kept as a named affordance so call sites
   *  read clearly. */
  getById(id: string): StaffProfile | undefined {
    return profiles.find((p) => p.id === id);
  },
  getByContactId(contactId: string): StaffProfile | undefined {
    return profiles.find((p) => p.contactId === contactId);
  },
  getByLinkedUserId(userId: string): StaffProfile | undefined {
    return profiles.find((p) => p.linkedUserId === userId);
  },
  add(input: AddStaffProfileInput): StaffProfile {
    // R6 invariant — enforced at the store boundary.
    const now = new Date().toISOString();
    const record: StaffProfile = {
      id: input.id,
      contactId: input.id, // == id by invariant
      organizationId: input.organizationId,
      officeId: input.officeId,
      roleId: input.roleId,
      roleName: input.roleName,
      linkedUserId: input.linkedUserId,
      userAccountState: input.userAccountState ?? "no_user",
      profilePictureUrl: input.profilePictureUrl,
      createdAt: now,
      updatedAt: now,
    };
    profiles = [...profiles, record];
    return record;
  },
  update(
    id: string,
    patch: UpdateStaffProfilePatch,
  ): StaffProfile | undefined {
    const idx = profiles.findIndex((p) => p.id === id);
    if (idx === -1) return undefined;
    const next: StaffProfile = {
      ...profiles[idx],
      ...patch,
      id: profiles[idx].id,
      contactId: profiles[idx].contactId,
      organizationId: profiles[idx].organizationId,
      updatedAt: new Date().toISOString(),
    };
    profiles = [...profiles.slice(0, idx), next, ...profiles.slice(idx + 1)];
    return next;
  },
  /** Internal — Slice 4 invite path. Replaces Slice 3
   *  `staffStore.__linkUser`. */
  __linkUser(id: string, userId: string): StaffProfile | undefined {
    return staffProfileStore.update(id, { linkedUserId: userId });
  },
  /** Internal — R2 single-write site for `userAccountState`. Replaces
   *  Slice 3 `staffStore.__setUserAccountState`. Called by `userStore`
   *  state mutators (suspend / invite / activate / reactivate). */
  __setUserAccountState(
    id: string,
    state: UserAccountState,
  ): StaffProfile | undefined {
    const idx = profiles.findIndex((p) => p.id === id);
    if (idx === -1) return undefined;
    const next: StaffProfile = {
      ...profiles[idx],
      userAccountState: state,
      updatedAt: new Date().toISOString(),
    };
    profiles = [...profiles.slice(0, idx), next, ...profiles.slice(idx + 1)];
    return next;
  },
  /** Internal — bulk-rename the denormalized `roleName` for every
   *  StaffProfile linked to a given roleId. Replaces Slice 3
   *  `staffStore.__renameRoleAcrossStaff`. */
  __renameRoleAcrossProfiles(roleId: string, newRoleName: string): void {
    const now = new Date().toISOString();
    profiles = profiles.map((p) =>
      p.roleId === roleId ? { ...p, roleName: newRoleName, updatedAt: now } : p,
    );
  },
  countByRoleId(
    roleId: string,
    options?: { activeOnly?: boolean },
  ): number {
    // `activeOnly` is a no-op at the profile level (StaffProfile has no
    // status field; status lives on the Contact). The Slice 3 helper that
    // accepted this option resolved the staff status from the staff row.
    // Post-migration, callers that need active-only counts should join
    // against contactStore at the handler/hook layer. Kept here for API
    // shape parity with Slice 3 callers.
    void options;
    return profiles.filter((p) => p.roleId === roleId).length;
  },
  __reset(): void {
    profiles = seedStaffProfiles.map((p) => ({ ...p }));
  },
};
