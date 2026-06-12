// app/(app)/settings/roles-and-permissions/_components/MemberDetailHeader.tsx
//
// Slice 9.8 / Phase 5 — Header card for the unified Member detail page.
//
// Surfaces:
//   - Back link to the Members tab.
//   - Avatar + name + email.
//   - Current role chip (links nowhere — the chip is informational;
//     the [Change role] button is the action). When the linked role
//     is archived, the chip carries an italic "(Archived)" suffix.
//   - [Change role] button → opens the Phase 4 ChangeMemberRoleDialog.
//   - Override count helper line + [Reset all overrides] button →
//     opens the Phase 4 ResetMemberOverridesDialog. Button is
//     disabled with tooltip when count === 0 (TooltipTrigger
//     render={<span/>} pattern to avoid button-in-button nesting).
//
// Capability gate: the page passes `canManage=false` when the viewer
// lacks `canEditUserPermissions` for this target. In that case BOTH
// CTAs collapse and a one-line read-only notice replaces the action
// cluster. Self-view always renders read-only (the page already
// short-circuits onChangeRole / onResetOverrides for self).

"use client";

import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { StaffRole, User } from "@/lib/api/types";

interface MemberDetailHeaderProps {
  user: User;
  /** Optional staff record — drives the avatar fallback + display name
   *  when the staff carries a friendlier label than the User row. */
  displayFirstName: string;
  displayLastName: string;
  profilePictureUrl: string | undefined;
  /** Currently-assigned role for the user (resolved via the linked
   *  staff record's roleId). `null` when no role is assigned. */
  currentRole: StaffRole | null;
  overrideCount: number;
  /** True when viewer can edit this user's overrides. When false the
   *  Change role / Reset all overrides cluster collapses to a notice. */
  canManage: boolean;
  /** True when viewer is looking at themselves. The Reset action stays
   *  disabled regardless of override count (matches the existing
   *  self-view contract from /staff/[id]/permissions). */
  isSelfView: boolean;
  onChangeRole: () => void;
  onResetOverrides: () => void;
}

export function MemberDetailHeader({
  user,
  displayFirstName,
  displayLastName,
  profilePictureUrl,
  currentRole,
  overrideCount,
  canManage,
  isSelfView,
  onChangeRole,
  onResetOverrides,
}: MemberDetailHeaderProps) {
  const fullName = `${displayFirstName} ${displayLastName}`.trim() || "Member";
  const initials =
    `${displayFirstName.charAt(0)}${displayLastName.charAt(0)}`.toUpperCase() ||
    "??";

  const showActions = canManage && !isSelfView;
  const resetDisabled = overrideCount === 0;

  return (
    <div className="space-y-4">
      <Link
        href="/settings/roles-and-permissions/members"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        ← Members
      </Link>

      <Card>
        <CardContent className="px-6 py-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            {/* Identity cluster */}
            <div className="flex min-w-0 items-start gap-4">
              <Avatar size="lg">
                {profilePictureUrl ? (
                  <AvatarImage src={profilePictureUrl} alt={fullName} />
                ) : null}
                <AvatarFallback className="text-sm font-medium">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-1">
                <h1 className="text-2xl font-semibold tracking-tight truncate">
                  {fullName}
                </h1>
                {user.email ? (
                  <p className="text-sm text-muted-foreground truncate">
                    {user.email}
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <RoleChip role={currentRole} />
                  <OverrideCountChip count={overrideCount} />
                </div>
              </div>
            </div>

            {/* Action cluster — Change role + Reset all overrides */}
            {showActions ? (
              <div className="flex shrink-0 flex-col items-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onChangeRole}
                >
                  Change role
                </Button>
                {resetDisabled ? (
                  <TooltipProvider delay={150}>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <span className="inline-flex">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="text-destructive"
                              disabled
                            >
                              Reset all overrides
                            </Button>
                          </span>
                        }
                      />
                      <TooltipContent>
                        No custom permissions to reset.
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="text-destructive"
                    onClick={onResetOverrides}
                  >
                    Reset all overrides
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex shrink-0">
                <ReadOnlyNotice isSelfView={isSelfView} />
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ---------- Chip sub-components -----------------------------------------

function RoleChip({ role }: { role: StaffRole | null }) {
  if (!role) {
    return (
      <Badge variant="outline" className="text-[11px] text-muted-foreground">
        No role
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
    >
      Role: {role.name}
      {isArchived ? " (Archived)" : ""}
    </Badge>
  );
}

function OverrideCountChip({ count }: { count: number }) {
  if (count === 0) {
    return (
      <Badge variant="outline" className="text-[11px] text-muted-foreground">
        No custom permissions
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-primary/40 text-[11px] text-foreground"
    >
      {count === 1 ? "1 override" : `${count} overrides`}
    </Badge>
  );
}

function ReadOnlyNotice({ isSelfView }: { isSelfView: boolean }) {
  return (
    <Badge variant="outline" className="text-[11px] text-muted-foreground">
      {isSelfView ? "Read-only (your own permissions)" : "Read-only"}
    </Badge>
  );
}
