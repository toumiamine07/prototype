// app/(app)/staff/page.tsx
//
// Slice 3 / Phase 3 — Staff directory (S1) with live Add Staff dialog (M1).
//
// Replaces the Phase-2 "disabled '+ Add staff'" preview with a real
// dialog: the header CTA + the empty-state CTAs all open `StaffFormDialog`.
// On Save the dialog closes itself, routes to `/staff/[newId]`, and
// fires a toast — page state is otherwise unchanged.
//
// Sits inside the (app) shell and inside the StaffAccessGuard from the
// sibling layout.tsx. Internal Test User never sees this page — they hit
// the guard's denial panel.
//
// AC coverage:
//   - AC-1 (Add staff) — wired via StaffFormDialog
//   - AC-7 (Permission-denied path) — handled by StaffAccessGuard
//   - AC-8 / AC-9 (empty-state variants) — handled in StaffListView
//   - AC-22 (linked-user badges per row) — handled in StaffRow
//
// Phase 3 boundary: dialog routes to `/staff/[id]` after Save. Phase 4
// will land the real detail page; until then the destination is the
// Phase-1 shell + the layout's guard. Documented in CHANGELOG.

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useStaff } from "@/lib/hooks/useStaff";
import { useOffices } from "@/lib/hooks/useOffices";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { useStaffRoles } from "@/lib/hooks/useStaffRoles";
import { StaffListView } from "./_components/StaffListView";
import { StaffFormDialog } from "./_components/StaffFormDialog";

export default function StaffDirectoryPage() {
  const staffQuery = useStaff({ includeArchived: true });
  const officesQuery = useOffices();
  const organizationQuery = useOrganization();
  // Phase 8b — projection helper for the "(Archived)" indicator on staff
  // rows whose linked role is archived. Pull the full role list once at
  // the page level and pass a Set of archived ids down so each row does
  // a single O(1) lookup. Mirrors Slice 2's archived-type indicator
  // pattern on /settings/offices.
  const rolesQuery = useStaffRoles({ includeArchived: true });

  const [showArchived, setShowArchived] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const staff = staffQuery.data ?? [];
  const offices = officesQuery.data ?? [];
  const organizationId = organizationQuery.data?.id ?? "";

  const archivedRoleIds = useMemo<Set<string>>(() => {
    const roles = rolesQuery.data ?? [];
    return new Set(
      roles.filter((r) => r.status === "archived").map((r) => r.id),
    );
  }, [rolesQuery.data]);

  // The Add CTA is enabled once we know the org id (so the new staff
  // record carries the correct organizationId). In practice the org has
  // landed by the time the user reaches /staff — this is a render-safety
  // belt rather than a real gating concern.
  const canOpenAdd = !!organizationId;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
      <Link
        href="/home"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        ← Back to home
      </Link>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Staff</h1>
          <p className="text-sm text-muted-foreground">
            Manage your team&apos;s directory. Add, edit, archive, and restore
            staff contacts.
          </p>
        </div>
        <div className="flex items-start">
          {canOpenAdd ? (
            <Button size="sm" onClick={() => setAddOpen(true)}>
              + Add staff
            </Button>
          ) : (
            <TooltipProvider delay={150}>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span
                      className="inline-flex"
                      aria-label="Add staff (loading organization)"
                    />
                  }
                >
                  <Button
                    variant="outline"
                    size="sm"
                    disabled
                    className="pointer-events-none"
                  >
                    + Add staff
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Loading organization…</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </header>

      <StaffListView
        staff={staff}
        offices={offices}
        archivedRoleIds={archivedRoleIds}
        isLoading={
          staffQuery.isPending || officesQuery.isPending || rolesQuery.isPending
        }
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        onAddClick={canOpenAdd ? () => setAddOpen(true) : undefined}
      />

      {canOpenAdd ? (
        <StaffFormDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          organizationId={organizationId}
        />
      ) : null}
    </main>
  );
}
