// app/(app)/bids/[id]/_components/AddBidRecipientDialog.tsx
//
// Slice 9 / Phase 5 — Add bid recipient dialog (part of M6).
//
// Per task spec:
//   - Select sourced from useContacts({ includeArchived: false }),
//     filtered to non-staff contacts NOT already a recipient.
//   - Save → useAddBidRecipient → toast "Recipient added." → close.
//   - Dirty cancel: only when a selection has been made (otherwise no
//     state to discard).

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
import { useAddBidRecipient } from "@/lib/hooks/useBids";
import { useContacts } from "@/lib/hooks/useContacts";
import { useSession } from "@/components/app/session/SessionProvider";
import { CONTACT_TYPE_STAFF_ID } from "@/lib/api/mock/fixtures/contactTypeFixtures";
import type { Bid } from "@/lib/api/types";

interface AddBidRecipientDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  bid: Bid;
}

export function AddBidRecipientDialog({
  open,
  onOpenChange,
  bid,
}: AddBidRecipientDialogProps) {
  const { currentUser } = useSession();
  const addRecipient = useAddBidRecipient();
  const contactsQuery = useContacts({ includeArchived: false });

  const [contactId, setContactId] = useState<string>("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);

  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) {
    setLastOpen(true);
    setContactId("");
    setSubmitError(null);
    setContactError(null);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  const alreadyRecipientSet = useMemo(
    () => new Set(bid.proposalRecipientContactIds),
    [bid.proposalRecipientContactIds],
  );

  const candidateContacts = useMemo(() => {
    return (contactsQuery.data ?? [])
      .filter(
        (c) =>
          c.status === "active" &&
          !c.contactTypeIds.includes(CONTACT_TYPE_STAFF_ID) &&
          !alreadyRecipientSet.has(c.id),
      )
      .slice()
      .sort((a, b) => {
        const an = `${a.firstName} ${a.lastName}`.trim();
        const bn = `${b.firstName} ${b.lastName}`.trim();
        return an.localeCompare(bn, undefined, { sensitivity: "base" });
      });
  }, [contactsQuery.data, alreadyRecipientSet]);

  const dirty = contactId.length > 0;

  function handleOpenChange(next: boolean) {
    if (!next && dirty && !addRecipient.isPending) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    onOpenChange(next);
  }

  async function handleSave() {
    if (!contactId) {
      setContactError("Pick a contact.");
      return;
    }
    setContactError(null);
    try {
      await addRecipient.mutateAsync({
        id: bid.id,
        contactId,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Recipient added.");
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not add the recipient. Please try again.",
      );
    }
  }

  const empty =
    !contactsQuery.isPending && candidateContacts.length === 0;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add proposal recipient</DialogTitle>
          <DialogDescription>
            External contacts who will receive this proposal. Staff and
            existing recipients are filtered out.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bid-recipient">Contact</Label>
            <Select
              value={contactId ?? ""}
              onValueChange={(v) => {
                setContactId(v ?? "");
                if (v) setContactError(null);
              }}
              disabled={contactsQuery.isPending || empty}
            >
              <SelectTrigger id="bid-recipient" className="w-full">
                <SelectValue
                  placeholder={
                    empty
                      ? "No eligible contacts available"
                      : "Choose a contact"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {candidateContacts.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {`${c.firstName} ${c.lastName}`.trim()}
                    {c.email ? (
                      <span className="ml-1 text-muted-foreground">
                        {`(${c.email})`}
                      </span>
                    ) : null}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {contactError ? (
              <p role="alert" className="text-xs text-destructive">
                {contactError}
              </p>
            ) : null}
            {empty ? (
              <p className="text-xs italic text-muted-foreground">
                Every active non-staff contact is already a recipient on
                this bid.
              </p>
            ) : null}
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
            disabled={addRecipient.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={addRecipient.isPending || empty}
          >
            {addRecipient.isPending ? "Adding..." : "Add recipient"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
