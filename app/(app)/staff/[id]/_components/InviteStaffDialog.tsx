// app/(app)/staff/[id]/_components/InviteStaffDialog.tsx
//
// Slice 4 / Phase 2 — Invite Staff dialog (M1).
// Slice 5 / Phase 8 — Permission template auto-resolution wired.
// Slice 10 / Phase A — Reframed as labeled steps (Who -> Template ->
//   Send) with an inline "+ Create new template" affordance.
// Slice 13 — Option B unification. The "Permission template" step is
//   GONE. Role and Permission Template are now a single user-facing
//   concept: "Role". The staff's role drives the title shown in Step 1
//   AND the permission bundle that ships with the invitation (silent
//   auto-resolution per PRD §5.8 priority). Per-user overrides happen
//   on Settings -> Roles & Permissions -> Members after accept.
//
// Per per-slice PRD §5.2 + plan §Phase 2 (Slice 4) and §Phase 8 +
// per-slice PRD §5.8 (Slice 5). Triggered from `LinkedUserAccountCard`
// when the staff's `userAccountState === 'no_user'` and the admin
// clicks "Invite to system".
//
// Behavior contract:
//   1. Read-only confirmation block — staff name, role (roleName,
//      carries any "(Archived)" suffix from Slice 3 doctrine), office.
//   2. Email field — pre-filled from `staff.email`, required, validated.
//      Permission template is resolved silently via the PRD §5.8
//      priority order:
//        (a) Active template with `defaultForRoleId === staff.roleId`.
//        (b) Linked User default template (constant id).
//        (c) First active template alphabetically (defensive).
//      Defensive: if zero active templates exist, Send is blocked with
//      a destructive error pointing to Roles & Permissions.
//   3. On Send:
//        - useCreateInvitation({ staffContactId, invitedToEmail,
//          invitedByUserId: currentUser.id,
//          permissionTemplateId: <auto-resolved> })
//        - Close dialog + toast "Invitation sent — preview opens."
//        - router.push(`/accept-invite/${token}?preview=true`)
//
// Cancel / ESC / backdrop click:
//   - If Email field has been edited from its pre-filled value (the only
//     editable field in the dialog) → window.confirm("Discard changes?")
//     matching the Slice 3 StaffFormDialog pattern.
//   - Otherwise (clean) → close silently.
//
// Defensive notes:
//   - The handler short-circuits on a race where the staff already has an
//     active linked user in a non-`seeded` state (per Phase 0 handler
//     code). The dialog surfaces the thrown error message in an inline
//     destructive panel and keeps the dialog open so the admin can
//     close cleanly.
//   - If the staff has no email pre-filled, the inline error fires on
//     Send rather than blocking the dialog from opening — PM-friendly.

"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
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
import { emailField } from "@/app/(app)/onboarding/_lib/validators";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import { useCreateInvitation } from "@/lib/hooks/useInvitations";
import { useOffices } from "@/lib/hooks/useOffices";
import { useTemplates } from "@/lib/hooks/useTemplates";
import { useSession } from "@/components/app/session/SessionProvider";
import { PERMISSION_TEMPLATE_LINKED_USER_ID } from "@/lib/api/permissions";
import type { PermissionTemplate, StaffContact } from "@/lib/api/types";

interface InviteStaffDialogProps {
  staff: StaffContact;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Outer wrapper — owns the <Dialog> mount + dirty-cancel intercept. The
 * inner form body is conditionally rendered on `open` so all per-open
 * form state (email draft, error flags) is initialized via `useState`
 * initializers rather than a reset-effect (sidesteps the
 * `react-hooks/set-state-in-effect` lint rule).
 *
 * The dirty-cancel intercept lives at the parent so it can hook into
 * Radix's `onOpenChange` — that's the unified close path for the X
 * button, ESC key, and backdrop click. The body reports its dirty state
 * via a shared ref so the parent's callback can read the latest value
 * synchronously without prop-threading state up and down.
 */
export function InviteStaffDialog({
  staff,
  open,
  onOpenChange,
}: InviteStaffDialogProps) {
  // Shared dirty flag — body writes on every email keystroke; parent
  // reads on close intent. A ref (not state) so writes don't trigger
  // re-renders and reads are always current.
  const dirtyRef = useRef(false);

  function handleOpenChange(next: boolean) {
    if (next) {
      // Fresh open — clear any stale dirty flag from a prior session
      // before the body remounts with default values.
      dirtyRef.current = false;
      onOpenChange(true);
      return;
    }
    if (dirtyRef.current) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    dirtyRef.current = false;
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {open ? (
        <InviteStaffDialogBody
          staff={staff}
          onOpenChange={onOpenChange}
          dirtyRef={dirtyRef}
        />
      ) : null}
    </Dialog>
  );
}

interface InviteStaffDialogBodyProps {
  staff: StaffContact;
  onOpenChange: (open: boolean) => void;
  dirtyRef: React.MutableRefObject<boolean>;
}

function InviteStaffDialogBody({
  staff,
  onOpenChange,
  dirtyRef,
}: InviteStaffDialogBodyProps) {
  const router = useRouter();
  const { currentUser } = useSession();
  const officesQuery = useOffices();
  const createInvitation = useCreateInvitation();
  // Active templates only — Slice 13 silently auto-resolves the right
  // one. The picker UI is gone (Option B unification); we still need
  // the query to feed `suggestedTemplateId` for the send call.
  const templatesQuery = useTemplates({ includeArchived: false });

  // Pre-fill from staff.email. Editable per PRD §5.2. Captured once at
  // mount; remounting on each open via the parent's conditional render
  // is what gives us fresh defaults between dialog opens.
  const initialEmail = staff.email ?? "";
  const [email, setEmail] = useState(initialEmail);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const activeTemplates = useMemo<PermissionTemplate[]>(
    () => templatesQuery.data ?? [],
    [templatesQuery.data],
  );

  // Pre-selection rule per per-slice PRD §5.8:
  //   1. Active template with `defaultForRoleId === staff.roleId`.
  //   2. Linked User default (constant id).
  //   3. First active template alphabetically (defensive).
  // Returns undefined only when there are zero active templates
  // (zero-templates is gated at Send time below).
  const effectiveTemplateId = useMemo<string | undefined>(() => {
    if (activeTemplates.length === 0) return undefined;
    const roleMatch = activeTemplates.find(
      (t) => t.defaultForRoleId === staff.roleId,
    );
    if (roleMatch) return roleMatch.id;
    const linkedUserDefault = activeTemplates.find(
      (t) => t.id === PERMISSION_TEMPLATE_LINKED_USER_ID,
    );
    if (linkedUserDefault) return linkedUserDefault.id;
    return [...activeTemplates].sort((a, b) =>
      a.name.localeCompare(b.name),
    )[0]?.id;
  }, [activeTemplates, staff.roleId]);

  const hasZeroActiveTemplates =
    !templatesQuery.isLoading && activeTemplates.length === 0;

  // Office display. Falls back to a muted "—" if the staff has no
  // officeId set (defensive — Slice 3 M1 requires office at create, so
  // post-Slice-3 staff always have one; older test mutations might not).
  const officeName = useMemo(() => {
    if (!staff.officeId) return "—";
    const offices = officesQuery.data ?? [];
    const office = offices.find((o) => o.id === staff.officeId);
    if (!office) return "—";
    return office.status === "archived"
      ? `${office.name} (Archived)`
      : office.name;
  }, [staff.officeId, officesQuery.data]);

  const isPending = createInvitation.isPending;

  /**
   * Update local state + sync dirty flag to the parent's ref. Centralized
   * here so the ref write happens in an event handler (not during render
   * — `react-hooks/refs` forbids the latter).
   */
  function handleEmailChange(next: string) {
    setEmail(next);
    dirtyRef.current = next !== initialEmail;
    if (emailError) setEmailError(null);
  }

  function validateEmail(value: string): string | null {
    // Required + format. Reuses the Slice 1 validator for consistency.
    return emailField(value, { required: true, label: "Email" });
  }

  async function handleSend() {
    if (!currentUser) {
      // Defensive — the linked-user card only renders this dialog
      // inside the /staff/[id] tree which is RouteGuard-protected. If
      // currentUser is null, do nothing rather than throw.
      return;
    }
    // Zero-active-templates defensive gate. Should be unreachable
    // post-seed; surfaces a clear admin action when every role's
    // permission bundle has been archived.
    if (hasZeroActiveTemplates) {
      setSubmitError(
        "Add an active role with permissions before inviting users. Go to Settings → Roles & Permissions.",
      );
      return;
    }
    const v = validateEmail(email);
    setEmailError(v);
    if (v) return;

    setSubmitError(null);
    try {
      const result = await createInvitation.mutateAsync({
        staffContactId: staff.id,
        invitedToEmail: email.trim(),
        invitedByUserId: currentUser.id,
        // Slice 13 — silently auto-resolved from staff.roleId per PRD
        // §5.8 priority order (see effectiveTemplateId memo above). The
        // admin never sees this id; the Role they picked at staff
        // creation drives it. Should be defined unless the
        // hasZeroActiveTemplates gate fired above.
        permissionTemplateId: effectiveTemplateId,
      });
      // Decided toast copy (documented): mirrors the PRD §5.2 step 5
      // wording, kept short for Sonner's single-line layout.
      toast.success("Invitation sent — preview opens.");
      // Clear dirty flag so a follow-up reopen (or any stray close
      // intercept) doesn't trigger a misleading Discard prompt.
      dirtyRef.current = false;
      // Close the dialog BEFORE the router push so the modal overlay
      // doesn't briefly cover the destination route.
      onOpenChange(false);
      // Route to the acceptance preview. Phase 3 builds the page; in
      // Phase 2 this renders Next.js 404 — expected behavior documented
      // in CHANGELOG.md.
      router.push(`/accept-invite/${result.invitation.token}?preview=true`);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not send the invitation. Please try again.",
      );
    }
  }

  const fullName = `${staff.firstName} ${staff.lastName}`;

  /**
   * Cancel button — same dirty-check the parent applies to X/ESC/outside.
   * Routed through the parent's onOpenChange so the unified intercept
   * fires (window.confirm).
   */
  function handleCancelClick() {
    // Mirror the parent's Radix-onOpenChange intercept so the X button
    // and the Cancel button behave identically.
    if (dirtyRef.current) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    dirtyRef.current = false;
    onOpenChange(false);
  }

  return (
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Invite {fullName} to the platform</DialogTitle>
          <DialogDescription>
            Send an invitation link so {staff.firstName} can set up a user
            account and sign in.
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex-1 space-y-5 overflow-y-auto px-1">
          {/* Step 1 — Who you're inviting.
              Read-only confirmation block. No separator above (first
              step). The heading uses the Slice 9.5 type scale for
              uppercase section headings. */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Step 1 &middot; Who you&apos;re inviting
            </h3>
            <div className="rounded-lg border bg-muted/30 p-3">
              <dl className="grid grid-cols-[7rem_1fr] gap-y-1.5 text-sm">
                <dt className="text-muted-foreground">Name</dt>
                <dd className="font-medium text-foreground">{fullName}</dd>
                <dt className="text-muted-foreground">Role</dt>
                <dd className="font-medium text-foreground">{staff.roleName}</dd>
                <dt className="text-muted-foreground">Office</dt>
                <dd className="font-medium text-foreground">{officeName}</dd>
              </dl>
            </div>
          </section>

          {/* Step 2 — Send invite.
              Slice 9.8 + 13 — the prior "Step 2 · Permission template"
              picker was removed in favor of silent auto-resolution per
              PRD §5.3 (single "Role" concept). The user's role drives
              both the title shown in Step 1 AND the permission bundle
              that ships with the invitation. The auto-resolution logic
              still runs (suggestedTemplateId -> effectiveTemplateId);
              the picker is just hidden. If an admin needs a non-default
              permission set for this specific user, they apply per-user
              overrides on Settings -> Roles & Permissions -> Members
              after the invite is accepted.

              Zero-active-templates is still a defensive gate at submit
              time (handleSend); the empty-state banner that used to live
              in Step 2 is gone since the picker is gone.

              Email field + post-send helper line live here; the Send
              button itself stays in the DialogFooter where users
              expect it. */}
          <section className="space-y-2 border-t pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Step 2 &middot; Send invite
            </h3>
            <div className="space-y-1.5">
              <Label htmlFor="invite-email">
                Send invitation to
                <span className="text-destructive" aria-hidden>
                  *
                </span>
              </Label>
              <Input
                id="invite-email"
                type="email"
                value={email}
                onChange={(e) => handleEmailChange(e.target.value)}
                aria-invalid={!!emailError}
                placeholder="name@example.com"
              />
              <FieldError message={emailError} />
              <p className="text-xs text-muted-foreground">
                An invitation link will be created for this address.
                After sending, you&apos;ll see the acceptance page
                preview so you know what {staff.firstName} will receive.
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
          </section>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleCancelClick}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSend}
            disabled={isPending || hasZeroActiveTemplates}
            title={
              hasZeroActiveTemplates
                ? "Add an active role with permissions first"
                : undefined
            }
          >
            {isPending ? "Sending..." : "Send invitation"}
          </Button>
        </DialogFooter>

      </DialogContent>
  );
}
