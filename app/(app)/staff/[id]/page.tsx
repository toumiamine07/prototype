// app/(app)/staff/[id]/page.tsx
//
// Slice 3 / Phases 4 + 5 + 6 — Staff detail page (S2).
//
// **First real entity detail route in the prototype.** The shape chosen
// here is the precedent for every future detail page (projects,
// opportunities, RFQs, etc. in later slices). Conventions:
//
//   1. Top-level back link to the parent list ("← Back to staff directory").
//   2. Header card with avatar + identity + status badges + action slot
//      on the far right (Edit toggle lives here; Archive lands in Phase 7).
//   3. Sectioned content as discrete shadcn `Card`s (Contact, Office &
//      Role, Profile picture, Linked user account, Notes). One concern
//      per card.
//   4. Read-only display by default; edit happens via a toggle that
//      swaps view → form on the SAME page. No `/staff/[id]/edit`
//      sub-route. Page-level form state with snapshot-based dirty
//      detection; Cancel uses `window.confirm("Discard changes?")`.
//      Patch-only updates (computed diff) — `useUpdateStaff` only
//      receives the fields that changed.
//   5. Form fields mirror the Add dialog (`StaffFormDialog`) where
//      applicable. Status is NOT editable here — it has its own action
//      buttons (Inactive toggle deferred; Archive lands in Phase 7).
//   6. Denormalized fields displayed directly (e.g., `staff.roleName`);
//      archived references (role / office) carry a small "(Archived)"
//      suffix in muted italic so the reader sees the reference is stale
//      without losing the reference. Mirrors Slice 2 Phase 6 office-row
//      archived-type indicator.
//   7. `notFound()` on unknown ids — Next.js 404 inside the `(app)`
//      shell, same pattern as `app/(app)/onboarding/[step]/page.tsx`.
//
// Phase 5 boundary:
//   - Edit mode is LIVE (Edit / Save / Cancel via header action slot,
//     dirty-cancel via window.confirm, patch-only updates).
//   - Form fields: first name, last name, email, phone, role, office,
//     profile picture. Status NOT editable (own action buttons).
//   - Linked user card stays read-only (Slice 4 owns link/invite UI).
//   - Archive button still a placeholder (Phase 7 owns it).
//
// Phase 6 boundary:
//   - Notes card body now mounts the live `StaffNotesLog` component
//     (second instance of the notes-log pattern per R7 — lifted from
//     `OfficeNotesLog` with minimal divergence). Composer + append-only
//     list; always interactive in BOTH view and edit modes (notes
//     additions do NOT mark the detail-page form dirty).
//   - Notes log is independent of the edit-mode toggle. Adding a note
//     while the form is in Edit mode is permitted (PRD §5.2 +
//     §9.4 — notes commit immediately via their own mutation).
//   - Card chrome (title "Notes", description "A running log for this
//     staff contact. Past notes cannot be edited.") stays on the page;
//     the inner component does not duplicate the heading.
//
// Phase 7 boundary:
//   - **Archive** button now lives in the header action slot alongside
//     Edit (view mode only; staff is active or inactive). Click opens
//     `StaffArchiveDialog` which auto-picks the M2 (3-option,
//     linked-user variant) or M3 (simple variant) flow based on the
//     staff's linked-user state. M2's "Archive AND suspend" path is the
//     dual-store mutation — see `archiveStaffWithUserSuspension` in
//     handlers.ts for the R1 + R2 contracts.
//   - **Restore** button replaces Archive in the view-mode action slot
//     when the staff is archived. No confirmation dialog — restore is
//     benign and reversible (Slice 2 office-type-restore parity). Fires
//     a toast on success.
//   - **Intentional decoupling**: restoring an archived staff whose
//     linked user is currently `suspended` does NOT auto-reactivate the
//     user. The user stays suspended; admin must reactivate separately
//     in Slice 4. This preserves the "two separate concerns" doctrine
//     (PRD §5.4 / AC-19). The Linked user account card surfaces the
//     still-suspended state honestly.
//   - Archive/Restore are hidden in Edit mode — exit Edit first.
//
// AC coverage (cumulative):
//   - AC-2  (edit + save persists, toast)
//   - AC-3  (display change post-role rename — verified live via Phase 8b)
//   - AC-4  (office move triggers staff.office_changed marker)
//   - AC-5  (archive flow + Show-archived round trip — also list-side)
//   - AC-6  (linked-user slot honestly surfaced)
//   - AC-10 (archive ↔ restore round trip preserves all other fields)
//   - AC-17 (append-only notes log per staff)
//   - AC-18a/b/c (3-option modal for linked-active staff)
//   - AC-19 (restore staff does not auto-reactivate linked user)
//   - AC-20 (audit marker for office change)
//   - AC-22 (linked-user rendering on detail surface)
//   - AC-23 (full — back link + profile picture upload round trip)
//
// The /staff/* subtree is guarded by `StaffAccessGuard` mounted in the
// sibling `layout.tsx`. The Internal Test User never reaches this page;
// Org Admin + Internal Myte Admin do.

"use client";

import { useMemo, useState } from "react";
import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImageDropzone } from "@/components/app/file-upload/ImageDropzone";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import {
  emailField,
  phoneField,
  requiredText,
} from "@/app/(app)/onboarding/_lib/validators";
import { LinkedUserBadge } from "@/app/(app)/staff/_components/LinkedUserBadge";
import { StaffNotesLog } from "@/app/(app)/staff/[id]/_components/StaffNotesLog";
import { StaffArchiveDialog } from "@/app/(app)/staff/[id]/_components/StaffArchiveDialog";
import { LinkedUserAccountCard } from "@/app/(app)/staff/[id]/_components/LinkedUserAccountCard";
import { PermissionsSummaryCard } from "@/app/(app)/staff/[id]/_components/PermissionsSummaryCard";
import {
  useRestoreStaff,
  useStaffById,
  useUpdateStaff,
} from "@/lib/hooks/useStaff";
import { useOffices } from "@/lib/hooks/useOffices";
import { useUsers } from "@/lib/hooks/useUsers";
import { useStaffRoles } from "@/lib/hooks/useStaffRoles";
import type {
  Office,
  StaffContact,
  StaffRole,
  StaffStatus,
} from "@/lib/api/types";
// Slice 7 / Phase 1 — `staffStore` retired; the patch shape is re-exported
// from the handler boundary so consumers continue to import a stable type.
import type { UpdateStaffPatch } from "@/lib/api/mock/handlers";

/** Same maxBytes the onboarding profile picture uses (Slice 1 Phase 4c). */
const PROFILE_PICTURE_MAX_BYTES = 3_000_000;

/**
 * Page-level form state shape. Mirrors the StaffFormDialog field set
 * (sans organizationId, which isn't editable). `profilePictureUrl` is
 * `null` when the user removes the picture so we can distinguish
 * "untouched" (snapshot value) from "cleared" (null).
 */
interface EditForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  roleId: string;
  officeId: string;
  profilePictureUrl: string | null;
}

interface FieldErrors {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  roleId?: string | null;
  officeId?: string | null;
  submit?: string | null;
}

function toForm(staff: StaffContact): EditForm {
  return {
    firstName: staff.firstName,
    lastName: staff.lastName,
    email: staff.email ?? "",
    phone: staff.phone ?? "",
    roleId: staff.roleId,
    officeId: staff.officeId ?? "",
    profilePictureUrl: staff.profilePictureUrl ?? null,
  };
}

/**
 * Shallow compare two form snapshots field-by-field. Simple per the
 * brief — every field is a string or null. No deep-equality concerns.
 */
function isDirty(a: EditForm, b: EditForm): boolean {
  return (
    a.firstName !== b.firstName ||
    a.lastName !== b.lastName ||
    a.email !== b.email ||
    a.phone !== b.phone ||
    a.roleId !== b.roleId ||
    a.officeId !== b.officeId ||
    a.profilePictureUrl !== b.profilePictureUrl
  );
}

/**
 * Build the patch we hand to `useUpdateStaff`. Only changed fields go
 * through — keeps the AUDIT marker payload lean and avoids unnecessary
 * cache invalidation noise. Strings are trimmed; empty strings on
 * optional fields become `undefined` so the store clears them.
 *
 * Note on `profilePictureUrl`: setting it to `null` in the form means
 * "the user removed the picture". We send `undefined` in the patch so
 * the store's spread overwrites the existing value — per the brief's
 * "store's update shape treats undefined as clear it" guidance.
 */
function diffPatch(snapshot: EditForm, next: EditForm): UpdateStaffPatch {
  const patch: UpdateStaffPatch = {};

  if (snapshot.firstName !== next.firstName) {
    patch.firstName = next.firstName.trim();
  }
  if (snapshot.lastName !== next.lastName) {
    patch.lastName = next.lastName.trim();
  }
  if (snapshot.email !== next.email) {
    patch.email = next.email.trim() || undefined;
  }
  if (snapshot.phone !== next.phone) {
    patch.phone = next.phone.trim() || undefined;
  }
  if (snapshot.roleId !== next.roleId) {
    patch.roleId = next.roleId;
    // roleName is resolved by the updateStaff handler from the registry
    // (R3 single-resolution point). We never write roleName from here.
  }
  if (snapshot.officeId !== next.officeId) {
    patch.officeId = next.officeId ?? "";
  }
  if (snapshot.profilePictureUrl !== next.profilePictureUrl) {
    patch.profilePictureUrl = next.profilePictureUrl ?? undefined;
  }

  return patch;
}

export default function StaffDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const staffQuery = useStaffById(id);
  const officesQuery = useOffices();
  const usersQuery = useUsers();
  const rolesQuery = useStaffRoles({ includeArchived: true });

  const updateStaff = useUpdateStaff();
  const restoreStaff = useRestoreStaff();

  // Edit mode state. View by default; flips on "Edit" click.
  const [mode, setMode] = useState<"view" | "edit">("view");

  // Snapshot taken when entering Edit mode — used for dirty detection
  // and for computing the patch diff on Save.
  const [snapshot, setSnapshot] = useState<EditForm | null>(null);
  const [form, setForm] = useState<EditForm | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  // Phase 7 — Archive dialog visibility. Variant (M2 vs M3) is picked
  // inside the dialog from the staff + linkedUser props.
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);

  // Wait for the staff query to resolve before deciding 404 vs render.
  // While pending, render a small skeleton card — keeps the layout
  // stable and prevents a flash of notFound() on first paint.
  if (staffQuery.isPending) {
    return <DetailSkeleton />;
  }

  const staff = staffQuery.data;
  if (!staff) {
    // Unknown id → Next.js 404 inside the (app) shell + StaffAccessGuard.
    notFound();
  }

  const offices: Office[] = officesQuery.data ?? [];
  const users = usersQuery.data ?? [];
  const roles: StaffRole[] = rolesQuery.data ?? [];

  const office = staff.officeId
    ? offices.find((o) => o.id === staff.officeId)
    : undefined;
  const officeIsArchived = office?.status === "archived";

  const role = roles.find((r) => r.id === staff.roleId);
  const roleIsArchived = role?.status === "archived";

  const linkedUser = staff.linkedUserId
    ? users.find((u) => u.id === staff.linkedUserId)
    : undefined;

  // --- Edit-mode wiring ----------------------------------------------------

  function enterEditMode() {
    if (!staff) return;
    const initial = toForm(staff);
    setSnapshot(initial);
    setForm(initial);
    setErrors({});
    setMode("edit");
  }

  function cancelEditMode() {
    if (!form || !snapshot) {
      setMode("view");
      return;
    }
    if (isDirty(snapshot, form)) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    setForm(null);
    setSnapshot(null);
    setErrors({});
    setMode("view");
  }

  function setField<K extends keyof EditForm>(key: K, value: EditForm[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    if (errors[key as keyof FieldErrors]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  function validate(next: EditForm): FieldErrors {
    return {
      firstName: requiredText(next.firstName, "First name"),
      lastName: requiredText(next.lastName, "Last name"),
      email: emailField(next.email, { required: false, label: "Email" }),
      phone: phoneField(next.phone, { required: false, label: "Phone" }),
      roleId: next.roleId ? null : "Role is required.",
      officeId: next.officeId ? null : "Office is required.",
    };
  }

  async function handleSave() {
    if (!form || !snapshot || !staff) return;

    const v = validate(form);
    setErrors(v);
    if (Object.values(v).some((m) => !!m)) return;

    const patch = diffPatch(snapshot, form);

    // No changes? Just exit edit mode silently — same effect as Cancel
    // on a clean form. Avoids a needless mutation roundtrip + toast.
    if (Object.keys(patch).length === 0) {
      setForm(null);
      setSnapshot(null);
      setMode("view");
      return;
    }

    try {
      await updateStaff.mutateAsync({ id: staff.id, patch });
      toast.success("Staff updated.");
      setForm(null);
      setSnapshot(null);
      setErrors({});
      setMode("view");
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not save changes. Please try again.",
      }));
    }
  }

  const isSaving = updateStaff.isPending;
  const isRestoring = restoreStaff.isPending;
  const isEditing = mode === "edit" && form !== null && snapshot !== null;

  // Phase 7 — Restore (no confirmation; benign + reversible).
  // Intentionally does NOT touch the linked user account — restoring a
  // staff whose user is suspended leaves the user suspended (Slice 4
  // owns user reactivation). PRD §5.4 / AC-19.
  async function handleRestore() {
    if (!staff) return;
    try {
      await restoreStaff.mutateAsync(staff.id);
      toast.success("Staff restored.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not restore this staff contact. Please try again.",
      );
    }
  }

  // --- Render --------------------------------------------------------------

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      {/* (1) Back link — top-left, muted, no chrome. Mirrors Slice 2's
            "← Back to Settings" treatment on /settings/offices. */}
      <Link
        href="/staff"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        ← Back to staff directory
      </Link>

      {/* (2) Header card — avatar + identity + badges + action slot.
            Header avatar + name reflect the saved state, not the
            in-progress edit. No live preview during edit — keeps the
            header stable while the form is in flight. */}
      <HeaderCard
        staff={staff}
        roleIsArchived={roleIsArchived}
        mode={isEditing ? "edit" : "view"}
        isSaving={isSaving}
        isRestoring={isRestoring}
        onEdit={enterEditMode}
        onSave={handleSave}
        onCancel={cancelEditMode}
        onArchive={() => setArchiveDialogOpen(true)}
        onRestore={handleRestore}
        submitError={errors.submit ?? null}
      />

      {/* (3) Contact card — view or form */}
      {isEditing && form ? (
        <ContactCardEdit form={form} errors={errors} setField={setField} />
      ) : (
        <ContactCard staff={staff} />
      )}

      {/* (4) Office & Role card — view or form */}
      {isEditing && form ? (
        <OfficeRoleCardEdit
          form={form}
          errors={errors}
          setField={setField}
          offices={offices}
          roles={roles}
          currentRoleId={staff.roleId}
          currentOfficeId={staff.officeId}
        />
      ) : (
        <OfficeRoleCard
          staff={staff}
          officeName={office?.name}
          officeIsArchived={officeIsArchived}
          roleIsArchived={roleIsArchived}
        />
      )}

      {/* (5) Profile picture card — view (preview) or form (ImageDropzone) */}
      {isEditing && form ? (
        <ProfilePictureCardEdit
          value={form.profilePictureUrl}
          onChange={(url) => setField("profilePictureUrl", url)}
        />
      ) : (
        <ProfilePictureCard
          profilePictureUrl={staff.profilePictureUrl}
          firstName={staff.firstName}
          lastName={staff.lastName}
        />
      )}

      {/* (6) Linked user account card — Slice 4 Phase 1 extracted into
            its own component. Resolves linkedUser + latestInvitation
            internally; renders one of 5 state variants per PRD §5.1.
            All CTAs in Phase 1 are stub dialogs (Invite, Cancel) or
            disabled buttons (Resend, Suspend, Reactivate). Phases 2 /
            6 / 7 wire each to its real mutation. */}
      <LinkedUserAccountCard staff={staff} />

      {/* (6b) Permissions summary card — Slice 5 Phase 6. Entry-point
            to the per-user matrix at `/staff/[id]/permissions`. Renders
            "On template: …" + override count when a user is linked;
            quiet "No user account" hint otherwise. */}
      <PermissionsSummaryCard staff={staff} />

      {/* (7) Notes card — live append-only log (Phase 6).
            Always interactive regardless of view/edit mode; notes
            additions are independent of the form's dirty state. */}
      <NotesCard staffContactId={staff.id} />

      {/* (8) Archive dialog (Phase 7) — mounted at the page level so the
            modal portal renders above all cards. The dialog itself picks
            the M2 (3-option, linked-active) vs M3 (simple) variant
            internally from the staff + linkedUser props. */}
      <StaffArchiveDialog
        open={archiveDialogOpen}
        onOpenChange={setArchiveDialogOpen}
        staff={staff}
        linkedUser={linkedUser}
      />
    </main>
  );
}

// ---------- Header ------------------------------------------------------

function HeaderCard({
  staff,
  roleIsArchived,
  mode,
  isSaving,
  isRestoring,
  onEdit,
  onSave,
  onCancel,
  onArchive,
  onRestore,
  submitError,
}: {
  staff: StaffContact;
  /** Phase 8b — when true, append a small muted-italic "(Archived)"
   * suffix next to the role-name subtitle so the reader sees the linked
   * role is stale without losing the reference (denormalized `roleName`
   * stays intact). Mirrors the same indicator on the Office & Role card
   * and on the `/staff` list row. */
  roleIsArchived: boolean;
  mode: "view" | "edit";
  isSaving: boolean;
  isRestoring: boolean;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onArchive: () => void;
  onRestore: () => void;
  submitError: string | null;
}) {
  const isArchived = staff.status === "archived";
  const initials =
    `${staff.firstName.charAt(0)}${staff.lastName.charAt(0)}`.toUpperCase();

  return (
    <Card>
      <CardContent className="px-6 py-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <Avatar size="lg" className="size-16">
              {staff.profilePictureUrl ? (
                <AvatarImage
                  src={staff.profilePictureUrl}
                  alt={`${staff.firstName} ${staff.lastName}`}
                />
              ) : null}
              <AvatarFallback className="text-base font-medium">
                {initials}
              </AvatarFallback>
            </Avatar>

            <div className="space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                {staff.firstName} {staff.lastName}
              </h1>
              <p className="text-sm text-muted-foreground">
                {staff.roleName}
                {roleIsArchived ? (
                  <span className="ml-1.5 text-xs italic">(Archived)</span>
                ) : null}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <StaffStatusBadge status={staff.status} />
                <LinkedUserBadge state={staff.userAccountState} />
              </div>
            </div>
          </div>

          {/* Action slot — view mode shows Edit + Archive (or Restore
              when archived). Edit mode shows Save + Cancel only; exit
              Edit first to archive/restore. */}
          <div className="flex shrink-0 flex-col items-end gap-2">
            {mode === "view" ? (
              <div className="flex items-center gap-2">
                {isArchived ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onRestore}
                    disabled={isRestoring}
                  >
                    {isRestoring ? "Restoring..." : "Restore"}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onArchive}
                  >
                    Archive
                  </Button>
                )}
                <Button type="button" size="sm" onClick={onEdit}>
                  Edit
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onCancel}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={onSave}
                  disabled={isSaving}
                >
                  {isSaving ? "Saving..." : "Save"}
                </Button>
              </div>
            )}
            {submitError ? (
              <p
                role="alert"
                className="max-w-xs rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive"
              >
                {submitError}
              </p>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StaffStatusBadge({ status }: { status: StaffStatus }) {
  if (status === "archived") {
    return (
      <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
        Archived
      </Badge>
    );
  }
  if (status === "inactive") {
    return (
      <Badge
        variant="outline"
        className="text-[10px] uppercase tracking-wide text-muted-foreground"
      >
        Inactive
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
      Active
    </Badge>
  );
}

// ---------- Contact (view) ----------------------------------------------

function ContactCard({ staff }: { staff: StaffContact }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Contact</CardTitle>
        <CardDescription>Email and phone for this staff contact.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field label="First name" value={staff.firstName} />
        <Separator />
        <Field label="Last name" value={staff.lastName} />
        <Separator />
        <Field label="Email" value={staff.email} />
        <Separator />
        <Field label="Phone" value={staff.phone} />
      </CardContent>
    </Card>
  );
}

// ---------- Contact (edit) ----------------------------------------------

function ContactCardEdit({
  form,
  errors,
  setField,
}: {
  form: EditForm;
  errors: FieldErrors;
  setField: <K extends keyof EditForm>(key: K, value: EditForm[K]) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Contact</CardTitle>
        <CardDescription>Email and phone for this staff contact.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldRow label="First name" htmlFor="staff-edit-first-name" required>
            <Input
              id="staff-edit-first-name"
              value={form.firstName}
              onChange={(e) => setField("firstName", e.target.value)}
              aria-invalid={!!errors.firstName}
            />
            <FieldError message={errors.firstName} />
          </FieldRow>
          <FieldRow label="Last name" htmlFor="staff-edit-last-name" required>
            <Input
              id="staff-edit-last-name"
              value={form.lastName}
              onChange={(e) => setField("lastName", e.target.value)}
              aria-invalid={!!errors.lastName}
            />
            <FieldError message={errors.lastName} />
          </FieldRow>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldRow
            label="Email"
            htmlFor="staff-edit-email"
            hint="Optional. Some field staff may not have email."
          >
            <Input
              id="staff-edit-email"
              type="email"
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
              aria-invalid={!!errors.email}
              placeholder="name@example.com"
            />
            <FieldError message={errors.email} />
          </FieldRow>
          <FieldRow label="Phone" htmlFor="staff-edit-phone" hint="Optional.">
            <Input
              id="staff-edit-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => setField("phone", e.target.value)}
              aria-invalid={!!errors.phone}
              placeholder="e.g. (555) 123-4567"
            />
            <FieldError message={errors.phone} />
          </FieldRow>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- Office & Role (view) ----------------------------------------

function OfficeRoleCard({
  staff,
  officeName,
  officeIsArchived,
  roleIsArchived,
}: {
  staff: StaffContact;
  officeName: string | undefined;
  officeIsArchived: boolean;
  roleIsArchived: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Office &amp; role</CardTitle>
        <CardDescription>
          Where this person works and their job title.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field
          label="Office"
          value={officeName}
          archivedHint={officeIsArchived}
        />
        <Separator />
        <Field
          label="Role"
          value={staff.roleName}
          archivedHint={roleIsArchived}
        />
      </CardContent>
    </Card>
  );
}

// ---------- Office & Role (edit) ----------------------------------------

function OfficeRoleCardEdit({
  form,
  errors,
  setField,
  offices,
  roles,
  currentRoleId,
  currentOfficeId,
}: {
  form: EditForm;
  errors: FieldErrors;
  setField: <K extends keyof EditForm>(key: K, value: EditForm[K]) => void;
  offices: Office[];
  roles: StaffRole[];
  currentRoleId: string;
  currentOfficeId: string | undefined;
}) {
  // Build the role dropdown options: all active roles, PLUS the
  // currently-linked role if it's archived (suffixed "(Archived)").
  // Same pattern Slice 2 used for the office form's type dropdown when
  // the existing type is archived. Avoids silently dropping the
  // selection on Save.
  const roleOptions = useMemo(() => {
    const active = roles
      .filter((r) => r.status === "active")
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
    const currentRole = roles.find((r) => r.id === currentRoleId);
    if (currentRole && currentRole.status === "archived") {
      return [
        ...active,
        { ...currentRole, name: `${currentRole.name} (Archived)` },
      ];
    }
    return active;
  }, [roles, currentRoleId]);

  // Same archived-include pattern for offices.
  const officeOptions = useMemo(() => {
    const active = offices.filter((o) => o.status === "active");
    if (
      currentOfficeId &&
      !active.some((o) => o.id === currentOfficeId)
    ) {
      const currentOffice = offices.find((o) => o.id === currentOfficeId);
      if (currentOffice) {
        return [
          ...active,
          { ...currentOffice, name: `${currentOffice.name} (Archived)` },
        ];
      }
    }
    return active;
  }, [offices, currentOfficeId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Office &amp; role</CardTitle>
        <CardDescription>
          Where this person works and their role.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <FieldRow label="Role" htmlFor="staff-edit-role" required>
          <Select
            value={form.roleId ?? ""}
            onValueChange={(v) => setField("roleId", (v as string) ?? "")}
            disabled={roleOptions.length === 0}
          >
            <SelectTrigger id="staff-edit-role" className="w-full">
              <SelectValue placeholder="Choose a role" />
            </SelectTrigger>
            <SelectContent>
              {roleOptions.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError message={errors.roleId} />
        </FieldRow>

        <FieldRow label="Office" htmlFor="staff-edit-office" required>
          <Select
            value={form.officeId ?? ""}
            onValueChange={(v) => setField("officeId", (v as string) ?? "")}
            disabled={officeOptions.length === 0}
          >
            <SelectTrigger id="staff-edit-office" className="w-full">
              <SelectValue placeholder="Choose an office" />
            </SelectTrigger>
            <SelectContent>
              {officeOptions.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError message={errors.officeId} />
        </FieldRow>
      </CardContent>
    </Card>
  );
}

// ---------- Profile picture (view) --------------------------------------

function ProfilePictureCard({
  profilePictureUrl,
  firstName,
  lastName,
}: {
  profilePictureUrl: string | undefined;
  firstName: string;
  lastName: string;
}) {
  const initials =
    `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile picture</CardTitle>
        <CardDescription>
          Shown on the staff record and across the app.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4">
          <Avatar className="size-20">
            {profilePictureUrl ? (
              <AvatarImage
                src={profilePictureUrl}
                alt={`${firstName} ${lastName}`}
              />
            ) : null}
            <AvatarFallback className="text-lg font-medium">
              {initials}
            </AvatarFallback>
          </Avatar>
          <p className="text-sm text-muted-foreground">
            {profilePictureUrl
              ? "Picture set."
              : "No picture yet — initials are shown as a fallback."}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- Profile picture (edit) --------------------------------------

function ProfilePictureCardEdit({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile picture</CardTitle>
        <CardDescription>
          Shown on the staff record and across the app.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* MOCK: real build stores in S3; this is a data URL in memory.
            Removal sends `undefined` in the patch via diffPatch — the
            handler folds the clear into the generic `staff.updated`
            marker (no separate AUDIT marker, per plan Q6). */}
        <ImageDropzone
          value={value ?? undefined}
          onChange={(url) => onChange(url)}
          shape="circle"
          maxBytes={PROFILE_PICTURE_MAX_BYTES}
          helperText="PNG, JPG, or SVG up to 3 MB. Used on the staff record and in audit history."
          previewAlt="Profile picture preview"
        />
      </CardContent>
    </Card>
  );
}

// ---------- Notes (live, Phase 6) ---------------------------------------

function NotesCard({ staffContactId }: { staffContactId: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Notes</CardTitle>
        <CardDescription>
          A running log for this staff contact. Past notes cannot be edited.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <StaffNotesLog staffContactId={staffContactId} />
      </CardContent>
    </Card>
  );
}

// ---------- Helpers -----------------------------------------------------

function Field({
  label,
  value,
  archivedHint = false,
}: {
  label: string;
  value: string | undefined | null;
  /** When true, append a small muted italic "(Archived)" suffix — for
   * references whose target (office, role) is currently archived. */
  archivedHint?: boolean;
}) {
  const hasValue = value !== undefined && value !== null && value !== "";
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      {hasValue ? (
        <span className="text-sm text-foreground">
          {value}
          {archivedHint ? (
            <span className="ml-2 text-xs italic text-muted-foreground">
              (Archived)
            </span>
          ) : null}
        </span>
      ) : (
        <span className="text-sm text-muted-foreground">—</span>
      )}
    </div>
  );
}

function FieldRow({
  label,
  htmlFor,
  required,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>
        {label}
        {required ? (
          <span className="text-destructive" aria-hidden>
            *
          </span>
        ) : null}
      </Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div className="h-3 w-40 animate-pulse rounded bg-muted" />
      <Card>
        <CardContent className="px-6 py-6">
          <div className="flex items-start gap-4">
            <div className="size-16 animate-pulse rounded-full bg-muted" />
            <div className="space-y-2">
              <div className="h-5 w-48 animate-pulse rounded bg-muted" />
              <div className="h-3 w-32 animate-pulse rounded bg-muted/70" />
            </div>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

// Cmd+K user switch mid-edit: the page re-mounts on next navigation
// (SessionProvider key changes) and any unsaved form state is lost.
// Slice 2 R5/R11 parity — reviewer-known behavior, no active mitigation.
