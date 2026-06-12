// app/(app)/settings/company-types/_components/CompanyTypeRow.tsx
//
// Slice 7 / Phase 9 — single company-type card in the registry list.
// Mirrors `ContactTypeRow` 1:1 with company-type substitutions.

"use client";

import { toast } from "sonner";
import { MoreVertical } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRestoreCompanyType } from "@/lib/hooks/useCompanyTypes";
import { useSession } from "@/components/app/session/SessionProvider";
import type { CompanyType } from "@/lib/api/types";

interface CompanyTypeRowProps {
  companyType: CompanyType;
  /** Count of companies whose `companyTypeIds` includes this type id. */
  usageCount: number;
  isOnlyActiveType: boolean;
  onRename: (type: CompanyType) => void;
  onArchive: (type: CompanyType) => void;
}

export function CompanyTypeRow({
  companyType,
  usageCount,
  isOnlyActiveType,
  onRename,
  onArchive,
}: CompanyTypeRowProps) {
  const isArchived = companyType.status === "archived";
  const restore = useRestoreCompanyType();
  const { currentUser } = useSession();

  async function handleRestore() {
    try {
      await restore.mutateAsync({
        id: companyType.id,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Company type restored.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not restore the company type. Please try again.",
      );
    }
  }

  const archiveDisabled = isOnlyActiveType && !isArchived;
  const archiveHint = archiveDisabled
    ? "This is the only active company type. Add another type first."
    : undefined;

  return (
    <Card className={isArchived ? "border-dashed bg-muted/20" : ""}>
      <CardContent className="space-y-3 px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className={
                  isArchived
                    ? "text-base font-medium text-muted-foreground"
                    : "text-base font-semibold tracking-tight"
                }
              >
                {companyType.name}
              </h3>
              <StatusBadge isArchived={isArchived} />
              {companyType.isSeeded ? <SeededBadge /> : null}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatUsageLabel(usageCount)}
            </p>
          </div>
          <div className="flex shrink-0 items-center">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Actions for ${companyType.name}`}
                className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[popup-open]:bg-accent data-[popup-open]:text-foreground"
              >
                <MoreVertical className="size-4" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[10rem]">
                <DropdownMenuItem
                  onClick={() => onRename(companyType)}
                  disabled={restore.isPending}
                >
                  Rename
                </DropdownMenuItem>
                {isArchived ? (
                  <DropdownMenuItem
                    onClick={handleRestore}
                    disabled={restore.isPending}
                  >
                    {restore.isPending ? "Restoring..." : "Restore"}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onClick={() => onArchive(companyType)}
                    disabled={archiveDisabled || restore.isPending}
                    title={archiveHint}
                    variant="destructive"
                  >
                    Archive
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function formatUsageLabel(count: number): string {
  if (count === 0) return "Not in use";
  if (count === 1) return "1 company uses this type";
  return `${count} companies use this type`;
}

function StatusBadge({ isArchived }: { isArchived: boolean }) {
  if (isArchived) {
    return (
      <Badge
        variant="outline"
        className="text-[10px] uppercase tracking-wide"
      >
        Archived
      </Badge>
    );
  }
  return (
    <Badge
      variant="secondary"
      className="text-[10px] uppercase tracking-wide"
    >
      Active
    </Badge>
  );
}

function SeededBadge() {
  return (
    <Badge
      variant="outline"
      className="text-[10px] uppercase tracking-wide text-muted-foreground"
      title="Shipped as part of the default company-type vocabulary. Can still be renamed or archived."
    >
      Seeded
    </Badge>
  );
}
