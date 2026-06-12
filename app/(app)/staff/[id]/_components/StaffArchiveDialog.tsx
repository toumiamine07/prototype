// app/(app)/staff/[id]/_components/StaffArchiveDialog.tsx
//
// Slice 3 / Phase 7 — Archive Staff confirmation dialog (M2 + M3).
//
// **The unique-to-Slice-3 surface.** Single dialog component, two
// variants picked automatically from the staff record's linked-user
// state. Variant logic lives INSIDE the dialog so the call site only
// has to pass `staff` + the resolved `linkedUser` (already in scope on
// the detail page).
//
//   M2 — "archive-linked" (3-option):
//     Shown when staff has a linkedUserId AND the linked user is
//     currently `active` (not suspended / archived / undefined).
//     Three buttons:
//       1) "Just archive contact"           → archive staff only
//       2) "Archive AND suspend user access" → archive staff + suspend user
//       3) "Cancel"
//     Both contact and user records remain in storage; only statuses
//     change. The dialog says so explicitly in the helper copy.
//
//   M3 — "archive-simple" (2-option):
//     Shown when there is no linked user, OR the linked user is already
//     suspended / archived. The 3rd option ("suspend user") would be a
//     no-op so we collapse to a simple confirm.
//     Two buttons:
//       1) "Archive"   → archive staff only
//       2) "Cancel"
//
// Both variants route through their respective Phase 0 / Phase 7
// mutations (`useArchiveStaff` for simple; `useArchiveStaffWithUserSuspension`
// for the dual-store path even on the "just archive contact" branch of M2
// — using one handler for both M2 branches keeps the AUDIT marker call
// site uniform). On success: close the dialog + fire the right toast +
// caches invalidate (the page re-renders with the archived state).
//
// **Restore is intentionally NOT in this dialog.** Per the plan brief,
// restore is benign and ships as a direct mutation with a toast and no
// confirmation prompt (Slice 2 office-type-restore parity). The detail
// page's header swaps the "Archive" button for a "Restore" button on
// archived staff and wires it straight to `useRestoreStaff`.
//
// No new shadcn primitives — uses existing `Dialog`, `Button`.
// No hex codes; Tailwind tokens + shadcn variants only.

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
import {
  useArchiveStaff,
  useArchiveStaffWithUserSuspension,
} from "@/lib/hooks/useStaff";
import type { StaffContact, User } from "@/lib/api/types";

interface StaffArchiveDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  staff: StaffContact;
  /** The linked User record if `staff.linkedUserId` resolves; undefined
   * otherwise. The dialog uses this to (a) pick the M2 vs M3 variant
   * and (b) reference the user's email in the M2 helper copy. */
  linkedUser: User | undefined;
}

/**
 * Variant picker. Surfaces the M2 3-option modal only when there is a
 * linked user AND that user is currently `active` (signed-in or
 * sign-in-ready). All other linked-user states fall through to M3 —
 * including the race-condition case where the linked user is already
 * suspended (the M2 "suspend" option would be a no-op there).
 */
function pickVariant(
  staff: StaffContact,
  linkedUser: User | undefined,
): "archive-linked" | "archive-simple" {
  if (!staff.linkedUserId) return "archive-simple";
  if (!linkedUser) return "archive-simple";
  // Mirror what `userAccountState === 'active'` represents on the staff
  // side: the linked user can currently sign in (state === 'activated').
  // 'seeded' is the pre-onboarding pick-a-user state from Slice 1; treat
  // it the same as active for safety so the suspend option is exposed.
  if (linkedUser.state === "activated" || linkedUser.state === "seeded") {
    return "archive-linked";
  }
  return "archive-simple";
}

export function StaffArchiveDialog({
  open,
  onOpenChange,
  staff,
  linkedUser,
}: StaffArchiveDialogProps) {
  const variant = pickVariant(staff, linkedUser);
  const archiveSimple = useArchiveStaff();
  const archiveDual = useArchiveStaffWithUserSuspension();

  // Submit-error slot for unexpected mutation rejections (mock layer
  // doesn't fail in practice; the path is wired for completeness +
  // Slice 2 parity).
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isPending = archiveSimple.isPending || archiveDual.isPending;
  const fullName = `${staff.firstName} ${staff.lastName}`;

  function close() {
    setSubmitError(null);
    onOpenChange(false);
  }

  // --- M3 simple path ---------------------------------------------------
  async function handleArchiveSimple() {
    setSubmitError(null);
    try {
      await archiveSimple.mutateAsync(staff.id);
      toast.success("Staff archived.");
      close();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not archive this staff contact. Please try again.",
      );
    }
  }

  // --- M2 "just archive contact" branch --------------------------------
  // Routes through the dual-store handler with `suspendUser: false` so
  // the AUDIT call site is uniform with the suspend branch. The handler
  // is a no-op on the user store when the flag is false.
  async function handleArchiveContactOnly() {
    setSubmitError(null);
    try {
      await archiveDual.mutateAsync({
        staffContactId: staff.id,
        suspendUser: false,
      });
      toast.success("Staff archived. User access kept.");
      close();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not archive this staff contact. Please try again.",
      );
    }
  }

  // --- M2 "archive AND suspend" branch ---------------------------------
  async function handleArchiveAndSuspend() {
    setSubmitError(null);
    try {
      const result = await archiveDual.mutateAsync({
        staffContactId: staff.id,
        suspendUser: true,
      });
      // Race-condition guard surfaced in the toast: if the user was
      // already suspended at handler entry, the handler's
      // `userWasSuspended` returns false (no actual transition). Use a
      // distinct toast so the admin knows nothing changed on the user
      // side. PRD §9.3.
      if (result.userWasSuspended) {
        toast.success("Staff archived. User access suspended.");
      } else {
        toast.success("Staff archived. User access was already suspended.");
      }
      close();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not archive this staff contact. Please try again.",
      );
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isPending && !next) return; // block close while a write is in flight
        onOpenChange(next);
      }}
    >
      <DialogContent>
        {variant === "archive-linked" ? (
          <ArchiveLinkedBody
            name={fullName}
            linkedEmail={linkedUser?.email ?? "(unknown email)"}
            isPending={isPending}
            submitError={submitError}
            onJustArchiveContact={handleArchiveContactOnly}
            onArchiveAndSuspend={handleArchiveAndSuspend}
            onCancel={close}
          />
        ) : (
          <ArchiveSimpleBody
            name={fullName}
            isPending={isPending}
            submitError={submitError}
            onArchive={handleArchiveSimple}
            onCancel={close}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------- M2 (3-option) ------------------------------------------------

function ArchiveLinkedBody({
  name,
  linkedEmail,
  isPending,
  submitError,
  onJustArchiveContact,
  onArchiveAndSuspend,
  onCancel,
}: {
  name: string;
  linkedEmail: string;
  isPending: boolean;
  submitError: string | null;
  onJustArchiveContact: () => void;
  onArchiveAndSuspend: () => void;
  onCancel: () => void;
}) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>Archive {name}?</DialogTitle>
        <DialogDescription>
          {name} has an active user account ({linkedEmail}) that can sign in.
          What should happen to their system access?
        </DialogDescription>
      </DialogHeader>

      {/* Stacked buttons so each option's label has room to breathe and
          the reader can scan top-to-bottom (vs. squeezing three buttons
          into a single row). */}
      <div className="flex flex-col gap-2 pt-1">
        <Button
          type="button"
          variant="destructive"
          onClick={onArchiveAndSuspend}
          disabled={isPending}
          className="justify-start"
        >
          Archive AND suspend user access
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onJustArchiveContact}
          disabled={isPending}
          className="justify-start"
        >
          Just archive contact
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        Both records are preserved either way. You can restore the staff
        contact at any time, and the user can be reactivated later.
      </p>

      {submitError ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {submitError}
        </p>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={isPending}
        >
          Cancel
        </Button>
      </DialogFooter>
    </>
  );
}

// ---------- M3 (simple) --------------------------------------------------

function ArchiveSimpleBody({
  name,
  isPending,
  submitError,
  onArchive,
  onCancel,
}: {
  name: string;
  isPending: boolean;
  submitError: string | null;
  onArchive: () => void;
  onCancel: () => void;
}) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>Archive {name}?</DialogTitle>
        <DialogDescription>
          Archiving will move {name} out of the active directory. Past records
          and audit history stay intact, and you can restore them at any time.
        </DialogDescription>
      </DialogHeader>

      {submitError ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {submitError}
        </p>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="destructive"
          onClick={onArchive}
          disabled={isPending}
        >
          {isPending ? "Archiving..." : "Archive"}
        </Button>
      </DialogFooter>
    </>
  );
}
