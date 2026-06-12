// app/(app)/crm/contacts/[id]/_components/ContactRelationshipHistoryCard.tsx
//
// Slice 7 / Phase 3 — Relationship history card (read-only).
//
// Per PRD §5.3 / AC-31: chronological list of every
// `ContactCompanyRelationship` row for this contact, newest first by
// `startedAt`. The CURRENT relationship (endedAt is null) is highlighted
// with a small "Current" badge and primary card chrome; past entries
// are rendered muted.
//
// Always renders, even when the contact has zero history — the card
// surfaces a "No relationship history yet." empty state. (This is the
// PRD-specified always-visible treatment, not the conditional one.)
//
// Visual differentiation:
//   - Current row: `border-foreground/20` + "Current" Badge.
//   - Past row: `border-border` + muted body text.
//
// Date range formatting:
//   - "{startedAt absolute} — Present" when current.
//   - "{startedAt absolute} — {endedAt absolute}" when ended.

"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { formatAbsoluteTime } from "@/lib/format/relativeTime";
import type {
  Company,
  CompanyOffice,
  ContactCompanyRelationship,
} from "@/lib/api/types";

interface ContactRelationshipHistoryCardProps {
  relationships: ContactCompanyRelationship[];
  /** Map of company id → Company (includes archived). */
  companyById: Map<string, Company>;
  /** Map of office id → CompanyOffice. */
  companyOfficeById: Map<string, CompanyOffice>;
}

export function ContactRelationshipHistoryCard({
  relationships,
  companyById,
  companyOfficeById,
}: ContactRelationshipHistoryCardProps) {
  // Sort newest first by startedAt (descending). Within same startedAt
  // we don't bother tiebreaking — relationships are point-in-time.
  const sorted = [...relationships].sort((a, b) =>
    b.startedAt.localeCompare(a.startedAt),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Relationship history</CardTitle>
        <CardDescription>
          Every company this contact has worked with, current and past.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <p className="text-sm italic text-muted-foreground">
            No relationship history yet.
          </p>
        ) : (
          <ol className="space-y-3">
            {sorted.map((rel) => (
              <RelationshipEntry
                key={rel.id}
                relationship={rel}
                company={companyById.get(rel.companyId) ?? null}
                office={
                  rel.companyOfficeId
                    ? companyOfficeById.get(rel.companyOfficeId) ?? null
                    : null
                }
              />
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

function RelationshipEntry({
  relationship,
  company,
  office,
}: {
  relationship: ContactCompanyRelationship;
  company: Company | null;
  office: CompanyOffice | null;
}) {
  const isCurrent =
    relationship.endedAt === undefined || relationship.endedAt === null;

  const startLabel = formatAbsoluteTime(relationship.startedAt);
  const endLabel = relationship.endedAt
    ? formatAbsoluteTime(relationship.endedAt)
    : "Present";

  return (
    <li
      className={[
        "rounded-md border px-3 py-2",
        isCurrent
          ? "border-foreground/20 bg-card"
          : "border-border bg-muted/20",
      ].join(" ")}
    >
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          {company ? (
            <Link
              href={`/crm/companies/${company.id}`}
              className={
                isCurrent
                  ? "text-sm font-medium text-foreground underline-offset-2 hover:underline"
                  : "text-sm text-muted-foreground underline-offset-2 hover:underline"
              }
            >
              {company.name}
            </Link>
          ) : (
            <span className="text-sm italic text-muted-foreground">
              Unknown company
            </span>
          )}
          {company?.status === "archived" ? (
            <span className="text-xs italic text-muted-foreground">
              (Archived)
            </span>
          ) : null}
          {isCurrent ? (
            <Badge
              variant="secondary"
              className="text-[10px] uppercase tracking-wide"
            >
              Current
            </Badge>
          ) : null}
        </div>

        {office ? (
          <div
            className={
              isCurrent
                ? "text-xs text-muted-foreground"
                : "text-xs text-muted-foreground"
            }
          >
            {office.name}
          </div>
        ) : null}

        {relationship.roleAtCompany ? (
          <div
            className={
              isCurrent
                ? "text-sm text-foreground"
                : "text-sm text-muted-foreground"
            }
          >
            Role: {relationship.roleAtCompany}
          </div>
        ) : null}

        <div className="text-[11px] text-muted-foreground">
          {startLabel} — {endLabel}
        </div>
      </div>
    </li>
  );
}
