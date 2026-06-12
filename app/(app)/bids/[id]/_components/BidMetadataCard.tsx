// app/(app)/bids/[id]/_components/BidMetadataCard.tsx
//
// Slice 9 / Phase 5 — Bid metadata card (P1, read + edit).
//
// Phase 5 adds an "Edit metadata" toggle that turns the editable fields
// (city / state / due date / estimated start / NDA flag) into form
// inputs with Save / Cancel. Office is intentionally NOT editable here
// per PRD §5.4 (office is set at create time; office changes require a
// separate flow — out of scope for Slice 9). The Office row stays
// read-only to keep the contract clear.
//
// Permission gate: canEditBids — pencil hidden for viewers.
// Dirty cancel via window.confirm.

"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useSession } from "@/components/app/session/SessionProvider";
import { canEditBids } from "@/lib/roles";
import { useUpdateBid } from "@/lib/hooks/useBids";
import type { Bid, BidStatus, Office } from "@/lib/api/types";

const BID_STATUS_LABELS: Record<BidStatus, string> = {
  in_progress: "In progress",
  submitted: "Submitted",
  in_negotiations: "In negotiations",
  won: "Won",
  lost: "Lost",
  on_hold: "On hold",
  cancelled: "Cancelled",
};

interface BidMetadataCardProps {
  bid: Bid;
  office: Office | null;
}

interface EditState {
  projectCity: string;
  projectState: string;
  bidDueDate: string;
  estimatedStartDate: string;
  ndaProtected: boolean;
}

function toEditState(bid: Bid): EditState {
  return {
    projectCity: bid.projectCity ?? "",
    projectState: bid.projectState ?? "",
    bidDueDate: bid.bidDueDate ?? "",
    estimatedStartDate: bid.estimatedStartDate ?? "",
    ndaProtected: bid.ndaProtected,
  };
}

export function BidMetadataCard({ bid, office }: BidMetadataCardProps) {
  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const updateBid = useUpdateBid();
  const isArchived = !!bid.archivedAt;
  const allowEdit =
    !!permissions && canEditBids(permissions) && !isArchived;

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditState>(toEditState(bid));
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Keep form in sync when bid prop changes (e.g., post-save refetch) while
  // not actively editing. Same derived-state pattern as Slice 8 inline edits.
  const [lastSyncedBidUpdate, setLastSyncedBidUpdate] = useState(
    bid.updatedAt,
  );
  if (!editing && bid.updatedAt !== lastSyncedBidUpdate) {
    setLastSyncedBidUpdate(bid.updatedAt);
    setForm(toEditState(bid));
  }

  const original = toEditState(bid);
  const dirty =
    form.projectCity !== original.projectCity ||
    form.projectState !== original.projectState ||
    form.bidDueDate !== original.bidDueDate ||
    form.estimatedStartDate !== original.estimatedStartDate ||
    form.ndaProtected !== original.ndaProtected;

  function startEdit() {
    setForm(toEditState(bid));
    setSubmitError(null);
    setEditing(true);
  }

  function cancelEdit() {
    if (dirty) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    setForm(toEditState(bid));
    setSubmitError(null);
    setEditing(false);
  }

  async function handleSave() {
    if (!dirty) {
      setEditing(false);
      return;
    }
    try {
      await updateBid.mutateAsync({
        id: bid.id,
        patch: {
          projectCity: form.projectCity.trim() || undefined,
          projectState: form.projectState.trim() || undefined,
          bidDueDate: form.bidDueDate || undefined,
          estimatedStartDate: form.estimatedStartDate || undefined,
          ndaProtected: form.ndaProtected,
        },
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Bid metadata updated.");
      setEditing(false);
      setSubmitError(null);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not update the metadata. Please try again.",
      );
    }
  }

  const statusLabel = BID_STATUS_LABELS[bid.status] ?? bid.status;
  const locationLabel = formatLocation(bid.projectCity, bid.projectState);
  const dueDateLabel = formatDate(bid.bidDueDate);
  const startDateLabel = formatDate(bid.estimatedStartDate);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-base">Metadata</CardTitle>
            <CardDescription>
              {editing
                ? "Edit location, dates, and NDA flag. Office is set at create time."
                : "Read-only. Click Edit metadata to change fields."}
            </CardDescription>
          </div>
          {editing ? null : (
            <EditMetadataButton
              canEdit={allowEdit}
              isArchived={isArchived}
              onClick={startEdit}
            />
          )}
        </div>
      </CardHeader>
      <CardContent>
        {editing ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bid-city">City</Label>
                <Input
                  id="bid-city"
                  value={form.projectCity}
                  onChange={(e) =>
                    setForm({ ...form, projectCity: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bid-state">State</Label>
                <Input
                  id="bid-state"
                  value={form.projectState}
                  onChange={(e) =>
                    setForm({ ...form, projectState: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bid-due">Bid due date</Label>
                <Input
                  id="bid-due"
                  type="date"
                  value={form.bidDueDate}
                  onChange={(e) =>
                    setForm({ ...form, bidDueDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bid-start">Estimated start date</Label>
                <Input
                  id="bid-start"
                  type="date"
                  value={form.estimatedStartDate}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      estimatedStartDate: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md border bg-muted/20 px-3 py-2">
              <div>
                <Label
                  htmlFor="bid-nda"
                  className="text-sm font-medium"
                >
                  NDA protected
                </Label>
                <p className="text-xs text-muted-foreground">
                  Restricts document access + audit-logs all NDA doc
                  views.
                </p>
              </div>
              <Switch
                id="bid-nda"
                checked={form.ndaProtected}
                onCheckedChange={(v) =>
                  setForm({ ...form, ndaProtected: v })
                }
              />
            </div>

            {submitError ? (
              <p role="alert" className="text-xs text-destructive">
                {submitError}
              </p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={cancelEdit}
                disabled={updateBid.isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSave}
                disabled={updateBid.isPending || !dirty}
              >
                {updateBid.isPending ? "Saving..." : "Save metadata"}
              </Button>
            </div>
          </div>
        ) : (
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <DescriptionRow label="Office">
              {office ? (
                <Link
                  href="/settings/offices"
                  className="text-primary hover:underline"
                >
                  {office.name}
                </Link>
              ) : bid.officeId ? (
                <span className="text-muted-foreground">{bid.officeId}</span>
              ) : (
                <Dash />
              )}
            </DescriptionRow>

            <DescriptionRow label="Location">
              {locationLabel ?? <Dash />}
            </DescriptionRow>

            <DescriptionRow label="Status">{statusLabel}</DescriptionRow>

            <DescriptionRow label="NDA protected">
              <span
                className={
                  bid.ndaProtected
                    ? "font-medium text-foreground"
                    : "text-muted-foreground"
                }
              >
                {bid.ndaProtected ? "Yes" : "No"}
              </span>
            </DescriptionRow>

            <DescriptionRow label="Bid due date">
              {dueDateLabel ?? <Dash />}
            </DescriptionRow>

            <DescriptionRow label="Estimated start date">
              {startDateLabel ?? <Dash />}
            </DescriptionRow>

            <DescriptionRow label="Created">
              <span title={formatAbsoluteTime(bid.createdAt)}>
                {formatRelativeTime(bid.createdAt)}
              </span>
            </DescriptionRow>

            <DescriptionRow label="Updated">
              <span title={formatAbsoluteTime(bid.updatedAt)}>
                {formatRelativeTime(bid.updatedAt)}
              </span>
            </DescriptionRow>
          </dl>
        )}
      </CardContent>
    </Card>
  );
}

// ---------- Helpers --------------------------------------------------------

function EditMetadataButton({
  canEdit,
  isArchived,
  onClick,
}: {
  canEdit: boolean;
  isArchived: boolean;
  onClick: () => void;
}) {
  if (canEdit) {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onClick}
      >
        <Pencil className="mr-1 h-3.5 w-3.5" />
        Edit metadata
      </Button>
    );
  }
  const reason = isArchived
    ? "Bid is archived. Restore to edit metadata."
    : "Requires the bid.edit permission.";
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              className="inline-flex"
              aria-label={`Edit metadata (disabled — ${reason})`}
            />
          }
        >
          <Button
            size="sm"
            variant="outline"
            disabled
            className="pointer-events-none"
          >
            <Pencil className="mr-1 h-3.5 w-3.5" />
            Edit metadata
          </Button>
        </TooltipTrigger>
        <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function DescriptionRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

function Dash() {
  return <span className="text-muted-foreground">—</span>;
}

function formatLocation(
  city?: string,
  state?: string,
): string | null {
  const parts = [city?.trim(), state?.trim()].filter(Boolean) as string[];
  if (parts.length === 0) return null;
  return parts.join(", ");
}

function formatDate(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
