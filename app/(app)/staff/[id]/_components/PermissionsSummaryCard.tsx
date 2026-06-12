// app/(app)/staff/[id]/_components/PermissionsSummaryCard.tsx
//
// Slice 5 / Phase 6 — Compact "Permissions" entry-point card on the
// Slice 3 staff detail page.
//
// Sits alongside the Linked User Account card (Slice 4 Phase 1). One
// purpose: surface a discoverable link to the per-user matrix.
//
// Slice 9.8 / Phase 6 — The "View permissions" CTA now points directly
// at the unified Member detail page at
// `/settings/roles-and-permissions/members/[userId]`. The old
// `/staff/[id]/permissions` URL still resolves (redirects) but the
// canonical link is direct. Falls back to the staff detail when the
// staff has no linked user.
//
// State variants:
//   - Staff has no linked user → muted hint, no CTA. (Wiring a CTA into
//     the invite dialog from this card would duplicate the Linked User
//     Account card's primary affordance — keep it quiet here.)
//   - Staff has a linked user → "On template: {templateName}. N direct
//     override(s)." + "View permissions" CTA routing to the nested
//     matrix page.
//   - Linked user has no template assigned → "No template assigned."
//     subtitle + CTA still visible (admins can land on the matrix to
//     see the default-deny state).
//   - Template is archived → append "(Archived)" suffix in muted
//     italic on the template name (matches `UserMatrixHeader` posture).
//
// Read-only. Does NOT compose `useEffectivePermissionsForUser` — that's
// the matrix page's job. Just resolves the user, template, and
// overrides for the at-a-glance summary.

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
import { useUsers } from "@/lib/hooks/useUsers";
import { useTemplate } from "@/lib/hooks/useTemplates";
import { useUserPermissionOverrides } from "@/lib/hooks/usePermissionOverrides";
import type { StaffContact } from "@/lib/api/types";

interface PermissionsSummaryCardProps {
  staff: StaffContact;
}

export function PermissionsSummaryCard({ staff }: PermissionsSummaryCardProps) {
  const usersQuery = useUsers();
  const linkedUser = staff.linkedUserId
    ? (usersQuery.data ?? []).find((u) => u.id === staff.linkedUserId)
    : undefined;

  const templateId = linkedUser?.permissionTemplateId ?? undefined;
  const templateQuery = useTemplate(templateId);
  const overridesQuery = useUserPermissionOverrides(linkedUser?.id);

  const template = templateQuery.data;
  const overrides = overridesQuery.data ?? [];
  const hasUser = !!linkedUser;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Permissions</CardTitle>
        <CardDescription>
          What this user can do across the system. Resolved from their
          template plus any direct overrides.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!hasUser ? (
          <p className="text-sm text-muted-foreground">
            No user account — assign permissions after inviting{" "}
            {staff.firstName}.
          </p>
        ) : (
          <>
            <p className="text-sm">
              {template ? (
                <>
                  On template:{" "}
                  <span className="font-medium">{template.name}</span>
                  {template.status === "archived" ? (
                    <span className="ml-1.5 text-xs italic text-muted-foreground">
                      (Archived)
                    </span>
                  ) : null}
                  .{" "}
                </>
              ) : (
                <>
                  <span className="text-muted-foreground">
                    No template assigned.
                  </span>{" "}
                </>
              )}
              <span className="text-muted-foreground">
                {formatOverrideSummary(overrides.length)}
              </span>
            </p>

            <div className="pt-1">
              <Link
                href={`/settings/roles-and-permissions/members/${linkedUser.id}`}
                className={buttonVariants({ size: "sm", variant: "outline" })}
              >
                View permissions
              </Link>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function formatOverrideSummary(count: number): string {
  if (count === 0) return "No direct overrides.";
  if (count === 1) return "1 direct override.";
  return `${count} direct overrides.`;
}
