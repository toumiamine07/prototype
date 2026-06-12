// app/(app)/crm/contacts/[id]/_components/ContactLinkedStaffCard.tsx
//
// Slice 7 / Phase 3 — Linked staff card (conditional).
//
// Only renders when the Contact has a `StaffProfile`. Per PRD §5.6:
//   - Section title: "Linked staff record"
//   - Body: role name + office name (resolved from StaffRole + Office
//     registries; both can be archived).
//   - Footer link: "Open staff record →" routing to `/staff/[id]` —
//     staff and contact share the same id (R6 invariant).
//   - Helper text: "Staff records are managed in the Staff Directory."
//
// READ-ONLY in this phase. Edit/Archive of the staff side happens on
// `/staff/[id]` (Slice 3 surfaces).

"use client";

import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { LinkedUserBadge } from "@/app/(app)/staff/_components/LinkedUserBadge";
import type { StaffProfile } from "@/lib/api/types";

interface ContactLinkedStaffCardProps {
  staffProfile: StaffProfile;
  officeName: string | null;
  officeIsArchived: boolean;
  roleIsArchived: boolean;
}

export function ContactLinkedStaffCard({
  staffProfile,
  officeName,
  officeIsArchived,
  roleIsArchived,
}: ContactLinkedStaffCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Linked staff record</CardTitle>
        <CardDescription>
          Staff records are managed in the Staff Directory.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Role"
            value={staffProfile.roleName}
            archivedHint={roleIsArchived}
          />
          <Field
            label="Office"
            value={officeName ?? undefined}
            archivedHint={officeIsArchived}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wide text-muted-foreground">
            Linked user
          </span>
          <LinkedUserBadge state={staffProfile.userAccountState} />
        </div>

        <div className="pt-1">
          <Link
            href={`/staff/${staffProfile.id}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Open staff record {"→"}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  value,
  archivedHint = false,
}: {
  label: string;
  value: string | undefined;
  archivedHint?: boolean;
}) {
  const hasValue = value !== undefined && value !== null && value !== "";
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      {hasValue ? (
        <span className="text-sm text-foreground">
          {value}
          {archivedHint ? (
            <span className="ml-2 text-xs italic text-muted-foreground">
              (Archived)
            </span>
          ) : null}
        </span>
      ) : (
        <span className="text-sm text-muted-foreground">—</span>
      )}
    </div>
  );
}
