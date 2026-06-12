// app/(app)/rfqs/opportunities/[id]/_components/OpportunityLinkedRFQsCard.tsx
//
// Slice 8 / Phase 7 — Linked RFQs card with real per-row Remove action.
//
// Layout: same as Phase 6 read-only table; per-row "Remove" now wires to
// useRemoveRfqFromOpportunity via a small inline confirm dialog. Gated
// on canManageOpportunities; viewers see a tooltip-disabled button.
//
// Per R8 / handler: removing an RFQ does NOT auto-recompute rank.
// Admin uses "Reset to auto" on the rank chip if they want a refreshed
// auto-rank to account for the dropped RFQ.

"use client";

import { useState } from "react";
import Link from "next/link";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { RFQStatusBadge } from "@/app/(app)/rfqs/_components/RFQStatusBadge";
import { RFQMatchBadge } from "@/app/(app)/rfqs/inbox/_components/RFQMatchBadge";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canManageOpportunities } from "@/lib/roles";
import { useRemoveRfqFromOpportunity } from "@/lib/hooks/useOpportunities";
import { useSession } from "@/components/app/session/SessionProvider";

interface OpportunityLinkedRFQsCardProps {
  opportunity: Opportunity;
  rfqs: RFQ[];
}

export function OpportunityLinkedRFQsCard({
  opportunity,
  rfqs,
}: OpportunityLinkedRFQsCardProps) {
  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const canManage = permissions ? canManageOpportunities(permissions) : false;
  const terminal =
    opportunity.status === "converted_to_bid" ||
    opportunity.status === "rejected" ||
    opportunity.status === "archived";
  const editable = canManage && !terminal;

  const removeRfq = useRemoveRfqFromOpportunity();
  const [pendingRfq, setPendingRfq] = useState<RFQ | null>(null);

  const sorted = [...rfqs].sort((a, b) => {
    const at = Date.parse(a.receivedAt);
    const bt = Date.parse(b.receivedAt);
    if (bt !== at) return bt - at;
    return a.id.localeCompare(b.id);
  });

  async function handleConfirmRemove() {
    if (!pendingRfq) return;
    try {
      await removeRfq.mutateAsync({
        opportunityId: opportunity.id,
        rfqId: pendingRfq.id,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("RFQ removed from opportunity.");
      setPendingRfq(null);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not remove the RFQ. Please try again.",
      );
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Linked RFQs ({rfqs.length})</CardTitle>
          <CardDescription>
            RFQs grouped into this opportunity. Newest received first.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {sorted.length === 0 ? (
            <div className="space-y-2 rounded-md border bg-muted/30 px-3 py-3">
              <p className="text-sm text-muted-foreground">
                No RFQs linked to this opportunity.
              </p>
              <p className="text-xs italic text-muted-foreground">
                Add an RFQ from the inbox or archive this opportunity.
              </p>
            </div>
          ) : (
            <div className="rounded-lg border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[32%]">Subject</TableHead>
                    <TableHead className="w-[22%]">Sender</TableHead>
                    <TableHead className="w-[14%]">Received</TableHead>
                    <TableHead className="w-[10%]">Match</TableHead>
                    <TableHead className="w-[12%]">Status</TableHead>
                    <TableHead className="w-[10%] text-right">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted.map((rfq) => {
                    const senderDisplay =
                      rfq.senderName?.trim() || rfq.senderEmail;
                    return (
                      <TableRow key={rfq.id}>
                        <TableCell className="py-3">
                          <Link
                            href={`/rfqs/${rfq.id}`}
                            className="block max-w-[36ch] truncate text-sm font-medium text-foreground underline-offset-2 hover:underline"
                            title={rfq.subject}
                          >
                            {rfq.subject}
                          </Link>
                        </TableCell>
                        <TableCell className="py-3">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm text-foreground">
                              {senderDisplay}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {rfq.senderEmail}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <span
                            className="text-sm text-muted-foreground"
                            title={formatAbsoluteTime(rfq.receivedAt)}
                          >
                            {formatRelativeTime(rfq.receivedAt)}
                          </span>
                        </TableCell>
                        <TableCell className="py-3">
                          <RFQMatchBadge
                            confidence={rfq.matchedSenderConfidence}
                          />
                        </TableCell>
                        <TableCell className="py-3">
                          <RFQStatusBadge status={rfq.status} />
                        </TableCell>
                        <TableCell className="py-3 text-right">
                          {editable ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="text-xs"
                              onClick={() => setPendingRfq(rfq)}
                            >
                              Remove
                            </Button>
                          ) : (
                            <DisabledRemoveButton
                              hint={
                                !canManage
                                  ? "Requires the Manage opportunities permission."
                                  : "Opportunity is in a terminal state."
                              }
                            />
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          <p className="text-xs italic text-muted-foreground">
            Use individual RFQ pages to update matches or notes.
          </p>
        </CardContent>
      </Card>

      {/* Confirm dialog for the per-row Remove action. */}
      <Dialog
        open={!!pendingRfq}
        onOpenChange={(next) => {
          if (!next && !removeRfq.isPending) setPendingRfq(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Remove RFQ from opportunity?</DialogTitle>
            <DialogDescription>
              The RFQ stays in the inbox; only the link to this
              opportunity is removed. If the RFQ was &quot;In opportunity&quot;
              it returns to &quot;Matched&quot; status.
            </DialogDescription>
          </DialogHeader>
          {pendingRfq ? (
            <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
              <p
                className="truncate font-medium text-foreground"
                title={pendingRfq.subject}
              >
                {pendingRfq.subject}
              </p>
              <p className="text-xs text-muted-foreground">
                {pendingRfq.senderName?.trim() || pendingRfq.senderEmail}
              </p>
            </div>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingRfq(null)}
              disabled={removeRfq.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmRemove}
              disabled={removeRfq.isPending}
            >
              {removeRfq.isPending ? "Removing..." : "Remove from opportunity"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function DisabledRemoveButton({ hint }: { hint: string }) {
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              className="inline-flex"
              aria-label={`Remove (disabled — ${hint.toLowerCase()})`}
            />
          }
        >
          <Button
            size="sm"
            variant="ghost"
            disabled
            className="pointer-events-none text-xs"
          >
            Remove
          </Button>
        </TooltipTrigger>
        <TooltipContent>{hint}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
