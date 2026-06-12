// app/(app)/settings/roles-and-permissions/_components/ArchiveRoleDialog.tsx
//
// Slice 9.8 / Phase 2 — Archive confirmation dialog for the unified
// Roles & Permissions surface. Composite archive: drops the StaffRole
// then the linked PermissionTemplate, with rollback on partial failure
// (see useArchiveRole in `lib/hooks/useRolesAndPermissions.ts`).
//
// Two copy variants based on usage count:
//   - In-use (usageCount > 0): explains the consequences for the N
//     linked active members. Per Plan §1.4 the linked template is also
//     archived, which leaves those members without a default template
//     (their resolver falls back to default-deny).
//   - Unused (usageCount === 0): lighter copy, "You can restore it
//     later."
//
// Last-active guard: the page-level kebab disables Archive when this is
// the only active role, so users shouldn't normally see this dialog in
// that state. The handler still throws LAST_ACTIVE_STAFF_ROLE_ERROR (or
// LAST_ACTIVE_PERMISSION_TEMPLATE_ERROR from the template leg) as a
// backstop — we surface either as a focused toast and close the dialog.

"use client";

import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  LAST_ACTIVE_STAFF_ROLE_ERROR,
  LAST_ACTIVE_PERMISSION_TEMPLATE_ERROR,
} from "@/lib/api/mock/handlers";
import { useArchiveRole } from "@/lib/hooks/useRolesAndPermissions";
import type { StaffRole } from "@/lib/api/types";

interface ArchiveRoleDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  role: StaffRole;
  /** Count of ACTIVE members currently using this role. */
  usageCount: number;
  /** Linked default template id, when one exists. Passed through to
   *  the composite archive so the template leg fires too. */
  linkedTemplateId: string | null;
}

export function ArchiveRoleDialog({
  open,
  onOpenChange,
  role,
  usageCount,
  linkedTemplateId,
}: ArchiveRoleDialogProps) {
  const archive = useArchiveRole();

  async function handleConfirm() {
    try {
      await archive.mutateAsync({
        roleId: role.id,
        templateId: linkedTemplateId,
      });
      toast.success("Role archived.");
      onOpenChange(false);
    } catch (err) {
      if (
        err instanceof Error &&
        err.message === LAST_ACTIVE_STAFF_ROLE_ERROR
      ) {
        toast.error(
          "Cannot archive the last active role. Add another role first.",
        );
      } else if (
        err instanceof Error &&
        err.message === LAST_ACTIVE_PERMISSION_TEMPLATE_ERROR
      ) {
        // Composite rollback already restored the StaffRole. Tell the
        // user the template-side guard tripped so they understand what
        // happened.
        toast.error(
          "Cannot archive — this role's permission template is the last active one. Archive was rolled back.",
        );
      } else {
        toast.error(
          err instanceof Error
            ? err.message
            : "Could not archive the role. Please try again.",
        );
      }
      onOpenChange(false);
    }
  }

  const inUse = usageCount > 0;
  const memberWord = usageCount === 1 ? "member" : "members";
  const verb = usageCount === 1 ? "uses" : "use";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Archive “{role.name}”?</DialogTitle>
          <DialogDescription>
            {inUse ? (
              <>
                <span className="font-medium text-foreground">
                  {usageCount} {memberWord} currently {verb} this role.
                </span>{" "}
                Archiving will remove “{role.name}” from the dropdown for
                new staff. Existing members will keep the reference but
                lose their default permissions until you assign them to
                another role. You can restore the role at any time.
              </>
            ) : (
              <>
                This role isn’t currently in use. You can restore it later
                from the “Show archived” view.
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={archive.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={archive.isPending}
          >
            {archive.isPending ? "Archiving..." : "Archive"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
