// app/(app)/settings/roles-and-permissions/members/[userId]/page.tsx
//
// Slice 9.8 / Phase 5 — Unified Member detail page. Closes the
// deferred Slice 5 Phase 7 override editor by giving the unified
// surface a fully functional per-user matrix with Allow / Deny /
// Inherit per row plus the Phase 4 Change-role + Reset-all-overrides
// affordances.
//
// Data composition:
//   - useUsers() → resolve User by id (404 if not found).
//   - useStaff({ includeArchived: true }) → find linked staff for
//     avatar / display name fallback.
//   - useStaffRoles({ includeArchived: true }) → find the user's
//     current role for the header chip + change-role dialog input.
//   - useTemplates({ includeArchived: true }) → find the role's
//     default template; matrix needs it for lock + "matches template"
//     classification.
//   - useUserPermissionOverrides(userId) → drive the row state.
//   - useEffectivePermissionsForUser(userId) → drive the badge state.
//
// Capability gating (per Plan §2.D + Slice 5 Phase 7 contract):
//   - Page is reachable from /settings/roles-and-permissions/members
//     which already lives under the SettingsAccessGuard. The matrix
//     edit gate uses `canEditUserPermissionsForUser(viewerPerms,
//     viewer, target)` — same predicate used by /staff/[id]/permissions.
//   - Self-view: editing collapses to read-only with a notice on the
//     header (matches the existing self-view contract).
//   - Edge — user has no role assigned: error panel.
//   - Edge — role has no linked active template (orphan): error panel.
//   - Edge — staff record missing: still render (overrides live on
//     User; the staff record only contributes avatar / display name).
//
// Layout: the parent layout hides chrome for detail routes so the
// page owns its full vertical space. We use the Plan-specified
// `mx-auto max-w-5xl px-6 py-8 space-y-6` container.

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useSession } from "@/components/app/session/SessionProvider";
import {
  useEffectivePermissions,
  useEffectivePermissionsForUser,
} from "@/lib/hooks/usePermissions";
import { useStaff } from "@/lib/hooks/useStaff";
import { useStaffRoles } from "@/lib/hooks/useStaffRoles";
import { useTemplates } from "@/lib/hooks/useTemplates";
import { useUsers } from "@/lib/hooks/useUsers";
import { useUserPermissionOverrides } from "@/lib/hooks/usePermissionOverrides";
import { canEditUserPermissionsForUser } from "@/lib/roles";
import { MemberDetailHeader } from "../../_components/MemberDetailHeader";
import { MemberPermissionMatrix } from "../../_components/MemberPermissionMatrix";
import { ChangeMemberRoleDialog } from "../../_components/ChangeMemberRoleDialog";
import { ResetMemberOverridesDialog } from "../../_components/ResetMemberOverridesDialog";

export default function MemberDetailPage() {
  const params = useParams<{ userId: string }>();
  const userId = params?.userId;

  const { currentUser } = useSession();
  const { permissions: viewerPerms, isLoading: viewerPermsLoading } =
    useEffectivePermissions();

  const usersQuery = useUsers();
  const staffQuery = useStaff({ includeArchived: true });
  const rolesQuery = useStaffRoles({ includeArchived: true });
  const templatesQuery = useTemplates({ includeArchived: true });
  const overridesQuery = useUserPermissionOverrides(userId);
  const {
    permissions: targetEffective,
    isLoading: targetPermsLoading,
  } = useEffectivePermissionsForUser(userId);

  const users = useMemo(() => usersQuery.data ?? [], [usersQuery.data]);
  const staff = useMemo(() => staffQuery.data ?? [], [staffQuery.data]);
  const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);
  const templates = useMemo(
    () => templatesQuery.data ?? [],
    [templatesQuery.data],
  );
  const overrides = useMemo(
    () => overridesQuery.data ?? [],
    [overridesQuery.data],
  );

  // Dialog state.
  const [changeRoleOpen, setChangeRoleOpen] = useState(false);
  const [resetOverridesOpen, setResetOverridesOpen] = useState(false);

  // ---- Loading short-circuits ------------------------------------------
  const isLoading =
    usersQuery.isPending ||
    staffQuery.isPending ||
    rolesQuery.isPending ||
    templatesQuery.isPending ||
    overridesQuery.isPending ||
    targetPermsLoading ||
    viewerPermsLoading;

  if (isLoading || !targetEffective) {
    return <PageSkeleton />;
  }

  // ---- Resolve the target user. 404 on miss. ---------------------------
  const targetUser = userId ? users.find((u) => u.id === userId) : undefined;
  if (!targetUser) {
    notFound();
    return null;
  }

  // ---- Resolve linked staff + role + template --------------------------
  const linkedStaff = staff.find((s) => s.linkedUserId === targetUser.id);

  const displayFirstName =
    linkedStaff?.firstName?.trim() || targetUser.firstName || "";
  const displayLastName =
    linkedStaff?.lastName?.trim() || targetUser.lastName || "";

  // The user's current role comes from the linked staff record's
  // roleId. A user with no linked staff record has no assigned role
  // in the unified vocabulary — surface the no-role guard.
  const currentRole =
    linkedStaff && linkedStaff.roleId
      ? (roles.find((r) => r.id === linkedStaff.roleId) ?? null)
      : null;

  // Role's default active template — drives the matrix lock flags +
  // "matches template" classification.
  const linkedTemplate = currentRole
    ? templates.find(
        (t) =>
          t.defaultForRoleId === currentRole.id && t.status !== "archived",
      )
    : undefined;

  // ---- Gating ----------------------------------------------------------
  const isSelfView = !!currentUser && currentUser.id === targetUser.id;
  const canEdit =
    canEditUserPermissionsForUser(viewerPerms, currentUser, targetUser) &&
    !isSelfView;

  // ---- Edge: no role assigned ------------------------------------------
  if (!currentRole) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-8 space-y-6">
        <MemberDetailHeader
          user={targetUser}
          displayFirstName={displayFirstName}
          displayLastName={displayLastName}
          profilePictureUrl={
            linkedStaff?.profilePictureUrl ?? targetUser.profilePictureUrl
          }
          currentRole={null}
          overrideCount={overrides.length}
          canManage={false}
          isSelfView={isSelfView}
          onChangeRole={() => setChangeRoleOpen(true)}
          onResetOverrides={() => setResetOverridesOpen(true)}
        />
        <ErrorPanel
          title="This user has no role assigned"
          body="Assign a role to this user from the Staff directory before editing their permissions."
          ctaHref="/staff"
          ctaLabel="Go to Staff"
        />
      </main>
    );
  }

  // ---- Edge: role has no linked active template (orphan) ---------------
  if (!linkedTemplate) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-8 space-y-6">
        <MemberDetailHeader
          user={targetUser}
          displayFirstName={displayFirstName}
          displayLastName={displayLastName}
          profilePictureUrl={
            linkedStaff?.profilePictureUrl ?? targetUser.profilePictureUrl
          }
          currentRole={currentRole}
          overrideCount={overrides.length}
          canManage={false}
          isSelfView={isSelfView}
          onChangeRole={() => setChangeRoleOpen(true)}
          onResetOverrides={() => setResetOverridesOpen(true)}
        />
        <ErrorPanel
          title="This role has no linked permission template"
          body="Restore or assign a default template for this role before editing permissions."
          ctaHref={`/settings/roles-and-permissions/roles/${currentRole.id}`}
          ctaLabel="Open role"
        />
      </main>
    );
  }

  // ---- Happy path ------------------------------------------------------
  return (
    <main className="mx-auto max-w-5xl px-6 py-8 space-y-6">
      <MemberDetailHeader
        user={targetUser}
        displayFirstName={displayFirstName}
        displayLastName={displayLastName}
        profilePictureUrl={
          linkedStaff?.profilePictureUrl ?? targetUser.profilePictureUrl
        }
        currentRole={currentRole}
        overrideCount={overrides.length}
        canManage={canEdit}
        isSelfView={isSelfView}
        onChangeRole={() => setChangeRoleOpen(true)}
        onResetOverrides={() => setResetOverridesOpen(true)}
      />

      <MemberPermissionMatrix
        userId={targetUser.id}
        effective={targetEffective}
        template={linkedTemplate}
        overrides={overrides}
        roleName={currentRole.name}
        viewerUserId={currentUser?.id ?? targetUser.id}
        canEdit={canEdit}
      />

      {/* Change role dialog — reused from Phase 4. Mounted on demand
          so a fresh form hydrates per open. */}
      {changeRoleOpen && linkedStaff ? (
        <ChangeMemberRoleDialog
          key={`change-role-${linkedStaff.id}`}
          open={changeRoleOpen}
          onOpenChange={setChangeRoleOpen}
          staff={linkedStaff}
          roles={roles}
          actorUserId={currentUser?.id ?? null}
        />
      ) : null}

      {/* Reset all overrides dialog — reused from Phase 4. */}
      {resetOverridesOpen ? (
        <ResetMemberOverridesDialog
          key={`reset-${targetUser.id}-${overrides.length}`}
          open={resetOverridesOpen}
          onOpenChange={setResetOverridesOpen}
          userId={targetUser.id}
          firstName={displayFirstName || "this member"}
          roleName={currentRole.name}
          overrideCount={overrides.length}
        />
      ) : null}
    </main>
  );
}

// ---------- Error panel sub-component -----------------------------------

function ErrorPanel({
  title,
  body,
  ctaHref,
  ctaLabel,
}: {
  title: string;
  body: string;
  ctaHref: string;
  ctaLabel: string;
}) {
  return (
    <Card className="border-destructive/40 bg-destructive/5">
      <CardContent className="space-y-3 px-6 py-6">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <p className="text-sm text-muted-foreground">{body}</p>
        <div className="pt-1">
          <Link
            href={ctaHref}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {ctaLabel}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- Page skeleton ----------------------------------------------

function PageSkeleton() {
  return (
    <main
      className="mx-auto max-w-5xl px-6 py-8 space-y-6"
      aria-hidden="true"
    >
      <div className="h-3 w-32 animate-pulse rounded bg-muted" />
      <Card>
        <CardContent className="space-y-3 px-6 py-6">
          <div className="h-6 w-1/3 animate-pulse rounded bg-muted" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-muted/70" />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-3 px-6 py-6">
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
          <div className="h-3 w-3/4 animate-pulse rounded bg-muted/70" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-muted/70" />
        </CardContent>
      </Card>
    </main>
  );
}
