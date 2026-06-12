// app/(app)/settings/contact-types/_components/ContactTypeFormDialog.tsx
//
// Slice 7 / Phase 8 — single-field dialog for Contact Type Add (M11) and
// Rename (M12). Mirrors `OfficeTypeFormDialog` shape 1:1 with
// contact-type substitutions.
//
// Mode behavior:
//   - mode === "add":    empty name, "Add type" CTA, toast "Contact type added."
//   - mode === "rename": name pre-filled + auto-selected, helper line about
//                        rename propagation, "Rename" CTA,
//                        toast "Contact type renamed."
//
// Validation (both modes):
//   - Required (non-empty after trim) — "Type name is required."
//   - Duplicate (case-insensitive) against ALL existing types (active +
//     archived) — "A type named '{name}' already exists." Rename skips
//     its own current name so saving an unchanged name is a no-op (the
//     handler is idempotent — still fires the marker for intent capture).
//
// Dirty-cancel: Cancel / ESC / backdrop click while input is dirty
// triggers `window.confirm("Discard changes?")` (Slice 2/3/5 parity).
//
// AC mapping:
//   - AC-5 (Add) — Add mode.
//   - AC-18 (Rename + propagation) — Rename mode. Hook invalidates
//     `contactKeys.all` so Maria / Jamie etc. re-render with the new
//     label.

"use client";

import { useEffect, useRef, useState } from "react";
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
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import {
  useAddContactType,
  useContactTypes,
  useRenameContactType,
} from "@/lib/hooks/useContactTypes";
import { useSession } from "@/components/app/session/SessionProvider";
import {
  DUPLICATE_CONTACT_TYPE_ERROR,
} from "@/lib/api/mock/handlers";
import type { ContactType } from "@/lib/api/types";

type Mode = "add" | "rename";

interface ContactTypeFormDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  mode: Mode;
  /** Required when mode === "rename". The type being renamed. */
  contactType?: ContactType;
}

export function ContactTypeFormDialog({
  open,
  onOpenChange,
  mode,
  contactType,
}: ContactTypeFormDialogProps) {
  const allTypesQuery = useContactTypes({ includeArchived: true });
  const addType = useAddContactType();
  const renameType = useRenameContactType();
  const { currentUser } = useSession();

  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const initial = mode === "rename" ? contactType?.name ?? "" : "";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(initial);
    setError(null);
    setSubmitError(null);
    setDirty(false);
    queueMicrotask(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      if (mode === "rename") el.select();
    });
  }, [open, mode, contactType]);

  function validate(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) return "Type name is required.";
    const all = allTypesQuery.data ?? [];
    const lower = trimmed.toLowerCase();
    const conflict = all.find((t) => {
      if (mode === "rename" && contactType && t.id === contactType.id) {
        return false;
      }
      return t.name.toLowerCase() === lower;
    });
    if (conflict) {
      return `A type named "${trimmed}" already exists.`;
    }
    return null;
  }

  async function handleSave() {
    const trimmed = name.trim();
    const v = validate(name);
    setError(v);
    if (v) return;

    try {
      if (mode === "add") {
        await addType.mutateAsync({
          name: trimmed,
          actorUserId: currentUser?.id ?? null,
        });
        toast.success("Contact type added.");
      } else if (contactType) {
        await renameType.mutateAsync({
          id: contactType.id,
          name: trimmed,
          actorUserId: currentUser?.id ?? null,
        });
        toast.success("Contact type renamed.");
      }
      setDirty(false);
      onOpenChange(false);
    } catch (err) {
      // Handler may surface a discriminated duplicate error if a race
      // slipped past the client-side check. Render parity copy.
      if (
        err instanceof Error &&
        err.message === DUPLICATE_CONTACT_TYPE_ERROR
      ) {
        setSubmitError(
          `A type named "${trimmed}" already exists.`,
        );
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : "Could not save the type. Please try again.",
        );
      }
    }
  }

  function setNameField(value: string) {
    setName(value);
    setDirty(true);
    if (error) setError(null);
  }

  function attemptClose(next: boolean) {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (dirty) {
      const ok = window.confirm("Discard changes?");
      if (!ok) return;
    }
    onOpenChange(false);
  }

  const isBusy = addType.isPending || renameType.isPending;
  const ctaLabel = mode === "add" ? "Add type" : "Rename";
  const title = mode === "add" ? "Add contact type" : "Rename contact type";
  const description =
    mode === "add"
      ? "Add a new vocabulary entry to your contact-type registry."
      : "Update the name shown for this contact type.";

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="contact-type-name">
              Type name
              <span className="text-destructive" aria-hidden>
                {" "}
                *
              </span>
            </Label>
            <Input
              id="contact-type-name"
              ref={inputRef}
              value={name}
              onChange={(e) => setNameField(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isBusy) {
                  e.preventDefault();
                  void handleSave();
                }
              }}
              placeholder="e.g. Architect Contact, Inspector Contact"
              aria-invalid={!!error}
              autoComplete="off"
              maxLength={120}
            />
            <FieldError message={error} />
            {mode === "rename" ? (
              <p className="text-xs text-muted-foreground">
                Renaming this type updates the label on every contact and
                CRM surface that displays it.
              </p>
            ) : null}
          </div>

          {submitError ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {submitError}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => attemptClose(false)}
            disabled={isBusy}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={isBusy}>
            {isBusy ? "Saving..." : ctaLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
