// app/(app)/crm/contacts/page.tsx
//
// Slice 7 / Phase 3 — Contact directory (S2). REAL surface; replaces the
// Phase-2 stub.
//
// Read-only first pass:
//   - "+ Add contact" button is DISABLED with "Coming in Phase 4" hint
//     (mirrors the Slice 2 / Slice 3 Phase-2 disabled-CTA pattern).
//   - Each row routes to `/crm/contacts/[id]` (Phase 3 detail page).
//
// Filters (PRD §5.1):
//   - Show archived toggle (default OFF)
//   - Contact type Select (active types only)
//   - Company Select (active companies + "(None — no current company)")
//   - All three AND together.
//
// Sits inside the (app) shell and the parent `/crm` layout's
// `CRMAccessGuard`. Linked Users / Internal Test User never reach this
// page — they hit the guard's denial panel.
//
// Source-of-truth queries:
//   - `useContacts({ includeArchived: true })` — fetches every status so
//     the toggle can flip between active-only and full list without a
//     re-query. (The hub uses `{}` for active-only counts; the directory
//     needs both populations available client-side.)
//   - `useContactTypes({ includeArchived: false })` — filter options
//     show only active types.
//   - `useCompanies({ includeArchived: true })` — needed to resolve
//     names for current-company display even when the company itself is
//     archived (defensive).
//   - `useAllCompanyOffices()` — one query, used for office subtext.
//   - `useAllContactRelationships()` — one query, used to compute
//     per-contact CURRENT relationship.
//   - `useStaffProfiles()` — one query, used to render the "Staff" badge.
//
// AC coverage (Phase 3 PRD slice):
//   - AC-10 (read path)
//   - AC-11 (read path — relationship-based filtering proves the data
//     model)
//   - AC-22 (Estimator view-only — Add CTA placeholder is the gate; full
//     `canManageContacts` gating ships Phase 4)

"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useContacts } from "@/lib/hooks/useContacts";
import { useContactTypes } from "@/lib/hooks/useContactTypes";
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useAllCompanyOffices } from "@/lib/hooks/useCompanyOffices";
import { useAllContactRelationships } from "@/lib/hooks/useContactRelationships";
import { useStaffProfiles } from "@/lib/hooks/useStaffProfiles";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useSession } from "@/components/app/session/SessionProvider";
import { canManageContacts } from "@/lib/roles";
import { ContactListView } from "./_components/ContactListView";
import { ContactFormDialog } from "./_components/ContactFormDialog";

export default function ContactDirectoryPage() {
  const contactsQuery = useContacts({ includeArchived: true });
  const contactTypesQuery = useContactTypes({ includeArchived: false });
  const companiesQuery = useCompanies({ includeArchived: true });
  const companyOfficesQuery = useAllCompanyOffices();
  const relationshipsQuery = useAllContactRelationships();
  const staffProfilesQuery = useStaffProfiles();

  // Filter state — kept in component memory for Phase 3. URL search-
  // params can land as a polish pass (PRD §5.1 recommends URL but lite
  // mode accepts in-memory).
  const [showArchived, setShowArchived] = useState(false);
  const [contactTypeFilter, setContactTypeFilter] = useState<string | null>(
    null,
  );
  const [companyFilter, setCompanyFilter] = useState<string | null>(null);

  // Phase 4 — Add contact dialog state + permission gate.
  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const canAdd = canManageContacts(permissions);
  const [addOpen, setAddOpen] = useState(false);

  const isLoading =
    contactsQuery.isPending ||
    contactTypesQuery.isPending ||
    companiesQuery.isPending ||
    companyOfficesQuery.isPending ||
    relationshipsQuery.isPending ||
    staffProfilesQuery.isPending;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        {/* Phase 4 — live Add contact CTA, gated on canManageContacts.
            Denied viewers (e.g. Estimator default template) see the
            button disabled with an explainer tooltip rather than a
            hidden CTA — the affordance stays predictable across roles. */}
        {canAdd ? (
          <Button size="sm" onClick={() => setAddOpen(true)}>
            + Add contact
          </Button>
        ) : (
          <TooltipProvider delay={150}>
            <Tooltip>
              <TooltipTrigger
                render={
                  <span
                    className="inline-flex"
                    aria-label="Add contact (disabled — missing permission)"
                  />
                }
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled
                  className="pointer-events-none"
                >
                  + Add contact
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Requires the Add contacts permission.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      <ContactListView
        contacts={contactsQuery.data ?? []}
        contactTypes={contactTypesQuery.data ?? []}
        companies={companiesQuery.data ?? []}
        companyOffices={companyOfficesQuery.data ?? []}
        relationships={relationshipsQuery.data ?? []}
        staffProfiles={staffProfilesQuery.data ?? []}
        isLoading={isLoading}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        contactTypeFilter={contactTypeFilter}
        onContactTypeFilterChange={setContactTypeFilter}
        companyFilter={companyFilter}
        onCompanyFilterChange={setCompanyFilter}
      />

      {canAdd ? (
        <ContactFormDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          organizationId={currentUser?.organizationId ?? "org-001"}
        />
      ) : null}
    </div>
  );
}
