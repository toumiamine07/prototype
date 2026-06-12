// app/(app)/crm/companies/[id]/page.tsx
//
// Slice 7 / Phase 6 + Phase 7 — Company detail page (S5).
//
// Phase 6 shipped the read-only layout. Phase 7 adds:
//   - Page-level Edit mode state machine (mirrors Slice 3 /staff/[id] +
//     Phase 4 /crm/contacts/[id] pattern): snapshot → form state →
//     dirty-diff Cancel → patch-diff Save.
//   - Editable fields in edit mode: name, companyTypeIds, mainAddress,
//     mainPhone, mainEmail, website. Offices / domains / contacts /
//     notes stay live regardless of view/edit mode (they're separate
//     mutations).
//   - Archive button → CompanyArchiveDialog with linked-entity warning
//     (active contacts at the company + active offices).
//   - Restore button (when archived) → direct mutation, no confirm.
//   - Office Add/Edit/Archive/Restore wiring through dialog state mounted
//     at page level.
//   - Notes composer is always live (composer rendered inside the
//     notes log; not gated on Edit mode).
//
// Permission gating:
//   - Edit button visible iff `canManageCompanies(perms)`.
//   - Archive/Restore button visible iff `crm.archive_companies` allowed.
//   - Office Add/Edit/Archive/Restore + Domain Add/Remove gated on
//     `canManageCompanies` (one capability gate covers both — same
//     audience).
//   - Notes composer is always available to CRM-view users.
//
// Section order (Phase 7 unchanged from Phase 6):
//   (1) Back link
//   (2) Header card
//   (3) Contact methods
//   (4) Offices (now LIVE: Add/Edit/Archive/Restore)
//   (5) Email domains (now LIVE: Add/Remove)
//   (6) Contacts at this company (current)
//   (7) Notes log (now LIVE: composer)
//   (8) Past contacts (collapsible)
//   (9) Bottom back link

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
  useCompany,
  useUpdateCompany,
  useRestoreCompany,
} from "@/lib/hooks/useCompanies";
import { useCompanyTypes } from "@/lib/hooks/useCompanyTypes";
import { useCompanyOffices } from "@/lib/hooks/useCompanyOffices";
import { useCompanyDomains } from "@/lib/hooks/useCompanyDomains";
import { useAllContactRelationships } from "@/lib/hooks/useContactRelationships";
import { useContacts } from "@/lib/hooks/useContacts";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useSession } from "@/components/app/session/SessionProvider";
import { canManageCompanies, hasPermission } from "@/lib/roles";
import {
  emailField,
  phoneField,
  requiredText,
  urlField,
} from "@/app/(app)/onboarding/_lib/validators";
import type {
  Company,
  CompanyOffice,
  Contact,
} from "@/lib/api/types";
import type { UpdateCompanyHandlerPatch } from "@/lib/api/mock/handlers";
import { CompanyHeaderCard } from "./_components/CompanyHeaderCard";
import { CompanyMethodsCard } from "./_components/CompanyMethodsCard";
import { CompanyOfficesCard } from "./_components/CompanyOfficesCard";
import { CompanyDomainsCard } from "./_components/CompanyDomainsCard";
import { CompanyContactsCurrentCard } from "./_components/CompanyContactsCurrentCard";
import { CompanyContactsPastCard } from "./_components/CompanyContactsPastCard";
import { CompanyNotesLog } from "./_components/CompanyNotesLog";
import { CompanyArchiveDialog } from "./_components/CompanyArchiveDialog";
import { CompanyOfficeFormDialog } from "./_components/CompanyOfficeFormDialog";
import { CompanyOfficeArchiveDialog } from "./_components/CompanyOfficeArchiveDialog";

interface EditForm {
  name: string;
  companyTypeIds: string[];
  mainAddress: string;
  mainPhone: string;
  mainEmail: string;
  website: string;
}

interface EditFieldErrors {
  name?: string | null;
  companyTypeIds?: string | null;
  mainPhone?: string | null;
  mainEmail?: string | null;
  website?: string | null;
  submit?: string | null;
}

function toForm(company: Company): EditForm {
  return {
    name: company.name,
    companyTypeIds: [...company.companyTypeIds],
    mainAddress: company.mainAddress ?? "",
    mainPhone: company.mainPhone ?? "",
    mainEmail: company.mainEmail ?? "",
    website: company.website ?? "",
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
    a.name !== b.name ||
    a.mainAddress !== b.mainAddress ||
    a.mainPhone !== b.mainPhone ||
    a.mainEmail !== b.mainEmail ||
    a.website !== b.website ||
    !arraysShallowEqual(a.companyTypeIds, b.companyTypeIds)
  );
}

function diffPatch(snapshot: EditForm, next: EditForm): UpdateCompanyHandlerPatch {
  const patch: UpdateCompanyHandlerPatch = {};
  if (snapshot.name !== next.name) patch.name = next.name.trim();
  if (!arraysShallowEqual(snapshot.companyTypeIds, next.companyTypeIds)) {
    patch.companyTypeIds = [...next.companyTypeIds];
  }
  if (snapshot.mainAddress !== next.mainAddress) {
    patch.mainAddress = next.mainAddress.trim() || undefined;
  }
  if (snapshot.mainPhone !== next.mainPhone) {
    patch.mainPhone = next.mainPhone.trim() || undefined;
  }
  if (snapshot.mainEmail !== next.mainEmail) {
    patch.mainEmail = next.mainEmail.trim() || undefined;
  }
  if (snapshot.website !== next.website) {
    patch.website = next.website.trim() || undefined;
  }
  return patch;
}

export default function CompanyDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const companyQuery = useCompany(id);
  const companyTypesQuery = useCompanyTypes({ includeArchived: true });
  const activeCompanyTypesQuery = useCompanyTypes({ includeArchived: false });
  const officesQuery = useCompanyOffices(id, { includeArchived: true });
  const domainsQuery = useCompanyDomains(id);
  const relationshipsQuery = useAllContactRelationships();
  const contactsQuery = useContacts({ includeArchived: true });
  const updateCompany = useUpdateCompany();
  const restoreCompany = useRestoreCompany();

  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const canEdit = canManageCompanies(permissions);
  const canArchive = hasPermission(permissions, "crm.archive_companies");
  // Office + domain CRUD share the same audience as company edit.
  const canManageOfficesAndDomains = canEdit;

  // Edit-mode page state.
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [snapshot, setSnapshot] = useState<EditForm | null>(null);
  const [form, setForm] = useState<EditForm | null>(null);
  const [editErrors, setEditErrors] = useState<EditFieldErrors>({});

  // Dialog states.
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [officeFormOpen, setOfficeFormOpen] = useState(false);
  const [officeFormTarget, setOfficeFormTarget] = useState<CompanyOffice | null>(
    null,
  );
  const [officeArchiveOpen, setOfficeArchiveOpen] = useState(false);
  const [officeArchiveTarget, setOfficeArchiveTarget] = useState<{
    office: CompanyOffice;
    linkedContactCount: number;
  } | null>(null);

  // Lookup maps for the relationship-resolving cards.
  const contactById = useMemo(() => {
    const map = new Map<string, Contact>();
    for (const c of contactsQuery.data ?? []) map.set(c.id, c);
    return map;
  }, [contactsQuery.data]);

  const companyOfficeById = useMemo(() => {
    const map = new Map<string, CompanyOffice>();
    for (const o of officesQuery.data ?? []) map.set(o.id, o);
    return map;
  }, [officesQuery.data]);

  const companyTypeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of companyTypesQuery.data ?? []) map.set(t.id, t.name);
    return map;
  }, [companyTypesQuery.data]);

  if (companyQuery.isPending) {
    return <DetailSkeleton />;
  }

  const company = companyQuery.data;
  if (!company) {
    notFound();
  }

  const companyTypeNames = company.companyTypeIds
    .map((tid) => companyTypeNameById.get(tid))
    .filter((n): n is string => !!n);

  const offices = officesQuery.data ?? [];
  const domains = domainsQuery.data ?? [];
  const relationships = relationshipsQuery.data ?? [];

  // Linked-entity counts for the archive dialog.
  const activeOfficeCount = offices.filter((o) => o.status === "active").length;
  const linkedContactCount = relationships.filter(
    (r) =>
      r.companyId === company.id &&
      (r.endedAt === undefined || r.endedAt === null),
  ).length;

  // --- Edit mode wiring ---------------------------------------------------

  function enterEditMode() {
    if (!company) return;
    const initial = toForm(company);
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

  function toggleEditCompanyType(typeId: string, next: boolean) {
    setForm((prev) => {
      if (!prev) return prev;
      const set = new Set(prev.companyTypeIds);
      if (next) set.add(typeId);
      else set.delete(typeId);
      return { ...prev, companyTypeIds: Array.from(set) };
    });
    if (editErrors.companyTypeIds) {
      setEditErrors((prev) => ({ ...prev, companyTypeIds: null }));
    }
  }

  function validateEdit(next: EditForm): EditFieldErrors {
    return {
      name: requiredText(next.name, "Name"),
      companyTypeIds:
        next.companyTypeIds.length === 0
          ? "Pick at least one company type."
          : null,
      mainPhone: phoneField(next.mainPhone, {
        required: false,
        label: "Main phone",
      }),
      mainEmail: emailField(next.mainEmail, {
        required: false,
        label: "Main email",
      }),
      website: urlField(next.website, {
        required: false,
        label: "Website",
      }),
    };
  }

  async function handleSave() {
    if (!form || !snapshot || !company) return;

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
      await updateCompany.mutateAsync({
        id: company.id,
        patch,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Company updated.");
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
    if (!company) return;
    try {
      await restoreCompany.mutateAsync({
        id: company.id,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Company restored.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not restore this company. Please try again.",
      );
    }
  }

  // Office dialog wiring.
  function openAddOffice() {
    setOfficeFormTarget(null);
    setOfficeFormOpen(true);
  }
  function openEditOffice(office: CompanyOffice) {
    setOfficeFormTarget(office);
    setOfficeFormOpen(true);
  }
  function openArchiveOffice(office: CompanyOffice, linkedContactCount: number) {
    setOfficeArchiveTarget({ office, linkedContactCount });
    setOfficeArchiveOpen(true);
  }

  const isSaving = updateCompany.isPending;
  const isRestoring = restoreCompany.isPending;
  const isEditing = mode === "edit" && form !== null && snapshot !== null;

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      {/* (1) Back link */}
      <Link
        href="/crm/companies"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        {"←"} Back to companies directory
      </Link>

      {/* (2) Header card */}
      <CompanyHeaderCard
        company={company}
        companyTypeNames={companyTypeNames}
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
        editName={form?.name}
        editCompanyTypeIds={form?.companyTypeIds}
        onEditNameChange={(v) => setField("name", v)}
        onToggleCompanyType={toggleEditCompanyType}
        allCompanyTypes={activeCompanyTypesQuery.data ?? []}
        editErrors={{
          name: editErrors.name,
          companyTypeIds: editErrors.companyTypeIds,
        }}
      />

      {/* (3) Contact methods card */}
      <CompanyMethodsCard
        company={company}
        mode={isEditing ? "edit" : "view"}
        editMainAddress={form?.mainAddress}
        editMainPhone={form?.mainPhone}
        editMainEmail={form?.mainEmail}
        editWebsite={form?.website}
        onEditMainAddressChange={(v) => setField("mainAddress", v)}
        onEditMainPhoneChange={(v) => setField("mainPhone", v)}
        onEditMainEmailChange={(v) => setField("mainEmail", v)}
        onEditWebsiteChange={(v) => setField("website", v)}
        editErrors={{
          mainPhone: editErrors.mainPhone,
          mainEmail: editErrors.mainEmail,
          website: editErrors.website,
        }}
      />

      {/* (4) Offices card */}
      <CompanyOfficesCard
        offices={offices}
        relationships={relationships}
        canManage={canManageOfficesAndDomains}
        onAddOffice={openAddOffice}
        onEditOffice={openEditOffice}
        onArchiveOffice={openArchiveOffice}
      />

      {/* (5) Email domains card */}
      <CompanyDomainsCard
        domains={domains}
        companyId={company.id}
        canManage={canManageOfficesAndDomains}
      />

      {/* (6) Contacts at this company (current) */}
      <CompanyContactsCurrentCard
        companyId={company.id}
        relationships={relationships}
        contactById={contactById}
        companyOfficeById={companyOfficeById}
      />

      {/* (7) Notes log card — composer now live in Phase 7 */}
      <Card>
        <CardHeader>
          <CardTitle>Notes</CardTitle>
          <CardDescription>
            A running log for this company. Past notes cannot be edited.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CompanyNotesLog companyId={company.id} />
        </CardContent>
      </Card>

      {/* (8) Past contacts (collapsible) */}
      <CompanyContactsPastCard
        companyId={company.id}
        relationships={relationships}
        contactById={contactById}
      />

      {/* (9) Bottom back link */}
      <div className="pt-2">
        <Link
          href="/crm/companies"
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          {"←"} Back to companies directory
        </Link>
      </div>

      {/* Dialogs */}
      {canArchive ? (
        <CompanyArchiveDialog
          open={archiveOpen}
          onOpenChange={setArchiveOpen}
          company={company}
          linkedContactCount={linkedContactCount}
          activeOfficeCount={activeOfficeCount}
        />
      ) : null}

      {canManageOfficesAndDomains ? (
        <CompanyOfficeFormDialog
          open={officeFormOpen}
          onOpenChange={(next) => {
            setOfficeFormOpen(next);
            if (!next) setOfficeFormTarget(null);
          }}
          companyId={company.id}
          office={officeFormTarget}
        />
      ) : null}

      {canManageOfficesAndDomains && officeArchiveTarget ? (
        <CompanyOfficeArchiveDialog
          open={officeArchiveOpen}
          onOpenChange={(next) => {
            setOfficeArchiveOpen(next);
            if (!next) setOfficeArchiveTarget(null);
          }}
          office={officeArchiveTarget.office}
          linkedContactCount={officeArchiveTarget.linkedContactCount}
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
