// app/(app)/bids/[id]/_components/UploadDocumentDialog.tsx
//
// Slice 9 / Phase 6 — M2 Upload document dialog.
//
// Doctrine surface (R11 — PM-review gate):
//   The prototype does NOT store file content. The dialog leads with a
//   prominent banner saying so, and the View dialog repeats the message.
//   The file picker only reads metadata (name / type / size) and discards
//   the underlying blob.
//
// Form:
//   1. Metadata-only honesty banner (always visible, top).
//   2. File picker — accepts any file type (PDF / Office / images / IFC
//      / ZIP per PRD §17.2). HTML <input type="file"> is sufficient;
//      we deliberately do NOT reuse ImageDropzone which is image-only.
//   3. Bucket Select — required (10 buckets per PRD §17.1).
//   4. "Replaces existing document" Select — optional. Sourced from the
//      bid's active documents. Empty → fresh upload. Set → atomic
//      supersede flow (handler emits document.uploaded + document.superseded).
//   5. Footer: Cancel + "Upload document" (disabled until file + bucket).
//
// No file-size cap is enforced (the blob is discarded). A defensive
// warning fires above 100 MB to discourage giant picks, but the upload
// itself is not blocked — Lite mode honesty.
//
// Dirty cancel via window.confirm.

"use client";

import { useState } from "react";
import { Info } from "lucide-react";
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
import { useSession } from "@/components/app/session/SessionProvider";
import { useDocuments, useUploadDocument } from "@/lib/hooks/useDocuments";
import type { Bid, BucketType } from "@/lib/api/types";
import {
  BUCKET_LABELS,
  BUCKET_ORDER,
  formatBytes,
  mimeTypeLabel,
} from "./documentBuckets";

const NONE_VALUE = "__none__";
const LARGE_FILE_WARNING_BYTES = 100 * 1024 * 1024; // 100 MB

interface UploadDocumentDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  bid: Bid;
}

export function UploadDocumentDialog({
  open,
  onOpenChange,
  bid,
}: UploadDocumentDialogProps) {
  const { currentUser } = useSession();
  const upload = useUploadDocument();

  // Existing active docs feed the optional "Replaces" Select.
  const existingDocsQuery = useDocuments({
    parentType: "bid",
    parentId: bid.id,
    includeArchived: false,
    includeSuperseded: false,
  });
  const existingActive = (existingDocsQuery.data ?? []).filter(
    (d) => d.status === "active",
  );

  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [bucket, setBucket] = useState<BucketType | "">("");
  const [supersedesId, setSupersedesId] = useState<string>(NONE_VALUE);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Reset state on open.
  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) {
    setLastOpen(true);
    setPickedFile(null);
    setBucket("");
    setSupersedesId(NONE_VALUE);
    setSubmitError(null);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  const dirty = !!pickedFile || bucket !== "" || supersedesId !== NONE_VALUE;
  const isSaving = upload.isPending;
  const canSave = !!pickedFile && bucket !== "" && !isSaving;

  function handleOpenChange(next: boolean) {
    if (!next && dirty && !isSaving) {
      const ok = window.confirm("Discard this upload?");
      if (!ok) return;
    }
    onOpenChange(next);
  }

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setPickedFile(file);
    setSubmitError(null);
    // Reset input so picking the same file again still fires onChange.
    e.target.value = "";
  }

  async function handleSave() {
    if (!pickedFile || bucket === "") return;
    const supersedesDocumentId =
      supersedesId !== NONE_VALUE ? supersedesId : undefined;
    try {
      await upload.mutateAsync({
        parentType: "bid",
        parentId: bid.id,
        bucket: bucket as BucketType,
        fileName: pickedFile.name,
        mimeType: pickedFile.type || "application/octet-stream",
        sizeBytes: pickedFile.size,
        supersedesDocumentId,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success(
        supersedesDocumentId ? "Document replaced." : "Document uploaded.",
      );
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not upload the document.",
      );
    }
  }

  const oversize =
    !!pickedFile && pickedFile.size > LARGE_FILE_WARNING_BYTES;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload document to {bid.title}</DialogTitle>
          <DialogDescription>
            Add a document to one of the {BUCKET_ORDER.length} document
            buckets on this bid.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* (1) METADATA-ONLY DOCTRINE BANNER — R11 PM-review gate. */}
          <div
            className="flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
            role="note"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <div className="space-y-1 text-xs">
              <p className="font-semibold">File content is not stored.</p>
              <p>
                This prototype captures filename, type, size, and
                uploader — but does NOT store actual file content.
                Production builds will store files in S3.
              </p>
            </div>
          </div>

          {/* (2) File picker. */}
          <div className="space-y-1.5">
            <Label htmlFor="upload-doc-file">
              File <span className="text-destructive">*</span>
            </Label>
            <div className="flex items-center gap-2">
              <input
                id="upload-doc-file"
                type="file"
                onChange={handlePick}
                className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-xs file:font-medium hover:file:bg-accent"
              />
            </div>
            {pickedFile ? (
              <div className="rounded-md border bg-muted/30 p-2 text-xs">
                <p className="font-medium text-foreground">
                  {pickedFile.name}
                </p>
                <p className="text-muted-foreground">
                  {mimeTypeLabel(pickedFile.type)} ·{" "}
                  {formatBytes(pickedFile.size)}
                </p>
                {oversize ? (
                  <p className="mt-1 text-amber-700 dark:text-amber-300">
                    Large file ({formatBytes(pickedFile.size)}). The
                    prototype only records metadata so this is fine, but
                    production will reject files above a configured cap.
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Pick any file — PDF, Word, image, IFC, ZIP, etc.
              </p>
            )}
          </div>

          {/* (3) Bucket Select — required. */}
          <div className="space-y-1.5">
            <Label htmlFor="upload-doc-bucket">
              Bucket <span className="text-destructive">*</span>
            </Label>
            <Select
              value={bucket}
              onValueChange={(v) => setBucket(v as BucketType)}
            >
              <SelectTrigger id="upload-doc-bucket">
                <SelectValue placeholder="Pick a bucket" />
              </SelectTrigger>
              <SelectContent>
                {BUCKET_ORDER.map((b) => (
                  <SelectItem key={b} value={b}>
                    {BUCKET_LABELS[b]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* (4) Optional supersede. */}
          <div className="space-y-1.5">
            <Label htmlFor="upload-doc-supersedes">
              Replaces existing document
            </Label>
            <Select
              value={supersedesId}
              onValueChange={(v) => setSupersedesId(v ?? NONE_VALUE)}
              disabled={existingActive.length === 0}
            >
              <SelectTrigger id="upload-doc-supersedes">
                <SelectValue placeholder="None — fresh upload" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_VALUE}>None — fresh upload</SelectItem>
                {existingActive.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.fileName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Optional — pick an existing document to mark it as
              superseded by this upload.
            </p>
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
          <Button type="button" onClick={handleSave} disabled={!canSave}>
            {isSaving
              ? "Uploading..."
              : supersedesId !== NONE_VALUE
                ? "Replace document"
                : "Upload document"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
