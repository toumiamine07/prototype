// app/(app)/bids/[id]/_components/BidNotesLog.tsx
//
// Slice 9 / Phase 7 — Bid notes log (8th instance of the append-only
// notes-log pattern after office, staff, contact, company,
// company_office, rfq, opportunity).
//
// Implementation note: parallel copy of Slice 8's RFQNotesLog with
// `entityType: 'bid'` per the Slice 7 R7 / Slice 8 R3 "copy-paste-rename"
// doctrine. The abstraction debt (generic <EntityNotesLog>) remains
// open for future polish but is intentionally not paid down here.
//
// Behavior:
//   - Composer at top: textarea + "Add note" button + Cmd/Ctrl+Enter.
//   - Append-only display below: author + relative timestamp + body.
//   - On submit: useAddBidNote → toast "Note added." → input clears.
//   - Loading + empty states.
//   - No archive button on individual notes (deferred — notes are
//     append-only display only in Phase 7).
//
// Permission gating: `canAddBidNotes(perms)` gates the composer. The
// /bids layout's BidsAccessGuard (`canViewBids`) already gates the
// route, so unauthorized users never reach this surface.

"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/components/app/session/SessionProvider";
import { useUsers } from "@/lib/hooks/useUsers";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useAddBidNote } from "@/lib/hooks/useBidNotes";
import { useCrmNotes } from "@/lib/hooks/useCrmNotes";
import { canAddBidNotes } from "@/lib/roles";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { CrmNote, User } from "@/lib/api/types";

interface BidNotesLogProps {
  bidId: string;
}

export function BidNotesLog({ bidId }: BidNotesLogProps) {
  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const notesQuery = useCrmNotes({ entityType: "bid", entityId: bidId });
  const usersQuery = useUsers();
  const addNote = useAddBidNote();

  const [body, setBody] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of usersQuery.data ?? []) map.set(u.id, u);
    return map;
  }, [usersQuery.data]);

  const canAdd = !!permissions && canAddBidNotes(permissions);

  const trimmed = body.trim();
  const canSubmit =
    canAdd && trimmed.length > 0 && !addNote.isPending && !!currentUser;

  async function handleSubmit() {
    if (!canSubmit || !currentUser) return;
    try {
      await addNote.mutateAsync({
        bidId,
        authorUserId: currentUser.id,
        body: trimmed,
        actorUserId: currentUser.id,
      });
      setBody("");
      setSubmitError(null);
      toast.success("Note added.");
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not add the note. Please try again.",
      );
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void handleSubmit();
    }
  }

  const notes = notesQuery.data ?? [];

  return (
    <div className="space-y-4">
      {/* Composer — gated on canAddBidNotes */}
      {canAdd ? (
        <div className="space-y-1.5">
          <Label htmlFor="bid-note-body" className="sr-only">
            Add a note
          </Label>
          <Textarea
            id="bid-note-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            placeholder="Add a note about this bid..."
            aria-invalid={!!submitError}
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] text-muted-foreground">
              Press <kbd className="rounded border bg-muted px-1">Cmd</kbd> +
              <kbd className="ml-1 rounded border bg-muted px-1">Enter</kbd> to
              add.
            </p>
            <Button
              type="button"
              size="sm"
              onClick={handleSubmit}
              disabled={!canSubmit}
            >
              {addNote.isPending ? "Adding..." : "Add note"}
            </Button>
          </div>
          {submitError ? (
            <p role="alert" className="text-xs text-destructive">
              {submitError}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-xs italic text-muted-foreground">
          You don&apos;t have permission to add notes on this bid.
        </p>
      )}

      {/* List */}
      <div className="space-y-2">
        {notesQuery.isPending ? (
          <NotesSkeleton />
        ) : notes.length === 0 ? (
          <p className="text-xs italic text-muted-foreground">
            No notes yet. {canAdd ? "Add one above to start a log." : ""}
          </p>
        ) : (
          notes.map((note) => (
            <NoteEntry
              key={note.id}
              note={note}
              author={usersById.get(note.authorUserId)}
            />
          ))
        )}
      </div>
    </div>
  );
}

function NoteEntry({
  note,
  author,
}: {
  note: CrmNote;
  author: User | undefined;
}) {
  const authorName = author
    ? `${author.firstName} ${author.lastName}`.trim()
    : "Unknown user";
  const relative = formatRelativeTime(note.createdAt);
  const absolute = formatAbsoluteTime(note.createdAt);

  return (
    <article className="rounded-md border bg-muted/30 px-3 py-2">
      <header className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-medium">{authorName}</p>
        <time
          dateTime={note.createdAt}
          title={absolute}
          className="text-[11px] text-muted-foreground"
        >
          {relative}
        </time>
      </header>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm">
        {note.body}
      </p>
    </article>
  );
}

function NotesSkeleton() {
  return (
    <div className="space-y-2">
      <div className="h-12 animate-pulse rounded-md border bg-muted/30" />
      <div className="h-12 animate-pulse rounded-md border bg-muted/30" />
    </div>
  );
}
