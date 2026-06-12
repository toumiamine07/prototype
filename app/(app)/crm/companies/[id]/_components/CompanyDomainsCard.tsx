// app/(app)/crm/companies/[id]/_components/CompanyDomainsCard.tsx
//
// Slice 7 / Phase 6 + Phase 7 — Company email-domains card.
//
// Phase 6 was read-only. Phase 7 adds:
//   - Live "+ Add domain" CTA — opens a small dialog.
//   - Per-chip "×" remove affordance — opens a confirm dialog.
//
// Stored domain shape: lowercase, no `@` (per PRD §6.5 + types.ts). The
// chip prefixes `@` in display so it reads as a recognizable email
// domain. Validation is done in the handler; the dialog also surfaces
// inline errors from the mutation.

"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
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
import type { CompanyDomain } from "@/lib/api/types";
import { CompanyDomainFormDialog } from "./CompanyDomainFormDialog";
import { CompanyDomainRemoveDialog } from "./CompanyDomainRemoveDialog";

interface CompanyDomainsCardProps {
  domains: CompanyDomain[];
  companyId: string;
  canManage: boolean;
}

export function CompanyDomainsCard({
  domains,
  companyId,
  canManage,
}: CompanyDomainsCardProps) {
  const sorted = [...domains].sort((a, b) =>
    a.domain.localeCompare(b.domain, undefined, { sensitivity: "base" }),
  );

  const [addOpen, setAddOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<CompanyDomain | null>(null);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Email domains</CardTitle>
            <CardDescription>
              Used to identify contacts and companies in incoming RFQs
              (Slice 8).
            </CardDescription>
          </div>

          {canManage ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setAddOpen(true)}
            >
              + Add domain
            </Button>
          ) : (
            <TooltipProvider delay={150}>
              <Tooltip>
                <TooltipTrigger
                  className="inline-flex"
                  aria-label="Add email domain (disabled — missing permission)"
                >
                  <Button
                    size="sm"
                    variant="outline"
                    disabled
                    className="pointer-events-none"
                  >
                    + Add domain
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  Requires the Manage companies permission.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <p className="text-sm italic text-muted-foreground">
            No email domains added.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {sorted.map((d) => (
              <DomainChip
                key={d.id}
                domain={d}
                canManage={canManage}
                onRemove={() => setRemoveTarget(d)}
              />
            ))}
          </div>
        )}
      </CardContent>

      {canManage ? (
        <>
          <CompanyDomainFormDialog
            open={addOpen}
            onOpenChange={setAddOpen}
            companyId={companyId}
          />
          {removeTarget ? (
            <CompanyDomainRemoveDialog
              open={!!removeTarget}
              onOpenChange={(next) => {
                if (!next) setRemoveTarget(null);
              }}
              domain={removeTarget}
            />
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

function DomainChip({
  domain,
  canManage,
  onRemove,
}: {
  domain: CompanyDomain;
  canManage: boolean;
  onRemove: () => void;
}) {
  return (
    <Badge
      variant="outline"
      className="gap-1 pr-1 text-xs lowercase tracking-tight"
    >
      <span>@{domain.domain}</span>
      {canManage ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${domain.domain}`}
          className="ml-0.5 rounded-sm px-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          ×
        </button>
      ) : null}
    </Badge>
  );
}
