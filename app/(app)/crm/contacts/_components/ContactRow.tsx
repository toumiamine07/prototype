// app/(app)/crm/contacts/_components/ContactRow.tsx
//
// Slice 7 / Phase 3 — single row in the Contact directory table (S2).
//
// Interaction shape mirrors Slice 3's `StaffRow`:
//   - Whole row is clickable via `router.push('/crm/contacts/${id}')`.
//   - `role="link"` + `tabIndex={0}` exposes the row as a link to AT.
//   - Enter or Space activates navigation.
//   - `cursor-pointer` + soft hover/focus state make affordance visible.
//   - Archived rows stay clickable (detail page is read-only-by-status)
//     and carry a muted treatment.
//
// Columns (per task spec):
//   1. Name (last, first — first prominent)
//   2. Contact types (multiple Badges)
//   3. Current company (link to /crm/companies/[id]) + office subtext
//   4. Linked staff badge (small "Staff" badge if StaffProfile exists)
//   5. Status (Active / Inactive / Archived)
//
// Company link lands on the Phase 2 `/crm/companies/[id]` stub (Phase 6
// replaces it). Clicking the company link should NOT propagate to the
// row's click handler — we stopPropagation on the link's onClick.
//
// Long contact-type lists: we render the first 3 badges inline and
// surface a "+N" overflow Badge to keep the column tidy. The badges
// list per contact is small in the seed (1-2), so the overflow path is
// mainly a defensive guard for future polish.

"use client";

import { useRouter } from "next/navigation";
import type { KeyboardEvent, MouseEvent } from "react";
import Link from "next/link";
import { TableCell, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import type { Contact, ContactStatus } from "@/lib/api/types";

interface ContactRowProps {
  contact: Contact;
  /** Names of the contact's contact types, in catalog order. Resolved at
   *  the list-view level so each row doesn't have to scan the registry. */
  contactTypeNames: string[];
  /** Current company name (resolved via current relationship), or null. */
  currentCompanyName: string | null;
  /** Current company id (for the link target), or null. */
  currentCompanyId: string | null;
  /** Current company office name (resolved via current relationship + offices map), or null. */
  currentOfficeName: string | null;
  /** True when this contact has a StaffProfile (renders the "Staff" badge). */
  hasStaffProfile: boolean;
}

const MAX_INLINE_TYPE_BADGES = 3;

export function ContactRow({
  contact,
  contactTypeNames,
  currentCompanyName,
  currentCompanyId,
  currentOfficeName,
  hasStaffProfile,
}: ContactRowProps) {
  const router = useRouter();
  const isArchived = contact.status === "archived";

  const href = `/crm/contacts/${contact.id}`;

  function handleClick() {
    router.push(href);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTableRowElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      router.push(href);
    }
  }

  function handleCompanyLinkClick(e: MouseEvent) {
    // Prevent the row's click handler from firing when the user clicks
    // the nested company link — they want to navigate to the company
    // detail, not the contact detail.
    e.stopPropagation();
  }

  const visibleTypeNames = contactTypeNames.slice(0, MAX_INLINE_TYPE_BADGES);
  const overflowCount = Math.max(
    0,
    contactTypeNames.length - MAX_INLINE_TYPE_BADGES,
  );

  return (
    <TableRow
      role="link"
      tabIndex={0}
      aria-label={`View ${contact.firstName} ${contact.lastName}`}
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
          {contact.firstName} {contact.lastName}
        </span>
      </TableCell>

      {/* Contact types — up to 3 badges, then overflow */}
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
                title={contactTypeNames
                  .slice(MAX_INLINE_TYPE_BADGES)
                  .join(", ")}
              >
                +{overflowCount}
              </Badge>
            ) : null}
          </div>
        )}
      </TableCell>

      {/* Current company + office subtext */}
      <TableCell className="py-2">
        {currentCompanyName && currentCompanyId ? (
          <div className="flex flex-col gap-0.5">
            <Link
              href={`/crm/companies/${currentCompanyId}`}
              onClick={handleCompanyLinkClick}
              className="text-sm text-foreground underline-offset-2 hover:underline"
            >
              {currentCompanyName}
            </Link>
            {currentOfficeName ? (
              <span className="text-[11px] text-muted-foreground">
                {currentOfficeName}
              </span>
            ) : null}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>

      {/* Linked staff badge */}
      <TableCell className="py-2">
        {hasStaffProfile ? (
          <Badge
            variant="secondary"
            className="text-[10px] uppercase tracking-wide"
          >
            Staff
          </Badge>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>

      {/* Status */}
      <TableCell className="py-2">
        <ContactStatusBadge status={contact.status} />
      </TableCell>
    </TableRow>
  );
}

function ContactStatusBadge({ status }: { status: ContactStatus }) {
  if (status === "archived") {
    return (
      <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
        Archived
      </Badge>
    );
  }
  if (status === "inactive") {
    return (
      <Badge
        variant="outline"
        className="text-[10px] uppercase tracking-wide text-muted-foreground"
      >
        Inactive
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
      Active
    </Badge>
  );
}
