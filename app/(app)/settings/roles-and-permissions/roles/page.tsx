// app/(app)/settings/roles-and-permissions/roles/page.tsx
//
// Slice 9.8 / Phase 2 — Unified Roles tab. Lists every role (active +
// optionally archived) with derived permission count and member count
// chips. Per-row kebab actions: Rename / Archive / Restore. Page-level
// "+ Add role" button opens a name-only dialog and on success routes to
// the new role's detail page (Phase 3 will own the matrix editor — the
// detail route still renders the Phase 1 placeholder).
//
// Page state ownership mirrors `/settings/staff-roles` (Slice 3 Phase
// 8b) so the dialog lifecycle behaves identically: addOpen, renaming
// RoleId, archiveConfirmRoleId. The page also computes:
//   - lastActiveRoleId — exactly-one-active sentinel that gates the
//     Archive kebab via UI preempt.
//   - linked default template per visible role (via
//     `templates.find(t => t.defaultForRoleId === role.id && t.status
//     !== 'archived')`). Orphan templates (no `defaultForRoleId`) are
//     hidden per Plan §1.4; we log a one-time `console.warn` in dev
//     listing their ids.
//
// Permission gate: the parent /settings layout already runs
// `SettingsAccessGuard`. The "+ Add role" CTA additionally requires
// `canManagePermissionTemplates`; the button is disabled with a tooltip
// for users without that capability. The TooltipTrigger uses the
// `render={<span/>}` pattern to avoid button-in-button nesting.

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useStaffRoles } from "@/lib/hooks/useStaffRoles";
import { useTemplates } from "@/lib/hooks/useTemplates";
import { useStaff } from "@/lib/hooks/useStaff";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canManagePermissionTemplates } from "@/lib/roles";
import { RoleListView } from "../_components/RoleListView";
import { AddRoleDialog } from "../_components/AddRoleDialog";
import { RenameRoleDialog } from "../_components/RenameRoleDialog";
import { ArchiveRoleDialog } from "../_components/ArchiveRoleDialog";

export default function RolesTabPage() {
  const router = useRouter();
  const { permissions, isLoading: permsLoading } = useEffectivePermissions();

  const rolesQuery = useStaffRoles({ includeArchived: true });
  const templatesQuery = useTemplates({ includeArchived: true });
  const staffQuery = useStaff({ includeArchived: true });

  // Filter state.
  const [showArchived, setShowArchived] = useState(false);

  // Dialog state. Page owns ids (not entity refs) so dialogs always
  // resolve against fresh data after a list re-fetch.
  const [addOpen, setAddOpen] = useState(false);
  const [renamingRoleId, setRenamingRoleId] = useState<string | null>(null);
  const [archiveConfirmRoleId, setArchiveConfirmRoleId] = useState<
    string | null
  >(null);

  // Stable references to avoid new array identities each render
  // (keeps useMemo deps honest).
  const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);
  const templates = useMemo(
    () => templatesQuery.data ?? [],
    [templatesQuery.data],
  );
  const staff = useMemo(() => staffQuery.data ?? [], [staffQuery.data]);

  // Plan §1.4 — log orphan templates once per page mount so devs notice
  // the simplification without spamming the console. Production-side
  // resolver still uses them (Linked User default fallback).
  const orphanWarnedRef = useRef(false);
  useEffect(() => {
    if (orphanWarnedRef.current) return;
    if (!templates.length) return;
    const orphans = templates.filter(
      (t) => !t.defaultForRoleId && t.status !== "archived",
    );
    if (orphans.length > 0) {
      // eslint-disable-next-line no-console
      console.warn(
        `[roles-and-permissions] Hidden ${orphans.length} orphan template(s): ${orphans
          .map((t) => t.id)
          .join(", ")}`,
      );
      orphanWarnedRef.current = true;
    }
  }, [templates]);

  // Last-active-role guard sentinel.
  const lastActiveRoleId = useMemo<string | null>(() => {
    const activeRoles = roles.filter((r) => r.status === "active");
    return activeRoles.length === 1 ? activeRoles[0].id : null;
  }, [roles]);

  // Resolve target roles from ids so dialogs always see fresh data.
  const renamingRole = renamingRoleId
    ? roles.find((r) => r.id === renamingRoleId)
    : undefined;
  const archiveConfirmRole = archiveConfirmRoleId
    ? roles.find((r) => r.id === archiveConfirmRoleId)
    : undefined;

  // Linked default template for the role being archived (composite
  // archive needs the template id to drop both legs). Active-only —
  // an already-archived template is a no-op on the archive composite.
  const archiveLinkedTemplate = archiveConfirmRole
    ? templates.find(
        (t) =>
          t.defaultForRoleId === archiveConfirmRole.id &&
          t.status !== "archived",
      )
    : undefined;

  // Active-staff-only usage count for the archive dialog copy.
  const archiveUsageCount = useMemo(() => {
    if (!archiveConfirmRole) return 0;
    return staff.filter(
      (s) => s.roleId === archiveConfirmRole.id && s.status === "active",
    ).length;
  }, [archiveConfirmRole, staff]);

  const canManage = !!permissions && canManagePermissionTemplates(permissions);
  const isLoading =
    rolesQuery.isPending || templatesQuery.isPending || staffQuery.isPending;

  return (
    <div className="space-y-6">
      {/* Page action right-slot — sits above the list, not inside the
          layout chrome (the layout owns the title + tabs only). */}
      <div className="flex items-center justify-end">
        {permsLoading ? (
          <Button size="sm" disabled className="pointer-events-none">
            + Add role
          </Button>
        ) : canManage ? (
          <Button size="sm" onClick={() => setAddOpen(true)}>
            + Add role
          </Button>
        ) : (
          <TooltipProvider delay={150}>
            <Tooltip>
              <TooltipTrigger
                render={
                  <span
                    className="inline-flex"
                    aria-label="Add role (requires permission)"
                  />
                }
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled
                  className="pointer-events-none"
                >
                  + Add role
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Requires Manage permission templates permission
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      <RoleListView
        roles={roles}
        templates={templates}
        staff={staff}
        isLoading={isLoading}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        lastActiveRoleId={lastActiveRoleId}
        onRename={(role) => setRenamingRoleId(role.id)}
        onArchive={(role) => setArchiveConfirmRoleId(role.id)}
      />

      {addOpen ? (
        <AddRoleDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          onAdded={({ roleId }) => {
            router.push(
              `/settings/roles-and-permissions/roles/${roleId}`,
            );
          }}
        />
      ) : null}

      {renamingRole ? (
        <RenameRoleDialog
          key={`rename-${renamingRole.id}`}
          open={!!renamingRole}
          onOpenChange={(next) => {
            if (!next) setRenamingRoleId(null);
          }}
          role={renamingRole}
        />
      ) : null}

      {archiveConfirmRole ? (
        <ArchiveRoleDialog
          key={`archive-${archiveConfirmRole.id}`}
          open={!!archiveConfirmRole}
          onOpenChange={(next) => {
            if (!next) setArchiveConfirmRoleId(null);
          }}
          role={archiveConfirmRole}
          usageCount={archiveUsageCount}
          linkedTemplateId={archiveLinkedTemplate?.id ?? null}
        />
      ) : null}
    </div>
  );
}
