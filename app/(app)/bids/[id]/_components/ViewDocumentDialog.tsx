// app/(app)/bids/[id]/_components/ViewDocumentDialog.tsx
//
// Slice 9 / Phase 6 — Document view dialog.
//
// Renders the metadata for a single Document + a prominent banner
// reiterating that file content is not stored in the prototype (R11
// PM-review gate, second surface).
//
// When the parent bid is NDA-protected, opening this dialog fires the
// `document.nda_viewed` audit-only marker (PRD §17.4A). Non-NDA bids
// do NOT audit views (intentional — log noise mitigation).

"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Info, Lock } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/components/app/session/SessionProvider";
import { useRecordNDADocumentView } from "@/lib/hooks/useDocuments";
import { useUserById } from "@/lib/hooks/useUsers";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { Bid, Document } from "@/lib/api/types";
import {
  BUCKET_LABELS,
  formatBytes,
  mimeTypeLabel,
} from "./documentBuckets";

interface ViewDocumentDialogProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  bid: Bid;
  document: Document;
  supersedingDocument?: Document | null;
}

export function ViewDocumentDialog({
  open,
  onOpenChange,
  bid,
  document,
  supersedingDocument,
}: ViewDocumentDialogProps) {
  const { currentUser } = useSession();
  const uploaderQuery = useUserById(document.uploadedByUserId);
  const recordNDAView = useRecordNDADocumentView();

  // Fire the NDA-view audit once per open. The dialog can be re-opened
  // on the same document → each open is one audit event (intentional).
  const firedForOpen = useRef(false);
  useEffect(() => {
    if (open && bid.ndaProtected && !firedForOpen.current) {
      firedForOpen.current = true;
      recordNDAView.mutate({
        documentId: document.id,
        parentBidId: bid.id,
        actorUserId: currentUser?.id ?? null,
      });
    }
    if (!open) {
      firedForOpen.current = false;
    }
    // Intentionally omit recordNDAView (stable hook return).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, bid.ndaProtected, bid.id, document.id, currentUser?.id]);

  const uploader = uploaderQuery.data;
  const uploaderLabel = uploader
    ? `${uploader.firstName} ${uploader.lastName}`.trim() ||
      uploader.email
    : document.uploadedByUserId;

  const statusLabel =
    document.status === "active"
      ? "Active"
      : document.status === "archived"
        ? "Archived"
        : "Superseded";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="break-words">
            {document.fileName}
          </DialogTitle>
          <DialogDescription>
            Document metadata · {BUCKET_LABELS[document.bucket]}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          {/* NDA banner — only when bid is NDA-protected. */}
          {bid.ndaProtected ? (
            <div
              className="flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
              role="note"
            >
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <div className="space-y-1 text-xs">
                <p className="font-semibold">
                  NDA-protected document view — audit logged.
                </p>
                <p>
                  This view has been recorded in the audit log per the
                  bid&apos;s NDA-protected setting.
                </p>
              </div>
            </div>
          ) : null}

          <DetailRow label="Type">
            <Badge variant="outline" className="font-mono text-[10px]">
              {mimeTypeLabel(document.mimeType)}
            </Badge>
            <span className="ml-2 text-xs text-muted-foreground">
              {document.mimeType}
            </span>
          </DetailRow>
          <DetailRow label="Size">{formatBytes(document.sizeBytes)}</DetailRow>
          <DetailRow label="Bucket">
            {BUCKET_LABELS[document.bucket]}
          </DetailRow>
          <DetailRow label="Status">
            <span className="font-medium">{statusLabel}</span>
            {document.status === "archived" && document.archiveReason ? (
              <span className="ml-2 text-xs italic text-muted-foreground">
                · {document.archiveReason}
              </span>
            ) : null}
          </DetailRow>
          <DetailRow label="Uploaded">
            <span title={formatAbsoluteTime(document.uploadedAt)}>
              {formatRelativeTime(document.uploadedAt)}
            </span>{" "}
            by{" "}
            <span className="font-medium text-foreground">
              {uploaderLabel}
            </span>
          </DetailRow>

          {document.supersedesDocumentId ? (
            <DetailRow label="Replaces">
              <span className="font-mono text-xs text-muted-foreground">
                {document.supersedesDocumentId}
              </span>
            </DetailRow>
          ) : null}

          {supersedingDocument ? (
            <DetailRow label="Superseded by">
              <Link
                href="#"
                className="font-medium text-primary hover:underline"
                onClick={(e) => e.preventDefault()}
              >
                {supersedingDocument.fileName}
              </Link>
            </DetailRow>
          ) : null}

          {/* METADATA-ONLY DOCTRINE BANNER — R11 second surface. */}
          <div
            className="flex items-start gap-3 rounded-md border bg-muted/30 p-3"
            role="note"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <p className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">
                File content is not stored in the prototype.
              </span>{" "}
              In production, the actual file would render here. The
              prototype only captures metadata (filename, size, type,
              uploader, timestamp).
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[120px_1fr] gap-2 text-sm">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-foreground">{children}</span>
    </div>
  );
}
