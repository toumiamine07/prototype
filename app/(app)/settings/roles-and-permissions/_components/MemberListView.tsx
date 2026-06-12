// app/(app)/settings/roles-and-permissions/_components/MemberListView.tsx
//
// Slice 9.8 / Phase 4 — Unified Members list. Renders every staff
// member with their current role + a count of custom permission
// overrides (per linked user, when the staff has one). Filterable by
// role + show-archived. Default sort: name ascending (per Phase 4
// brief — overrides-count sort deferred).
//
// Per-row interactions:
//   - Row body link → /settings/roles-and-permissions/members/[userId]
//     if the staff has a linkedUserId. Staff without a linked user
//     account fall back to /staff/[staffId] (the existing staff detail
//     surface) since the unified member detail is keyed on User.id and
//     overrides only exist on Users.
//   - Kebab actions:
//       * View detail — same destination as the row body.
//       * Change role — opens ChangeMemberRoleDialog.
//       * Reset overrides — opens ResetMemberOverridesDialog. Disabled
//         with tooltip when overrideCount === 0 OR the staff has no
//         linkedUserId.
//   - Manage actions (Change role / Reset overrides) are themselves
//     disabled with tooltip for viewers without
//     `canManagePermissionTemplates` — TooltipTrigger render={<span/>}
//     pattern to avoid button-in-button nesting.
//
// Layout posture mirrors RoleListView (card rows, FilterBar above,
// ResultStrip below). Empty state has a "go to Staff directory" link
// per Plan §1.6 / D6 — no add button on this tab.

"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreVertical } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { FilterBar } from "@/components/app/filter-bar/FilterBar";
import { EmptyState } from "@/components/app/empty-state/EmptyState";
import type { StaffContact, StaffRole } from "@/lib/api/types";

interface MemberListViewProps {
  staff: StaffContact[];
  roles: StaffRole[];
  /** Map of userId → override count. Built once at the page level from
   *  the aggregate `useAllUserOverrides` query so each row does an
   *  O(1) lookup. Staff without a linkedUserId never key into this
   *  map; the row renders the placeholder chip. */
  overridesByUserId: Map<string, number>;
  isLoading: boolean;
  /** Currently-selected role pill filter. `null` → "All". */
  currentRoleFilter: string | null;
  onCurrentRoleFilterChange: (next: string | null) => void;
  showArchived: boolean;
  onShowArchivedChange: (next: boolean) => void;
  /** Capability gate — when false, change-role and reset-overrides
   *  kebab items are disabled with a tooltip. */
  canManage: boolean;
  onChangeRole: (staff: StaffContact) => void;
  onResetOverrides: (staff: StaffContact) => void;
}

export function MemberListView({
  staff,
  roles,
  overridesByUserId,
  isLoading,
  currentRoleFilter,
  onCurrentRoleFilterChange,
  showArchived,
  onShowArchivedChange,
  canManage,
  onChangeRole,
  onResetOverrides,
}: MemberListViewProps) {
  // Visible staff slice — archived rows are hidden by default, then
  // filtered by the role pill.
  const visibleStaff = useMemo(() => {
    let slice = staff;
    if (!showArchived) {
      slice = slice.filter((s) => s.status !== "archived");
    }
    if (currentRoleFilter !== null) {
      slice = slice.filter((s) => s.roleId === currentRoleFilter);
    }
    return slice;
  }, [staff, showArchived, currentRoleFilter]);

  // Default sort: full name ascending (case-insensitive).
  const sortedStaff = useMemo(() => {
    return [...visibleStaff].sort((a, b) =>
      `${a.firstName} ${a.lastName}`.localeCompare(
        `${b.firstName} ${b.lastName}`,
        undefined,
        { sensitivity: "base" },
      ),
    );
  }, [visibleStaff]);

  // Active-role options for the pill. Archived roles never offered as
  // a filter — admin can still see members on archived roles via the
  // staff list directly, and the Show-archived toggle here surfaces
  // archived staff rather than archived roles.
  const roleOptions = useMemo(
    () =>
      roles
        .filter((r) => r.status === "active")
        .map((r) => ({ value: r.id, label: r.name })),
    [roles],
  );

  // Role name lookup for the row's "Role" chip — includes archived
  // roles so a member sitting on an archived role still shows that
  // role's name (matches the /staff list posture).
  const roleNameById = useMemo(() => {
    const map = new Map<string, StaffRole>();
    for (const r of roles) map.set(r.id, r);
    return map;
  }, [roles]);

  const hasActiveFilters = currentRoleFilter !== null;
  const baselineCount = showArchived
    ? staff.length
    : staff.filter((s) => s.status !== "archived").length;

  return (
    <section className="space-y-4">
      <FilterBar>
        <FilterBar.Filters>
          <FilterBar.Select
            label="Role"
            value={currentRoleFilter}
            onValueChange={onCurrentRoleFilterChange}
            options={roleOptions}
            allLabel="All roles"
          />
        </FilterBar.Filters>
        <FilterBar.RightSlot>
          <FilterBar.ArchivedToggle
            value={showArchived}
            onValueChange={onShowArchivedChange}
          />
        </FilterBar.RightSlot>
      </FilterBar>

      <FilterBar.ResultStrip
        visibleCount={sortedStaff.length}
        totalCount={baselineCount}
        noun="members"
        hasActiveFilters={hasActiveFilters}
        showArchived={showArchived}
        onClearAll={
          hasActiveFilters ? () => onCurrentRoleFilterChange(null) : undefined
        }
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : sortedStaff.length === 0 ? (
        <EmptyState
          title={
            staff.length === 0
              ? "No members yet"
              : "No matching members"
          }
          description={
            staff.length === 0
              ? "Members appear here once they're added to the team."
              : "Try clearing filters or toggling Show archived."
          }
          action={
            <Link
              href="/staff"
              className="text-sm font-medium text-primary hover:underline"
            >
              Go to the Staff directory →
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {sortedStaff.map((person) => (
            <MemberRow
              key={person.id}
              staff={person}
              role={roleNameById.get(person.roleId) ?? null}
              overrideCount={
                person.linkedUserId
                  ? (overridesByUserId.get(person.linkedUserId) ?? 0)
                  : null
              }
              canManage={canManage}
              onChangeRole={onChangeRole}
              onResetOverrides={onResetOverrides}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// ---------- Row ----------------------------------------------------------

interface MemberRowProps {
  staff: StaffContact;
  role: StaffRole | null;
  /** `null` when the staff has no linkedUserId (overrides live on Users
   *  only — see Plan §2.C edge case). Renders as "—". */
  overrideCount: number | null;
  canManage: boolean;
  onChangeRole: (staff: StaffContact) => void;
  onResetOverrides: (staff: StaffContact) => void;
}

function MemberRow({
  staff,
  role,
  overrideCount,
  canManage,
  onChangeRole,
  onResetOverrides,
}: MemberRowProps) {
  const router = useRouter();
  const isArchived = staff.status === "archived";
  const fullName = `${staff.firstName} ${staff.lastName}`.trim();
  const initials =
    `${staff.firstName.charAt(0)}${staff.lastName.charAt(0)}`.toUpperCase() ||
    "??";

  // Routing fallback per Plan §2.C edge case: staff without a linked
  // user account route to the existing staff detail surface rather
  // than the (Phase 5) member detail.
  const detailHref = staff.linkedUserId
    ? `/settings/roles-and-permissions/members/${staff.linkedUserId}`
    : `/staff/${staff.id}`;

  const canReset =
    !!staff.linkedUserId && overrideCount !== null && overrideCount > 0;
  const resetDisabledReason = !staff.linkedUserId
    ? "No user account — overrides only apply to invited members."
    : overrideCount === 0
      ? "No custom permissions to reset."
      : !canManage
        ? "Requires Manage permission templates permission."
        : null;

  const changeRoleDisabledReason = !canManage
    ? "Requires Manage permission templates permission."
    : null;

  return (
    <Card className={isArchived ? "border-dashed bg-muted/20" : ""}>
      <CardContent className="px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          {/* Clickable body — whole left/middle region routes to the
              member detail. Kebab sits outside the link so opening the
              menu doesn't navigate. */}
          <Link
            href={detailHref}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-md py-1 -mx-1 px-1 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            aria-label={`Open ${fullName}'s member detail`}
          >
            <Avatar size="sm">
              {staff.profilePictureUrl ? (
                <AvatarImage src={staff.profilePictureUrl} alt={fullName} />
              ) : null}
              <AvatarFallback className="text-[10px] font-medium">
                {initials}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p
                  className={
                    isArchived
                      ? "truncate text-sm font-medium text-muted-foreground"
                      : "truncate text-sm font-semibold text-foreground"
                  }
                >
                  {fullName}
                </p>
                {isArchived ? <ArchivedBadge /> : null}
                {!staff.linkedUserId ? <NoAccountBadge /> : null}
              </div>
              {staff.email ? (
                <p className="truncate text-xs text-muted-foreground">
                  {staff.email}
                </p>
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <RoleChip role={role} fallbackId={staff.roleId} />
              <OverrideChip count={overrideCount} />
            </div>
          </Link>

          <div className="flex shrink-0 items-center">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Actions for ${fullName}`}
                className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[popup-open]:bg-accent data-[popup-open]:text-foreground"
              >
                <MoreVertical className="size-4" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[12rem]">
                <DropdownMenuItem onClick={() => router.push(detailHref)}>
                  View detail
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onChangeRole(staff)}
                  disabled={!!changeRoleDisabledReason}
                  title={changeRoleDisabledReason ?? undefined}
                >
                  Change role
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onResetOverrides(staff)}
                  disabled={!canReset || !canManage}
                  title={resetDisabledReason ?? undefined}
                  variant="destructive"
                >
                  Reset overrides
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- Sub-bits ----------------------------------------------------

function RoleChip({
  role,
  fallbackId,
}: {
  role: StaffRole | null;
  fallbackId: string;
}) {
  if (!role) {
    return (
      <Badge
        variant="outline"
        className="text-[11px] text-muted-foreground"
        title={`Role id: ${fallbackId} (not found)`}
      >
        Unknown role
      </Badge>
    );
  }
  const isArchived = role.status === "archived";
  return (
    <Badge
      variant="outline"
      className={
        isArchived
          ? "text-[11px] italic text-muted-foreground"
          : "text-[11px] text-foreground"
      }
      title={isArchived ? `${role.name} (archived role)` : role.name}
    >
      {role.name}
      {isArchived ? " (archived)" : ""}
    </Badge>
  );
}

function OverrideChip({ count }: { count: number | null }) {
  if (count === null) {
    return (
      <Badge
        variant="outline"
        className="text-[11px] text-muted-foreground"
        title="No user account — overrides do not apply."
      >
        —
      </Badge>
    );
  }
  if (count === 0) {
    return (
      <Badge
        variant="outline"
        className="text-[11px] text-muted-foreground"
      >
        No custom
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-primary/40 text-[11px] text-foreground"
      title={`${count} custom permission${count === 1 ? "" : "s"}`}
    >
      {count} custom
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

function NoAccountBadge() {
  // Render-cheap signal that the member has no User account and
  // therefore can't carry overrides. Mirrors the muted info-badge
  // posture from the staff directory.
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="inline-flex">
              <Badge
                variant="outline"
                className="text-[10px] uppercase tracking-wide text-muted-foreground"
              >
                No account
              </Badge>
            </span>
          }
        />
        <TooltipContent>
          This member doesn&apos;t have a user account yet — invite them
          from the Staff directory to set custom permissions.
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ---------- Loading skeleton ---------------------------------------------

function LoadingSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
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
