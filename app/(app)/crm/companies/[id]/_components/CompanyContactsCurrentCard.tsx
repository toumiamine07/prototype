// app/(app)/crm/companies/[id]/_components/CompanyContactsCurrentCard.tsx
//
// Slice 7 / Phase 6 — Contacts currently at this company card.
//
// Sources rows from `useAllContactRelationships()` filtered to
// `companyId === company.id && endedAt is null`, then resolves the
// Contact + (optional) CompanyOffice for each.
//
// Per PRD §5.5: archived contacts that still hold a current
// relationship at this company REMAIN in the list with an "Archived"
// badge — relationships are not auto-ended on contact archive
// (audit-correctness). The directory headline contact count
// (CompanyRow) excludes archived contacts; this detail card includes
// them with a status indicator.
//
// Each row links to `/crm/contacts/[contactId]`. Office name + role
// at the company render as subtext when present.
//
// Helper copy explains relationship-change management lives on the
// contact record (the Move dialog from Phase 5), per the doctrine
// that company detail surfaces are read-only-on-relationships.

"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  CompanyOffice,
  Contact,
  ContactCompanyRelationship,
} from "@/lib/api/types";

interface CompanyContactsCurrentCardProps {
  companyId: string;
  relationships: ContactCompanyRelationship[];
  contactById: Map<string, Contact>;
  companyOfficeById: Map<string, CompanyOffice>;
}

export function CompanyContactsCurrentCard({
  companyId,
  relationships,
  contactById,
  companyOfficeById,
}: CompanyContactsCurrentCardProps) {
  const currentAtCompany = relationships.filter(
    (r) =>
      r.companyId === companyId &&
      (r.endedAt === undefined || r.endedAt === null),
  );

  // Sort by resolved contact name (lastName, firstName). Unknown
  // contacts (orphan relationships) sink to the bottom.
  const sorted = [...currentAtCompany].sort((a, b) => {
    const ca = contactById.get(a.contactId);
    const cb = contactById.get(b.contactId);
    if (!ca && !cb) return 0;
    if (!ca) return 1;
    if (!cb) return -1;
    const ln = ca.lastName.localeCompare(cb.lastName, undefined, {
      sensitivity: "base",
    });
    if (ln !== 0) return ln;
    return ca.firstName.localeCompare(cb.firstName, undefined, {
      sensitivity: "base",
    });
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Contacts at this company</CardTitle>
        <CardDescription>
          Manage contact relationships from each contact&apos;s record.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <p className="text-sm italic text-muted-foreground">
            No contacts currently at this company.
          </p>
        ) : (
          <ul className="space-y-2">
            {sorted.map((rel) => {
              const contact = contactById.get(rel.contactId);
              const office = rel.companyOfficeId
                ? companyOfficeById.get(rel.companyOfficeId) ?? null
                : null;
              return (
                <ContactEntry
                  key={rel.id}
                  contact={contact ?? null}
                  contactId={rel.contactId}
                  office={office}
                  roleAtCompany={rel.roleAtCompany}
                />
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function ContactEntry({
  contact,
  contactId,
  office,
  roleAtCompany,
}: {
  contact: Contact | null;
  contactId: string;
  office: CompanyOffice | null;
  roleAtCompany?: string;
}) {
  const isArchived = contact?.status === "archived";
  const isUnknown = !contact;

  return (
    <li
      className={[
        "rounded-md border px-3 py-2",
        isArchived || isUnknown
          ? "border-border bg-muted/20"
          : "border-border bg-card",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {contact ? (
              <Link
                href={`/crm/contacts/${contactId}`}
                className={
                  isArchived
                    ? "text-sm font-medium text-muted-foreground underline-offset-2 hover:underline"
                    : "text-sm font-medium text-foreground underline-offset-2 hover:underline"
                }
              >
                {contact.firstName} {contact.lastName}
              </Link>
            ) : (
              <span className="text-sm italic text-muted-foreground">
                Unknown contact
              </span>
            )}
            {isArchived ? (
              <Badge
                variant="outline"
                className="text-[10px] uppercase tracking-wide"
              >
                Archived
              </Badge>
            ) : null}
          </div>

          {office ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {office.name}
              {office.status === "archived" ? (
                <span className="ml-1 italic">(Archived)</span>
              ) : null}
            </p>
          ) : null}

          {roleAtCompany ? (
            <p className="mt-0.5 text-xs text-foreground/80">
              Role: {roleAtCompany}
            </p>
          ) : null}
        </div>
      </div>
    </li>
  );
}
