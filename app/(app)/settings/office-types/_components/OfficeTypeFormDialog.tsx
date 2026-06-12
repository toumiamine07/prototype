// app/(app)/settings/office-types/_components/OfficeTypeFormDialog.tsx
//
// Slice 2 / Phase 6 — single-field dialog for Office Type Add (M4) and
// Rename (M5). Mirrors the shape of `OfficeFormDialog` but minimal —
// one input, one helper note (Rename mode), Save / Cancel.
//
// Mode behavior:
//   - mode === "add": empty name, "Add type" CTA, post-success toast
//     "Type added."
//   - mode === "rename": name pre-filled (auto-selected so a single
//     keystroke replaces it), short helper line ("Renaming this type
//     updates the label on every office that uses it."), "Rename" CTA,
//     post-success toast "Type renamed."
//
// Validation (both modes):
//   - Required (non-empty after trim) — "Type name is required."
//   - Duplicate (case-insensitive) against ALL existing types (active +
//     archived per PRD §5.4): "A type named '{name}' already exists."
//     Rename skips its own current name so saving an unchanged name
//     is a no-op (returns "Type renamed." quietly — handler is
//     idempotent; we don't waste a click on an inline error for that).
//
// Dirty-cancel:
//   - Cancel / ESC / backdrop click while the input is dirty triggers
//     a `window.confirm("Discard changes?")` — matches the Phase-3
//     OfficeFormDialog pattern. Lite-mode, no shadcn AlertDialog.
//
// AC mapping (this dialog underwrites):
//   - AC-5 (Add type) — Add mode.
//   - AC-6 (Rename + propagation) — Rename mode; the
//     `useRenameOfficeType` hook invalidates the offices list so S2
//     re-renders. Propagation itself is in the handler (Phase 0).
//   - AC-16 (Duplicate-name validation, case-insensitive, active + archived) — both modes.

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
  useAddOfficeType,
  useOfficeTypes,
  useRenameOfficeType,
} from "@/lib/hooks/useOfficeTypes";
import type { OfficeType } from "@/lib/api/types";

type Mode = "add" | "rename";

interface OfficeTypeFormDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  mode: Mode;
  /** Required when mode === "rename". The type being renamed. */
  officeType?: OfficeType;
}

export function OfficeTypeFormDialog({
  open,
  onOpenChange,
  mode,
  officeType,
}: OfficeTypeFormDialogProps) {
  // We need the full type list (active + archived) for dedupe per PRD §5.4.
  const allTypesQuery = useOfficeTypes({ includeArchived: true });
  const addType = useAddOfficeType();
  const renameType = useRenameOfficeType();

  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Hydrate on open / mode change. Reset when the dialog closes too so
  // a subsequent open doesn't briefly flash the previous mode's value.
  // The setState batch inside this effect is intentional — it's a
  // hydration boundary that runs on `open` transitioning to true. The
  // dialog is keyed by id at the page level so each open mounts a fresh
  // instance; cascading-render risk is bounded to the single hydration.
  useEffect(() => {
    if (!open) return;
    const initial = mode === "rename" ? officeType?.name ?? "" : "";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(initial);
    setError(null);
    setSubmitError(null);
    setDirty(false);
    // Auto-focus + auto-select so the rename flow lets users replace
    // the existing name with a single keystroke. Add mode also focuses
    // (empty input).
    queueMicrotask(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      if (mode === "rename") el.select();
    });
  }, [open, mode, officeType]);

  function validate(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) return "Type name is required.";
    const all = allTypesQuery.data ?? [];
    const lower = trimmed.toLowerCase();
    const conflict = all.find((t) => {
      // Skip the type being renamed so saving an unchanged name doesn't
      // collide with itself.
      if (mode === "rename" && officeType && t.id === officeType.id) {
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
        await addType.mutateAsync({ name: trimmed });
        toast.success("Type added.");
      } else if (officeType) {
        // Idempotent no-op if the name is unchanged — still gives the
        // user the success toast so the action feels acknowledged.
        await renameType.mutateAsync({ id: officeType.id, name: trimmed });
        toast.success("Type renamed.");
      }
      setDirty(false);
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not save the type. Please try again.",
      );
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
  const title = mode === "add" ? "Add office type" : "Rename office type";
  const description =
    mode === "add"
      ? "Add a new vocabulary entry to your office-type registry."
      : "Update the name shown for this office type.";

  return (
    <Dialog open={open} onOpenChange={attemptClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="office-type-name">
              Type name
              <span className="text-destructive" aria-hidden>
                {" "}
                *
              </span>
            </Label>
            <Input
              id="office-type-name"
              ref={inputRef}
              value={name}
              onChange={(e) => setNameField(e.target.value)}
              onKeyDown={(e) => {
                // Enter saves (single-field form — no risk of stealing
                // intent from a textarea here).
                if (e.key === "Enter" && !isBusy) {
                  e.preventDefault();
                  void handleSave();
                }
              }}
              placeholder="e.g. Project Office, Regional Hub"
              aria-invalid={!!error}
              autoComplete="off"
              maxLength={120}
            />
            <FieldError message={error} />
            {mode === "rename" ? (
              <p className="text-xs text-muted-foreground">
                Renaming this type updates the label on every office that
                uses it.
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
