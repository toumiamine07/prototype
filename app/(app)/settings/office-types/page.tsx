// app/(app)/settings/office-types/page.tsx
//
// Slice 2 / Phase 5 — Office-type list (S3), read-only.
// Slice 2 / Phase 6 — "+ Add type" is now enabled and per-row Rename /
// Archive / Restore actions are wired via the kebab menu on each row.
// Closes Slice 2.
//
// Reads:
//   - useOfficeTypes({ includeArchived: true }) — both active and archived
//     types are loaded; the in-page filter toggle decides what to show.
//   - useOffices() — used to compute per-type "office count" chips
//     client-side (active offices only — see OfficeTypeListView header
//     for the rationale) AND to compute the usage count surfaced inside
//     the archive confirmation dialog.
//
// State the page owns:
//   - `addOpen`            — controls the M4 Add dialog
//   - `renamingTypeId`     — id of the type being renamed (M5); null when
//                            no rename is in flight
//   - `archiveConfirmTypeId` — id of the type being archived (M6); null
//                            when no archive confirm is open
//
// AC coverage (Phase 6 closes):
//   - AC-5 (Add), AC-6 (Rename + propagation), AC-7 (Archive),
//     AC-11 (Restore), AC-15 (Last-active guard), AC-16 (Duplicate),
//     AC-18 (AUDIT markers — all 7 Phase-0 markers wired to real UI).

"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useOfficeTypes } from "@/lib/hooks/useOfficeTypes";
import { useOffices } from "@/lib/hooks/useOffices";
import { OfficeTypeListView } from "./_components/OfficeTypeListView";
import { OfficeTypeFormDialog } from "./_components/OfficeTypeFormDialog";
import { OfficeTypeArchiveDialog } from "./_components/OfficeTypeArchiveDialog";
import type { OfficeType } from "@/lib/api/types";

export default function SettingsOfficeTypesPage() {
  const officeTypesQuery = useOfficeTypes({ includeArchived: true });
  const officesQuery = useOffices();

  const [showArchived, setShowArchived] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [renamingTypeId, setRenamingTypeId] = useState<string | null>(null);
  const [archiveConfirmTypeId, setArchiveConfirmTypeId] = useState<string | null>(
    null,
  );

  const officeTypes = officeTypesQuery.data ?? [];
  const offices = officesQuery.data ?? [];

  const renamingType = renamingTypeId
    ? officeTypes.find((t) => t.id === renamingTypeId)
    : undefined;
  const archivingType = archiveConfirmTypeId
    ? officeTypes.find((t) => t.id === archiveConfirmTypeId)
    : undefined;

  // Usage count for the archive dialog — ACTIVE offices linked to the
  // type. Matches the active-only count semantics shown on the row chip
  // (consistency between "what's shown on the row" and "what's shown in
  // the confirm modal" matters).
  const archivingUsageCount = archivingType
    ? offices.filter(
        (o) => o.typeId === archivingType.id && o.status === "active",
      ).length
    : 0;

  function handleRename(type: OfficeType) {
    setRenamingTypeId(type.id);
  }

  function handleArchiveRequest(type: OfficeType) {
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
            Office types
          </h1>
          <p className="text-sm text-muted-foreground">
            Configure the vocabulary your team uses to categorize offices.
            Add, rename, archive, or restore types.
          </p>
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <Button size="sm" onClick={() => setAddOpen(true)}>
            + Add type
          </Button>
        </div>
      </header>

      <OfficeTypeListView
        officeTypes={officeTypes}
        offices={offices}
        isLoading={officeTypesQuery.isPending || officesQuery.isPending}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        onRename={handleRename}
        onArchive={handleArchiveRequest}
      />

      {/* Add (M4) */}
      <OfficeTypeFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        mode="add"
      />

      {/* Rename (M5). Keyed so switching from one type to another fully
          remounts the form (avoids stale-field bleed across renames). */}
      <OfficeTypeFormDialog
        key={renamingTypeId ?? "no-rename"}
        open={!!renamingType}
        onOpenChange={handleRenameOpenChange}
        mode="rename"
        officeType={renamingType}
      />

      {/* Archive (M6). Restore (M6b) is dispatched directly from the row
          — no confirm dialog (restore is benign). */}
      {archivingType ? (
        <OfficeTypeArchiveDialog
          key={archiveConfirmTypeId ?? "no-archive"}
          open={!!archivingType}
          onOpenChange={handleArchiveOpenChange}
          officeType={archivingType}
          usageCount={archivingUsageCount}
        />
      ) : null}
    </main>
  );
}
