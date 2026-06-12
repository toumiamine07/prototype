// app/(app)/settings/roles-and-permissions/roles/[roleId]/page.tsx
//
// Slice 9.8 / Phase 3 — Unified role detail page.
//
// Renders the full grouped permission matrix + a "Members on this role"
// panel for a single StaffRole. Inline / optimistic-ish per-toggle
// persistence (Plan §2.B decision) — no Edit / Save / Cancel pair: each
// row flip immediately calls `useToggleRolePermission`, which patches
// the linked default permission template and invalidates the template
// and user caches so the matrix repaints from the source of truth.
//
// REUSE strategy (Plan §3 + Phase 3 brief): we deliberately import
// `PermissionMatrix` and `PermissionMatrixRow` AS-IS from the old
// template editor folder under
// `/settings/permission-templates/[id]/_components/`. The role and the
// template have identical shape from the matrix's POV (a permissions
// map keyed by PermissionId), so an adapter wrapping is unnecessary.
//
// Phase 6 owns the cleanup decision (move the matrix files to a shared
// location vs leave them where they live). For now both surfaces co-
// exist and toggling on either reflects on the other after invalidation.
//
// Editing is locked when ANY of the following is true:
//   - role.status === "archived"       → "Archived" notice
//   - !canManagePermissionTemplates    → "Read-only" notice
// When locked, the matrix renders in `mode="view"` (badges + lock
// icons, no toggles). The kebab on the header still allows Restore /
// Rename per the existing dialog rules; archive remains gated on the
// last-active sentinel.
//
// Per-permission locks (PermissionState.locked) are surfaced by the
// matrix row itself as a lock indicator; the unified surface keeps
// the lock toggle hidden in Phase 3 by passing
// `onPermissionLockChange={undefined}` (lock editing is deferred).
// Template-level lock flags don't exist in this data model.
//
// Edge — orphan role: if there's no active linked permission template
// (the role has `defaultForRoleId` pointing at an archived or
// non-existent template), we surface a focused error panel rather than
// trying to render a degenerate matrix. This is the Plan §1.4 edge
// case.

"use client";

import { useMemo, useState } from "react";
import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { useStaffRoles } from "@/lib/hooks/useStaffRoles";
import { useTemplates } from "@/lib/hooks/useTemplates";
import { useStaff } from "@/lib/hooks/useStaff";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useToggleRolePermission } from "@/lib/hooks/useRolesAndPermissions";
import { canManagePermissionTemplates } from "@/lib/roles";
import {
  PERMISSION_CATALOG,
  type PermissionId,
} from "@/lib/api/permissions";
import type { PermissionState, PermissionTemplate } from "@/lib/api/types";
// REUSE — Plan §3 / Phase 3 brief: the existing template-editor matrix
// is structurally identical to what the unified role detail needs. We
// import it AS-IS (no fork, no adapter wrapper). Phase 6 relocated the
// matrix to `components/app/roles-permissions/` since the old
// permission-templates surfaces have been retired.
import { PermissionMatrix } from "@/components/app/roles-permissions/PermissionMatrix";
import { RoleDetailHeader } from "../../_components/RoleDetailHeader";
import { RoleMembersPanel } from "../../_components/RoleMembersPanel";
import { RenameRoleDialog } from "../../_components/RenameRoleDialog";
import { ArchiveRoleDialog } from "../../_components/ArchiveRoleDialog";

/** Build the matrix's `formPermissions` map from a template. Every
 *  catalog permission gets an entry so the matrix renders 100% of the
 *  rows even if the template is missing a key (forward-compat: the
 *  resolver defaults to denied + unlocked for missing keys). */
function buildLivePermissions(
  template: PermissionTemplate,
): Record<string, PermissionState> {
  const out: Record<string, PermissionState> = {};
  for (const def of PERMISSION_CATALOG) {
    out[def.id] = template.permissions[def.id] ?? {
      state: "denied",
      locked: false,
    };
  }
  return out;
}

export default function RoleDetailPage() {
  const params = useParams<{ roleId: string }>();
  const roleId = params?.roleId;

  // ---- Queries -----------------------------------------------------------
  const { permissions, isLoading: permsLoading } = useEffectivePermissions();
  const rolesQuery = useStaffRoles({ includeArchived: true });
  const templatesQuery = useTemplates({ includeArchived: true });
  const staffQuery = useStaff({ includeArchived: false });
  const toggleRolePermission = useToggleRolePermission();

  const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);
  const templates = useMemo(
    () => templatesQuery.data ?? [],
    [templatesQuery.data],
  );
  const staff = useMemo(() => staffQuery.data ?? [], [staffQuery.data]);

  // ---- Dialog state ------------------------------------------------------
  // Same pattern as the Roles list page so the dialog lifecycle behaves
  // identically across surfaces.
  const [renameOpen, setRenameOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  // ---- Permission + load gating -----------------------------------------
  if (permsLoading || !permissions) {
    return <PageSkeleton />;
  }

  const canManage = canManagePermissionTemplates(permissions);

  // Wait for the role query before deciding 404 vs render.
  if (rolesQuery.isPending || templatesQuery.isPending) {
    return <PageSkeleton />;
  }

  const role = roles.find((r) => r.id === roleId);
  if (!role) {
    notFound();
    return null;
  }

  // Linked active template — the role detail edits the role's default
  // template. Archived linked templates are treated as missing here so
  // the orphan panel surfaces (admin can restore via the old editor or
  // the cleanup landing on Phase 6).
  const template = templates.find(
    (t) => t.defaultForRoleId === role.id && t.status !== "archived",
  );

  const isArchivedRole = role.status === "archived";

  // Active-staff-only sentinel for the kebab archive guard. Mirrors the
  // Roles list page so both surfaces agree on disabled state.
  const activeRolesCount = roles.filter((r) => r.status === "active").length;
  const isOnlyActiveRole = activeRolesCount === 1 && !isArchivedRole;

  // Active members on THIS role for the panel.
  const members = staff.filter((s) => s.roleId === role.id);

  // Archive dialog inputs.
  const usageCount = members.length;
  const linkedTemplateForArchive = templates.find(
    (t) =>
      t.defaultForRoleId === role.id && t.status !== "archived",
  );

  // ---- Orphan-role guard -------------------------------------------------
  if (!template) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-8 space-y-6">
        <RoleDetailHeader
          role={role}
          linkedTemplateId={null}
          memberCount={members.length}
          canManage={canManage}
          isOnlyActiveRole={isOnlyActiveRole}
          onRename={() => setRenameOpen(true)}
          onArchive={() => setArchiveOpen(true)}
        />

        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="space-y-3 px-6 py-6">
            <h2 className="text-base font-semibold text-foreground">
              This role has no linked permission template
            </h2>
            <p className="text-sm text-muted-foreground">
              Permissions can&apos;t be edited until an active permission
              template is linked to this role. This usually happens when
              the linked template has been archived. Restore the template
              or assign a new default to continue.
            </p>
            <div className="pt-1">
              <Link
                href="/settings/roles-and-permissions/roles"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Back to roles
              </Link>
            </div>
          </CardContent>
        </Card>

        {renameOpen ? (
          <RenameRoleDialog
            key={`rename-${role.id}`}
            open={renameOpen}
            onOpenChange={setRenameOpen}
            role={role}
          />
        ) : null}
      </main>
    );
  }

  // ---- Lock determination -----------------------------------------------
  // Editing is gated on two independent reasons (Plan §2.B): archived
  // role, missing capability. Each surfaces its own notice copy so the
  // user knows WHY editing is off. Per-permission locks
  // (PermissionState.locked) are surfaced by the matrix row directly.
  const lockReason: "archived" | "readonly" | null = isArchivedRole
    ? "archived"
    : !canManage
      ? "readonly"
      : null;
  const editingDisabled = lockReason !== null;

  // Build the live permissions map ONCE per render — it drives the
  // matrix's `formPermissions` prop in editable mode. In view mode the
  // matrix reads template.permissions directly, so this is unused.
  const livePermissions = buildLivePermissions(template);

  // Capture the template id into a const so the closure below carries
  // the narrowed (non-undefined) type — TS doesn't carry the truthy
  // narrowing through an async function expression closing over the
  // outer-scope `template`.
  const templateId = template.id;

  async function handlePermissionToggle(
    permissionId: PermissionId,
    next: "allowed" | "denied",
  ) {
    if (editingDisabled) return;
    try {
      await toggleRolePermission.mutateAsync({
        templateId,
        permissionId,
        allow: next === "allowed",
      });
      // Lite per-toggle confirmation. Kept short — the admin may flip
      // many in a session and verbose toasts would pile up.
      toast.success("Permission updated.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not update permission. Please try again.",
      );
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-8 space-y-6">
      <RoleDetailHeader
        role={role}
        linkedTemplateId={template.id}
        memberCount={members.length}
        canManage={canManage}
        isOnlyActiveRole={isOnlyActiveRole}
        onRename={() => setRenameOpen(true)}
        onArchive={() => setArchiveOpen(true)}
      />

      {lockReason ? <LockNotice reason={lockReason} /> : null}

      <PermissionMatrix
        template={template}
        mode={editingDisabled ? "view" : "edit"}
        formPermissions={editingDisabled ? undefined : livePermissions}
        onPermissionStateChange={handlePermissionToggle}
        // Lock-toggle wiring is deferred to a future phase per the
        // Phase 3 brief — keep it a no-op so the existing matrix
        // contract is satisfied without surfacing a writable lock
        // control in the unified surface yet.
        onPermissionLockChange={undefined}
      />

      <RoleMembersPanel members={members} />

      {/* Dialogs — mount on demand so a fresh form hydrates each open. */}
      {renameOpen ? (
        <RenameRoleDialog
          key={`rename-${role.id}`}
          open={renameOpen}
          onOpenChange={setRenameOpen}
          role={role}
        />
      ) : null}

      {archiveOpen ? (
        <ArchiveRoleDialog
          key={`archive-${role.id}`}
          open={archiveOpen}
          onOpenChange={setArchiveOpen}
          role={role}
          usageCount={usageCount}
          linkedTemplateId={linkedTemplateForArchive?.id ?? null}
        />
      ) : null}
    </main>
  );
}

// ---------- Lock notice --------------------------------------------------

function LockNotice({
  reason,
}: {
  reason: "archived" | "readonly";
}) {
  const copy = {
    archived: {
      label: "Archived",
      detail:
        "This role is archived. Restore it from the header to edit its permissions.",
    },
    readonly: {
      label: "Read-only",
      detail:
        "You don't have permission to edit this role's permissions. Ask an Org Admin if you need access.",
    },
  }[reason];

  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-lg border border-muted-foreground/20 bg-muted/30 px-4 py-3"
    >
      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground rounded bg-muted px-2 py-0.5">
        {copy.label}
      </span>
      <p className="text-sm text-muted-foreground">{copy.detail}</p>
    </div>
  );
}

// ---------- Page skeleton ------------------------------------------------

function PageSkeleton() {
  return (
    <main
      className="mx-auto max-w-5xl px-6 py-8 space-y-6"
      aria-hidden="true"
    >
      <div className="h-3 w-40 animate-pulse rounded bg-muted" />
      <Card>
        <CardContent className="space-y-3 px-6 py-6">
          <div className="h-6 w-1/3 animate-pulse rounded bg-muted" />
          <div className="h-3 w-1/4 animate-pulse rounded bg-muted/70" />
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
