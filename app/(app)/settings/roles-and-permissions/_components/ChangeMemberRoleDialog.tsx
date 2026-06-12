// app/(app)/settings/roles-and-permissions/_components/ChangeMemberRoleDialog.tsx
//
// Slice 9.8 / Phase 4 — "Change role" dialog for the unified Members
// tab. Adapted from `ChangeTemplateDialog` (Slice 5) but rewired to
// operate on `StaffContact.roleId` via `useSetMemberRole` rather than
// on `User.permissionTemplateId`.
//
// UI behavior:
//   - Active-only role picker. Archived roles are excluded — same
//     posture as ChangeTemplateDialog with templates (no surprise
//     "Archived" suffix on the picker; reassignment to an archived
//     role would re-surface its name in /staff rows with the
//     (Archived) marker, which we don't want admins to do by accident).
//   - Pre-selects current role id; Save disabled until a different
//     option is picked.
//   - Helper text mirrors the change-template copy: "Switching roles
//     preserves {firstName}'s existing direct overrides" — same
//     resolver behavior since the override store is keyed on
//     (userId, permissionId), independent of role.
//   - Save → `useSetMemberRole.mutateAsync` → toast → close.
//   - Cancel: window.confirm("Discard changes?") when dirty.

"use client";

import { useEffect, useMemo, useState } from "react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSetMemberRole } from "@/lib/hooks/useRolesAndPermissions";
import type { StaffContact, StaffRole } from "@/lib/api/types";

interface ChangeMemberRoleDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  /** The staff record whose `roleId` will be patched. */
  staff: StaffContact;
  /** All roles — archived ones are filtered out for the picker but
   *  passed through so the "Currently on" chip can resolve a role name
   *  even if the staff is currently sitting on an archived role. */
  roles: StaffRole[];
  /** Optional actor for the underlying updateStaff handler's audit. */
  actorUserId?: string | null;
}

export function ChangeMemberRoleDialog({
  open,
  onOpenChange,
  staff,
  roles,
  actorUserId,
}: ChangeMemberRoleDialogProps) {
  const setMemberRole = useSetMemberRole();

  const activeRoles = useMemo<StaffRole[]>(
    () => roles.filter((r) => r.status === "active"),
    [roles],
  );

  const currentRole = useMemo<StaffRole | undefined>(
    () => roles.find((r) => r.id === staff.roleId),
    [roles, staff.roleId],
  );

  const currentRoleId = currentRole?.id ?? "";

  const [pickedRoleId, setPickedRoleId] = useState<string>(currentRoleId);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Re-hydrate on each open so reopening on the same staff reflects
  // the current role (in case it changed underneath via another tab).
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPickedRoleId(currentRoleId);
    setSubmitError(null);
  }, [open, currentRoleId]);

  const dirty = pickedRoleId !== currentRoleId && pickedRoleId !== "";

  const firstName = staff.firstName.trim() || "this member";

  async function handleSave() {
    if (!dirty) return;
    setSubmitError(null);
    try {
      await setMemberRole.mutateAsync({
        staffId: staff.id,
        newRoleId: pickedRoleId,
        actorUserId: actorUserId ?? null,
      });
      toast.success(`Role changed for ${firstName}.`);
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not change role. Please try again.",
      );
    }
  }

  function attemptClose(next: boolean) {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (dirty) {
      const okToClose = window.confirm("Discard changes?");
      if (!okToClose) return;
    }
    onOpenChange(false);
  }

  const isBusy = setMemberRole.isPending;

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change role for {firstName}</DialogTitle>
          <DialogDescription>
            Switching roles preserves {firstName}&apos;s existing direct
            permission overrides. Their effective permissions will recompute
            based on the new role plus those overrides.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {currentRole ? (
            <p className="text-xs text-muted-foreground">
              Currently on:{" "}
              <span className="font-medium text-foreground">
                {currentRole.name}
              </span>
              {currentRole.status === "archived" ? (
                <span className="ml-1 italic">(Archived)</span>
              ) : null}
              .
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              No role currently assigned.
            </p>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="change-member-role-select">New role</Label>
            <Select
              value={pickedRoleId ?? ""}
              onValueChange={(v) => setPickedRoleId(v as string)}
              disabled={isBusy}
            >
              <SelectTrigger
                id="change-member-role-select"
                className="w-full"
              >
                <SelectValue placeholder="Pick a role" />
              </SelectTrigger>
              <SelectContent>
                {activeRoles.length === 0 ? (
                  <SelectItem value="__none__" disabled>
                    No active roles
                  </SelectItem>
                ) : (
                  activeRoles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          {submitError ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {submitError}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => attemptClose(false)}
            disabled={isBusy}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isBusy || !dirty}
            title={!dirty ? "Pick a different role to save" : undefined}
          >
            {isBusy ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
