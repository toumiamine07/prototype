// app/(app)/rfqs/opportunities/[id]/_components/OpportunityDecisionCard.tsx
//
// Slice 8 / Phase 7 — Opportunity decision card with full action wiring.
//
// Surfaces:
//   - Current terminal-decision summary (Bid created / Rejected /
//     Archived / On hold / No decision yet).
//   - Action buttons:
//       * "Create Bid from this opportunity" → ConvertOpportunityToBidDialog
//         (gated on canManageOpportunities AND canCreateBids)
//       * "Reject opportunity" → RejectOpportunityDialog (M6 cascade)
//         (gated on canManageOpportunities)
//       * "Mark on hold" / "Reopen" → useSetOpportunityStatus
//         (gated on canManageOpportunities)
//       * "Archive" / "Restore" → useArchiveOpportunity /
//         useRestoreOpportunity (gated on canManageOpportunities)
//
// State-machine: when the opportunity is in a terminal state
// ('converted_to_bid' | 'rejected' | 'archived'), decision buttons are
// disabled with a tooltip explaining how to reactivate (archived can
// be restored; rejected/converted are truly terminal in Slice 8).

"use client";

import { useState } from "react";
import { toast } from "sonner";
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
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { Opportunity, RFQ } from "@/lib/api/types";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canManageOpportunities, canCreateBids } from "@/lib/roles";
import { useSession } from "@/components/app/session/SessionProvider";
import {
  useArchiveOpportunity,
  useRestoreOpportunity,
  useSetOpportunityStatus,
} from "@/lib/hooks/useOpportunities";
import { ConvertOpportunityToBidDialog } from "./ConvertOpportunityToBidDialog";
import { RejectOpportunityDialog } from "./RejectOpportunityDialog";

interface OpportunityDecisionCardProps {
  opportunity: Opportunity;
  linkedRfqs: RFQ[];
}

export function OpportunityDecisionCard({
  opportunity,
  linkedRfqs,
}: OpportunityDecisionCardProps) {
  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const canManage = permissions ? canManageOpportunities(permissions) : false;
  const canBid = permissions ? canCreateBids(permissions) : false;

  const setStatus = useSetOpportunityStatus();
  const archiveOpp = useArchiveOpportunity();
  const restoreOpp = useRestoreOpportunity();

  const [convertOpen, setConvertOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const isArchived = opportunity.status === "archived";
  const isRejected = opportunity.status === "rejected";
  const isConverted = opportunity.status === "converted_to_bid";
  const isOnHold = opportunity.status === "on_hold";
  const terminal = isArchived || isRejected || isConverted;

  const actorUserId = currentUser?.id ?? null;

  async function handleMarkOnHold() {
    const ok = window.confirm("Mark this opportunity as on hold?");
    if (!ok) return;
    try {
      await setStatus.mutateAsync({
        id: opportunity.id,
        status: "on_hold",
        actorUserId,
      });
      toast.success("Opportunity marked on hold.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not mark on hold.",
      );
    }
  }

  async function handleReopen() {
    const ok = window.confirm("Reopen this opportunity?");
    if (!ok) return;
    try {
      await setStatus.mutateAsync({
        id: opportunity.id,
        status: "new",
        actorUserId,
      });
      toast.success("Opportunity reopened.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not reopen.",
      );
    }
  }

  async function handleArchive() {
    const ok = window.confirm("Archive this opportunity?");
    if (!ok) return;
    try {
      await archiveOpp.mutateAsync({ id: opportunity.id, actorUserId });
      toast.success("Opportunity archived.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not archive.",
      );
    }
  }

  async function handleRestore() {
    const ok = window.confirm("Restore this opportunity?");
    if (!ok) return;
    try {
      await restoreOpp.mutateAsync({ id: opportunity.id, actorUserId });
      toast.success("Opportunity restored.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not restore.",
      );
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Opportunity decision</CardTitle>
        <CardDescription>
          Terminal outcomes are recorded here.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <DecisionSummary opportunity={opportunity} />

        <div className="flex flex-wrap gap-2">
          {/* Create Bid — gated on canManageOpportunities + canCreateBids
              + non-terminal state. */}
          <GatedActionButton
            label="Create Bid from this opportunity"
            disabled={!canManage || !canBid || terminal}
            disabledHint={
              !canManage
                ? "Requires the Manage opportunities permission (opportunity.manage)."
                : !canBid
                  ? "Requires the Create bids permission (bid.create)."
                  : isConverted
                    ? "Opportunity is already converted to a bid."
                    : isRejected
                      ? "Opportunity is rejected. Restore or reopen is not available."
                      : "Opportunity is archived. Restore to enable decisions."
            }
            onClick={() => setConvertOpen(true)}
          />

          {/* Reject opportunity — gated on canManageOpportunities. */}
          <GatedActionButton
            label="Reject opportunity"
            variant="destructive"
            disabled={!canManage || terminal}
            disabledHint={
              !canManage
                ? "Requires the Manage opportunities permission (opportunity.manage)."
                : "Opportunity is in a terminal state. Restore or reopen to change."
            }
            onClick={() => setRejectOpen(true)}
          />

          {/* Mark on hold / Reopen — toggles based on current status. */}
          {isOnHold ? (
            <GatedActionButton
              label="Reopen"
              disabled={!canManage || setStatus.isPending}
              disabledHint="Requires the Manage opportunities permission (opportunity.manage)."
              onClick={handleReopen}
            />
          ) : (
            <GatedActionButton
              label="Mark on hold"
              disabled={!canManage || terminal || setStatus.isPending}
              disabledHint={
                !canManage
                  ? "Requires the Manage opportunities permission (opportunity.manage)."
                  : "Opportunity is in a terminal state."
              }
              onClick={handleMarkOnHold}
            />
          )}

          {/* Archive / Restore. */}
          {isArchived ? (
            <GatedActionButton
              label="Restore"
              disabled={!canManage || restoreOpp.isPending}
              disabledHint="Requires the Manage opportunities permission (opportunity.manage)."
              onClick={handleRestore}
            />
          ) : (
            <GatedActionButton
              label="Archive"
              disabled={!canManage || isConverted || archiveOpp.isPending}
              disabledHint={
                !canManage
                  ? "Requires the Manage opportunities permission (opportunity.manage)."
                  : "Converted opportunities cannot be archived directly."
              }
              onClick={handleArchive}
            />
          )}
        </div>
      </CardContent>

      {/* Dialogs. */}
      <ConvertOpportunityToBidDialog
        open={convertOpen}
        onOpenChange={setConvertOpen}
        opportunity={opportunity}
      />
      <RejectOpportunityDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        opportunity={opportunity}
        linkedRfqs={linkedRfqs}
      />
    </Card>
  );
}

function DecisionSummary({ opportunity }: { opportunity: Opportunity }) {
  switch (opportunity.status) {
    case "converted_to_bid":
      return (
        <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm space-y-1">
          <p className="font-medium text-foreground">Bid created</p>
          {opportunity.bidId ? (
            <p className="text-xs text-muted-foreground">
              Bid id: {opportunity.bidId}
            </p>
          ) : null}
          <p
            className="text-[11px] text-muted-foreground"
            title={formatAbsoluteTime(opportunity.updatedAt)}
          >
            Decided {formatRelativeTime(opportunity.updatedAt)} (Bid detail
            page lands in Bundled Slice 9)
          </p>
        </div>
      );
    case "rejected":
      return (
        <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm space-y-1">
          <p className="font-medium text-foreground">Opportunity rejected</p>
          <p
            className="text-[11px] text-muted-foreground"
            title={formatAbsoluteTime(opportunity.updatedAt)}
          >
            Decided {formatRelativeTime(opportunity.updatedAt)}
          </p>
        </div>
      );
    case "archived":
      return (
        <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm space-y-1">
          <p className="font-medium text-foreground">Archived</p>
          <p
            className="text-[11px] text-muted-foreground"
            title={formatAbsoluteTime(opportunity.updatedAt)}
          >
            Archived {formatRelativeTime(opportunity.updatedAt)}. Restore to
            re-enable decisions.
          </p>
        </div>
      );
    case "on_hold":
      return (
        <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm space-y-1">
          <p className="font-medium text-foreground">On hold</p>
          <p
            className="text-[11px] text-muted-foreground"
            title={formatAbsoluteTime(opportunity.updatedAt)}
          >
            Marked on hold {formatRelativeTime(opportunity.updatedAt)}.
            Reopen to resume.
          </p>
        </div>
      );
    default:
      return (
        <p className="text-sm italic text-muted-foreground">
          No decision yet.
        </p>
      );
  }
}

function GatedActionButton({
  label,
  disabled,
  disabledHint,
  onClick,
  variant,
}: {
  label: string;
  disabled: boolean;
  disabledHint: string;
  onClick: () => void;
  variant?: "default" | "destructive" | "outline";
}) {
  if (!disabled) {
    return (
      <Button
        type="button"
        size="sm"
        variant={variant ?? "outline"}
        onClick={onClick}
      >
        {label}
      </Button>
    );
  }
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              className="inline-flex"
              aria-label={`${label} (disabled — ${disabledHint.toLowerCase()})`}
            />
          }
        >
          <Button
            type="button"
            size="sm"
            variant={variant ?? "outline"}
            disabled
            className="pointer-events-none"
          >
            {label}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{disabledHint}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
