// app/(app)/rfqs/addenda/[addendumId]/_components/AddendumMatchReviewCard.tsx
//
// Slice 10 / Phase D — Match review (right column of addendum detail).
//
// Three variants by addendum.status:
//   - unmatched → suggested matches list + manual bid picker + Dismiss
//   - matched   → matched-bid summary + "Re-match" affordance + view link
//   - dismissed → terminal message + audit info (no un-dismiss in
//                 Phase D — see plan notes)
//
// Mutations route through the Phase C hooks (useConfirmAddendumMatch /
// useDismissAddendum / useRematchAddendum). actorUserId comes from
// session.currentUser; if no session, the mutation is gated.

"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/app/status/StatusBadge";
import { RFQMatchBadge } from "@/app/(app)/rfqs/inbox/_components/RFQMatchBadge";
import {
  useConfirmAddendumMatch,
  useDismissAddendum,
  useRematchAddendum,
  useSuggestedBidsForAddendum,
} from "@/lib/hooks/useAddenda";
import { useBids } from "@/lib/hooks/useBids";
import { useUsers } from "@/lib/hooks/useUsers";
import { useSession } from "@/components/app/session/SessionProvider";
import { formatAbsoluteTime } from "@/lib/format/relativeTime";
import type { Addendum, Bid, User } from "@/lib/api/types";

interface AddendumMatchReviewCardProps {
  addendum: Addendum;
}

export function AddendumMatchReviewCard({
  addendum,
}: AddendumMatchReviewCardProps) {
  if (addendum.status === "unmatched") {
    return <UnmatchedReviewCard addendum={addendum} />;
  }
  if (addendum.status === "matched") {
    return <MatchedReviewCard addendum={addendum} />;
  }
  return <DismissedReviewCard addendum={addendum} />;
}

// ---------- Unmatched variant -------------------------------------------

function UnmatchedReviewCard({ addendum }: { addendum: Addendum }) {
  const router = useRouter();
  const { currentUser } = useSession();
  const suggestionsQuery = useSuggestedBidsForAddendum(addendum.id);
  const bidsQuery = useBids();
  const confirmMutation = useConfirmAddendumMatch();
  const dismissMutation = useDismissAddendum();

  const [manualBidId, setManualBidId] = useState<string | null>(null);
  const [isDismissDialogOpen, setDismissDialogOpen] = useState(false);

  const activeBids = useMemo(() => {
    return (bidsQuery.data ?? [])
      .filter((b) => !b.archivedAt)
      .sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
      );
  }, [bidsQuery.data]);

  const suggestions = suggestionsQuery.data ?? [];
  const top3 = suggestions.slice(0, 3);

  function handleConfirm(bidId: string, bidTitle: string) {
    if (!currentUser) {
      toast.error("Sign in to confirm matches.");
      return;
    }
    confirmMutation.mutate(
      {
        addendumId: addendum.id,
        bidId,
        actorUserId: currentUser.id,
      },
      {
        onSuccess: () => {
          toast.success(`Matched to ${bidTitle}.`);
          router.push(`/bids/${bidId}#addenda`);
        },
        onError: (err) => {
          toast.error(
            err instanceof Error ? err.message : "Failed to confirm match.",
          );
        },
      },
    );
  }

  function handleDismissConfirm() {
    if (!currentUser) {
      toast.error("Sign in to dismiss.");
      return;
    }
    dismissMutation.mutate(
      { addendumId: addendum.id, actorUserId: currentUser.id },
      {
        onSuccess: () => {
          toast.success("Addendum dismissed.");
          setDismissDialogOpen(false);
          router.push("/rfqs/addenda");
        },
        onError: (err) => {
          toast.error(
            err instanceof Error ? err.message : "Failed to dismiss.",
          );
        },
      },
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Suggested matches</CardTitle>
          <CardDescription>
            The system suggests bids based on subject + body keyword
            overlap. Confirm one to route this addendum onto a bid.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Suggestions list */}
          <div className="space-y-3">
            {suggestionsQuery.isPending ? (
              <p className="text-sm text-muted-foreground">
                Computing suggestions…
              </p>
            ) : top3.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No suggested matches. Pick a bid below to match manually.
              </p>
            ) : (
              top3.map((s) => (
                <div
                  key={s.bid.id}
                  className="flex items-start justify-between gap-3 rounded-md border border-border p-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/bids/${s.bid.id}`}
                        className="line-clamp-1 text-sm font-medium text-foreground hover:underline"
                      >
                        {s.bid.title}
                      </Link>
                      <RFQMatchBadge confidence={s.confidence} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {s.reason}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleConfirm(s.bid.id, s.bid.title)}
                    disabled={confirmMutation.isPending || !currentUser}
                  >
                    Confirm match
                  </Button>
                </div>
              ))
            )}
          </div>

          {/* Manual bid picker */}
          <div className="space-y-2 border-t border-border pt-4">
            <div className="space-y-1">
              <h4 className="text-sm font-medium text-foreground">
                Doesn&apos;t match any of these?
              </h4>
              <p className="text-xs text-muted-foreground">
                Pick any active bid to match this addendum manually.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select
                value={manualBidId ?? ""}
                onValueChange={(next) => setManualBidId(next || null)}
              >
                <SelectTrigger className="w-full sm:w-auto sm:flex-1">
                  <SelectValue placeholder="Choose a bid…" />
                </SelectTrigger>
                <SelectContent>
                  {activeBids.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {truncate(b.title, 60)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                disabled={
                  !manualBidId ||
                  confirmMutation.isPending ||
                  !currentUser
                }
                onClick={() => {
                  if (!manualBidId) return;
                  const bid = activeBids.find((b) => b.id === manualBidId);
                  if (!bid) return;
                  handleConfirm(bid.id, bid.title);
                }}
              >
                Match to this bid
              </Button>
            </div>
          </div>

          {/* Dismiss */}
          <div className="border-t border-border pt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setDismissDialogOpen(true)}
              disabled={dismissMutation.isPending}
            >
              Dismiss as not relevant
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={isDismissDialogOpen}
        onOpenChange={setDismissDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dismiss this addendum?</DialogTitle>
            <DialogDescription>
              It will be moved to the Dismissed view. You can still find
              it later by switching the Status filter to Dismissed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setDismissDialogOpen(false)}
              disabled={dismissMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDismissConfirm}
              disabled={dismissMutation.isPending}
            >
              Dismiss
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------- Matched variant ---------------------------------------------

function MatchedReviewCard({ addendum }: { addendum: Addendum }) {
  const { currentUser } = useSession();
  const bidsQuery = useBids();
  const usersQuery = useUsers();
  const rematchMutation = useRematchAddendum();

  const [rematchBidId, setRematchBidId] = useState<string | null>(null);

  const activeBids = useMemo(() => {
    return (bidsQuery.data ?? [])
      .filter((b) => !b.archivedAt && b.id !== addendum.matchedBidId)
      .sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
      );
  }, [bidsQuery.data, addendum.matchedBidId]);

  const matchedBid: Bid | null = useMemo(() => {
    if (!addendum.matchedBidId) return null;
    return (
      (bidsQuery.data ?? []).find((b) => b.id === addendum.matchedBidId) ??
      null
    );
  }, [bidsQuery.data, addendum.matchedBidId]);

  const confirmedByUser: User | null = useMemo(() => {
    if (!addendum.confirmedByUserId) return null;
    return (
      (usersQuery.data ?? []).find(
        (u) => u.id === addendum.confirmedByUserId,
      ) ?? null
    );
  }, [usersQuery.data, addendum.confirmedByUserId]);

  function handleRematch() {
    if (!rematchBidId || !currentUser) return;
    const target = activeBids.find((b) => b.id === rematchBidId);
    if (!target) return;
    rematchMutation.mutate(
      {
        addendumId: addendum.id,
        newBidId: rematchBidId,
        actorUserId: currentUser.id,
      },
      {
        onSuccess: () => {
          toast.success(`Re-matched to ${target.title}.`);
          setRematchBidId(null);
        },
        onError: (err) => {
          toast.error(
            err instanceof Error ? err.message : "Failed to re-match.",
          );
        },
      },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Matched to bid</CardTitle>
        <CardDescription>
          This addendum is routed onto the bid below. Open the bid to
          view its Addenda panel and upload file versions.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Matched bid summary */}
        <div className="space-y-3 rounded-md border border-border p-3">
          {matchedBid ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-medium text-foreground">
                    {matchedBid.title}
                  </div>
                  <StatusBadge status={matchedBid.status} kind="bid" />
                </div>
                <Link
                  href={`/bids/${matchedBid.id}`}
                  className={buttonVariants({
                    variant: "outline",
                    size: "sm",
                  })}
                >
                  View bid
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Matched bid not found.
            </p>
          )}
          {addendum.confirmedAt ? (
            <p className="text-xs text-muted-foreground">
              Matched by{" "}
              <span className="text-foreground">
                {confirmedByUser
                  ? `${confirmedByUser.firstName} ${confirmedByUser.lastName}`.trim()
                  : "unknown user"}
              </span>{" "}
              on {formatAbsoluteTime(addendum.confirmedAt)}
            </p>
          ) : null}
        </div>

        {/* Re-match */}
        <div className="space-y-2 border-t border-border pt-4">
          <div className="space-y-1">
            <h4 className="text-sm font-medium text-foreground">
              Match looks wrong?
            </h4>
            <p className="text-xs text-muted-foreground">
              Re-match to a different bid. The original match will be
              overwritten.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select
              value={rematchBidId ?? ""}
              onValueChange={(next) => setRematchBidId(next || null)}
            >
              <SelectTrigger className="w-full sm:w-auto sm:flex-1">
                <SelectValue placeholder="Choose a different bid…" />
              </SelectTrigger>
              <SelectContent>
                {activeBids.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {truncate(b.title, 60)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="outline"
              disabled={
                !rematchBidId ||
                rematchMutation.isPending ||
                !currentUser
              }
              onClick={handleRematch}
            >
              Re-match
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- Dismissed variant -------------------------------------------

function DismissedReviewCard({ addendum }: { addendum: Addendum }) {
  const usersQuery = useUsers();
  const confirmedByUser: User | null = useMemo(() => {
    if (!addendum.confirmedByUserId) return null;
    return (
      (usersQuery.data ?? []).find(
        (u) => u.id === addendum.confirmedByUserId,
      ) ?? null
    );
  }, [usersQuery.data, addendum.confirmedByUserId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Dismissed</CardTitle>
        <CardDescription>
          This addendum was marked as not relevant.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-foreground">
          No further action — dismissed addenda stay visible in the
          Dismissed filter for audit reference.
        </p>
        {addendum.confirmedAt ? (
          <p className="text-xs text-muted-foreground">
            Dismissed by{" "}
            <span className="text-foreground">
              {confirmedByUser
                ? `${confirmedByUser.firstName} ${confirmedByUser.lastName}`.trim()
                : "unknown user"}
            </span>{" "}
            on {formatAbsoluteTime(addendum.confirmedAt)}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

// ---------- helpers -----------------------------------------------------

function truncate(s: string, n: number): string {
  if (s.length <= n) return s;
  return s.slice(0, Math.max(0, n - 1)) + "…";
}

