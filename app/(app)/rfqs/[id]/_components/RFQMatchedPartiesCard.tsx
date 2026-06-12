// app/(app)/rfqs/[id]/_components/RFQMatchedPartiesCard.tsx
//
// Slice 8 / Phase 3 — Matched parties card.
// Slice 8 / Phase 4 — Wired the action slot: real "Match parties",
// "Create new contact from RFQ", "Create new company from RFQ" buttons.
//
// Three derived sections per PRD §5.2:
//   - Sender contact row (matched contact link + match badge, OR
//     "(No matched contact)" + helper).
//   - Sender company row (matched company link + "(Archived)" suffix
//     when applicable, OR "(No matched company)").
//   - Office row (derived from the matched contact's current
//     ContactCompanyRelationship.companyOfficeId).
//
// Action slot (bottom of card):
//   - "Match parties" — always visible, opens the M1 match dialog.
//   - "Create new contact from RFQ" — visible only when no matched
//     contact yet; opens the M2 contact dialog.
//   - "Create new company from RFQ" — visible only when no matched
//     company yet; opens the M2 company dialog.
//
// Each action is gated on `canMatchRFQs` — when denied, buttons are
// rendered disabled with a tooltip "Requires the Match RFQs permission".

"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import type {
  Company,
  CompanyOffice,
  Contact,
  ContactCompanyRelationship,
  MatchConfidence,
  RFQ,
} from "@/lib/api/types";

interface RFQMatchedPartiesCardProps {
  rfq: RFQ;
  matchedContact: Contact | null;
  matchedCompany: Company | null;
  currentRelationship: ContactCompanyRelationship | null;
  currentOffice: CompanyOffice | null;
  /** True when the current user has the `rfq.match` permission. */
  canMatch: boolean;
  onOpenMatchDialog: () => void;
  onOpenCreateContactDialog: () => void;
  onOpenCreateCompanyDialog: () => void;
}

function confidenceLabel(c: MatchConfidence | undefined): string {
  if (c === "exact") return "Exact match";
  if (c === "likely") return "Likely match";
  if (c === "possible") return "Possible match";
  return "Unmatched";
}

const NO_PERM_TOOLTIP = "Requires the Match RFQs permission";

export function RFQMatchedPartiesCard({
  rfq,
  matchedContact,
  matchedCompany,
  currentRelationship,
  currentOffice,
  canMatch,
  onOpenMatchDialog,
  onOpenCreateContactDialog,
  onOpenCreateCompanyDialog,
}: RFQMatchedPartiesCardProps) {
  const conf = rfq.matchedSenderConfidence;
  const contactArchived = matchedContact?.status === "archived";
  const companyArchived = matchedCompany?.status === "archived";

  const showCreateContact = !rfq.matchedSenderContactId;
  const showCreateCompany = !rfq.matchedSenderCompanyId;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Matched parties</CardTitle>
        <CardDescription>
          Sender contact, company, and office derived at mirror time.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Sender contact */}
        <section className="space-y-1">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Sender contact
          </h3>
          {rfq.matchedSenderContactId && matchedContact ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Link
                href={`/crm/contacts/${matchedContact.id}`}
                className="font-medium text-foreground underline-offset-2 hover:underline"
              >
                {matchedContact.firstName} {matchedContact.lastName}
              </Link>
              {matchedContact.email ? (
                <span className="text-xs text-muted-foreground">
                  &lt;{matchedContact.email}&gt;
                </span>
              ) : null}
              {contactArchived ? (
                <span className="text-xs italic text-muted-foreground">
                  (Archived)
                </span>
              ) : null}
              <Badge
                variant={conf === "exact" ? "default" : "secondary"}
                className="text-[10px] uppercase tracking-wide"
              >
                {confidenceLabel(conf)}
              </Badge>
            </div>
          ) : rfq.matchedSenderContactId && !matchedContact ? (
            <p className="text-sm italic text-muted-foreground">
              (Matched contact record no longer available.)
            </p>
          ) : (
            <div className="space-y-1">
              <p className="text-sm italic text-muted-foreground">
                (No matched contact)
              </p>
              <p className="text-xs text-muted-foreground">
                Use Match parties below to link or create a contact.
              </p>
            </div>
          )}
        </section>

        {/* Sender company */}
        <section className="space-y-1">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Sender company
          </h3>
          {rfq.matchedSenderCompanyId && matchedCompany ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Link
                href={`/crm/companies/${matchedCompany.id}`}
                className="font-medium text-foreground underline-offset-2 hover:underline"
              >
                {matchedCompany.name}
              </Link>
              {companyArchived ? (
                <span className="text-xs italic text-muted-foreground">
                  (Archived)
                </span>
              ) : null}
            </div>
          ) : rfq.matchedSenderCompanyId && !matchedCompany ? (
            <p className="text-sm italic text-muted-foreground">
              (Matched company record no longer available.)
            </p>
          ) : (
            <p className="text-sm italic text-muted-foreground">
              (No matched company)
            </p>
          )}
        </section>

        {/* Office (derived) */}
        <section className="space-y-1">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Office
          </h3>
          {matchedContact && currentRelationship && currentOffice ? (
            <div className="space-y-0.5 text-sm">
              <p className="font-medium text-foreground">
                {currentOffice.name}
                {currentOffice.status === "archived" ? (
                  <span className="ml-1 text-xs italic text-muted-foreground">
                    (Archived)
                  </span>
                ) : null}
              </p>
              {currentOffice.address ? (
                <p className="text-xs text-muted-foreground">
                  {currentOffice.address}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-sm italic text-muted-foreground">—</p>
          )}
        </section>

        {/* Action slot — Phase 4 wired. */}
        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          <GatedActionButton
            label="Match parties"
            canMatch={canMatch}
            onClick={onOpenMatchDialog}
            variant="default"
          />
          {showCreateContact ? (
            <GatedActionButton
              label="Create new contact from RFQ"
              canMatch={canMatch}
              onClick={onOpenCreateContactDialog}
              variant="outline"
            />
          ) : null}
          {showCreateCompany ? (
            <GatedActionButton
              label="Create new company from RFQ"
              canMatch={canMatch}
              onClick={onOpenCreateCompanyDialog}
              variant="outline"
            />
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function GatedActionButton({
  label,
  canMatch,
  onClick,
  variant,
}: {
  label: string;
  canMatch: boolean;
  onClick: () => void;
  variant: "default" | "outline";
}) {
  if (canMatch) {
    return (
      <Button size="sm" variant={variant} onClick={onClick}>
        {label}
      </Button>
    );
  }
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          className="inline-flex"
          aria-label={`${label} (disabled — ${NO_PERM_TOOLTIP.toLowerCase()})`}
        >
          <Button
            size="sm"
            variant={variant}
            disabled
            className="pointer-events-none"
          >
            {label}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{NO_PERM_TOOLTIP}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
