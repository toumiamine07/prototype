// app/(app)/crm/contacts/[id]/page.tsx
//
// Slice 7 / Phase 3 + Phase 4 — Contact detail page (S3).
//
// Conventions (inherited from Slice 3 + 5):
//   1. Back link at top.
//   2. Header card with avatar + name + type badges + status + action slot.
//   3. Sectioned Cards (one Card per concern).
//   4. Read-only by default; Edit mode lands here in Phase 4.
//   5. notFound() for unknown ids.
//
// Phase 4 boundary (this file):
//   - Page-level Edit mode state machine mirroring the Slice 3
//     /staff/[id] pattern: snapshot original → form state → dirty-diff
//     on Cancel → patch-diff on Save.
//   - Editable fields: firstName, lastName, email, phone, contactTypeIds.
//     Current company / office / role-at-company stay read-only in this
//     phase — Phase 5 owns relationship changes via the Move dialog.
//     Relationship history + linked staff cards stay read-only always.
//   - Archive button on the header opens `ContactArchiveDialog` which
//     auto-picks the linked-entity-warning variant (current active
//     company) vs simple confirm (no current company).
//   - Restore button on the header (when archived) fires
//     `useRestoreContact` directly (no confirmation — benign).
//   - Notes log composer is now live (independent of Edit mode).
//
// Permission gating:
//   - Edit button visible iff `canManageContacts(perms)`.
//   - Archive/Restore button visible iff `crm.archive_contacts` allowed.
//   - Both gates compose under the `CRMAccessGuard` route gate
//     (`canViewCRM(perms)`).

"use client";

import { useMemo, useState } from "react";
import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  useContact,
  useUpdateContact,
  useRestoreContact,
} from "@/lib/hooks/useContacts";
import { useContactTypes } from "@/lib/hooks/useContactTypes";
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useAllCompanyOffices } from "@/lib/hooks/useCompanyOffices";
import { useContactRelationships } from "@/lib/hooks/useContactRelationships";
import { useStaffProfile } from "@/lib/hooks/useStaffProfiles";
import { useOffices } from "@/lib/hooks/useOffices";
import { useStaffRoles } from "@/lib/hooks/useStaffRoles";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useSession } from "@/components/app/session/SessionProvider";
import { canManageContacts, hasPermission } from "@/lib/roles";
import {
  emailField,
  phoneField,
  requiredText,
} from "@/app/(app)/onboarding/_lib/validators";
import type { Company, CompanyOffice, Contact } from "@/lib/api/types";
import type { UpdateContactPatch } from "@/lib/api/mock/handlers";
import { ContactHeaderCard } from "./_components/ContactHeaderCard";
import { ContactMethodsCard } from "./_components/ContactMethodsCard";
import { ContactCurrentCompanyCard } from "./_components/ContactCurrentCompanyCard";
import { ContactRelationshipHistoryCard } from "./_components/ContactRelationshipHistoryCard";
import { ContactLinkedStaffCard } from "./_components/ContactLinkedStaffCard";
import { ContactNotesLog } from "./_components/ContactNotesLog";
import { ContactArchiveDialog } from "./_components/ContactArchiveDialog";
import { MoveContactDialog } from "./_components/MoveContactDialog";

interface EditForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  contactTypeIds: string[];
}

interface EditFieldErrors {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  contactTypeIds?: string | null;
  submit?: string | null;
}

function toForm(contact: Contact): EditForm {
  return {
    firstName: contact.firstName,
    lastName: contact.lastName,
    email: contact.email ?? "",
    phone: contact.phone ?? "",
    contactTypeIds: [...contact.contactTypeIds],
  };
}

function arraysShallowEqual<T>(a: T[], b: T[]): boolean {
  if (a.length !== b.length) return false;
  const sa = a.slice().sort();
  const sb = b.slice().sort();
  for (let i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) return false;
  return true;
}

function isDirty(a: EditForm, b: EditForm): boolean {
  return (
    a.firstName !== b.firstName ||
    a.lastName !== b.lastName ||
    a.email !== b.email ||
    a.phone !== b.phone ||
    !arraysShallowEqual(a.contactTypeIds, b.contactTypeIds)
  );
}

function diffPatch(snapshot: EditForm, next: EditForm): UpdateContactPatch {
  const patch: UpdateContactPatch = {};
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
  if (!arraysShallowEqual(snapshot.contactTypeIds, next.contactTypeIds)) {
    patch.contactTypeIds = [...next.contactTypeIds];
  }
  return patch;
}

export default function ContactDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const contactQuery = useContact(id);
  const contactTypesQuery = useContactTypes({ includeArchived: true });
  const activeContactTypesQuery = useContactTypes({ includeArchived: false });
  const companiesQuery = useCompanies({ includeArchived: true });
  const companyOfficesQuery = useAllCompanyOffices();
  const relationshipsQuery = useContactRelationships(id, { includeEnded: true });
  const staffProfileQuery = useStaffProfile(id);
  const officesQuery = useOffices();
  const staffRolesQuery = useStaffRoles({ includeArchived: true });
  const updateContact = useUpdateContact();
  const restoreContact = useRestoreContact();

  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const canEdit = canManageContacts(permissions);
  const canArchive = hasPermission(permissions, "crm.archive_contacts");
  // Phase 5 — Move CTA gate. `crm.manage_relationships` is the canonical
  // permission per PRD §3.1. We also accept `canManageContacts` (=
  // `crm.add_contacts` OR `crm.edit_contacts`) as a fallback for parity
  // with the §3.3 seeded templates where every CRM-editor role is
  // granted manage_relationships alongside add/edit — composing both
  // makes the predicate match the doctrine intent without depending on
  // a single permission key.
  const canMove =
    hasPermission(permissions, "crm.manage_relationships") || canEdit;

  // Edit-mode page state.
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [snapshot, setSnapshot] = useState<EditForm | null>(null);
  const [form, setForm] = useState<EditForm | null>(null);
  const [editErrors, setEditErrors] = useState<EditFieldErrors>({});
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);

  // Lookup maps.
  const contactTypeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of contactTypesQuery.data ?? []) map.set(t.id, t.name);
    return map;
  }, [contactTypesQuery.data]);

  const companyById = useMemo(() => {
    const map = new Map<string, Company>();
    for (const c of companiesQuery.data ?? []) map.set(c.id, c);
    return map;
  }, [companiesQuery.data]);

  const companyOfficeById = useMemo(() => {
    const map = new Map<string, CompanyOffice>();
    for (const o of companyOfficesQuery.data ?? []) map.set(o.id, o);
    return map;
  }, [companyOfficesQuery.data]);

  if (contactQuery.isPending) {
    return <DetailSkeleton />;
  }

  const contact = contactQuery.data;
  if (!contact) {
    notFound();
  }

  const contactTypeNames = contact.contactTypeIds
    .map((tid) => contactTypeNameById.get(tid))
    .filter((n): n is string => !!n);

  const relationships = relationshipsQuery.data ?? [];
  const currentRelationship =
    relationships.find(
      (r) => r.endedAt === undefined || r.endedAt === null,
    ) ?? null;

  const currentCompany = currentRelationship
    ? companyById.get(currentRelationship.companyId) ?? null
    : null;
  const currentOffice =
    currentRelationship && currentRelationship.companyOfficeId
      ? companyOfficeById.get(currentRelationship.companyOfficeId) ?? null
      : null;

  const staffProfile = staffProfileQuery.data ?? null;
  const staffRole = staffProfile
    ? (staffRolesQuery.data ?? []).find((r) => r.id === staffProfile.roleId)
    : undefined;
  const staffOffice =
    staffProfile && staffProfile.officeId
      ? (officesQuery.data ?? []).find((o) => o.id === staffProfile.officeId)
      : undefined;

  // --- Edit mode wiring ---------------------------------------------------

  function enterEditMode() {
    if (!contact) return;
    const initial = toForm(contact);
    setSnapshot(initial);
    setForm(initial);
    setEditErrors({});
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
    setEditErrors({});
    setMode("view");
  }

  function setField<K extends keyof EditForm>(key: K, value: EditForm[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    if (editErrors[key as keyof EditFieldErrors]) {
      setEditErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  function toggleEditContactType(typeId: string, next: boolean) {
    setForm((prev) => {
      if (!prev) return prev;
      const set = new Set(prev.contactTypeIds);
      if (next) set.add(typeId);
      else set.delete(typeId);
      return { ...prev, contactTypeIds: Array.from(set) };
    });
    if (editErrors.contactTypeIds) {
      setEditErrors((prev) => ({ ...prev, contactTypeIds: null }));
    }
  }

  function validateEdit(next: EditForm): EditFieldErrors {
    return {
      firstName: requiredText(next.firstName, "First name"),
      lastName: requiredText(next.lastName, "Last name"),
      email: emailField(next.email, { required: false, label: "Email" }),
      phone: phoneField(next.phone, { required: false, label: "Phone" }),
      contactTypeIds:
        next.contactTypeIds.length === 0
          ? "Pick at least one contact type."
          : null,
    };
  }

  async function handleSave() {
    if (!form || !snapshot || !contact) return;

    const v = validateEdit(form);
    setEditErrors(v);
    if (Object.values(v).some((m) => !!m)) return;

    const patch = diffPatch(snapshot, form);
    if (Object.keys(patch).length === 0) {
      setForm(null);
      setSnapshot(null);
      setMode("view");
      return;
    }

    try {
      await updateContact.mutateAsync({
        id: contact.id,
        patch,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Contact updated.");
      setForm(null);
      setSnapshot(null);
      setEditErrors({});
      setMode("view");
    } catch (err) {
      setEditErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not save changes. Please try again.",
      }));
    }
  }

  async function handleRestore() {
    if (!contact) return;
    try {
      await restoreContact.mutateAsync({
        id: contact.id,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Contact restored.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not restore this contact. Please try again.",
      );
    }
  }

  const isSaving = updateContact.isPending;
  const isRestoring = restoreContact.isPending;
  const isEditing = mode === "edit" && form !== null && snapshot !== null;

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      {/* (1) Back link */}
      <Link
        href="/crm/contacts"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        {"←"} Back to contacts directory
      </Link>

      {/* (2) Header card */}
      <ContactHeaderCard
        contact={contact}
        contactTypeNames={contactTypeNames}
        profilePictureUrl={staffProfile?.profilePictureUrl}
        mode={isEditing ? "edit" : "view"}
        canEdit={canEdit}
        canArchive={canArchive}
        isSaving={isSaving}
        isRestoring={isRestoring}
        onEdit={enterEditMode}
        onSave={handleSave}
        onCancel={cancelEditMode}
        onArchive={() => setArchiveOpen(true)}
        onRestore={handleRestore}
        submitError={editErrors.submit ?? null}
        editFirstName={form?.firstName}
        editLastName={form?.lastName}
        editContactTypeIds={form?.contactTypeIds}
        onEditFirstNameChange={(v) => setField("firstName", v)}
        onEditLastNameChange={(v) => setField("lastName", v)}
        onToggleContactType={toggleEditContactType}
        allContactTypes={activeContactTypesQuery.data ?? []}
        editErrors={{
          firstName: editErrors.firstName,
          lastName: editErrors.lastName,
          contactTypeIds: editErrors.contactTypeIds,
        }}
      />

      {/* (3) Contact methods card */}
      <ContactMethodsCard
        email={contact.email}
        phone={contact.phone}
        mode={isEditing ? "edit" : "view"}
        editEmail={form?.email}
        editPhone={form?.phone}
        onEditEmailChange={(v) => setField("email", v)}
        onEditPhoneChange={(v) => setField("phone", v)}
        editErrors={{ email: editErrors.email, phone: editErrors.phone }}
      />

      {/* (4) Current company card — Phase 5 wires the live Move CTA. */}
      <ContactCurrentCompanyCard
        currentRelationship={currentRelationship}
        company={currentCompany}
        office={currentOffice}
        canMove={canMove}
        onOpenMove={() => setMoveOpen(true)}
      />

      {/* (5) Relationship history card (always rendered, read-only) */}
      <ContactRelationshipHistoryCard
        relationships={relationships}
        companyById={companyById}
        companyOfficeById={companyOfficeById}
      />

      {/* (6) Linked staff card — CONDITIONAL */}
      {staffProfile ? (
        <ContactLinkedStaffCard
          staffProfile={staffProfile}
          officeName={staffOffice?.name ?? null}
          officeIsArchived={staffOffice?.status === "archived"}
          roleIsArchived={staffRole?.status === "archived"}
        />
      ) : null}

      {/* (7) Notes log card (Phase 4 — composer now live) */}
      <Card>
        <CardHeader>
          <CardTitle>Notes</CardTitle>
          <CardDescription>
            A running log for this contact. Past notes cannot be edited.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ContactNotesLog contactId={contact.id} />
        </CardContent>
      </Card>

      {/* (8) Bottom back link */}
      <div className="pt-2">
        <Link
          href="/crm/contacts"
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          {"←"} Back to contacts directory
        </Link>
      </div>

      {/* (9) Archive dialog (Phase 4) — mounted at page level. */}
      {canArchive ? (
        <ContactArchiveDialog
          open={archiveOpen}
          onOpenChange={setArchiveOpen}
          contact={contact}
          hasActiveCurrentCompany={!!currentRelationship}
          currentCompany={currentCompany}
        />
      ) : null}

      {/* (10) Move dialog (Phase 5) — mounted at page level. */}
      {canMove ? (
        <MoveContactDialog
          open={moveOpen}
          onOpenChange={setMoveOpen}
          contact={contact}
          currentRelationship={currentRelationship}
          currentCompany={currentCompany}
        />
      ) : null}
    </main>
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
