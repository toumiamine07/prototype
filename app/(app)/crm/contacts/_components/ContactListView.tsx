// app/(app)/crm/contacts/_components/ContactListView.tsx
//
// Slice 7 / Phase 3 — Presentational Contact directory list (S2).
// Slice 9.7 — Migrated to unified FilterBar (pill triggers + ResultStrip).
//
// Filter semantics (unchanged from Phase 3):
//   - Show archived (default OFF). When OFF: rows where `status !==
//     'archived'`.
//   - Contact type Select (primary pill). "All types" matches all rows.
//     Otherwise: `contact.contactTypeIds.includes(selectedTypeId)`.
//   - Company Select (primary pill). "All companies" matches all rows.
//     Otherwise: row's CURRENT relationship `companyId === selected`.
//     The `__none__` token (kept inline below) matches rows with NO
//     current relationship.
//   - All three filters AND together.
//
// Sort: alphabetical by last name, then first name, then createdAt
// (fixed — no Sort pill).

"use client";

import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ContactRow } from "./ContactRow";
import { FilterBar } from "@/components/app/filter-bar";
import type {
  Company,
  CompanyOffice,
  Contact,
  ContactCompanyRelationship,
  ContactType,
  StaffProfile,
} from "@/lib/api/types";
import { EmptyState } from "@/components/app/empty-state/EmptyState";

/** Synthetic "no current company" sentinel (folded in from the deleted
 *  CompanyFilter component). Predicate is unchanged. */
const COMPANY_FILTER_NONE_TOKEN = "__none__";

interface ContactListViewProps {
  contacts: Contact[];
  contactTypes: ContactType[];
  companies: Company[];
  companyOffices: CompanyOffice[];
  relationships: ContactCompanyRelationship[];
  staffProfiles: StaffProfile[];
  isLoading: boolean;
  showArchived: boolean;
  onShowArchivedChange: (next: boolean) => void;
  contactTypeFilter: string | null;
  onContactTypeFilterChange: (next: string | null) => void;
  companyFilter: string | null;
  onCompanyFilterChange: (next: string | null) => void;
}

export function ContactListView({
  contacts,
  contactTypes,
  companies,
  companyOffices,
  relationships,
  staffProfiles,
  isLoading,
  showArchived,
  onShowArchivedChange,
  contactTypeFilter,
  onContactTypeFilterChange,
  companyFilter,
  onCompanyFilterChange,
}: ContactListViewProps) {
  // ---- Lookup maps ------------------------------------------------------

  const contactTypeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of contactTypes) map.set(t.id, t.name);
    return map;
  }, [contactTypes]);

  const companyById = useMemo(() => {
    const map = new Map<string, Company>();
    for (const c of companies) map.set(c.id, c);
    return map;
  }, [companies]);

  const companyOfficeById = useMemo(() => {
    const map = new Map<string, CompanyOffice>();
    for (const o of companyOffices) map.set(o.id, o);
    return map;
  }, [companyOffices]);

  /** Map of contactId → CURRENT relationship (endedAt is null/undef). */
  const currentRelByContactId = useMemo(() => {
    const map = new Map<string, ContactCompanyRelationship>();
    for (const r of relationships) {
      const isCurrent = r.endedAt === undefined || r.endedAt === null;
      if (isCurrent) map.set(r.contactId, r);
    }
    return map;
  }, [relationships]);

  const staffProfileContactIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of staffProfiles) set.add(p.contactId);
    return set;
  }, [staffProfiles]);

  // ---- Filter + sort ----------------------------------------------------

  const visibleContacts = useMemo(() => {
    let rows = contacts;

    // Show archived
    if (!showArchived) {
      rows = rows.filter((c) => c.status !== "archived");
    }

    // Contact type
    if (contactTypeFilter) {
      rows = rows.filter((c) =>
        c.contactTypeIds.includes(contactTypeFilter),
      );
    }

    // Company
    if (companyFilter === COMPANY_FILTER_NONE_TOKEN) {
      rows = rows.filter((c) => !currentRelByContactId.has(c.id));
    } else if (companyFilter) {
      rows = rows.filter((c) => {
        const rel = currentRelByContactId.get(c.id);
        return rel?.companyId === companyFilter;
      });
    }

    // Sort: lastName asc → firstName asc → createdAt asc
    return [...rows].sort((a, b) => {
      const ln = a.lastName.localeCompare(b.lastName, undefined, {
        sensitivity: "base",
      });
      if (ln !== 0) return ln;
      const fn = a.firstName.localeCompare(b.firstName, undefined, {
        sensitivity: "base",
      });
      if (fn !== 0) return fn;
      return a.createdAt.localeCompare(b.createdAt);
    });
  }, [
    contacts,
    showArchived,
    contactTypeFilter,
    companyFilter,
    currentRelByContactId,
  ]);

  // ---- Filter option lists --------------------------------------------

  const contactTypeOptions = useMemo(() => {
    return [...contactTypes]
      .filter((t) => t.status === "active")
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      )
      .map((t) => ({ value: t.id, label: t.name }));
  }, [contactTypes]);

  const companyOptions = useMemo(() => {
    const sorted = [...companies]
      .filter((c) => c.status === "active")
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
    return [
      {
        value: COMPANY_FILTER_NONE_TOKEN,
        label: "(None — no current company)",
      },
      ...sorted.map((c) => ({ value: c.id, label: c.name })),
    ];
  }, [companies]);

  const hasAnyFilter =
    contactTypeFilter !== null || companyFilter !== null;

  const totalForToggle = useMemo(() => {
    if (showArchived) return contacts.length;
    return contacts.filter((c) => c.status !== "archived").length;
  }, [contacts, showArchived]);

  return (
    <section className="space-y-3">
      <FilterBar>
        <FilterBar.Filters>
          <FilterBar.Select
            label="Contact type"
            value={contactTypeFilter}
            onValueChange={onContactTypeFilterChange}
            allLabel="All types"
            options={contactTypeOptions}
          />
          <FilterBar.Select
            label="Company"
            value={companyFilter}
            onValueChange={onCompanyFilterChange}
            allLabel="All companies"
            options={companyOptions}
          />
        </FilterBar.Filters>

        <FilterBar.RightSlot>
          <FilterBar.ArchivedToggle
            value={showArchived}
            onValueChange={onShowArchivedChange}
            ariaLabel="Show archived contacts"
          />
        </FilterBar.RightSlot>
      </FilterBar>

      <FilterBar.ResultStrip
        visibleCount={visibleContacts.length}
        totalCount={totalForToggle}
        noun="contacts"
        hasActiveFilters={hasAnyFilter}
        showArchived={showArchived}
        onClearAll={() => {
          onContactTypeFilterChange(null);
          onCompanyFilterChange(null);
          onShowArchivedChange(false);
        }}
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : visibleContacts.length === 0 ? (
        <ContactsEmptyState
          variant={
            hasAnyFilter || (!showArchived && contacts.length > 0)
              ? "filters-no-match"
              : "no-contacts"
          }
        />
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="[&_th]:text-xs [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-muted-foreground">
                <TableHead className="w-[22%]">Name</TableHead>
                <TableHead className="w-[26%]">Contact types</TableHead>
                <TableHead className="w-[26%]">Current company</TableHead>
                <TableHead className="w-[12%]">Linked staff</TableHead>
                <TableHead className="w-[14%]">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleContacts.map((c) => {
                const rel = currentRelByContactId.get(c.id);
                const company = rel
                  ? companyById.get(rel.companyId) ?? null
                  : null;
                const office =
                  rel && rel.companyOfficeId
                    ? companyOfficeById.get(rel.companyOfficeId) ?? null
                    : null;
                const typeNames = c.contactTypeIds
                  .map((id) => contactTypeNameById.get(id))
                  .filter((n): n is string => !!n);
                return (
                  <ContactRow
                    key={c.id}
                    contact={c}
                    contactTypeNames={typeNames}
                    currentCompanyName={company?.name ?? null}
                    currentCompanyId={company?.id ?? null}
                    currentOfficeName={office?.name ?? null}
                    hasStaffProfile={staffProfileContactIds.has(c.id)}
                  />
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

// ---------- loading + empty states ---------------------------------------

function LoadingSkeleton() {
  return (
    <div className="space-y-2" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <Card key={i} className="animate-pulse">
          <CardContent className="space-y-2 px-4 py-3">
            <div className="h-4 w-1/3 rounded bg-muted" />
            <div className="h-3 w-1/4 rounded bg-muted/70" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ContactsEmptyState({
  variant,
}: {
  variant: "no-contacts" | "filters-no-match";
}) {
  const copy =
    variant === "no-contacts"
      ? {
          title: "No contacts yet",
          body: "Add your first contact to get started.",
        }
      : {
          title: "No contacts match your filters",
          body: "Try clearing the filters above, or toggle Show archived.",
        };

  return <EmptyState title={copy.title} description={copy.body} />;
}
