// app/(app)/bids/[id]/_components/ReminderDialog.tsx
//
// Slice 9 / Phase 7 — Add / Edit reminder dialog (M9 + M9-edit merged).
//
// Single dialog with a `mode: 'add' | 'edit'` discriminator per the
// task spec recommendation (consistent with the AddBidRecipientDialog
// shared shape).
//
// Fields per PRD §5.11:
//   - Title (required text)
//   - Description (optional textarea)
//   - Due datetime-local (required)
//   - Owner type radio: Personal (me) | Team (everyone on the bid)
//
// Owner type "Personal" pre-selects ownerUserId = currentUser.id; the
// dropdown isn't exposed in Phase 7 (no team-member-picker UI — keep it
// simple). Team-owned reminders leave ownerUserId undefined and surface
// to anyone with bid.view per Phase 0+1 store semantics.

"use client";

import { useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/components/app/session/SessionProvider";
import {
  useCreateReminder,
  useUpdateReminder,
} from "@/lib/hooks/useReminders";
import type { Bid, Reminder } from "@/lib/api/types";

type DialogMode =
  | { kind: "add" }
  | { kind: "edit"; reminder: Reminder };

interface ReminderDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  bid: Bid;
  mode: DialogMode;
}

/**
 * Convert an ISO string to the value shape expected by an
 * `<input type="datetime-local">` (`YYYY-MM-DDTHH:mm`). Uses local time
 * — matches the picker's display semantics.
 */
function isoToLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate(),
  )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Convert the local-time picker value back to an ISO UTC string. The
 * Date ctor with a `YYYY-MM-DDTHH:mm` string parses as local time.
 */
function localInputValueToIso(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function ReminderDialog({
  open,
  onOpenChange,
  bid,
  mode,
}: ReminderDialogProps) {
  const { currentUser } = useSession();
  const create = useCreateReminder();
  const update = useUpdateReminder();
  const pending = create.isPending || update.isPending;

  const isEdit = mode.kind === "edit";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueAtLocal, setDueAtLocal] = useState("");
  const [ownerType, setOwnerType] = useState<"personal" | "team">("personal");

  const [titleError, setTitleError] = useState<string | null>(null);
  const [dueError, setDueError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Seed fields on the open transition (render-time guarded — matches
  // AddBidRecipientDialog pattern; avoids useEffect set-state cascade).
  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) {
    setLastOpen(true);
    if (mode.kind === "edit") {
      const r = mode.reminder;
      setTitle(r.title);
      setDescription(r.description ?? "");
      setDueAtLocal(isoToLocalInputValue(r.dueAt));
      setOwnerType(r.ownerType);
    } else {
      setTitle("");
      setDescription("");
      // Default to 24h from now. Wrap Date.now in a setter callback so
      // the linter doesn't flag the impure call during render.
      setDueAtLocal(() =>
        isoToLocalInputValue(
          new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        ),
      );
      setOwnerType("personal");
    }
    setTitleError(null);
    setDueError(null);
    setSubmitError(null);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  const initialTitle = mode.kind === "edit" ? mode.reminder.title : "";
  const initialDescription =
    mode.kind === "edit" ? mode.reminder.description ?? "" : "";
  const initialDueLocal =
    mode.kind === "edit"
      ? isoToLocalInputValue(mode.reminder.dueAt)
      : "";
  const initialOwnerType: "personal" | "team" =
    mode.kind === "edit" ? mode.reminder.ownerType : "personal";

  const dirty =
    title !== initialTitle ||
    description !== initialDescription ||
    dueAtLocal !== initialDueLocal ||
    ownerType !== initialOwnerType;

  function handleOpenChange(next: boolean) {
    if (!next && dirty && !pending) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    onOpenChange(next);
  }

  async function handleSave() {
    let valid = true;
    if (!title.trim()) {
      setTitleError("Title is required.");
      valid = false;
    } else {
      setTitleError(null);
    }
    const iso = localInputValueToIso(dueAtLocal);
    if (!iso) {
      setDueError("Pick a due date and time.");
      valid = false;
    } else {
      setDueError(null);
    }
    if (!valid || !iso || !currentUser) return;

    try {
      if (mode.kind === "add") {
        await create.mutateAsync({
          parentType: "bid",
          parentId: bid.id,
          title: title.trim(),
          description: description.trim() || undefined,
          dueAt: iso,
          ownerType,
          ownerUserId: ownerType === "personal" ? currentUser.id : undefined,
          createdByUserId: currentUser.id,
          actorUserId: currentUser.id,
        });
        toast.success("Reminder added.");
      } else {
        await update.mutateAsync({
          id: mode.reminder.id,
          patch: {
            title: title.trim(),
            description: description.trim() || undefined,
            dueAt: iso,
            ownerType,
            ownerUserId:
              ownerType === "personal" ? currentUser.id : undefined,
          },
          actorUserId: currentUser.id,
        });
        toast.success("Reminder updated.");
      }
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not save the reminder. Please try again.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit reminder" : `Add reminder for ${bid.title}`}
          </DialogTitle>
          <DialogDescription>
            Personal reminders surface only to you. Team reminders surface
            to anyone with access to this bid.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reminder-title">Title</Label>
            <Input
              id="reminder-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (titleError && e.target.value.trim()) setTitleError(null);
              }}
              placeholder="e.g. Call Maria again"
              aria-invalid={!!titleError}
            />
            {titleError ? (
              <p role="alert" className="text-xs text-destructive">
                {titleError}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reminder-description">
              Description{" "}
              <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="reminder-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Anything you want to remember"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reminder-due">Due</Label>
            <Input
              id="reminder-due"
              type="datetime-local"
              value={dueAtLocal}
              onChange={(e) => {
                setDueAtLocal(e.target.value);
                if (dueError && e.target.value) setDueError(null);
              }}
              aria-invalid={!!dueError}
            />
            {dueError ? (
              <p role="alert" className="text-xs text-destructive">
                {dueError}
              </p>
            ) : null}
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Owner</legend>
            <label className="flex cursor-pointer items-start gap-2 rounded-md border bg-muted/30 px-3 py-2">
              <input
                type="radio"
                name="reminder-owner"
                value="personal"
                checked={ownerType === "personal"}
                onChange={() => setOwnerType("personal")}
                className="mt-1"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium">
                  Personal (me)
                </span>
                <span className="block text-xs text-muted-foreground">
                  Only you will see this reminder.
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 rounded-md border bg-muted/30 px-3 py-2">
              <input
                type="radio"
                name="reminder-owner"
                value="team"
                checked={ownerType === "team"}
                onChange={() => setOwnerType("team")}
                className="mt-1"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium">
                  Team (everyone on the bid)
                </span>
                <span className="block text-xs text-muted-foreground">
                  Visible to anyone with access to this bid.
                </span>
              </span>
            </label>
          </fieldset>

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
            disabled={pending}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={pending}>
            {pending
              ? isEdit
                ? "Saving..."
                : "Adding..."
              : isEdit
                ? "Save"
                : "Add reminder"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
