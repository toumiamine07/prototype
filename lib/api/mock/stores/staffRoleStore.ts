// lib/api/mock/stores/staffRoleStore.ts
//
// Staff-role registry — the second instance of the configurable system
// registry pattern from PRD v0.1 §3.1 (after Slice 2's `officeTypeStore`).
// Seeded with 13 active records + 1 archived demo at boot — see
// `staffRoleFixtures.ts`.
//
// Doctrine reminders (mirrors `officeTypeStore`):
//   - Archive-only. No hard delete. `setStatus(id, 'archived' | 'active')`.
//   - Rename-reflects-everywhere. The handler `renameStaffRole` is the
//     one place that propagates the new name into every linked staff's
//     denormalized `StaffContact.roleName` (R3). This store only mutates
//     the `StaffRole` record itself; cross-store propagation lives in
//     the handler (which calls `staffStore.__renameRoleAcrossStaff`).
//   - `isSeeded` is provenance only — seeded roles may be renamed and
//     archived freely.
//   - Staff-using-this-role counts live in the staff hook layer (Slice 2
//     Phase 5 active-only pattern). This store does NOT expose
//     `countStaffUsingRole`; that's a store-boundary call.

import type { StaffRole } from "@/lib/api/types";
import { seedStaffRoles } from "@/lib/api/mock/fixtures/staffRoleFixtures";

let roles: StaffRole[] = seedStaffRoles.map((r) => ({ ...r }));

let nextUserAddedSeq = 1;

function makeUserAddedId(): string {
  // User-added ids look like `staff-role-u-001` so they're visibly
  // distinct from the seeded slug ids when debugging.
  const id = `staff-role-u-${String(nextUserAddedSeq).padStart(3, "0")}`;
  nextUserAddedSeq += 1;
  return id;
}

export interface AddStaffRoleInput {
  name: string;
}

export interface UpdateStaffRolePatch {
  name?: string;
}

export const staffRoleStore = {
  getAll(): StaffRole[] {
    return roles;
  },
  getById(id: string): StaffRole | undefined {
    return roles.find((r) => r.id === id);
  },
  getByName(name: string): StaffRole | undefined {
    // Case-insensitive lookup — duplicate-name validation lives at the
    // handler/UI; this is just a finder.
    const needle = name.trim().toLowerCase();
    return roles.find((r) => r.name.toLowerCase() === needle);
  },
  add(input: AddStaffRoleInput): StaffRole {
    const now = new Date().toISOString();
    const role: StaffRole = {
      id: makeUserAddedId(),
      name: input.name.trim(),
      status: "active",
      isSeeded: false,
      createdAt: now,
    };
    roles = [...roles, role];
    return role;
  },
  update(id: string, patch: UpdateStaffRolePatch): StaffRole | undefined {
    const idx = roles.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const next: StaffRole = {
      ...roles[idx],
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
    };
    roles = [...roles.slice(0, idx), next, ...roles.slice(idx + 1)];
    return next;
  },
  setStatus(
    id: string,
    status: "active" | "archived",
  ): StaffRole | undefined {
    const idx = roles.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const next: StaffRole = { ...roles[idx], status };
    roles = [...roles.slice(0, idx), next, ...roles.slice(idx + 1)];
    return next;
  },
  /** Helper for the last-active-role guard (handler-side R4 backstop). */
  countActive(): number {
    return roles.filter((r) => r.status === "active").length;
  },
  __reset(): void {
    roles = seedStaffRoles.map((r) => ({ ...r }));
    nextUserAddedSeq = 1;
  },
};
