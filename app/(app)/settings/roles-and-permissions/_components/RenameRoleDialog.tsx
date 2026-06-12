// app/(app)/settings/roles-and-permissions/_components/RenameRoleDialog.tsx
//
// Slice 9.8 / Phase 2 — Rename dialog for the unified Roles &
// Permissions surface. Renames the StaffRole only — the linked
// PermissionTemplate keeps its name (Plan §4 decision: template names
// are internal in the unified view).
//
// Validation mirrors `StaffRoleFormDialog`: case-insensitive dedupe vs
// active + archived, with the current role's name skipped so an
// unchanged save is an idempotent no-op (toast still fires).
//
// Rename cascade: `useRenameRole` invalidates staffRoleKeys.all + the
// staff list + userKeys.all, so /staff list rows and any open
// /staff/[id] page repaint with the new label (single propagation site
// lives in the handler — see useRolesAndPermissions.ts).

"use client";

import { useEffect, useRef, useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import { useStaffRoles } from "@/lib/hooks/useStaffRoles";
import { useRenameRole } from "@/lib/hooks/useRolesAndPermissions";
import type { StaffRole } from "@/lib/api/types";

interface RenameRoleDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  role: StaffRole;
}

export function RenameRoleDialog({
  open,
  onOpenChange,
  role,
}: RenameRoleDialogProps) {
  const allRolesQuery = useStaffRoles({ includeArchived: true });
  const renameRole = useRenameRole();

  const [name, setName] = useState(role.name);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(role.name);
    setError(null);
    setSubmitError(null);
    setDirty(false);
    queueMicrotask(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.select();
    });
  }, [open, role]);

  function validate(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) return "Role name is required.";
    const all = allRolesQuery.data ?? [];
    const lower = trimmed.toLowerCase();
    const conflict = all.find((r) => {
      if (r.id === role.id) return false;
      return r.name.toLowerCase() === lower;
    });
    if (conflict) {
      return `A role named "${trimmed}" already exists.`;
    }
    return null;
  }

  async function handleSave() {
    const trimmed = name.trim();
    const v = validate(name);
    setError(v);
    if (v) return;

    try {
      await renameRole.mutateAsync({ roleId: role.id, name: trimmed });
      toast.success("Role renamed.");
      setDirty(false);
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not rename the role. Please try again.",
      );
    }
  }

  function setNameField(value: string) {
    setName(value);
    setDirty(true);
    if (error) setError(null);
  }

  function attemptClose(next: boolean) {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (dirty) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    onOpenChange(false);
  }

  const isBusy = renameRole.isPending;

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rename role</DialogTitle>
          <DialogDescription>
            Update the name shown for this role.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="rename-role-name">
              Role name
              <span className="text-destructive" aria-hidden>
                {" "}
                *
              </span>
            </Label>
            <Input
              id="rename-role-name"
              ref={inputRef}
              value={name}
              onChange={(e) => setNameField(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isBusy) {
                  e.preventDefault();
                  void handleSave();
                }
              }}
              placeholder="e.g. Senior Estimator"
              aria-invalid={!!error}
              autoComplete="off"
              maxLength={120}
            />
            <FieldError message={error} />
            <p className="text-xs text-muted-foreground">
              Renaming this role updates the label on every staff member
              that uses it.
            </p>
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
          <Button type="button" onClick={handleSave} disabled={isBusy}>
            {isBusy ? "Saving..." : "Rename"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
