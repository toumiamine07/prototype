// app/(app)/rfqs/[id]/_components/RFQDecisionCard.tsx
//
// Slice 8 / Phase 3 — Decision card (read-only first pass).
// Slice 8 / Phase 5 — Buttons wired:
//   - Accept (add to opportunity) → opens AcceptRfqIntoOpportunityDialog.
//   - Create Bid directly         → opens CreateBidFromRfqDialog.
//   - Reject                      → opens RejectRfqDialog (destructive).
//
// State machine:
//   - If rfq.decision is present, the kind chip + actor + reason render
//     above the action row, AND all three buttons are disabled (an RFQ
//     can only be decided once in Slice 8 — undo is future scope).
//   - If permissions deny canDecideRFQs, all 3 buttons disable with a
//     "Requires the Decide RFQs permission" tooltip. Per Slice 5
//     template defaults: Org Admin + Internal Myte Admin + Estimating
//     Manager + Sales Rep have rfq.decide; Estimator + Linked User
//     don't.

"use client";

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
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { RFQDecision, RFQDecisionKind, User } from "@/lib/api/types";

interface RFQDecisionCardProps {
  decision: RFQDecision | undefined;
  decidedByUser: User | null;
  canDecide: boolean;
  onOpenAcceptDialog: () => void;
  onOpenCreateBidDialog: () => void;
  onOpenRejectDialog: () => void;
}

function kindLabel(kind: RFQDecisionKind): string {
  if (kind === "accepted") return "Accepted";
  if (kind === "rejected") return "Rejected";
  return "Bid Created";
}

function kindVariant(
  kind: RFQDecisionKind,
): "default" | "secondary" | "destructive" {
  if (kind === "rejected") return "destructive";
  if (kind === "accepted") return "secondary";
  return "default";
}

export function RFQDecisionCard({
  decision,
  decidedByUser,
  canDecide,
  onOpenAcceptDialog,
  onOpenCreateBidDialog,
  onOpenRejectDialog,
}: RFQDecisionCardProps) {
  const alreadyDecided = !!decision;

  // Compose disabled state + tooltip hint per Phase 5 spec.
  //   - "Already decided" wins over permission denial in the tooltip,
  //     since an RFQ can never be re-decided in Slice 8.
  const buttonsDisabled = alreadyDecided || !canDecide;
  const disabledHint = alreadyDecided
    ? "This RFQ has already been decided."
    : "Requires the Decide RFQs permission";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Decision</CardTitle>
        <CardDescription>
          Terminal accept / reject / bid-created outcome for this RFQ.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {decision ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge
                variant={kindVariant(decision.kind)}
                className="text-[10px] uppercase tracking-wide"
              >
                {kindLabel(decision.kind)}
              </Badge>
              <span className="font-medium text-foreground">
                {decidedByUser
                  ? `${decidedByUser.firstName} ${decidedByUser.lastName}`.trim()
                  : "Unknown user"}
              </span>
              <span
                className="text-xs text-muted-foreground"
                title={formatAbsoluteTime(decision.decidedAt)}
              >
                {formatRelativeTime(decision.decidedAt)}
              </span>
            </div>
            {decision.reason ? (
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Reason:</span>{" "}
                {decision.reason}
              </p>
            ) : null}
            {decision.kind === "bid_created" && decision.bidId ? (
              <p className="text-xs text-muted-foreground">
                Bid id:{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-[11px]">
                  {decision.bidId}
                </code>{" "}
                <span className="italic">
                  (bid detail page lands in Bundled Slice 9)
                </span>
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-sm italic text-muted-foreground">
            No decision yet.
          </p>
        )}

        <div className="flex flex-wrap gap-2 border-t pt-4">
          <DecisionButton
            label="Accept (add to opportunity)"
            disabled={buttonsDisabled}
            disabledHint={disabledHint}
            onClick={onOpenAcceptDialog}
          />
          <DecisionButton
            label="Create Bid directly"
            disabled={buttonsDisabled}
            disabledHint={disabledHint}
            onClick={onOpenCreateBidDialog}
          />
          <DecisionButton
            label="Reject"
            disabled={buttonsDisabled}
            disabledHint={disabledHint}
            onClick={onOpenRejectDialog}
            destructive
          />
        </div>
      </CardContent>
    </Card>
  );
}

function DecisionButton({
  label,
  disabled,
  disabledHint,
  onClick,
  destructive = false,
}: {
  label: string;
  disabled: boolean;
  disabledHint: string;
  onClick: () => void;
  destructive?: boolean;
}) {
  if (!disabled) {
    return (
      <Button
        size="sm"
        variant={destructive ? "destructive" : "outline"}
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
          className="inline-flex"
          aria-label={`${label} (disabled — ${disabledHint.toLowerCase()})`}
        >
          <Button
            size="sm"
            variant={destructive ? "destructive" : "outline"}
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
