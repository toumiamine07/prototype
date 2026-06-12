// app/(app)/bids/[id]/_components/BidTeamCard.tsx
//
// Slice 9 / Phase 5 — Bid team card (P2, wired).
//
// Phase 5 wires the "Edit team" CTA → AssignBidTeamDialog (M4 + M5).
// Single dialog handles both estimator + assistant changes; the handler
// emits one `bid.estimator_changed` AUDIT per side that changed.
//
// Permission gate: canManageBidTeam.

"use client";

import { useState } from "react";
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
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canManageBidTeam } from "@/lib/roles";
import { AssignBidTeamDialog } from "./AssignBidTeamDialog";
import type { Bid, StaffContact } from "@/lib/api/types";

interface BidTeamCardProps {
  bid: Bid;
  estimator: StaffContact | null;
  assistantEstimator: StaffContact | null;
}

export function BidTeamCard({
  bid,
  estimator,
  assistantEstimator,
}: BidTeamCardProps) {
  const { permissions } = useEffectivePermissions();
  const isArchived = !!bid.archivedAt;
  const allowManage =
    !!permissions && canManageBidTeam(permissions) && !isArchived;
  const [open, setOpen] = useState(false);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-base">Team</CardTitle>
            <CardDescription>
              Estimator + assistant assignments.
            </CardDescription>
          </div>
          <EditTeamButton
            canManage={allowManage}
            isArchived={isArchived}
            onClick={() => setOpen(true)}
          />
        </div>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <TeamRow label="Estimator" staff={estimator} />
          <TeamRow label="Assistant estimator" staff={assistantEstimator} />
        </dl>
      </CardContent>
      <AssignBidTeamDialog open={open} onOpenChange={setOpen} bid={bid} />
    </Card>
  );
}

// ---------- Helpers --------------------------------------------------------

function EditTeamButton({
  canManage,
  isArchived,
  onClick,
}: {
  canManage: boolean;
  isArchived: boolean;
  onClick: () => void;
}) {
  if (canManage) {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onClick}
      >
        Edit team
      </Button>
    );
  }
  const reason = isArchived
    ? "Bid is archived. Restore to edit team."
    : "Requires the bid.manage_team permission.";
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              className="inline-flex"
              aria-label={`Edit team (disabled — ${reason})`}
            />
          }
        >
          <Button
            size="sm"
            variant="outline"
            disabled
            className="pointer-events-none"
          >
            Edit team
          </Button>
        </TooltipTrigger>
        <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function TeamRow({
  label,
  staff,
}: {
  label: string;
  staff: StaffContact | null;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd>
        {staff ? (
          <Link
            href={`/staff/${staff.id}`}
            className="text-primary hover:underline"
          >
            {`${staff.firstName} ${staff.lastName}`.trim()}
          </Link>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
        {staff?.roleName ? (
          <span className="ml-2 text-xs text-muted-foreground">
            ({staff.roleName})
          </span>
        ) : null}
      </dd>
    </div>
  );
}
