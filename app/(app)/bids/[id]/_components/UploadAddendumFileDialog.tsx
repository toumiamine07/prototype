// app/(app)/bids/[id]/_components/UploadAddendumFileDialog.tsx
//
// Slice 10 / Phase E — Upload metadata for an addendum file.
//
// Doctrine surface (mirrors Slice 9 Phase 6 UploadDocumentDialog):
//   The prototype does NOT store file content. The dialog leads with
//   a prominent metadata-only banner using the `nda` semantic token
//   (red attention/compliance) — same visual treatment as the NDA
//   banner on the documents panel. Admins manually download the file
//   from the plan room (login/OTP required); this panel only tracks
//   who uploaded what, and when.
//
// Permission model:
//   Phase E spec calls for "any signed-in user" as the fallback edit
//   predicate (no dedicated canUploadAddendumFiles permission exists
//   yet). The parent BidAddendumPanel already gates the trigger button
//   on isArchived; this dialog only opens for signed-in users via the
//   parent flow.
//
// Form:
//   1. Metadata-only banner (always visible, top, nda-tinted).
//   2. Filename (required) — text input, max 120 chars, no slashes.
//   3. Plan room URL (optional) — must start with http(s):// if set.
//   4. Notes (optional, textarea 2-3 rows).
//   (No file-size field — spec recommends omitting; production will
//    capture it from a real file picker.)
//
// Submit:
//   useUploadAddendumFile derives bidId from addendum.matchedBidId and
//   auto-computes the next version in the handler — safe against
//   accidental double-increment.
//
// Dirty cancel via window.confirm.

"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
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
import { useUploadAddendumFile } from "@/lib/hooks/useAddenda";

const FILENAME_MAX = 120;

interface UploadAddendumFileDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  addendumId: string;
  bidId: string;
}

export function UploadAddendumFileDialog({
  open,
  onOpenChange,
  addendumId,
  bidId: _bidId, // handler derives via addendum.matchedBidId; kept for prop symmetry
}: UploadAddendumFileDialogProps) {
  const { currentUser } = useSession();
  const upload = useUploadAddendumFile();

  const [filename, setFilename] = useState("");
  const [planRoomUrl, setPlanRoomUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Reset state when the dialog opens (mirrors UploadDocumentDialog).
  useEffect(() => {
    if (open) {
      setFilename("");
      setPlanRoomUrl("");
      setNotes("");
      setSubmitError(null);
    }
  }, [open]);

  const trimmedFilename = filename.trim();
  const filenameInvalid =
    trimmedFilename.length > 0 &&
    (trimmedFilename.includes("/") ||
      trimmedFilename.includes("\\") ||
      trimmedFilename.length > FILENAME_MAX);

  const trimmedUrl = planRoomUrl.trim();
  const urlInvalid =
    trimmedUrl.length > 0 &&
    !/^https?:\/\//i.test(trimmedUrl);

  const dirty =
    filename.length > 0 || planRoomUrl.length > 0 || notes.length > 0;
  const isSaving = upload.isPending;
  const canSave =
    trimmedFilename.length > 0 &&
    !filenameInvalid &&
    !urlInvalid &&
    !!currentUser &&
    !isSaving;

  function handleOpenChange(next: boolean) {
    if (!next && dirty && !isSaving) {
      const ok = window.confirm("Discard upload?");
      if (!ok) return;
    }
    onOpenChange(next);
  }

  async function handleSave() {
    if (!canSave || !currentUser) return;
    try {
      const file = await upload.mutateAsync({
        addendumId,
        filename: trimmedFilename,
        planRoomUrl: trimmedUrl || undefined,
        notes: notes.trim() || undefined,
        uploadedByUserId: currentUser.id,
      });
      toast.success(`Addendum file v${file.version} uploaded.`);
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not upload the addendum file.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload addendum file</DialogTitle>
          <DialogDescription>
            Record a new version of this addendum&apos;s document. Each
            upload increments the version chain.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* (1) METADATA-ONLY BANNER — nda semantic token (red attention). */}
          <div
            className="flex items-start gap-3 rounded-md border border-nda/30 bg-nda/10 px-3 py-2.5 text-sm text-foreground"
            role="note"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-nda"
              aria-hidden
            />
            <div className="space-y-1 text-xs">
              <p>
                <span className="font-semibold text-nda">
                  File content is not stored.
                </span>{" "}
                Download the file manually from plan room (login or OTP
                required). This panel tracks who uploaded what, and
                when — not the file itself.
              </p>
            </div>
          </div>

          {/* (2) Filename — required. */}
          <div className="space-y-1.5">
            <Label htmlFor="upload-addendum-filename">
              Filename <span className="text-destructive">*</span>
            </Label>
            <Input
              id="upload-addendum-filename"
              type="text"
              value={filename}
              maxLength={FILENAME_MAX + 20}
              placeholder="e.g. Addendum-3_Apex-Phoenix_revB.pdf"
              onChange={(e) => {
                setFilename(e.target.value);
                setSubmitError(null);
              }}
              aria-invalid={filenameInvalid}
            />
            {filenameInvalid ? (
              <p className="text-xs text-destructive">
                Filename cannot contain slashes and must be{" "}
                {FILENAME_MAX} characters or fewer.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Use the original filename from the plan room when
                possible.
              </p>
            )}
          </div>

          {/* (3) Plan room URL — optional. */}
          <div className="space-y-1.5">
            <Label htmlFor="upload-addendum-url">
              Plan room URL
            </Label>
            <Input
              id="upload-addendum-url"
              type="url"
              value={planRoomUrl}
              placeholder="https://planroom.example.com/projects/123/addenda/3"
              onChange={(e) => {
                setPlanRoomUrl(e.target.value);
                setSubmitError(null);
              }}
              aria-invalid={urlInvalid}
            />
            {urlInvalid ? (
              <p className="text-xs text-destructive">
                URL must start with http:// or https://.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Optional. Direct link back to the file in the plan
                room.
              </p>
            )}
          </div>

          {/* (4) Notes — optional. */}
          <div className="space-y-1.5">
            <Label htmlFor="upload-addendum-notes">Notes</Label>
            <Textarea
              id="upload-addendum-notes"
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setSubmitError(null);
              }}
              rows={3}
              placeholder="What's in this version? Any review notes?"
            />
            <p className="text-xs text-muted-foreground">
              Optional. Use this to flag what changed between versions.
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
            {isSaving ? "Uploading..." : "Upload file"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
