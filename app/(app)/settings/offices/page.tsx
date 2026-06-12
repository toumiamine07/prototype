// app/(app)/settings/offices/page.tsx
//
// Slice 2 / Phase 2 — Office list (S2).
// Slice 2 / Phase 3 — "+ Add office" + row click now open the
// OfficeFormDialog (M1 / M2). Archive/Restore live as inline actions
// inside the M2 dialog. Notes log is Phase 4 — not wired here.
//
// AC coverage:
//   - AC-1 (Add office) — header + empty-state CTAs open M1.
//   - AC-2 (Edit office) — row click opens M2.
//   - AC-3 (Archive) + AC-4 (Restore) — driven inside the dialog.
//   - AC-10 (round trip) — same dialog handles both.
//   - AC-14 (archived types excluded) — handled inside the dialog.

"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useOffices } from "@/lib/hooks/useOffices";
import { useOfficeTypes } from "@/lib/hooks/useOfficeTypes";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { OfficeListView } from "./_components/OfficeListView";
import { OfficeFormDialog } from "./_components/OfficeFormDialog";
import type { Office } from "@/lib/api/types";

export default function SettingsOfficesPage() {
  const officesQuery = useOffices();
  const orgQuery = useOrganization();
  // Warm the active office-types cache so the M1/M2 type dropdown
  // renders instantly when the dialog opens.
  useOfficeTypes({ includeArchived: false });
  // All-types cache too — used by M2 when the linked type is archived
  // (the dropdown appends that archived type with an "(Archived)" suffix)
  // AND by the office row to surface an "(Archived)" indicator next to
  // the type label (Phase 6 / AC-7 visual coverage).
  const allTypesQuery = useOfficeTypes({ includeArchived: true });

  const [showArchived, setShowArchived] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editingOfficeId, setEditingOfficeId] = useState<string | null>(null);

  const offices = officesQuery.data ?? [];
  const editingOffice = editingOfficeId
    ? offices.find((o) => o.id === editingOfficeId)
    : undefined;

  // Set of archived OfficeType ids — passed to the office rows so they
  // can render an "(Archived)" indicator next to the type label.
  const archivedTypeIds = new Set(
    (allTypesQuery.data ?? [])
      .filter((t) => t.status === "archived")
      .map((t) => t.id),
  );

  // Defensive: the organization should always be present in the
  // (app) shell post-onboarding. Fall back to the canonical seeded
  // id so the Add dialog can still construct an AddOfficeInput.
  const organizationId = orgQuery.data?.id ?? "org-001";

  function handleSelectOffice(office: Office) {
    setEditingOfficeId(office.id);
  }

  function handleAddOpenChange(next: boolean) {
    setAddOpen(next);
  }

  function handleEditOpenChange(next: boolean) {
    if (!next) setEditingOfficeId(null);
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
          <h1 className="text-2xl font-semibold tracking-tight">Offices</h1>
          <p className="text-sm text-muted-foreground">
            Add, edit, archive, and restore the office locations for your
            organization.
          </p>
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <Button size="sm" onClick={() => setAddOpen(true)}>
            + Add office
          </Button>
        </div>
      </header>

      <OfficeListView
        offices={offices}
        archivedTypeIds={archivedTypeIds}
        isLoading={officesQuery.isPending}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        onAddClick={() => setAddOpen(true)}
        onSelectOffice={handleSelectOffice}
      />

      <OfficeFormDialog
        open={addOpen}
        onOpenChange={handleAddOpenChange}
        mode="add"
        organizationId={organizationId}
      />

      {/* The edit dialog is keyed so that switching from one office to
          another fully remounts the form (avoids stale-field bleed). */}
      <OfficeFormDialog
        key={editingOfficeId ?? "no-edit"}
        open={!!editingOffice}
        onOpenChange={handleEditOpenChange}
        mode="edit"
        office={editingOffice}
        organizationId={organizationId}
      />
    </main>
  );
}
