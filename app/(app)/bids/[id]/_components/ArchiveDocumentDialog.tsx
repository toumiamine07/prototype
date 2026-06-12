// app/(app)/bids/[id]/_components/ArchiveDocumentDialog.tsx
//
// Slice 9 / Phase 6 — M7 Archive document dialog.
//
// Small confirm dialog with an optional reason textarea. Archived
// documents are excluded from default panel views but preserved in
// history; the Show archived toggle on the panel surfaces them.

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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/components/app/session/SessionProvider";
import { useArchiveDocument } from "@/lib/hooks/useDocuments";
import type { Document } from "@/lib/api/types";
import { BUCKET_LABELS } from "./documentBuckets";

interface ArchiveDocumentDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  document: Document;
}

export function ArchiveDocumentDialog({
  open,
  onOpenChange,
  document,
}: ArchiveDocumentDialogProps) {
  const { currentUser } = useSession();
  const archive = useArchiveDocument();

  const [reason, setReason] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Reset state on open.
  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) {
    setLastOpen(true);
    setReason("");
    setSubmitError(null);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  const isSaving = archive.isPending;
  const dirty = reason.trim().length > 0;

  function handleOpenChange(next: boolean) {
    if (!next && dirty && !isSaving) {
      const ok = window.confirm("Discard archive reason?");
      if (!ok) return;
    }
    onOpenChange(next);
  }

  async function handleConfirm() {
    try {
      await archive.mutateAsync({
        id: document.id,
        reason: reason.trim() || undefined,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Document archived.");
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not archive the document.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Archive document?</DialogTitle>
          <DialogDescription>
            Archived documents are excluded from default views but
            preserved for history.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          <div className="rounded-md border bg-muted/20 p-3">
            <p className="font-medium break-words">{document.fileName}</p>
            <p className="text-xs text-muted-foreground">
              {BUCKET_LABELS[document.bucket]}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="archive-doc-reason">Reason (optional)</Label>
            <Textarea
              id="archive-doc-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Wrong version uploaded"
              rows={3}
            />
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
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={isSaving}
          >
            {isSaving ? "Archiving..." : "Archive document"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
