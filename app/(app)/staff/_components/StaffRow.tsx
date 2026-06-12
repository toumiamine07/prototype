// app/(app)/staff/_components/StaffRow.tsx
//
// Slice 3 — single row in the Staff directory table (S1).
//
// Phase 2 shipped this as a non-interactive row. **Phase 4** wires the
// row to navigate to `/staff/[id]` (the detail page that now exists).
//
// **Phase 8b** adds a small muted-italic "(Archived)" suffix next to the
// Job title when the linked role has been archived (the staff still
// carries the `roleId` link by doctrine — archived references are
// preserved with a visual hint). Mirrors the Slice 2 office-row
// treatment of archived office types and the detail-page archived-
// reference indicator on the Office & Role card.
//
// Interaction shape:
//   - Whole row is clickable via `router.push('/staff/${id}')`.
//   - `role="link"` + `tabIndex={0}` makes the row focusable and exposes
//     it to screen readers as a link.
//   - Enter (or Space) on a focused row activates navigation — same
//     pattern used by the Slice 2 office row in /settings/offices.
//   - `cursor-pointer` + a soft `hover:bg-muted/40` hover state +
//     `focus-visible:bg-muted/40` focus state make affordance visible.
//   - Archived rows stay clickable (the detail page is read-only-by-
//     status, not by route access) and keep their muted treatment.
//
// Status badges:
//   Active   → secondary (soft positive)
//   Inactive → outline + muted-foreground italic ("soft, paused")
//   Archived → outline + muted-foreground bg-muted (matches Slice 2
//              archived office treatment)

"use client";

import { useRouter } from "next/navigation";
import type { KeyboardEvent } from "react";
import { TableCell, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { LinkedUserBadge } from "./LinkedUserBadge";
import type { StaffContact, StaffStatus } from "@/lib/api/types";

interface StaffRowProps {
  staff: StaffContact;
  /** Resolved office name (or undefined if officeId is missing/unknown). */
  officeName?: string;
  /** Phase 8b — when true, the staff's linked role is currently archived;
   * append a small "(Archived)" suffix in muted italic next to the job
   * title. Driven by an `archivedRoleIds: Set<string>` computed at the
   * list-view level so each row doesn't have to scan the full role list. */
  roleIsArchived?: boolean;
}

export function StaffRow({
  staff,
  officeName,
  roleIsArchived,
}: StaffRowProps) {
  const router = useRouter();
  const isArchived = staff.status === "archived";

  const href = `/staff/${staff.id}`;

  function handleClick() {
    router.push(href);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTableRowElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      router.push(href);
    }
  }

  return (
    <TableRow
      role="link"
      tabIndex={0}
      aria-label={`View ${staff.firstName} ${staff.lastName}`}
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
          {staff.firstName} {staff.lastName}
        </span>
      </TableCell>

      {/* Job title — denormalized roleName + optional "(Archived)" suffix
          when the linked role has been archived (Phase 8b). */}
      <TableCell className="py-2">
        <span className="text-sm">
          {staff.roleName}
          {roleIsArchived ? (
            <span className="ml-1.5 text-xs italic text-muted-foreground">
              (Archived)
            </span>
          ) : null}
        </span>
      </TableCell>

      {/* Office */}
      <TableCell className="py-2">
        <span className="text-sm">
          {officeName ?? <span className="text-muted-foreground">—</span>}
        </span>
      </TableCell>

      {/* Linked user account */}
      <TableCell className="py-2">
        <LinkedUserBadge state={staff.userAccountState} />
      </TableCell>

      {/* Staff status */}
      <TableCell className="py-2">
        <StaffStatusBadge status={staff.status} />
      </TableCell>
    </TableRow>
  );
}

function StaffStatusBadge({ status }: { status: StaffStatus }) {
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
