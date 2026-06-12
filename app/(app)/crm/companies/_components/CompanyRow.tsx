// app/(app)/crm/companies/_components/CompanyRow.tsx
//
// Slice 7 / Phase 6 — single row in the Company directory table (S4).
//
// Interaction shape mirrors the Phase 3 `ContactRow`:
//   - Whole row is clickable via `router.push('/crm/companies/${id}')`.
//   - `role="link"` + `tabIndex={0}` exposes the row as a link to AT.
//   - Enter or Space activates navigation.
//   - `cursor-pointer` + soft hover/focus state make affordance visible.
//   - Archived rows stay clickable (detail page is read-only-by-status)
//     and carry a muted treatment.
//
// Columns (per Phase 6 task spec):
//   1. Name (prominent)
//   2. Company types (multiple Badges, overflow on +N)
//   3. Office count — small number; ACTIVE offices only (archived
//      offices are not part of the "currently operating" headline).
//   4. Contact count — number of contacts whose CURRENT relationship
//      points at this company AND who themselves are ACTIVE. Archived
//      contacts that still hold a current relationship are excluded
//      from the headline number (PRD §5.4 — they remain on the
//      Contacts-at-this-company card with an "Archived" badge, but the
//      directory count tracks who is currently working with the
//      company today).
//   5. Status (Active / Archived)
//
// Long company-type lists: render the first 3 badges inline + a "+N"
// overflow Badge. Seeded companies carry 1-2 types; overflow is a
// defensive guard.

"use client";

import { useRouter } from "next/navigation";
import type { KeyboardEvent } from "react";
import { TableCell, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import type { Company } from "@/lib/api/types";

interface CompanyRowProps {
  company: Company;
  /** Names of the company's types, in catalog order. Resolved at list-view level. */
  companyTypeNames: string[];
  /** Count of ACTIVE offices belonging to this company. */
  activeOfficeCount: number;
  /** Count of ACTIVE contacts whose CURRENT relationship points at this company. */
  activeContactCount: number;
}

const MAX_INLINE_TYPE_BADGES = 3;

export function CompanyRow({
  company,
  companyTypeNames,
  activeOfficeCount,
  activeContactCount,
}: CompanyRowProps) {
  const router = useRouter();
  const isArchived = company.status === "archived";

  const href = `/crm/companies/${company.id}`;

  function handleClick() {
    router.push(href);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTableRowElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      router.push(href);
    }
  }

  const visibleTypeNames = companyTypeNames.slice(0, MAX_INLINE_TYPE_BADGES);
  const overflowCount = Math.max(
    0,
    companyTypeNames.length - MAX_INLINE_TYPE_BADGES,
  );

  return (
    <TableRow
      role="link"
      tabIndex={0}
      aria-label={`View ${company.name}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={[
        "cursor-pointer border-b border-border/60 transition-colors",
        "hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none",
        isArchived ? "bg-muted/20 text-muted-foreground" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Name */}
      <TableCell className="py-2">
        <span
          className={
            isArchived
              ? "font-medium text-muted-foreground"
              : "font-medium text-foreground"
          }
        >
          {company.name}
        </span>
      </TableCell>

      {/* Company types */}
      <TableCell className="py-2">
        {visibleTypeNames.length === 0 ? (
          <span className="text-xs text-muted-foreground">—</span>
        ) : (
          <div className="flex flex-wrap items-center gap-1">
            {visibleTypeNames.map((name) => (
              <Badge
                key={name}
                variant="outline"
                className="text-[10px] uppercase tracking-wide"
              >
                {name}
              </Badge>
            ))}
            {overflowCount > 0 ? (
              <Badge
                variant="outline"
                className="text-[10px] uppercase tracking-wide text-muted-foreground"
                title={companyTypeNames
                  .slice(MAX_INLINE_TYPE_BADGES)
                  .join(", ")}
              >
                +{overflowCount}
              </Badge>
            ) : null}
          </div>
        )}
      </TableCell>

      {/* Office count */}
      <TableCell className="py-2 text-right tabular-nums">
        <span className="text-sm text-foreground">{activeOfficeCount}</span>
      </TableCell>

      {/* Contact count */}
      <TableCell className="py-2 text-right tabular-nums">
        <span className="text-sm text-foreground">{activeContactCount}</span>
      </TableCell>

      {/* Status */}
      <TableCell className="py-2">
        <CompanyStatusBadge status={company.status} />
      </TableCell>
    </TableRow>
  );
}

function CompanyStatusBadge({ status }: { status: Company["status"] }) {
  if (status === "archived") {
    return (
      <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
        Archived
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
      Active
    </Badge>
  );
}
