// app/(app)/crm/companies/[id]/_components/CompanyOfficesCard.tsx
//
// Slice 7 / Phase 6 + Phase 7 — Company offices card.
//
// Phase 6 was read-only. Phase 7 adds:
//   - Live "+ Add office" CTA (gated on `canManage`).
//   - Per-row inline Edit / Archive / Restore buttons (gated on
//     `canManage`).
//   - Per-row linked-contact count for the archive linked-entity warning.
//
// Judgment call: inline action buttons rather than a kebab menu. The
// row is short, the audience is admin-only, and inline mirrors the
// Slice 2 / Slice 3 settings-table aesthetic. Kebab adds a tooltip-like
// affordance without a visibility win for 3 actions.
//
// The parent page mounts the Add/Edit dialog + Archive dialog and passes
// open-state callbacks here. State threading keeps dialog persistence on
// the page so re-renders from query invalidation don't drop dialog state.

"use client";

import { useMemo } from "react";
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
import { useRestoreCompanyOffice } from "@/lib/hooks/useCompanyOffices";
import { useSession } from "@/components/app/session/SessionProvider";
import { toast } from "sonner";
import type {
  CompanyOffice,
  ContactCompanyRelationship,
} from "@/lib/api/types";

interface CompanyOfficesCardProps {
  offices: CompanyOffice[];
  /** All current+past relationships for this company (used to compute
   *  per-office linked-contact counts for the archive warning). */
  relationships: ContactCompanyRelationship[];

  /** Phase 7 — permission + dialog wiring. */
  canManage: boolean;
  onAddOffice: () => void;
  onEditOffice: (office: CompanyOffice) => void;
  onArchiveOffice: (office: CompanyOffice, linkedContactCount: number) => void;
}

export function CompanyOfficesCard({
  offices,
  relationships,
  canManage,
  onAddOffice,
  onEditOffice,
  onArchiveOffice,
}: CompanyOfficesCardProps) {
  const sorted = useMemo(() => {
    return [...offices].sort((a, b) => {
      // Active first, then archived; within each, alphabetical by name.
      if (a.status !== b.status) return a.status === "active" ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });
  }, [offices]);

  /** officeId → count of contacts whose CURRENT relationship's
   *  companyOfficeId points at that office. */
  const linkedContactCountByOffice = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of relationships) {
      const isCurrent = r.endedAt === undefined || r.endedAt === null;
      if (!isCurrent) continue;
      if (!r.companyOfficeId) continue;
      map.set(r.companyOfficeId, (map.get(r.companyOfficeId) ?? 0) + 1);
    }
    return map;
  }, [relationships]);

  const activeCount = offices.filter((o) => o.status === "active").length;
  const archivedCount = offices.filter((o) => o.status === "archived").length;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Offices</CardTitle>
            <CardDescription>
              Locations associated with this company.
              {offices.length > 0 ? (
                <span className="ml-1 italic text-muted-foreground">
                  ({activeCount} active, {archivedCount} archived)
                </span>
              ) : null}
            </CardDescription>
          </div>

          {canManage ? (
            <Button size="sm" variant="outline" onClick={onAddOffice}>
              + Add office
            </Button>
          ) : (
            <TooltipProvider delay={150}>
              <Tooltip>
                <TooltipTrigger
                  className="inline-flex"
                  aria-label="Add office (disabled — missing permission)"
                >
                  <Button
                    size="sm"
                    variant="outline"
                    disabled
                    className="pointer-events-none"
                  >
                    + Add office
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
            No offices yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {sorted.map((office) => (
              <OfficeRow
                key={office.id}
                office={office}
                linkedContactCount={
                  linkedContactCountByOffice.get(office.id) ?? 0
                }
                canManage={canManage}
                onEdit={() => onEditOffice(office)}
                onArchive={() =>
                  onArchiveOffice(
                    office,
                    linkedContactCountByOffice.get(office.id) ?? 0,
                  )
                }
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function OfficeRow({
  office,
  linkedContactCount,
  canManage,
  onEdit,
  onArchive,
}: {
  office: CompanyOffice;
  linkedContactCount: number;
  canManage: boolean;
  onEdit: () => void;
  onArchive: () => void;
}) {
  const { currentUser } = useSession();
  const restoreOffice = useRestoreCompanyOffice();
  const isArchived = office.status === "archived";
  const hasAddress = !!office.address && office.address.length > 0;

  async function handleRestore() {
    try {
      await restoreOffice.mutateAsync({
        id: office.id,
        companyId: office.companyId,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Office restored.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not restore this office. Please try again.",
      );
    }
  }

  return (
    <li
      className={[
        "rounded-md border px-3 py-2",
        isArchived ? "border-border bg-muted/20" : "border-border bg-card",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={
                isArchived
                  ? "text-sm font-medium text-muted-foreground"
                  : "text-sm font-medium text-foreground"
              }
            >
              {office.name}
            </span>
            {linkedContactCount > 0 ? (
              <span className="text-[11px] text-muted-foreground">
                · {linkedContactCount} contact
                {linkedContactCount === 1 ? "" : "s"}
              </span>
            ) : null}
          </div>
          {hasAddress ? (
            <p
              className="mt-0.5 truncate text-xs text-muted-foreground"
              title={office.address}
            >
              {office.address}
            </p>
          ) : (
            <p className="mt-0.5 text-xs italic text-muted-foreground">
              No address on file.
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <OfficeStatusBadge status={office.status} />
          {canManage ? (
            isArchived ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={handleRestore}
                disabled={restoreOffice.isPending}
                className="h-7 px-2 text-xs"
              >
                {restoreOffice.isPending ? "Restoring..." : "Restore"}
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={onEdit}
                  className="h-7 px-2 text-xs"
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={onArchive}
                  className="h-7 px-2 text-xs"
                >
                  Archive
                </Button>
              </>
            )
          ) : null}
        </div>
      </div>
    </li>
  );
}

function OfficeStatusBadge({ status }: { status: CompanyOffice["status"] }) {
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
