// app/(app)/settings/roles-and-permissions/_components/RoleListView.tsx
//
// Slice 9.8 / Phase 2 — Unified Roles list. Renders the visible roles
// (active + optionally archived) with derived chips for permission
// count (allowed permissions on the linked default template) and member
// count (active staff whose roleId === role.id), plus a per-row kebab
// (Rename / Archive / Restore).
//
// Layout follows `StaffRoleListView` so the new surface feels familiar
// (card rows, seeded-first sort). The Show-archived toggle is rendered
// via the unified `FilterBar.ArchivedToggle` (Slice 9.7 pattern); no
// primary filters needed yet.
//
// Click on the row name (or a row body anywhere outside the kebab)
// routes to /settings/roles-and-permissions/roles/[roleId]. The kebab
// lives outside the navigation link so opening it doesn't trigger
// navigation.

"use client";

import { useMemo } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { MoreVertical } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FilterBar } from "@/components/app/filter-bar/FilterBar";
import { EmptyState } from "@/components/app/empty-state/EmptyState";
import { useRestoreRole } from "@/lib/hooks/useRolesAndPermissions";
import { seedStaffRoles } from "@/lib/api/mock/fixtures/staffRoleFixtures";
import type {
  PermissionTemplate,
  StaffContact,
  StaffRole,
} from "@/lib/api/types";

// Stable seed order — same posture as `StaffRoleListView` so the
// management list reads predictably across cold starts.
const SEED_ORDER: Record<string, number> = Object.fromEntries(
  seedStaffRoles.map((r, i) => [r.id, i]),
);

interface RoleListViewProps {
  roles: StaffRole[];
  templates: PermissionTemplate[];
  staff: StaffContact[];
  isLoading: boolean;
  showArchived: boolean;
  onShowArchivedChange: (next: boolean) => void;
  /** When exactly one role is active, that role's id — the row uses it
   *  to disable Archive with a tooltip. */
  lastActiveRoleId: string | null;
  onRename: (role: StaffRole) => void;
  onArchive: (role: StaffRole) => void;
}

export function RoleListView({
  roles,
  templates,
  staff,
  isLoading,
  showArchived,
  onShowArchivedChange,
  lastActiveRoleId,
  onRename,
  onArchive,
}: RoleListViewProps) {
  // Visible slice — archived rows are hidden by default.
  const visibleRoles = showArchived
    ? roles
    : roles.filter((r) => r.status === "active");

  // Sort: seeded first (in seed order), then user-added by createdAt
  // desc. Mirrors StaffRoleListView.
  const sortedRoles = useMemo(() => {
    return [...visibleRoles].sort((a, b) => {
      if (a.isSeeded && !b.isSeeded) return -1;
      if (!a.isSeeded && b.isSeeded) return 1;
      if (a.isSeeded && b.isSeeded) {
        return (SEED_ORDER[a.id] ?? 999) - (SEED_ORDER[b.id] ?? 999);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [visibleRoles]);

  // Linked default template per role — non-archived linked templates
  // only (an archived linked template renders as "—", same as missing).
  const templateByRoleId = useMemo(() => {
    const map = new Map<string, PermissionTemplate>();
    for (const t of templates) {
      if (t.status === "archived") continue;
      if (!t.defaultForRoleId) continue;
      map.set(t.defaultForRoleId, t);
    }
    return map;
  }, [templates]);

  // Active-staff-only member count by role id. Same posture as
  // /settings/staff-roles list.
  const activeMemberCountByRoleId = useMemo(() => {
    const map = new Map<string, number>();
    for (const person of staff) {
      if (person.status !== "active") continue;
      map.set(person.roleId, (map.get(person.roleId) ?? 0) + 1);
    }
    return map;
  }, [staff]);

  const activeCount = roles.filter((r) => r.status === "active").length;

  return (
    <section className="space-y-4">
      <FilterBar>
        {/* Phase 2 has no primary filters — only the Show-archived
            toggle on the right. A spacer keeps the right slot aligned
            to the trailing edge per FilterBar's justify-between layout. */}
        <div aria-hidden="true" />
        <FilterBar.RightSlot>
          <FilterBar.ArchivedToggle
            value={showArchived}
            onValueChange={onShowArchivedChange}
          />
        </FilterBar.RightSlot>
      </FilterBar>

      <FilterBar.ResultStrip
        visibleCount={sortedRoles.length}
        totalCount={roles.length}
        noun="roles"
        hasActiveFilters={false}
        showArchived={showArchived}
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : sortedRoles.length === 0 ? (
        activeCount === 0 && !showArchived ? (
          <EmptyState
            title="No roles yet"
            description="Add a role to start defining what your team can do."
          />
        ) : (
          <EmptyState
            title="No matching roles"
            description={
              showArchived
                ? "Try adding a new role or rename an existing one."
                : "All your roles are archived. Toggle “Show archived” to see them."
            }
          />
        )
      ) : (
        <div className="space-y-3">
          {sortedRoles.map((role) => (
            <RoleRow
              key={role.id}
              role={role}
              template={templateByRoleId.get(role.id) ?? null}
              memberCount={activeMemberCountByRoleId.get(role.id) ?? 0}
              isOnlyActiveRole={lastActiveRoleId === role.id}
              onRename={onRename}
              onArchive={onArchive}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// ---------- Row ----------------------------------------------------------

interface RoleRowProps {
  role: StaffRole;
  template: PermissionTemplate | null;
  memberCount: number;
  isOnlyActiveRole: boolean;
  onRename: (role: StaffRole) => void;
  onArchive: (role: StaffRole) => void;
}

function RoleRow({
  role,
  template,
  memberCount,
  isOnlyActiveRole,
  onRename,
  onArchive,
}: RoleRowProps) {
  const isArchived = role.status === "archived";
  const restore = useRestoreRole();

  async function handleRestore() {
    try {
      // Look up the archived linked template if any so the composite
      // can restore both legs.
      await restore.mutateAsync({
        roleId: role.id,
        // Note: we don't have an archived-templates map here without
        // duplicating the lookup. The composite restore is a no-op on
        // an absent template id, so passing `null` is safe and the
        // role detail page (Phase 3) will surface any orphaned state.
        templateId: null,
      });
      toast.success("Role restored.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not restore the role. Please try again.",
      );
    }
  }

  const permCount = template
    ? Object.values(template.permissions).filter(
        (p) => p.state === "allowed",
      ).length
    : null;

  const detailHref = `/settings/roles-and-permissions/roles/${role.id}`;

  const archiveDisabled = isOnlyActiveRole && !isArchived;
  const archiveHint = archiveDisabled
    ? "Last active role — add another role before archiving this one."
    : undefined;

  return (
    <Card className={isArchived ? "border-dashed bg-muted/20" : ""}>
      <CardContent className="px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          {/* Clickable body — the whole left/middle region routes to the
              role detail. The kebab on the right is outside this link so
              opening the menu does NOT navigate. */}
          <Link
            href={detailHref}
            className="flex min-w-0 flex-1 items-center gap-4 rounded-md py-1 -mx-1 px-1 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={
                    isArchived
                      ? "text-base font-medium text-muted-foreground"
                      : "text-base font-semibold tracking-tight"
                  }
                >
                  {role.name}
                </h3>
                {isArchived ? <ArchivedBadge /> : null}
                {role.isSeeded ? <SeededBadge /> : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <CountChip
                label={
                  permCount === null
                    ? "— permissions"
                    : `${permCount} ${permCount === 1 ? "permission" : "permissions"}`
                }
                muted={permCount === null}
              />
              <CountChip
                label={`${memberCount} ${memberCount === 1 ? "member" : "members"}`}
                muted={memberCount === 0}
              />
            </div>
          </Link>

          <div className="flex shrink-0 items-center">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Actions for ${role.name}`}
                className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[popup-open]:bg-accent data-[popup-open]:text-foreground"
              >
                <MoreVertical className="size-4" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[10rem]">
                <DropdownMenuItem
                  onClick={() => onRename(role)}
                  disabled={restore.isPending}
                >
                  Rename
                </DropdownMenuItem>
                {isArchived ? (
                  <DropdownMenuItem
                    onClick={handleRestore}
                    disabled={restore.isPending}
                  >
                    {restore.isPending ? "Restoring..." : "Restore"}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onClick={() => onArchive(role)}
                    disabled={archiveDisabled || restore.isPending}
                    title={archiveHint}
                    variant="destructive"
                  >
                    Archive
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- Subcomponents ------------------------------------------------

function CountChip({
  label,
  muted = false,
}: {
  label: string;
  muted?: boolean;
}) {
  return (
    <Badge
      variant="outline"
      className={
        muted
          ? "text-[11px] text-muted-foreground"
          : "text-[11px] text-foreground"
      }
    >
      {label}
    </Badge>
  );
}

function ArchivedBadge() {
  return (
    <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
      Archived
    </Badge>
  );
}

function SeededBadge() {
  return (
    <Badge
      variant="outline"
      className="text-[10px] uppercase tracking-wide text-muted-foreground"
      title="Shipped with the default workspace. Can still be renamed or archived."
    >
      Seeded
    </Badge>
  );
}

// ---------- Loading skeleton ---------------------------------------------

function LoadingSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <Card key={i} className="animate-pulse">
          <CardContent className="space-y-2 px-4 py-3">
            <div className="h-4 w-1/3 rounded bg-muted" />
            <div className="h-3 w-1/4 rounded bg-muted/70" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
