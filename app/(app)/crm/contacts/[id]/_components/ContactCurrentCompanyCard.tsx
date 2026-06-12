// app/(app)/crm/contacts/[id]/_components/ContactCurrentCompanyCard.tsx
//
// Slice 7 / Phase 3 (read shell) + Phase 5 (Move CTA wired).
//
// Per PRD §5.3:
//   - With current relationship: "Currently at {companyName} —
//     {officeName}" + role-at-company (if set) + "Since {startedAt}".
//   - Without current relationship: "Not currently affiliated with a
//     company."
//
// Phase 5: the placeholder "Coming in Phase 5" button is replaced with a
// live "Move to new company" (or "Set current company" when no current)
// CTA. The page owns the open/close state for `MoveContactDialog` and
// passes a `canMove` predicate computed from `crm.manage_relationships`
// (composed with `canManageContacts` so any edit-permitted role gets it
// at the Org-Admin-default seeding — see §3.3 of the PRD). Denied viewers
// see the button DISABLED with an explainer tooltip instead of hidden,
// so the affordance stays predictable across roles.

"use client";

import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatAbsoluteTime } from "@/lib/format/relativeTime";
import type {
  Company,
  CompanyOffice,
  ContactCompanyRelationship,
} from "@/lib/api/types";

interface ContactCurrentCompanyCardProps {
  currentRelationship: ContactCompanyRelationship | null;
  company: Company | null;
  office: CompanyOffice | null;
  /** True if the viewer has `crm.manage_relationships` (composed). */
  canMove: boolean;
  /** Fires the dialog open from the page. */
  onOpenMove: () => void;
}

export function ContactCurrentCompanyCard({
  currentRelationship,
  company,
  office,
  canMove,
  onOpenMove,
}: ContactCurrentCompanyCardProps) {
  const hasCurrent = !!currentRelationship && !!company;
  const buttonLabel = hasCurrent ? "Move to new company" : "Set current company";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Current company</CardTitle>
        <CardDescription>
          Where this contact currently works.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {hasCurrent ? (
          <CurrentSummary
            relationship={currentRelationship}
            company={company}
            office={office}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Not currently affiliated with a company.
          </p>
        )}

        <div className="pt-1">
          {canMove ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onOpenMove}
            >
              {buttonLabel}
            </Button>
          ) : (
            <TooltipProvider delay={150}>
              <Tooltip>
                <TooltipTrigger
                  className="inline-flex"
                  aria-label={`${buttonLabel} (disabled — requires the Manage contact relationships permission)`}
                >
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled
                    className="pointer-events-none"
                  >
                    {buttonLabel}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  Requires the Manage contact relationships permission.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function CurrentSummary({
  relationship,
  company,
  office,
}: {
  relationship: ContactCompanyRelationship;
  company: Company;
  office: CompanyOffice | null;
}) {
  const startedAbsolute = formatAbsoluteTime(relationship.startedAt);
  const isCompanyArchived = company.status === "archived";

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-0.5">
        <div className="text-sm">
          Currently at{" "}
          <Link
            href={`/crm/companies/${company.id}`}
            className="font-medium text-foreground underline-offset-2 hover:underline"
          >
            {company.name}
          </Link>
          {isCompanyArchived ? (
            <span className="ml-1.5 text-xs italic text-muted-foreground">
              (Archived)
            </span>
          ) : null}
          {office ? <span className="text-foreground"> — {office.name}</span> : null}
        </div>
        {relationship.roleAtCompany ? (
          <div className="text-sm text-muted-foreground">
            Role: {relationship.roleAtCompany}
          </div>
        ) : null}
        <div className="text-xs text-muted-foreground">
          Since {startedAbsolute}
        </div>
      </div>
    </div>
  );
}
