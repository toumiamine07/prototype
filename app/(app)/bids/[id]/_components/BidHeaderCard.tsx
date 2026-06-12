// app/(app)/bids/[id]/_components/BidHeaderCard.tsx
//
// Slice 9 / Phase 5 — Bid detail header (wired).
//
// Phase 5 adds:
//   - Inline title edit (pencil → input → Save/Cancel). Gated on
//     canEditBids. Mirrors Slice 8 OpportunityHeaderCard.InlineNameEdit.
//   - "Change status" button → opens ChangeBidStatusDialog (M3). Gated
//     on canEditBids per PRD §15.2 (status is part of edit).
//   - "Archive bid" / "Restore bid" button with window.confirm. Gated
//     on canArchiveBids.
//
// When archived: all edit actions disabled with tooltip; only Restore
// available. The archived/needs-setup banner is preserved from Phase 4.

"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BidStatusBadge } from "@/app/(app)/bids/_components/BidStatusBadge";
import { BidNDABadge } from "@/app/(app)/bids/_components/BidNDABadge";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useSession } from "@/components/app/session/SessionProvider";
import { canArchiveBids, canEditBids } from "@/lib/roles";
import {
  useArchiveBid,
  useRestoreBid,
  useUpdateBid,
} from "@/lib/hooks/useBids";
import { ChangeBidStatusDialog } from "./ChangeBidStatusDialog";
import type { Bid, Opportunity, RFQ, User } from "@/lib/api/types";

interface BidHeaderCardProps {
  bid: Bid;
  creator: User | null;
  sourceRfq: RFQ | null;
  sourceOpportunity: Opportunity | null;
}

export function BidHeaderCard({
  bid,
  creator,
  sourceRfq,
  sourceOpportunity,
}: BidHeaderCardProps) {
  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const isArchived = !!bid.archivedAt;
  const needsSetup = !bid.officeId || !bid.estimatorContactId;

  const allowEdit =
    !!permissions && canEditBids(permissions) && !isArchived;
  const allowArchive = !!permissions && canArchiveBids(permissions);

  const createdAtRel = formatRelativeTime(bid.createdAt);
  const createdAtAbs = formatAbsoluteTime(bid.createdAt);
  const creatorLabel = creator
    ? `${creator.firstName} ${creator.lastName}`.trim() || creator.email
    : bid.createdByUserId;

  const dueLabel = bid.bidDueDate
    ? new Date(bid.bidDueDate).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;

  const origin = bid.createdFromOpportunityId
    ? {
        label: "Converted from opportunity",
        href: `/rfqs/opportunities/${bid.createdFromOpportunityId}`,
        display:
          sourceOpportunity?.name ?? bid.createdFromOpportunityId,
      }
    : bid.createdFromRfqId
      ? {
          label: "Created directly from RFQ",
          href: `/rfqs/${bid.createdFromRfqId}`,
          display: sourceRfq?.subject ?? bid.createdFromRfqId,
        }
      : null;

  return (
    <Card className={isArchived ? "opacity-90" : undefined}>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <InlineTitleEdit
                bid={bid}
                canEdit={allowEdit}
                actorUserId={currentUser?.id ?? null}
              />
              <BidStatusBadge status={bid.status} />
              <BidNDABadge ndaProtected={bid.ndaProtected} />
              {isArchived ? (
                <Badge
                  variant="outline"
                  className="text-[10px] uppercase tracking-wide text-muted-foreground"
                >
                  Archived
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {dueLabel ? (
                <span>
                  Due <span className="font-medium">{dueLabel}</span>
                </span>
              ) : (
                <span className="italic">No due date set</span>
              )}
              <span title={createdAtAbs}>
                Created {createdAtRel} by{" "}
                <span className="font-medium text-foreground">
                  {creatorLabel}
                </span>
              </span>
            </div>

            {origin ? (
              <p className="text-xs text-muted-foreground">
                {origin.label}:{" "}
                <Link
                  href={origin.href}
                  className="font-medium text-primary hover:underline"
                >
                  {origin.display}
                </Link>
              </p>
            ) : null}
          </div>

          {/* Action slot — wired. */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <ChangeStatusButton
              bid={bid}
              canEdit={allowEdit}
              isArchived={isArchived}
            />
            <ArchiveOrRestoreButton
              bid={bid}
              canArchive={allowArchive}
              actorUserId={currentUser?.id ?? null}
            />
          </div>
        </div>
      </CardHeader>

      {isArchived ? (
        <CardContent className="border-t bg-muted/20 py-3">
          <p className="text-xs text-muted-foreground">
            This bid is archived. Restore to make changes. Editable
            actions are disabled.
          </p>
        </CardContent>
      ) : needsSetup ? (
        <CardContent className="border-t bg-muted/20 py-3">
          <p className="text-xs text-muted-foreground">
            This bid needs office + estimator assignments. Use{" "}
            <span className="font-medium text-foreground">Edit metadata</span>{" "}
            below to complete.
          </p>
        </CardContent>
      ) : null}
    </Card>
  );
}

// ---------- Inline title edit -------------------------------------------------

function InlineTitleEdit({
  bid,
  canEdit,
  actorUserId,
}: {
  bid: Bid;
  canEdit: boolean;
  actorUserId: string | null;
}) {
  const updateBid = useUpdateBid();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(bid.title);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedTitle, setLastSyncedTitle] = useState(bid.title);
  if (!editing && bid.title !== lastSyncedTitle) {
    setLastSyncedTitle(bid.title);
    setDraft(bid.title);
  }

  async function handleSave() {
    const trimmed = draft.trim();
    if (trimmed.length === 0) {
      setError("Title cannot be empty.");
      return;
    }
    if (trimmed === bid.title) {
      setEditing(false);
      setError(null);
      return;
    }
    try {
      await updateBid.mutateAsync({
        id: bid.id,
        patch: { title: trimmed },
        actorUserId,
      });
      toast.success("Bid updated.");
      setEditing(false);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update the title.",
      );
    }
  }

  function handleCancel() {
    setDraft(bid.title);
    setEditing(false);
    setError(null);
  }

  if (!editing) {
    return (
      <div className="flex items-start gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          {bid.title || "Untitled bid"}
        </h1>
        {canEdit ? (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={() => setEditing(true)}
            aria-label="Edit bid title"
            title="Edit title"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="w-full space-y-1.5">
      <Label htmlFor="bid-title-input" className="sr-only">
        Bid title
      </Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id="bid-title-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          autoFocus
          className="max-w-lg"
          aria-invalid={!!error}
        />
        <div className="flex gap-1">
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={updateBid.isPending}
          >
            <Check className="h-3.5 w-3.5" />
            <span className="ml-1">Save</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleCancel}
            disabled={updateBid.isPending}
          >
            <X className="h-3.5 w-3.5" />
            <span className="ml-1">Cancel</span>
          </Button>
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

// ---------- Change status button ----------------------------------------------

function ChangeStatusButton({
  bid,
  canEdit,
  isArchived,
}: {
  bid: Bid;
  canEdit: boolean;
  isArchived: boolean;
}) {
  const [open, setOpen] = useState(false);
  const disabled = !canEdit;
  const reason = isArchived
    ? "Bid is archived. Restore to change status."
    : "Requires the bid.edit permission.";

  return (
    <>
      <TooltipProvider delay={150}>
        <Tooltip>
          <TooltipTrigger
            render={
              <span
                className="inline-flex"
                aria-label={
                  disabled
                    ? `Change status (disabled — ${reason})`
                    : "Change status"
                }
              />
            }
          >
            <Button
              size="sm"
              variant="outline"
              disabled={disabled}
              onClick={disabled ? undefined : () => setOpen(true)}
            >
              Change status
            </Button>
          </TooltipTrigger>
          {disabled ? <TooltipContent>{reason}</TooltipContent> : null}
        </Tooltip>
      </TooltipProvider>
      <ChangeBidStatusDialog open={open} onOpenChange={setOpen} bid={bid} />
    </>
  );
}

// ---------- Archive / Restore button ------------------------------------------

function ArchiveOrRestoreButton({
  bid,
  canArchive,
  actorUserId,
}: {
  bid: Bid;
  canArchive: boolean;
  actorUserId: string | null;
}) {
  const archiveBid = useArchiveBid();
  const restoreBid = useRestoreBid();
  const isArchived = !!bid.archivedAt;
  const disabled =
    !canArchive || archiveBid.isPending || restoreBid.isPending;

  async function handleClick() {
    if (isArchived) {
      const ok = window.confirm(
        "Restore this bid? It will reappear on default board views.",
      );
      if (!ok) return;
      try {
        await restoreBid.mutateAsync({ id: bid.id, actorUserId });
        toast.success("Bid restored.");
      } catch {
        toast.error("Could not restore the bid.");
      }
    } else {
      const ok = window.confirm(
        "Archive this bid? It can be restored later.",
      );
      if (!ok) return;
      try {
        await archiveBid.mutateAsync({ id: bid.id, actorUserId });
        toast.success("Bid archived.");
      } catch {
        toast.error("Could not archive the bid.");
      }
    }
  }

  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              className="inline-flex"
              aria-label={
                !canArchive
                  ? `${isArchived ? "Restore" : "Archive"} (disabled — requires the bid.archive permission)`
                  : isArchived
                    ? "Restore bid"
                    : "Archive bid"
              }
            />
          }
        >
          <Button
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={disabled ? undefined : handleClick}
          >
            {isArchived ? "Restore bid" : "Archive bid"}
          </Button>
        </TooltipTrigger>
        {!canArchive ? (
          <TooltipContent>
            Requires the bid.archive permission.
          </TooltipContent>
        ) : null}
      </Tooltip>
    </TooltipProvider>
  );
}
