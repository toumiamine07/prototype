// app/(app)/settings/offices/_components/OfficeNotesLog.tsx
//
// Slice 2 / Phase 4 — Append-only Office notes log. Rendered inside the
// OfficeFormDialog's Edit mode only (Add mode does NOT render this
// component — notes need an existing officeId).
//
// Behavior (per PRD §5.2 + plan §Phase 4):
//   - Composer at the top: multiline textarea + "Add note" button.
//     Disabled until the trimmed body is non-empty. Cmd/Ctrl+Enter
//     also submits.
//   - On success: clears the input and fires a small "Note added." toast
//     (Sonner mounted globally since Phase 3 — reused here).
//   - Notes list below the composer, newest-first (the store already
//     returns them in that order — see officeNoteStore.listByOfficeId).
//   - Each entry: author name (resolved via useUsers), relative timestamp
//     with absolute time tooltip on hover, body text with preserved
//     line breaks.
//   - Past entries have NO edit/delete affordance — append-only doctrine
//     (PRD §1 + locked decision #4).
//   - Empty state: "No notes yet. Add one above to start a log."
//   - Loading state: small muted skeleton row while the per-office
//     notes query is fetching.
//   - List wrapped in a max-height scroll container so the surrounding
//     dialog doesn't push out of the viewport when many notes accumulate.
//
// Closes AC-13.
//
// Decisions documented:
//   - Composer above the list (matches "input first, history below"
//     conventions in chat/note apps; reviewer immediately sees the action).
//   - Toast on add (small enhancement — Sonner is already mounted from
//     Phase 3 and gives consistent feedback with Save/Archive/Restore).
//   - Cmd+Enter / Ctrl+Enter submits (keyboard friendliness; documented).
//   - No "You" suffix for the current user's own notes — too much
//     special-casing for Slice 2 (deferred; plain author name only).
//   - Author falls back to "Unknown user" if useUsers can't resolve the
//     id (shouldn't happen in practice — users are seeded).
//   - Notes section in dialog is NOT part of the form's dirty state —
//     adding a note commits immediately (separate from Save).

"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/components/app/session/SessionProvider";
import { useUsers } from "@/lib/hooks/useUsers";
import {
  useAddOfficeNote,
  useOfficeNotes,
} from "@/lib/hooks/useOfficeNotes";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { OfficeNote, User } from "@/lib/api/types";

interface OfficeNotesLogProps {
  officeId: string;
}

export function OfficeNotesLog({ officeId }: OfficeNotesLogProps) {
  const { currentUser } = useSession();
  const notesQuery = useOfficeNotes(officeId);
  const usersQuery = useUsers();
  const addNote = useAddOfficeNote();

  const [body, setBody] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Build a quick id->user map so each entry can resolve its author
  // without an O(n) scan per row.
  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of usersQuery.data ?? []) map.set(u.id, u);
    return map;
  }, [usersQuery.data]);

  const trimmed = body.trim();
  const canSubmit = trimmed.length > 0 && !addNote.isPending && !!currentUser;

  async function handleSubmit() {
    if (!canSubmit || !currentUser) return;
    try {
      await addNote.mutateAsync({
        officeId,
        authorUserId: currentUser.id,
        body: trimmed,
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
    // Cmd+Enter (mac) or Ctrl+Enter (others) submits — common chat-style
    // keyboard shortcut. Plain Enter inserts a newline so users can
    // compose multi-line notes naturally.
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void handleSubmit();
    }
  }

  const notes = notesQuery.data ?? [];

  return (
    <section className="space-y-3 border-t pt-4">
      <div className="space-y-0.5">
        <h3 className="text-sm font-semibold">Notes</h3>
        <p className="text-xs text-muted-foreground">
          A running log for this office. Past notes cannot be edited.
        </p>
      </div>

      {/* Composer */}
      <div className="space-y-1.5">
        <Label htmlFor="office-note-body" className="sr-only">
          Add a note
        </Label>
        <Textarea
          id="office-note-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
          placeholder="Add a note about this office..."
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

      {/* List */}
      <div className="max-h-[40vh] space-y-2 overflow-y-auto pr-1">
        {notesQuery.isPending ? (
          <NotesSkeleton />
        ) : notes.length === 0 ? (
          <p className="text-xs italic text-muted-foreground">
            No notes yet. Add one above to start a log.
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
    </section>
  );
}

// ---------- NoteEntry ------------------------------------------------------

function NoteEntry({
  note,
  author,
}: {
  note: OfficeNote;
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
      {/* whitespace-pre-wrap preserves user-entered line breaks while
          still allowing soft wrapping of long words. */}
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
