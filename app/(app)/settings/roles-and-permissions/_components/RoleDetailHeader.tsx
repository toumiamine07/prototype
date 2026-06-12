// app/(app)/settings/roles-and-permissions/_components/RoleDetailHeader.tsx
//
// Slice 9.8 / Phase 3 — Header card for the unified role detail page.
// Mirrors the visual rhythm of `TemplateEditorHeader` from the old
// permission-template editor (same Card chrome + name + status +
// helper line + action slot) but trimmed for the unified surface:
//
//   - No Edit / Save / Cancel pair: the role detail uses inline
//     per-toggle persistence (Plan §2.B "inline / optimistic per
//     toggle"). The header only owns the kebab.
//   - Kebab actions:
//       Active role  → Rename, Archive
//       Archived role → Rename, Restore (one-click)
//   - The kebab is hidden entirely when the viewer lacks
//     `canManagePermissionTemplates` (page-level gate) — the page
//     passes `canManage=false` and the header collapses the action
//     slot. Read-only viewers see the header but no actions.
//
// Restore is a one-click action (no dialog) per Slice 2/3 parity —
// restore is benign on both legs (StaffRole + linked archived
// template). The composite hook in `useRolesAndPermissions.ts`
// handles the template leg automatically when `templateId` is passed.
//
// The back link sits ABOVE the card (matches the staff detail /
// permission-template editor pattern) and routes to the Roles tab.

"use client";

import Link from "next/link";
import { toast } from "sonner";
import { MoreVertical } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { useRestoreRole } from "@/lib/hooks/useRolesAndPermissions";
import type { StaffRole } from "@/lib/api/types";

interface RoleDetailHeaderProps {
  role: StaffRole;
  /** Linked default template id (active or archived). Passed through
   *  to the composite Restore so the template leg fires too. */
  linkedTemplateId: string | null;
  /** ACTIVE staff count for this role — surfaced as a helper line. */
  memberCount: number;
  /** Page-level capability gate. When false the kebab is hidden. */
  canManage: boolean;
  /** Disabled-archive sentinel: true when this is the only active role
   *  in the org. The kebab item is rendered disabled with a tooltip. */
  isOnlyActiveRole: boolean;
  onRename: () => void;
  onArchive: () => void;
}

export function RoleDetailHeader({
  role,
  linkedTemplateId,
  memberCount,
  canManage,
  isOnlyActiveRole,
  onRename,
  onArchive,
}: RoleDetailHeaderProps) {
  const isArchived = role.status === "archived";
  const restore = useRestoreRole();

  async function handleRestore() {
    try {
      await restore.mutateAsync({
        roleId: role.id,
        templateId: linkedTemplateId,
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

  const archiveDisabled = isOnlyActiveRole;
  const archiveHint = archiveDisabled
    ? "Last active role — add another role before archiving this one."
    : undefined;

  return (
    <div className="space-y-4">
      <Link
        href="/settings/roles-and-permissions/roles"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        ← Roles & Permissions
      </Link>

      <Card className={isArchived ? "border-dashed bg-muted/20" : ""}>
        <CardContent className="px-6 py-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <h1
                className={
                  isArchived
                    ? "text-2xl font-semibold tracking-tight text-muted-foreground"
                    : "text-2xl font-semibold tracking-tight"
                }
              >
                {role.name}
              </h1>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <StatusBadge isArchived={isArchived} />
                {role.isSeeded ? <SeededBadge /> : null}
              </div>

              <p className="text-sm text-muted-foreground pt-1">
                {formatMemberCountLabel(memberCount)}
              </p>
            </div>

            {/* Action slot — kebab only. Hidden entirely for read-only
                viewers (no `canManagePermissionTemplates`). On archived
                roles the kebab also surfaces a primary Restore. */}
            {canManage ? (
              <div className="flex shrink-0 items-center gap-2">
                {isArchived ? (
                  <button
                    type="button"
                    onClick={handleRestore}
                    disabled={restore.isPending}
                    className="inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
                  >
                    {restore.isPending ? "Restoring..." : "Restore"}
                  </button>
                ) : null}

                <DropdownMenu>
                  <DropdownMenuTrigger
                    aria-label={`Actions for ${role.name}`}
                    className="inline-flex size-8 items-center justify-center rounded-md border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[popup-open]:bg-accent data-[popup-open]:text-foreground"
                  >
                    <MoreVertical className="size-4" aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="min-w-[10rem]"
                  >
                    <DropdownMenuItem onClick={onRename}>
                      Rename
                    </DropdownMenuItem>
                    {isArchived ? null : archiveDisabled ? (
                      <TooltipProvider delay={150}>
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <span
                                className="block"
                                aria-label="Archive (disabled — last active role)"
                              />
                            }
                          >
                            <DropdownMenuItem
                              disabled
                              variant="destructive"
                              title={archiveHint}
                            >
                              Archive
                            </DropdownMenuItem>
                          </TooltipTrigger>
                          <TooltipContent>{archiveHint}</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    ) : (
                      <DropdownMenuItem
                        onClick={onArchive}
                        variant="destructive"
                      >
                        Archive
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function formatMemberCountLabel(count: number): string {
  if (count === 0) return "No members on this role yet.";
  if (count === 1) return "1 member on this role.";
  return `${count} members on this role.`;
}

function StatusBadge({ isArchived }: { isArchived: boolean }) {
  if (isArchived) {
    return (
      <Badge
        variant="outline"
        className="text-[10px] uppercase tracking-wide"
      >
        Archived
      </Badge>
    );
  }
  return (
    <Badge
      variant="secondary"
      className="text-[10px] uppercase tracking-wide"
    >
      Active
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
