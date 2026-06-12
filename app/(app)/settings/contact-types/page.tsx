// app/(app)/settings/contact-types/page.tsx
//
// Slice 7 / Phase 8 — Contact Type registry (live; closes the Phase 2
// stub). Mirrors the Slice 2 office-types page shape:
//   - SettingsAccessGuard inherited from parent layout (broad
//     `canViewSettings` gate).
//   - Page-level fallback panel if `canManageContactTypes(perms)` denies
//     (mirrors `/settings/permission-templates` deny pattern). Defends
//     against direct navigation; the Settings hub row also disables with
//     tooltip when the same predicate fails.
//   - "+ Add type" header CTA + per-row kebab Rename / Archive / Restore
//     via the `ContactTypeListView` + `ContactTypeRow` pair.
//   - Usage counts come from `useContacts({ includeArchived: true })`
//     (archived contacts still display the type chip — count reflects
//     reality so the archive-warning copy is truthful).
//
// AC coverage (Phase 8 closes):
//   - AC-5 (Add), AC-18 (Rename + propagation), AC-19 (Archive),
//     AC-20 (Last-active guard), AC-24 (canManageContactTypes denial).

"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { useContactTypes } from "@/lib/hooks/useContactTypes";
import { useContacts } from "@/lib/hooks/useContacts";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useSession } from "@/components/app/session/SessionProvider";
import { canManageContactTypes, roleLabelFor } from "@/lib/roles";
import { ContactTypeListView } from "./_components/ContactTypeListView";
import { ContactTypeFormDialog } from "./_components/ContactTypeFormDialog";
import { ContactTypeArchiveDialog } from "./_components/ContactTypeArchiveDialog";
import type { ContactType } from "@/lib/api/types";

export default function SettingsContactTypesPage() {
  const { permissions, isLoading: permsLoading } = useEffectivePermissions();
  const { currentUser } = useSession();

  const contactTypesQuery = useContactTypes({ includeArchived: true });
  const contactsQuery = useContacts({ includeArchived: true });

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

  if (!canManageContactTypes(permissions)) {
    const roleLabel = currentUser
      ? roleLabelFor(currentUser.role)
      : "this role";
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <div className="rounded-xl border bg-card p-8 text-center space-y-4">
          <h1 className="text-xl font-semibold tracking-tight">
            You don&apos;t have permission to manage contact types
          </h1>
          <p className="text-sm text-muted-foreground">
            Contact types are managed by users whose permission template
            grants{" "}
            <span className="font-medium text-foreground">
              Manage contact types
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

  const contactTypes = contactTypesQuery.data ?? [];
  const contacts = contactsQuery.data ?? [];

  const renamingType = renamingTypeId
    ? contactTypes.find((t) => t.id === renamingTypeId)
    : undefined;
  const archivingType = archiveConfirmTypeId
    ? contactTypes.find((t) => t.id === archiveConfirmTypeId)
    : undefined;

  // Usage count for the archive dialog — counts every contact whose
  // `contactTypeIds` includes the target type id. Includes archived
  // contacts (audit-correctness — they still display the chip).
  const archivingUsageCount = archivingType
    ? contacts.filter((c) =>
        c.contactTypeIds.includes(archivingType.id),
      ).length
    : 0;

  function handleRename(type: ContactType) {
    setRenamingTypeId(type.id);
  }

  function handleArchiveRequest(type: ContactType) {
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
            Contact types
          </h1>
          <p className="text-sm text-muted-foreground">
            Configure the contact-type vocabulary your CRM uses. Add,
            rename, archive, or restore types.
          </p>
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <Button size="sm" onClick={() => setAddOpen(true)}>
            + Add type
          </Button>
        </div>
      </header>

      <ContactTypeListView
        contactTypes={contactTypes}
        contacts={contacts}
        isLoading={contactTypesQuery.isPending || contactsQuery.isPending}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        onRename={handleRename}
        onArchive={handleArchiveRequest}
      />

      {/* Add (M11) */}
      <ContactTypeFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        mode="add"
      />

      {/* Rename (M12). Keyed so switching from one type to another fully
          remounts the form (avoids stale-field bleed across renames). */}
      <ContactTypeFormDialog
        key={renamingTypeId ?? "no-rename"}
        open={!!renamingType}
        onOpenChange={handleRenameOpenChange}
        mode="rename"
        contactType={renamingType}
      />

      {/* Archive (M13). Restore dispatched directly from the row — no
          confirm dialog (restore is benign). */}
      {archivingType ? (
        <ContactTypeArchiveDialog
          key={archiveConfirmTypeId ?? "no-archive"}
          open={!!archivingType}
          onOpenChange={handleArchiveOpenChange}
          contactType={archivingType}
          usageCount={archivingUsageCount}
        />
      ) : null}
    </main>
  );
}
