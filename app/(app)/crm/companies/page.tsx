// app/(app)/crm/companies/page.tsx
//
// Slice 7 / Phase 6 + Phase 7 — Company directory (S4).
//
// Phase 6 was strictly read-only. Phase 7 activates the "+ Add company"
// CTA (M3) gated on `canManageCompanies(perms)`. Companies created via
// the dialog route to `/crm/companies/[newId]`.
//
// Read story stays unchanged otherwise — filters / table / row layout
// all remain Phase 6 surfaces. Sits inside the `/crm` layout's
// CRMAccessGuard so denied roles still see the friendly panel.

"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useCompanyTypes } from "@/lib/hooks/useCompanyTypes";
import { useAllCompanyOffices } from "@/lib/hooks/useCompanyOffices";
import { useAllContactRelationships } from "@/lib/hooks/useContactRelationships";
import { useContacts } from "@/lib/hooks/useContacts";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useSession } from "@/components/app/session/SessionProvider";
import { canManageCompanies } from "@/lib/roles";
import { CompanyListView } from "./_components/CompanyListView";
import { CompanyFormDialog } from "./_components/CompanyFormDialog";

export default function CompanyDirectoryPage() {
  const companiesQuery = useCompanies({ includeArchived: true });
  const companyTypesQuery = useCompanyTypes({ includeArchived: false });
  const companyOfficesQuery = useAllCompanyOffices();
  const relationshipsQuery = useAllContactRelationships();
  const contactsQuery = useContacts({ includeArchived: true });

  const [showArchived, setShowArchived] = useState(false);
  const [companyTypeFilter, setCompanyTypeFilter] = useState<string | null>(
    null,
  );

  // Phase 7 — Add company dialog state + permission gate.
  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const canAdd = canManageCompanies(permissions);
  const [addOpen, setAddOpen] = useState(false);

  const isLoading =
    companiesQuery.isPending ||
    companyTypesQuery.isPending ||
    companyOfficesQuery.isPending ||
    relationshipsQuery.isPending ||
    contactsQuery.isPending;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        {/* Phase 7 — live Add company CTA, gated on canManageCompanies.
            Denied viewers see disabled with explainer tooltip rather
            than a hidden CTA. */}
        {canAdd ? (
          <Button size="sm" onClick={() => setAddOpen(true)}>
            + Add company
          </Button>
        ) : (
          <TooltipProvider delay={150}>
            <Tooltip>
              <TooltipTrigger
                render={
                  <span
                    className="inline-flex"
                    aria-label="Add company (disabled — missing permission)"
                  />
                }
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled
                  className="pointer-events-none"
                >
                  + Add company
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Requires the Add companies permission.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      <CompanyListView
        companies={companiesQuery.data ?? []}
        companyTypes={companyTypesQuery.data ?? []}
        companyOffices={companyOfficesQuery.data ?? []}
        relationships={relationshipsQuery.data ?? []}
        contacts={contactsQuery.data ?? []}
        isLoading={isLoading}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        companyTypeFilter={companyTypeFilter}
        onCompanyTypeFilterChange={setCompanyTypeFilter}
      />

      {canAdd ? (
        <CompanyFormDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          organizationId={currentUser?.organizationId ?? "org-001"}
        />
      ) : null}
    </div>
  );
}
