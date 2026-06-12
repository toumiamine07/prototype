// app/(app)/settings/roles-and-permissions/_components/AddRoleDialog.tsx
//
// Slice 9.8 / Phase 2 — Single-field "Add role" dialog for the unified
// Roles & Permissions surface. Name-only by design (Plan §1 D5): the
// new role lands on the role detail page where the admin tunes its
// permissions in the full matrix. Stuffing 70 permissions into a modal
// would force a scrolling-inside-scrolling pattern (bad UX).
//
// Validation mirrors `StaffRoleFormDialog` (Slice 3) — case-insensitive
// dedupe against the full role list (active + archived per PRD §5.7).
//
// On submit: `useAddRole()` runs the composite (addStaffRole →
// createPermissionTemplate → setTemplateDefaultForRole). On success
// the dialog closes and the page router pushes to the new role detail
// URL (Phase 3 will own the matrix UI; Phase 2 routes to a placeholder).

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
import { useAddRole } from "@/lib/hooks/useRolesAndPermissions";
import { DUPLICATE_PERMISSION_TEMPLATE_ERROR } from "@/lib/api/mock/handlers";

interface AddRoleDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  /** Fires after the composite succeeds. Page uses this to route to
   *  `/settings/roles-and-permissions/roles/[newRoleId]`. */
  onAdded?: (result: { roleId: string; templateId: string }) => void;
}

export function AddRoleDialog({
  open,
  onOpenChange,
  onAdded,
}: AddRoleDialogProps) {
  const allRolesQuery = useStaffRoles({ includeArchived: true });
  const addRole = useAddRole();

  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName("");
    setError(null);
    setSubmitError(null);
    setDirty(false);
    queueMicrotask(() => {
      inputRef.current?.focus();
    });
  }, [open]);

  function validate(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) return "Role name is required.";
    const all = allRolesQuery.data ?? [];
    const lower = trimmed.toLowerCase();
    const conflict = all.find((r) => r.name.toLowerCase() === lower);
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
      const result = await addRole.mutateAsync({ name: trimmed });
      toast.success("Role added.");
      setDirty(false);
      onOpenChange(false);
      onAdded?.(result);
    } catch (err) {
      // Plan §5 risk #3 — a hidden orphan template can share the name;
      // the template-creation step throws DUPLICATE_PERMISSION_TEMPLATE_
      // ERROR after the role is already created. Surface helpful copy
      // without revealing the hidden template.
      if (
        err instanceof Error &&
        err.message === DUPLICATE_PERMISSION_TEMPLATE_ERROR
      ) {
        setSubmitError(
          `A template with this name already exists. Try a different role name.`,
        );
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : "Could not add the role. Please try again.",
        );
      }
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

  const isBusy = addRole.isPending;

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add role</DialogTitle>
          <DialogDescription>
            Name the role. You&apos;ll set its permissions on the next
            screen.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="add-role-name">
              Role name
              <span className="text-destructive" aria-hidden>
                {" "}
                *
              </span>
            </Label>
            <Input
              id="add-role-name"
              ref={inputRef}
              value={name}
              onChange={(e) => setNameField(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isBusy) {
                  e.preventDefault();
                  void handleSave();
                }
              }}
              placeholder="e.g. Senior Estimator, Welding Lead"
              aria-invalid={!!error}
              autoComplete="off"
              maxLength={120}
            />
            <FieldError message={error} />
            <p className="text-xs text-muted-foreground">
              New roles start with all permissions denied. You&apos;ll opt
              the role into specific permissions on the next screen.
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
            {isBusy ? "Adding..." : "Add role"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
