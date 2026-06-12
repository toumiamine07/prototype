// app/(app)/staff/[id]/_components/StaffNotesLog.tsx
//
// Slice 3 / Phase 6 — Append-only Staff notes log. Rendered inside the
// Notes card on the staff detail page (`/staff/[id]`). Mounted in BOTH
// view mode and edit mode — the composer is always interactive and
// adding a note does NOT mark the detail-page form dirty (notes commit
// immediately via their own mutation).
//
// **Second instance of the notes-log pattern (R7).** Lifted from
// `app/(app)/settings/offices/_components/OfficeNotesLog.tsx` with
// minimal divergence:
//   - retargeted to `useStaffNotes` / `useAddStaffNote` (Phase 0 hooks)
//   - prop: `staffContactId` (was `officeId`)
//   - composer placeholder: "Add a note about this staff contact..."
//   - section helper copy already lives on the page's Notes Card chrome,
//     so this component intentionally does NOT re-render its own
//     section heading + description (avoids duplication with the
//     CardHeader on the detail page; the Office version was rendered
//     inside a Dialog body which had no card chrome, hence its own
//     section heading was needed there).
//   - NO `max-h-[40vh]` inner scroll on the list. Slice 2 needed that
//     because notes lived inside a modal Dialog with limited vertical
//     real estate; the staff detail page is a long-scroll page and the
//     notes log is allowed to grow with the page per plan Q3 deferral.
//
// Per CLAUDE.md / charter "no abstraction until three instances" rule,
// this is a deliberate copy + rename — do NOT refactor `OfficeNotesLog`
// + `StaffNotesLog` into a shared `<NotesLog<T>>` generic yet. When the
// third instance lands (likely Slice 4 user-account notes or Slice 12
// project notes), refactor at that point.
//
// Closes AC-17.

"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/components/app/session/SessionProvider";
import { useUsers } from "@/lib/hooks/useUsers";
import {
  useAddStaffNote,
  useStaffNotes,
} from "@/lib/hooks/useStaffNotes";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { StaffNote, User } from "@/lib/api/types";

interface StaffNotesLogProps {
  staffContactId: string;
}

export function StaffNotesLog({ staffContactId }: StaffNotesLogProps) {
  const { currentUser } = useSession();
  const notesQuery = useStaffNotes(staffContactId);
  const usersQuery = useUsers();
  const addNote = useAddStaffNote();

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
        staffContactId,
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
    <div className="space-y-4">
      {/* Composer */}
      <div className="space-y-1.5">
        <Label htmlFor="staff-note-body" className="sr-only">
          Add a note
        </Label>
        <Textarea
          id="staff-note-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
          placeholder="Add a note about this staff contact..."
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

      {/* List — no inner scroll cap; the page scrolls naturally
          (plan Q3 deferral — notes can grow unbounded on a detail page). */}
      <div className="space-y-2">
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
    </div>
  );
}

// ---------- NoteEntry ------------------------------------------------------

function NoteEntry({
  note,
  author,
}: {
  note: StaffNote;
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
