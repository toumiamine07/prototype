// app/(app)/crm/companies/[id]/_components/CompanyNotesLog.tsx
//
// Slice 7 / Phase 6 + Phase 7 — Company notes log.
//
// Phase 6 shipped the read-only display. Phase 7 adds the append-only
// composer at the top — mirrors the Phase 4 ContactNotesLog composer
// shape (textarea + "Add note" button + Cmd/Ctrl+Enter shortcut).
//
// Uses polymorphic `useCrmNotes({ entityType: 'company', entityId })`
// and `useAddCrmNote`. The shared `addCrmNote` handler routes the audit
// kind on `entityType === 'company'` to `company.note_added` (kind was
// pre-wired in Phase 4).
//
// Composer is always interactive — not gated on the page's view/edit
// mode (Slice 3 / Phase 4 parity — notes are independent of the detail
// form's dirty state).

"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/components/app/session/SessionProvider";
import { useUsers } from "@/lib/hooks/useUsers";
import { useAddCrmNote, useCrmNotes } from "@/lib/hooks/useCrmNotes";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { CrmNote, User } from "@/lib/api/types";

interface CompanyNotesLogProps {
  companyId: string;
}

export function CompanyNotesLog({ companyId }: CompanyNotesLogProps) {
  const { currentUser } = useSession();
  const notesQuery = useCrmNotes({
    entityType: "company",
    entityId: companyId,
  });
  const usersQuery = useUsers();
  const addNote = useAddCrmNote();

  const [body, setBody] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of usersQuery.data ?? []) map.set(u.id, u);
    return map;
  }, [usersQuery.data]);

  const trimmed = body.trim();
  const canSubmit =
    trimmed.length > 0 && !addNote.isPending && !!currentUser;

  async function handleSubmit() {
    if (!canSubmit || !currentUser) return;
    try {
      await addNote.mutateAsync({
        entityType: "company",
        entityId: companyId,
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
      {/* Composer */}
      <div className="space-y-1.5">
        <Label htmlFor="company-note-body" className="sr-only">
          Add a note
        </Label>
        <Textarea
          id="company-note-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
          placeholder="Add a note about this company..."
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
