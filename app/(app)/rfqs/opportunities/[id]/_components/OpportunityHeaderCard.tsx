// app/(app)/rfqs/opportunities/[id]/_components/OpportunityHeaderCard.tsx
//
// Slice 8 / Phase 7 — Opportunity detail header card with inline name +
// inline rank edits.
//
// Inline name edit (pencil affordance — judgment call):
//   - Default render shows the name + small Pencil icon button.
//   - Click → input replaces the name + Save/Cancel buttons appear.
//   - Save → useUpdateOpportunity({ patch: { name } }) → toast → revert
//     to display mode.
//   - Cancel → revert to the original value.
//   - Permission gate: canManageOpportunities — the pencil is HIDDEN for
//     viewers without the permission.
//
// Inline rank edit (chip-click affordance):
//   - Default render shows the rank badge + (when manual) a "Manual"
//     sub-label so admins know an override is in effect.
//   - Click the "Edit rank" affordance → number input (0-100) appears
//     alongside Save / Cancel / "Reset to auto" controls.
//   - Save → useSetOpportunityRank({ rank, source: 'manual' }) — flips
//     rankSource to 'manual' and the override survives RFQ add/remove
//     (R8 PM-REVIEW GATE).
//   - Reset to auto → useRecomputeOpportunityRank({ id }) — overrides
//     any manual rank by design (only path that does so per R8).
//   - Reset-to-auto button is disabled when rankSource === 'auto'
//     already (no-op).
//   - Permission gate: canManageOpportunities — controls hidden for
//     viewers.
//
// Action slot (top-right):
//   - For converted opportunities → "Bid created" summary panel.
//   - Otherwise → empty (Phase 7 moves decision actions to the dedicated
//     decision card; the header focuses on identity + inline edits).

"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, RotateCcw, X, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { Company, Opportunity, User } from "@/lib/api/types";
import { OpportunityRankBadge } from "@/app/(app)/rfqs/opportunities/_components/OpportunityRankBadge";
import { OpportunityStatusBadge } from "@/app/(app)/rfqs/opportunities/_components/OpportunityStatusBadge";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canManageOpportunities } from "@/lib/roles";
import {
  useRecomputeOpportunityRank,
  useSetOpportunityRank,
  useUpdateOpportunity,
} from "@/lib/hooks/useOpportunities";
import { useSession } from "@/components/app/session/SessionProvider";

interface OpportunityHeaderCardProps {
  opportunity: Opportunity;
  senderCompany: Company | null;
  createdBy: User | null;
}

export function OpportunityHeaderCard({
  opportunity,
  senderCompany,
  createdBy,
}: OpportunityHeaderCardProps) {
  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const canManage = permissions ? canManageOpportunities(permissions) : false;
  const createdByName = createdBy
    ? `${createdBy.firstName} ${createdBy.lastName}`.trim()
    : null;
  const converted = opportunity.status === "converted_to_bid";
  const terminal =
    converted ||
    opportunity.status === "rejected" ||
    opportunity.status === "archived";

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <InlineNameEdit
              opportunity={opportunity}
              canManage={canManage && !terminal}
              actorUserId={currentUser?.id ?? null}
            />

            <div className="flex flex-wrap items-center gap-3">
              <OpportunityStatusBadge status={opportunity.status} />
              <InlineRankEdit
                opportunity={opportunity}
                canManage={canManage && !terminal}
                actorUserId={currentUser?.id ?? null}
              />
            </div>

            <p className="text-sm text-muted-foreground">
              Sender company:{" "}
              {senderCompany ? (
                <Link
                  href={`/crm/companies/${senderCompany.id}`}
                  className="text-foreground underline-offset-2 hover:underline"
                >
                  {senderCompany.name}
                  {senderCompany.status === "archived" ? (
                    <span className="ml-1 italic text-muted-foreground">
                      (Archived)
                    </span>
                  ) : null}
                </Link>
              ) : (
                <span className="italic">(none)</span>
              )}
            </p>
            <p
              className="text-[11px] text-muted-foreground"
              title={formatAbsoluteTime(opportunity.createdAt)}
            >
              Created {formatRelativeTime(opportunity.createdAt)}
              {createdByName ? ` by ${createdByName}` : ""}
              {opportunity.updatedAt !== opportunity.createdAt ? (
                <span title={formatAbsoluteTime(opportunity.updatedAt)}>
                  {" · Last updated "}
                  {formatRelativeTime(opportunity.updatedAt)}
                </span>
              ) : null}
            </p>
          </div>

          {/* Action slot — converted summary only. Decision actions live
              on the dedicated decision card in Phase 7. */}
          <div className="flex flex-wrap items-start gap-2">
            {converted ? (
              <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs space-y-0.5">
                <p className="font-medium text-foreground">Bid created</p>
                {opportunity.bidId ? (
                  <p className="text-muted-foreground">
                    Bid id: {opportunity.bidId}
                  </p>
                ) : null}
                <p className="text-[11px] italic text-muted-foreground">
                  (Bid detail page lands in Bundled Slice 9)
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0" />
    </Card>
  );
}

// ----- Inline name edit ---------------------------------------------------

function InlineNameEdit({
  opportunity,
  canManage,
  actorUserId,
}: {
  opportunity: Opportunity;
  canManage: boolean;
  actorUserId: string | null;
}) {
  const updateOpp = useUpdateOpportunity();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(opportunity.name);
  const [error, setError] = useState<string | null>(null);
  // When not editing, keep the draft in sync with the canonical name
  // (defensive — covers session-switch and successful save). Uses the
  // derived-state pattern instead of useEffect to satisfy the repo's
  // set-state-in-effect lint rule.
  const [lastSyncedName, setLastSyncedName] = useState(opportunity.name);
  if (!editing && opportunity.name !== lastSyncedName) {
    setLastSyncedName(opportunity.name);
    setDraft(opportunity.name);
  }

  async function handleSave() {
    const trimmed = draft.trim();
    if (trimmed.length === 0) {
      setError("Name cannot be empty.");
      return;
    }
    if (trimmed === opportunity.name) {
      setEditing(false);
      setError(null);
      return;
    }
    try {
      await updateOpp.mutateAsync({
        id: opportunity.id,
        patch: { name: trimmed },
        actorUserId,
      });
      toast.success("Opportunity renamed.");
      setEditing(false);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update the name.",
      );
    }
  }

  function handleCancel() {
    setDraft(opportunity.name);
    setEditing(false);
    setError(null);
  }

  if (!editing) {
    return (
      <div className="flex items-start gap-2">
        <CardTitle className="text-xl leading-snug break-words">
          {opportunity.name}
        </CardTitle>
        {canManage ? (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={() => setEditing(true)}
            aria-label="Edit opportunity name"
            title="Edit name"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor="opp-name-input" className="sr-only">
        Opportunity name
      </Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id="opp-name-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          autoFocus
          className="max-w-md"
          aria-invalid={!!error}
        />
        <div className="flex gap-1">
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={updateOpp.isPending}
          >
            <Check className="h-3.5 w-3.5" />
            <span className="ml-1">Save</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleCancel}
            disabled={updateOpp.isPending}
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

// ----- Inline rank edit ---------------------------------------------------

function InlineRankEdit({
  opportunity,
  canManage,
  actorUserId,
}: {
  opportunity: Opportunity;
  canManage: boolean;
  actorUserId: string | null;
}) {
  const setRank = useSetOpportunityRank();
  const recompute = useRecomputeOpportunityRank();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(opportunity.rank));
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedRank, setLastSyncedRank] = useState(opportunity.rank);
  if (!editing && opportunity.rank !== lastSyncedRank) {
    setLastSyncedRank(opportunity.rank);
    setDraft(String(opportunity.rank));
  }

  const isManual = opportunity.rankSource === "manual";

  async function handleSave() {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setError("Enter a number between 0 and 100.");
      return;
    }
    const clamped = Math.max(0, Math.min(100, Math.round(parsed)));
    if (clamped === opportunity.rank && isManual) {
      // No-op when the value is unchanged AND it was already manual.
      setEditing(false);
      setError(null);
      return;
    }
    try {
      await setRank.mutateAsync({
        id: opportunity.id,
        rank: clamped,
        source: "manual",
        actorUserId,
      });
      toast.success("Rank updated.");
      setEditing(false);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update the rank.",
      );
    }
  }

  async function handleReset() {
    try {
      await recompute.mutateAsync({ id: opportunity.id, actorUserId });
      toast.success("Rank reset to auto-calculated.");
      setEditing(false);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not reset the rank.",
      );
    }
  }

  function handleCancel() {
    setDraft(String(opportunity.rank));
    setEditing(false);
    setError(null);
  }

  if (!editing) {
    return (
      <div className="flex flex-col items-start gap-0.5">
        <div className="flex items-center gap-2">
          <OpportunityRankBadge rank={opportunity.rank} />
          {canManage ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-[11px]"
              onClick={() => setEditing(true)}
              aria-label="Edit rank"
            >
              <Pencil className="mr-1 h-3 w-3" />
              Edit rank
            </Button>
          ) : null}
        </div>
        {isManual ? (
          <span
            className="text-[10px] uppercase tracking-wide text-muted-foreground"
            title="Manual rank override is preserved across RFQ add/remove."
          >
            Manual override
          </span>
        ) : null}
      </div>
    );
  }

  const pending = setRank.isPending || recompute.isPending;
  const showResetDisabled = !isManual;

  return (
    <div className="space-y-1.5">
      <Label htmlFor="opp-rank-input" className="sr-only">
        Opportunity rank (0-100)
      </Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id="opp-rank-input"
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          autoFocus
          className="w-24"
          aria-invalid={!!error}
        />
        <Button
          type="button"
          size="sm"
          onClick={handleSave}
          disabled={pending}
        >
          <Check className="h-3.5 w-3.5" />
          <span className="ml-1">Save</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleCancel}
          disabled={pending}
        >
          <X className="h-3.5 w-3.5" />
          <span className="ml-1">Cancel</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={handleReset}
          disabled={pending || showResetDisabled}
          title={
            showResetDisabled
              ? "Already auto-calculated."
              : "Recompute from the rank formula and clear the manual override."
          }
        >
          <RotateCcw className="mr-1 h-3.5 w-3.5" />
          Reset to auto
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Saving keeps the override across future RFQ add / remove.{" "}
        <span className="italic">Reset to auto</span> recomputes via the
        rank formula.
      </p>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
