// app/(app)/settings/roles-and-permissions/members/page.tsx
//
// Slice 9.8 / Phase 4 — Unified Members tab. Lists every staff member
// with their current role + a count of custom permission overrides.
// Inline Change-role and Reset-overrides flows live in row kebabs.
//
// Per Plan §1.6 / D6: NO page-level "+ Add member" CTA — adding a
// person is a Staff/HR concern. The empty state surfaces a link back
// to /staff so admins know where to go.
//
// Data composition:
//   - useStaff({ includeArchived: true }) — list rows.
//   - useStaffRoles({ includeArchived: true }) — role chip lookup +
//     filter pill options (active-only for the filter).
//   - useAllUserOverrides() — aggregate fan-out across users; we
//     bucket the result into a Map<userId, number> for O(1) per-row
//     override-count lookup.
//
// Filter + dialog state lives on this page so the list is fully
// stateless (a "view" prop-receiver). Dialogs resolve their target
// staff from the in-memory list by id, so the dialog always sees fresh
// data after a list re-fetch.
//
// Capability gate: parent /settings layout already runs the
// SettingsAccessGuard. The kebab manage actions additionally gate on
// `canManagePermissionTemplates`. Disabled state surfaces a tooltip
// rather than hiding the items so admins know WHY actions are off.

"use client";

import { useMemo, useState } from "react";
import { useStaff } from "@/lib/hooks/useStaff";
import { useStaffRoles } from "@/lib/hooks/useStaffRoles";
import { useAllUserOverrides } from "@/lib/hooks/usePermissionOverrides";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canManagePermissionTemplates } from "@/lib/roles";
import { MemberListView } from "../_components/MemberListView";
import { ChangeMemberRoleDialog } from "../_components/ChangeMemberRoleDialog";
import { ResetMemberOverridesDialog } from "../_components/ResetMemberOverridesDialog";

export default function MembersTabPage() {
  const { permissions, isLoading: permsLoading } = useEffectivePermissions();
  const staffQuery = useStaff({ includeArchived: true });
  const rolesQuery = useStaffRoles({ includeArchived: true });
  const overridesQuery = useAllUserOverrides();

  // Filter state.
  const [currentRoleFilter, setCurrentRoleFilter] = useState<string | null>(
    null,
  );
  const [showArchived, setShowArchived] = useState(false);

  // Dialog state — ids only so dialogs resolve from fresh list data.
  const [changeRoleForStaffId, setChangeRoleForStaffId] = useState<
    string | null
  >(null);
  const [resetOverridesForStaffId, setResetOverridesForStaffId] = useState<
    string | null
  >(null);

  // Stable refs to avoid identity churn through useMemo deps.
  const staff = useMemo(() => staffQuery.data ?? [], [staffQuery.data]);
  const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);
  const overrides = useMemo(
    () => overridesQuery.data ?? [],
    [overridesQuery.data],
  );

  // Bucket aggregate overrides into a userId → count map. One pass over
  // the flat list; constant-time per-row lookups downstream.
  const overridesByUserId = useMemo<Map<string, number>>(() => {
    const map = new Map<string, number>();
    for (const ov of overrides) {
      map.set(ov.userId, (map.get(ov.userId) ?? 0) + 1);
    }
    return map;
  }, [overrides]);

  // Resolve dialog targets from ids.
  const changeRoleStaff = changeRoleForStaffId
    ? staff.find((s) => s.id === changeRoleForStaffId)
    : undefined;
  const resetOverridesStaff = resetOverridesForStaffId
    ? staff.find((s) => s.id === resetOverridesForStaffId)
    : undefined;

  // Override count + role name resolution for the reset dialog copy.
  const resetOverrideCount =
    resetOverridesStaff && resetOverridesStaff.linkedUserId
      ? (overridesByUserId.get(resetOverridesStaff.linkedUserId) ?? 0)
      : 0;
  const resetRoleName = resetOverridesStaff
    ? (roles.find((r) => r.id === resetOverridesStaff.roleId)?.name ?? "their role")
    : "their role";

  const canManage = !!permissions && canManagePermissionTemplates(permissions);
  const isLoading =
    staffQuery.isPending ||
    rolesQuery.isPending ||
    overridesQuery.isPending ||
    permsLoading;

  return (
    <div className="space-y-6">
      <MemberListView
        staff={staff}
        roles={roles}
        overridesByUserId={overridesByUserId}
        isLoading={isLoading}
        currentRoleFilter={currentRoleFilter}
        onCurrentRoleFilterChange={setCurrentRoleFilter}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        canManage={canManage}
        onChangeRole={(s) => setChangeRoleForStaffId(s.id)}
        onResetOverrides={(s) => setResetOverridesForStaffId(s.id)}
      />

      {changeRoleStaff ? (
        <ChangeMemberRoleDialog
          key={`change-role-${changeRoleStaff.id}`}
          open={!!changeRoleStaff}
          onOpenChange={(next) => {
            if (!next) setChangeRoleForStaffId(null);
          }}
          staff={changeRoleStaff}
          roles={roles}
        />
      ) : null}

      {resetOverridesStaff && resetOverridesStaff.linkedUserId ? (
        <ResetMemberOverridesDialog
          key={`reset-${resetOverridesStaff.id}`}
          open={!!resetOverridesStaff}
          onOpenChange={(next) => {
            if (!next) setResetOverridesForStaffId(null);
          }}
          userId={resetOverridesStaff.linkedUserId}
          firstName={resetOverridesStaff.firstName.trim() || "this member"}
          roleName={resetRoleName}
          overrideCount={resetOverrideCount}
        />
      ) : null}
    </div>
  );
}
