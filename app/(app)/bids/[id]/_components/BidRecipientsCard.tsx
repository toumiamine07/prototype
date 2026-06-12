// app/(app)/bids/[id]/_components/BidRecipientsCard.tsx
//
// Slice 9 / Phase 5 — Bid recipients card (P3, wired).
//
// Phase 5 wires:
//   - "+ Add recipient" → opens AddBidRecipientDialog → useAddBidRecipient
//     → AUDIT bid.recipient_added.
//   - Per-row "Remove" → inline window.confirm → useRemoveBidRecipient
//     → AUDIT bid.recipient_removed.
//
// Permission gate: canManageBidRecipients.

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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useSession } from "@/components/app/session/SessionProvider";
import { canManageBidRecipients } from "@/lib/roles";
import { useRemoveBidRecipient } from "@/lib/hooks/useBids";
import { AddBidRecipientDialog } from "./AddBidRecipientDialog";
import type { Bid, Contact } from "@/lib/api/types";

interface ResolvedRecipient {
  contact: Contact;
  /** Current-company name resolved via active relationships. */
  companyName: string | null;
}

interface BidRecipientsCardProps {
  bid: Bid;
  recipients: ResolvedRecipient[];
  /** Ids the bid references but the store can't resolve (defensive). */
  unresolvedIds: string[];
}

export function BidRecipientsCard({
  bid,
  recipients,
  unresolvedIds,
}: BidRecipientsCardProps) {
  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const isArchived = !!bid.archivedAt;
  const allowManage =
    !!permissions && canManageBidRecipients(permissions) && !isArchived;
  const [addOpen, setAddOpen] = useState(false);
  const removeRecipient = useRemoveBidRecipient();
  const empty = recipients.length === 0 && unresolvedIds.length === 0;

  async function handleRemove(contactId: string, displayName: string) {
    const ok = window.confirm(
      `Remove ${displayName} from this bid's recipients?`,
    );
    if (!ok) return;
    try {
      await removeRecipient.mutateAsync({
        id: bid.id,
        contactId,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Recipient removed.");
    } catch {
      toast.error("Could not remove the recipient.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-base">Proposal recipients</CardTitle>
            <CardDescription>
              External contacts who will receive this proposal.
            </CardDescription>
          </div>
          <AddRecipientButton
            canManage={allowManage}
            isArchived={isArchived}
            onClick={() => setAddOpen(true)}
          />
        </div>
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className="text-xs italic text-muted-foreground">
            No recipients on this bid yet.
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {recipients.map(({ contact, companyName }) => {
              const displayName =
                `${contact.firstName} ${contact.lastName}`.trim() ||
                contact.email ||
                contact.id;
              return (
                <li
                  key={contact.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <Link
                      href={`/crm/contacts/${contact.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {displayName}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      {contact.email ? (
                        <span>{contact.email}</span>
                      ) : (
                        <span className="italic">no email</span>
                      )}
                      {companyName ? (
                        <span>· {companyName}</span>
                      ) : (
                        <span className="italic">· no current company</span>
                      )}
                    </div>
                  </div>
                  <RemoveRecipientButton
                    canManage={allowManage}
                    isArchived={isArchived}
                    disabled={removeRecipient.isPending}
                    onClick={() => handleRemove(contact.id, displayName)}
                  />
                </li>
              );
            })}
            {unresolvedIds.map((id) => (
              <li
                key={id}
                className="py-3 text-xs text-muted-foreground first:pt-0 last:pb-0"
              >
                Unknown contact (
                <span className="font-mono">{id}</span>) — record may
                have been archived.
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <AddBidRecipientDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        bid={bid}
      />
    </Card>
  );
}

// ---------- Helpers --------------------------------------------------------

function AddRecipientButton({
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
        + Add recipient
      </Button>
    );
  }
  const reason = isArchived
    ? "Bid is archived. Restore to add recipients."
    : "Requires the bid.manage_recipients permission.";
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              className="inline-flex"
              aria-label={`Add recipient (disabled — ${reason})`}
            />
          }
        >
          <Button
            size="sm"
            variant="outline"
            disabled
            className="pointer-events-none"
          >
            + Add recipient
          </Button>
        </TooltipTrigger>
        <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function RemoveRecipientButton({
  canManage,
  isArchived,
  disabled,
  onClick,
}: {
  canManage: boolean;
  isArchived: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  if (canManage) {
    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="text-xs text-muted-foreground hover:text-destructive"
        disabled={disabled}
        onClick={onClick}
      >
        Remove
      </Button>
    );
  }
  const reason = isArchived
    ? "Bid is archived. Restore to manage recipients."
    : "Requires the bid.manage_recipients permission.";
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              className="inline-flex"
              aria-label={`Remove recipient (disabled — ${reason})`}
            />
          }
        >
          <Button
            size="sm"
            variant="ghost"
            disabled
            className="pointer-events-none text-xs text-muted-foreground"
          >
            Remove
          </Button>
        </TooltipTrigger>
        <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
