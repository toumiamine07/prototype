// app/(app)/bids/[id]/_components/AssignBidTeamDialog.tsx
//
// Slice 9 / Phase 5 — M4 Assign team dialog (estimator + assistant).
//
// Per task spec / PRD §M4-M5:
//   - Estimator (required) — Select sourced from useStaff filtered to
//     Estimator / Estimating Manager roleName.
//   - Assistant estimator (optional) — same source + "None — clear"
//     option to clear the assignment.
//   - Pre-fills with current values.
//   - Save: runs mutations in parallel via Promise.all (only for sides
//     that actually changed). Toast "Team updated."
//   - Dirty cancel via window.confirm.
//
// Permission to open lives on the parent — this dialog assumes the
// trigger was gated on canManageBidTeam.

"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useAssignBidAssistantEstimator,
  useAssignBidEstimator,
} from "@/lib/hooks/useBids";
import { useStaff } from "@/lib/hooks/useStaff";
import { useSession } from "@/components/app/session/SessionProvider";
import type { Bid } from "@/lib/api/types";

const ESTIMATOR_ROLE_NAMES = new Set(["Estimator", "Estimating Manager"]);
const NONE_VALUE = "__none__";

interface AssignBidTeamDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  bid: Bid;
}

export function AssignBidTeamDialog({
  open,
  onOpenChange,
  bid,
}: AssignBidTeamDialogProps) {
  const { currentUser } = useSession();
  const assignEstimator = useAssignBidEstimator();
  const assignAssistant = useAssignBidAssistantEstimator();
  const staffQuery = useStaff({ includeArchived: false });

  const [estimatorId, setEstimatorId] = useState<string>(
    bid.estimatorContactId ?? "",
  );
  const [assistantId, setAssistantId] = useState<string>(
    bid.assistantEstimatorContactId ?? NONE_VALUE,
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [estimatorError, setEstimatorError] = useState<string | null>(null);

  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) {
    setLastOpen(true);
    setEstimatorId(bid.estimatorContactId ?? "");
    setAssistantId(bid.assistantEstimatorContactId ?? NONE_VALUE);
    setSubmitError(null);
    setEstimatorError(null);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  const estimatorStaff = useMemo(() => {
    return (staffQuery.data ?? [])
      .filter(
        (s) =>
          s.status === "active" && ESTIMATOR_ROLE_NAMES.has(s.roleName),
      )
      .slice()
      .sort((a, b) => {
        const an = `${a.firstName} ${a.lastName}`.trim();
        const bn = `${b.firstName} ${b.lastName}`.trim();
        return an.localeCompare(bn, undefined, { sensitivity: "base" });
      });
  }, [staffQuery.data]);

  const currentEstimator = bid.estimatorContactId ?? "";
  const currentAssistant = bid.assistantEstimatorContactId ?? NONE_VALUE;
  const dirty =
    estimatorId !== currentEstimator || assistantId !== currentAssistant;
  const isSaving = assignEstimator.isPending || assignAssistant.isPending;

  function handleOpenChange(next: boolean) {
    if (!next && dirty && !isSaving) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    onOpenChange(next);
  }

  async function handleSave() {
    if (!estimatorId) {
      setEstimatorError("Pick an estimator.");
      return;
    }
    setEstimatorError(null);

    const tasks: Promise<unknown>[] = [];
    if (estimatorId !== currentEstimator) {
      tasks.push(
        assignEstimator.mutateAsync({
          id: bid.id,
          estimatorContactId: estimatorId,
          actorUserId: currentUser?.id ?? null,
        }),
      );
    }
    if (assistantId !== currentAssistant) {
      tasks.push(
        assignAssistant.mutateAsync({
          id: bid.id,
          assistantEstimatorContactId:
            assistantId === NONE_VALUE ? null : assistantId,
          actorUserId: currentUser?.id ?? null,
        }),
      );
    }

    if (tasks.length === 0) {
      onOpenChange(false);
      return;
    }

    try {
      await Promise.all(tasks);
      toast.success("Team updated.");
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not update the team. Please try again.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Assign team for {bid.title}</DialogTitle>
          <DialogDescription>
            Estimator is required. Assistant is optional and can be
            cleared.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bid-team-estimator">Estimator</Label>
            <Select
              value={estimatorId ?? ""}
              onValueChange={(v) => {
                setEstimatorId(v ?? "");
                if (v) setEstimatorError(null);
              }}
              disabled={staffQuery.isPending}
            >
              <SelectTrigger id="bid-team-estimator" className="w-full">
                <SelectValue placeholder="Choose an estimator" />
              </SelectTrigger>
              <SelectContent>
                {estimatorStaff.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {`${s.firstName} ${s.lastName}`.trim()}
                    <span className="ml-1 text-muted-foreground">
                      {`(${s.roleName})`}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {estimatorError ? (
              <p role="alert" className="text-xs text-destructive">
                {estimatorError}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="bid-team-assistant">Assistant estimator</Label>
            <Select
              value={assistantId}
              onValueChange={(v) => {
                if (v) setAssistantId(v);
              }}
              disabled={staffQuery.isPending}
            >
              <SelectTrigger id="bid-team-assistant" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_VALUE}>
                  None — clear assistant
                </SelectItem>
                {estimatorStaff.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {`${s.firstName} ${s.lastName}`.trim()}
                    <span className="ml-1 text-muted-foreground">
                      {`(${s.roleName})`}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {submitError ? (
            <p role="alert" className="text-xs text-destructive">
              {submitError}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !dirty}
          >
            {isSaving ? "Saving..." : "Save team"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
