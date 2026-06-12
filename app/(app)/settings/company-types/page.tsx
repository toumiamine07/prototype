// app/(app)/settings/company-types/page.tsx
//
// Slice 7 / Phase 9 — Company Type registry (live; closes the Phase 2
// stub AND closes Slice 7). Mirrors the Contact Type registry shape 1:1
// with company-type substitutions:
//   - Page-level fallback panel if `canManageCompanyTypes(perms)` denies.
//   - "+ Add type" header CTA + per-row kebab Rename / Archive / Restore.
//   - Usage counts come from `useCompanies({ includeArchived: true })`.
//
// AC coverage (Phase 9 closes):
//   - AC-6 (Add), AC-21 (Rename + Archive + Last-active), AC-24
//     (canManageCompanyTypes denial). Closes Slice 7.

"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { useCompanyTypes } from "@/lib/hooks/useCompanyTypes";
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useSession } from "@/components/app/session/SessionProvider";
import { canManageCompanyTypes, roleLabelFor } from "@/lib/roles";
import { CompanyTypeListView } from "./_components/CompanyTypeListView";
import { CompanyTypeFormDialog } from "./_components/CompanyTypeFormDialog";
import { CompanyTypeArchiveDialog } from "./_components/CompanyTypeArchiveDialog";
import type { CompanyType } from "@/lib/api/types";

export default function SettingsCompanyTypesPage() {
  const { permissions, isLoading: permsLoading } = useEffectivePermissions();
  const { currentUser } = useSession();

  const companyTypesQuery = useCompanyTypes({ includeArchived: true });
  const companiesQuery = useCompanies({ includeArchived: true });

  const [showArchived, setShowArchived] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [renamingTypeId, setRenamingTypeId] = useState<string | null>(null);
  const [archiveConfirmTypeId, setArchiveConfirmTypeId] = useState<
    string | null
  >(null);

  if (permsLoading || !permissions) {
    return (
      <div className="px-6 py-10 text-sm text-muted-foreground">
        Loading permissions...
      </div>
    );
  }

  if (!canManageCompanyTypes(permissions)) {
    const roleLabel = currentUser
      ? roleLabelFor(currentUser.role)
      : "this role";
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <div className="rounded-xl border bg-card p-8 text-center space-y-4">
          <h1 className="text-xl font-semibold tracking-tight">
            You don&apos;t have permission to manage company types
          </h1>
          <p className="text-sm text-muted-foreground">
            Company types are managed by users whose permission template
            grants{" "}
            <span className="font-medium text-foreground">
              Manage company types
            </span>
            . You are signed in as{" "}
            <span className="font-medium text-foreground">{roleLabel}</span>.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link
              href="/settings"
              className={buttonVariants({ variant: "outline" })}
            >
              Back to settings
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const companyTypes = companyTypesQuery.data ?? [];
  const companies = companiesQuery.data ?? [];

  const renamingType = renamingTypeId
    ? companyTypes.find((t) => t.id === renamingTypeId)
    : undefined;
  const archivingType = archiveConfirmTypeId
    ? companyTypes.find((t) => t.id === archiveConfirmTypeId)
    : undefined;

  const archivingUsageCount = archivingType
    ? companies.filter((c) =>
        c.companyTypeIds.includes(archivingType.id),
      ).length
    : 0;

  function handleRename(type: CompanyType) {
    setRenamingTypeId(type.id);
  }

  function handleArchiveRequest(type: CompanyType) {
    setArchiveConfirmTypeId(type.id);
  }

  function handleRenameOpenChange(next: boolean) {
    if (!next) setRenamingTypeId(null);
  }

  function handleArchiveOpenChange(next: boolean) {
    if (!next) setArchiveConfirmTypeId(null);
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <Link
        href="/settings"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        ← Back to Settings
      </Link>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Company types
          </h1>
          <p className="text-sm text-muted-foreground">
            Configure the company-type vocabulary your CRM uses. Add,
            rename, archive, or restore types.
          </p>
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <Button size="sm" onClick={() => setAddOpen(true)}>
            + Add type
          </Button>
        </div>
      </header>

      <CompanyTypeListView
        companyTypes={companyTypes}
        companies={companies}
        isLoading={companyTypesQuery.isPending || companiesQuery.isPending}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        onRename={handleRename}
        onArchive={handleArchiveRequest}
      />

      {/* Add (M14) */}
      <CompanyTypeFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        mode="add"
      />

      {/* Rename (M15). Keyed so switching from one type to another
          remounts the form. */}
      <CompanyTypeFormDialog
        key={renamingTypeId ?? "no-rename"}
        open={!!renamingType}
        onOpenChange={handleRenameOpenChange}
        mode="rename"
        companyType={renamingType}
      />

      {/* Archive (M16). Restore dispatched directly from the row. */}
      {archivingType ? (
        <CompanyTypeArchiveDialog
          key={archiveConfirmTypeId ?? "no-archive"}
          open={!!archivingType}
          onOpenChange={handleArchiveOpenChange}
          companyType={archivingType}
          usageCount={archivingUsageCount}
        />
      ) : null}
    </main>
  );
}
