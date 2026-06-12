// app/(app)/settings/roles-and-permissions/_components/ResetMemberOverridesDialog.tsx
//
// Slice 9.8 / Phase 4 — "Reset overrides" confirmation dialog for the
// Members tab row kebab. Reuses the existing `ResetOverridesDialog`
// pattern from /staff/[id]/permissions but driven by the unified
// `useClearAllMemberOverrides` helper hook so the call site doesn't
// need to fetch + pass the override list (the helper fetches inside
// its mutationFn).
//
// Distinct from the older `ResetOverridesDialog` (Slice 5) which the
// per-member detail page in /staff/[id]/permissions uses: that variant
// receives the pre-fetched override list because the page already had
// it on hand. From the Members LIST row we only know the COUNT (via
// the aggregate `useAllUserOverrides` query), so the list-side dialog
// uses the count for copy and lets the hook re-fetch + fan out.

"use client";

import { useState } from "react";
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
import { useClearAllMemberOverrides } from "@/lib/hooks/useRolesAndPermissions";

interface ResetMemberOverridesDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  /** The user id whose overrides will be cleared. */
  userId: string;
  /** Display first name for the copy + toast. */
  firstName: string;
  /** Display role name for the "will revert to …" copy. */
  roleName: string;
  /** Known override count from the row chip. Drives copy + button label
   *  + zero-guard. The hook re-fetches the actual list inside its
   *  mutationFn so this can be slightly stale without harm. */
  overrideCount: number;
}

export function ResetMemberOverridesDialog({
  open,
  onOpenChange,
  userId,
  firstName,
  roleName,
  overrideCount,
}: ResetMemberOverridesDialogProps) {
  const clearAll = useClearAllMemberOverrides();
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleReset() {
    if (overrideCount === 0) {
      onOpenChange(false);
      return;
    }
    setSubmitError(null);
    try {
      const { clearedCount } = await clearAll.mutateAsync({ userId });
      toast.success(
        clearedCount === 1
          ? `Reset 1 override for ${firstName}.`
          : `Reset ${clearedCount} overrides for ${firstName}.`,
      );
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not reset overrides. Please try again.",
      );
    }
  }

  function attemptClose(next: boolean) {
    if (next) {
      onOpenChange(true);
      return;
    }
    onOpenChange(false);
  }

  const isBusy = clearAll.isPending;

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Clear{" "}
            {overrideCount === 1
              ? "1 custom permission"
              : `${overrideCount} custom permissions`}{" "}
            for {firstName}?
          </DialogTitle>
          <DialogDescription>
            Their permissions will revert to {roleName}&apos;s defaults. This
            action can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 text-sm text-muted-foreground">
          <p>
            {overrideCount === 1
              ? "1 direct override will be cleared."
              : `${overrideCount} direct overrides will be cleared.`}
          </p>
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
            variant="destructive"
            onClick={handleReset}
            disabled={isBusy || overrideCount === 0}
          >
            {isBusy
              ? "Resetting..."
              : overrideCount === 1
                ? "Reset 1 override"
                : `Reset ${overrideCount} overrides`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
