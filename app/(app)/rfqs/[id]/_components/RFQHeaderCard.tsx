// app/(app)/rfqs/[id]/_components/RFQHeaderCard.tsx
//
// Slice 8 / Phase 3 — RFQ detail header card.
// Slice 8 / Phase 4 — Wired the "Match parties" action.
// Slice 8 / Phase 5 — "Decide" + "Add note" now wired:
//   - "Decide" opens the AcceptRfqIntoOpportunityDialog (primary path).
//     Disabled with tooltip if canDecide is false OR the RFQ is
//     already decided.
//   - "Add note" scrolls to the notes card composer (#rfq-notes-card).
//     Always interactive when the page is visible — rfq.view is
//     sufficient (already enforced by the /rfqs layout guard).
//
// Header surfaces:
//   - Subject (large, prominent).
//   - Inline badges: RFQ status + match confidence.
//   - Subline: parsed sender name + email (mailto:).
//   - Received timestamp (relative + absolute via title).
//   - Mirrored timestamp (muted).
//
// Action slot:
//   - "Match parties" — opens M1 dialog (gated on canMatch).
//   - "Decide" — opens accept dialog (gated on canDecide + not decided).
//   - "Add note" — scrolls to the notes composer.

"use client";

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
import type { RFQ } from "@/lib/api/types";
import { RFQMatchBadge } from "@/app/(app)/rfqs/inbox/_components/RFQMatchBadge";
import { RFQStatusBadge } from "@/app/(app)/rfqs/_components/RFQStatusBadge";

interface RFQHeaderCardProps {
  rfq: RFQ;
  canMatch: boolean;
  canDecide: boolean;
  alreadyDecided: boolean;
  onOpenMatchDialog: () => void;
  onOpenDecideDialog: () => void;
  onJumpToNotes: () => void;
}

export function RFQHeaderCard({
  rfq,
  canMatch,
  canDecide,
  alreadyDecided,
  onOpenMatchDialog,
  onOpenDecideDialog,
  onJumpToNotes,
}: RFQHeaderCardProps) {
  const senderDisplay = rfq.senderName?.trim() || rfq.senderEmail;

  const decideDisabled = !canDecide || alreadyDecided;
  const decideDisabledHint = alreadyDecided
    ? "This RFQ has already been decided."
    : "Requires the Decide RFQs permission";

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <CardTitle className="text-xl leading-snug break-words">
              {rfq.subject}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <RFQStatusBadge status={rfq.status} />
              <RFQMatchBadge confidence={rfq.matchedSenderConfidence} />
              <span
                className="text-xs text-muted-foreground"
                title={formatAbsoluteTime(rfq.receivedAt)}
              >
                Received {formatRelativeTime(rfq.receivedAt)}
              </span>
            </div>
            <CardDescription className="text-sm">
              From{" "}
              <span className="font-medium text-foreground">
                {senderDisplay}
              </span>{" "}
              <a
                href={`mailto:${rfq.senderEmail}`}
                className="text-foreground underline-offset-2 hover:underline"
              >
                &lt;{rfq.senderEmail}&gt;
              </a>
            </CardDescription>
          </div>

          {/* Action slot. */}
          <div className="flex flex-wrap items-start gap-2">
            <MatchPartiesActionButton
              canMatch={canMatch}
              onClick={onOpenMatchDialog}
            />
            <DecideActionButton
              disabled={decideDisabled}
              disabledHint={decideDisabledHint}
              onClick={onOpenDecideDialog}
            />
            <Button size="sm" variant="outline" onClick={onJumpToNotes}>
              Add note
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <p
          className="text-[11px] text-muted-foreground"
          title={formatAbsoluteTime(rfq.mirroredAt)}
        >
          Mirrored {formatRelativeTime(rfq.mirroredAt)}
        </p>
      </CardContent>
    </Card>
  );
}

function MatchPartiesActionButton({
  canMatch,
  onClick,
}: {
  canMatch: boolean;
  onClick: () => void;
}) {
  if (canMatch) {
    return (
      <Button size="sm" variant="outline" onClick={onClick}>
        Match parties
      </Button>
    );
  }
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          className="inline-flex"
          aria-label="Match parties (disabled — requires the match rfqs permission)"
        >
          <Button
            size="sm"
            variant="outline"
            disabled
            className="pointer-events-none"
          >
            Match parties
          </Button>
        </TooltipTrigger>
        <TooltipContent>Requires the Match RFQs permission</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function DecideActionButton({
  disabled,
  disabledHint,
  onClick,
}: {
  disabled: boolean;
  disabledHint: string;
  onClick: () => void;
}) {
  if (!disabled) {
    return (
      <Button size="sm" variant="outline" onClick={onClick}>
        Decide
      </Button>
    );
  }
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          className="inline-flex"
          aria-label={`Decide (disabled — ${disabledHint.toLowerCase()})`}
        >
          <Button
            size="sm"
            variant="outline"
            disabled
            className="pointer-events-none"
          >
            Decide
          </Button>
        </TooltipTrigger>
        <TooltipContent>{disabledHint}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
