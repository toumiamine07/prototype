// app/(app)/crm/companies/[id]/_components/CompanyContactsPastCard.tsx
//
// Slice 7 / Phase 6 — Past contacts at this company card.
//
// Collapsible (default collapsed) per PRD §5.7 — historical relationships
// where `companyId === company.id && endedAt !== null`. Demo highlight:
// Maria Rodriguez's past relationship with Western Build Co (and, after
// any Phase 5 Move verification, prior Apex relationships).
//
// Layout judgment call:
//   - <details> + <summary> for native collapse behavior — no shadcn
//     Collapsible primitive yet in the prototype, and a native disclosure
//     keeps a11y simple. Style mirrors the rest of the sectioned cards
//     by wrapping in Card.
//   - Body shows contact name (link) + role at the company + date range
//     ("absolute — absolute"). Helper at the top explains preservation.
//
// Empty state: muted "No past contacts." inside the body (the card
// itself still renders so the page shape is predictable).

"use client";

import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatAbsoluteTime } from "@/lib/format/relativeTime";
import type {
  Contact,
  ContactCompanyRelationship,
} from "@/lib/api/types";

interface CompanyContactsPastCardProps {
  companyId: string;
  relationships: ContactCompanyRelationship[];
  contactById: Map<string, Contact>;
}

export function CompanyContactsPastCard({
  companyId,
  relationships,
  contactById,
}: CompanyContactsPastCardProps) {
  const pastAtCompany = relationships.filter(
    (r) =>
      r.companyId === companyId &&
      r.endedAt !== undefined &&
      r.endedAt !== null,
  );

  // Newest-ended first.
  const sorted = [...pastAtCompany].sort((a, b) =>
    (b.endedAt ?? "").localeCompare(a.endedAt ?? ""),
  );

  const count = sorted.length;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Past contacts</CardTitle>
        <CardDescription>
          Contacts who were once at this company. Their records remain in
          the CRM.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {count === 0 ? (
          <p className="text-sm italic text-muted-foreground">
            No past contacts.
          </p>
        ) : (
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm text-foreground">
              <span className="inline-block transition-transform group-open:rotate-90">
                ▸
              </span>
              <span>
                Show {count} past contact{count === 1 ? "" : "s"}
              </span>
            </summary>
            <ul className="mt-3 space-y-2">
              {sorted.map((rel) => {
                const contact = contactById.get(rel.contactId) ?? null;
                return (
                  <PastEntry
                    key={rel.id}
                    contact={contact}
                    contactId={rel.contactId}
                    roleAtCompany={rel.roleAtCompany}
                    startedAt={rel.startedAt}
                    endedAt={rel.endedAt}
                  />
                );
              })}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

function PastEntry({
  contact,
  contactId,
  roleAtCompany,
  startedAt,
  endedAt,
}: {
  contact: Contact | null;
  contactId: string;
  roleAtCompany?: string;
  startedAt: string;
  endedAt?: string;
}) {
  const startLabel = formatAbsoluteTime(startedAt);
  const endLabel = endedAt ? formatAbsoluteTime(endedAt) : "Present";

  return (
    <li className="rounded-md border border-border bg-muted/20 px-3 py-2">
      <div className="flex flex-col gap-1">
        <div>
          {contact ? (
            <Link
              href={`/crm/contacts/${contactId}`}
              className="text-sm font-medium text-foreground underline-offset-2 hover:underline"
            >
              {contact.firstName} {contact.lastName}
            </Link>
          ) : (
            <span className="text-sm italic text-muted-foreground">
              Unknown contact
            </span>
          )}
        </div>
        {roleAtCompany ? (
          <p className="text-xs text-muted-foreground">
            Role: {roleAtCompany}
          </p>
        ) : null}
        <p className="text-[11px] text-muted-foreground">
          {startLabel} — {endLabel}
        </p>
      </div>
    </li>
  );
}
