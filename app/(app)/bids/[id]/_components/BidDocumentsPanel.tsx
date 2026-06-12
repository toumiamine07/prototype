// app/(app)/bids/[id]/_components/BidDocumentsPanel.tsx
//
// Slice 9 / Phase 6 — Documents panel (P4).
//
// Surfaces all documents on a bid, grouped by bucket. Wires upload
// (M2), archive (M7), restore (M8), view, supersede, and NDA gating
// per PRD §5.7 + §17.
//
// NDA gating
//   - bid.ndaProtected === false → render normally; no NDA banner; no
//     audit on view.
//   - bid.ndaProtected === true AND viewer has documents.view_nda_protected
//     → render normally + amber banner "NDA Protected — view activity
//     audit-logged". View dialog opens fire the document.nda_viewed
//     audit per PRD §17.4A.
//   - bid.ndaProtected === true AND viewer LACKS the permission →
//     render lock card only; no buckets / no upload / no view. Document
//     count is still surfaced so admins know there ARE docs hidden.
//
// Permission gating
//   - canViewBidDocuments — broad gate (panel renders informational
//     denial if missing).
//   - canUploadDocuments — Upload button disabled with tooltip when missing.
//   - canArchiveDocuments — per-row Archive/Restore disabled with
//     tooltip when missing.
//   - canViewNDADocuments — drives the NDA gating fork above.
//
// Show archived toggle
//   - OFF by default. ON includes archived + superseded docs, rendered
//     with muted styling and a status badge.

"use client";

import { useMemo, useState } from "react";
import { FileText, Lock, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useSession } from "@/components/app/session/SessionProvider";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import {
  canArchiveDocuments,
  canUploadDocuments,
  canViewBidDocuments,
  canViewNDADocuments,
} from "@/lib/roles";
import {
  useDocuments,
  useRestoreDocument,
} from "@/lib/hooks/useDocuments";
import { useStaff } from "@/lib/hooks/useStaff";
import { formatRelativeTime } from "@/lib/format/relativeTime";
import type { Bid, Document } from "@/lib/api/types";
import {
  BUCKET_LABELS,
  BUCKET_ORDER,
  formatBytes,
  mimeTypeLabel,
} from "./documentBuckets";
import { UploadDocumentDialog } from "./UploadDocumentDialog";
import { ViewDocumentDialog } from "./ViewDocumentDialog";
import { ArchiveDocumentDialog } from "./ArchiveDocumentDialog";

interface BidDocumentsPanelProps {
  bid: Bid;
}

export function BidDocumentsPanel({ bid }: BidDocumentsPanelProps) {
  const { permissions } = useEffectivePermissions();
  const canView = !!permissions && canViewBidDocuments(permissions);
  const canUpload = !!permissions && canUploadDocuments(permissions);
  const canArchive = !!permissions && canArchiveDocuments(permissions);
  const canViewNDA = !!permissions && canViewNDADocuments(permissions);

  const ndaBlocked = bid.ndaProtected && !canViewNDA;

  const [showArchived, setShowArchived] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewDocId, setViewDocId] = useState<string | null>(null);
  const [archiveDocId, setArchiveDocId] = useState<string | null>(null);

  // Query: always include archived + superseded when the toggle is on.
  // When NDA-blocked we still query so we can show the "N documents
  // hidden" hint, but we never render the rows.
  const docsQuery = useDocuments({
    parentType: "bid",
    parentId: bid.id,
    includeArchived: showArchived,
    includeSuperseded: showArchived,
  });
  const allDocs = useMemo(() => docsQuery.data ?? [], [docsQuery.data]);

  // Lookup map: doc id → doc (for "Superseded by X" link resolution).
  const docById = useMemo(() => {
    const map = new Map<string, Document>();
    for (const d of allDocs) map.set(d.id, d);
    return map;
  }, [allDocs]);

  // For "Superseded by" link we need the new doc that points back. We
  // can find it by scanning for any active doc with supersedesDocumentId
  // matching this one.
  const supersedingByOldId = useMemo(() => {
    const map = new Map<string, Document>();
    for (const d of allDocs) {
      if (d.supersedesDocumentId) {
        map.set(d.supersedesDocumentId, d);
      }
    }
    return map;
  }, [allDocs]);

  // Staff lookup (for uploader names in the row).
  const staffQuery = useStaff({ includeArchived: true });
  const uploaderNameByUserId = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of staffQuery.data ?? []) {
      if (s.linkedUserId) {
        map.set(
          s.linkedUserId,
          `${s.firstName} ${s.lastName}`.trim() || s.email || s.linkedUserId,
        );
      }
    }
    return map;
  }, [staffQuery.data]);

  // Group docs by bucket in canonical order.
  const docsByBucket = useMemo(() => {
    const map = new Map<string, Document[]>();
    for (const b of BUCKET_ORDER) map.set(b, []);
    for (const d of allDocs) {
      const arr = map.get(d.bucket);
      if (arr) arr.push(d);
    }
    return map;
  }, [allDocs]);

  // ---------------------- early returns ---------------------------------

  if (!canView) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Documents</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">
            You don&apos;t have permission to view documents on this bid.
            Required:{" "}
            <span className="font-mono">documents.view</span>.
          </p>
        </CardContent>
      </Card>
    );
  }

  // ---------------------- NDA gating fork --------------------------------

  if (ndaBlocked) {
    return (
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Documents</CardTitle>
            <Badge
              variant="outline"
              className="border-nda/30 bg-nda/10 text-nda"
            >
              <Lock className="mr-1 h-3 w-3" aria-hidden />
              NDA Protected
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 rounded-md border border-nda/30 bg-nda/5 p-4 text-foreground">
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-nda" aria-hidden />
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-nda">
                  You don&apos;t have permission to view NDA-protected
                  documents.
                </p>
                <p>This bid is marked NDA Protected.</p>
                <p className="text-muted-foreground">
                  {allDocs.length} document{allDocs.length === 1 ? "" : "s"}{" "}
                  on this bid (hidden).
                </p>
                <p className="pt-1 text-muted-foreground">
                  Required permission:{" "}
                  <span className="font-mono">
                    documents.view_nda_protected
                  </span>
                  .
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // ---------------------- normal panel ----------------------------------

  // Only render bucket sections that have docs (avoid 10 empty headers).
  const bucketsToRender = BUCKET_ORDER.filter(
    (b) => (docsByBucket.get(b) ?? []).length > 0,
  );

  const visibleDoc = viewDocId ? docById.get(viewDocId) ?? null : null;
  const visibleArchiveDoc = archiveDocId
    ? docById.get(archiveDocId) ?? null
    : null;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">Documents</CardTitle>
            <CardDescription>
              {allDocs.length === 0
                ? "No documents uploaded yet."
                : `${allDocs.length} document${allDocs.length === 1 ? "" : "s"} on this bid.`}
            </CardDescription>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Switch
                id="show-archived-docs"
                checked={showArchived}
                onCheckedChange={setShowArchived}
              />
              <Label
                htmlFor="show-archived-docs"
                className="text-xs text-muted-foreground"
              >
                Show archived
              </Label>
            </div>
            <UploadButton
              canUpload={canUpload}
              onClick={() => setUploadOpen(true)}
            />
          </div>
        </div>
        {bid.ndaProtected ? (
          <div
            className="mt-3 flex items-start gap-2 rounded-md border border-nda/30 bg-nda/5 p-2 text-xs text-foreground"
            role="note"
          >
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-nda" aria-hidden />
            <p>
              <span className="font-semibold text-nda">NDA Protected</span> —
              document views on this bid are audit-logged.
            </p>
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-5">
        {allDocs.length === 0 ? (
          <p className="rounded-md border border-dashed bg-muted/20 p-6 text-center text-xs text-muted-foreground">
            No documents uploaded yet. Use{" "}
            <span className="font-medium text-foreground">
              Upload document
            </span>{" "}
            to add one.
          </p>
        ) : bucketsToRender.length === 0 ? (
          <p className="rounded-md border border-dashed bg-muted/20 p-6 text-center text-xs text-muted-foreground">
            No active documents. Toggle{" "}
            <span className="font-medium text-foreground">Show archived</span>{" "}
            to see archived or superseded documents.
          </p>
        ) : (
          bucketsToRender.map((bucket) => {
            const docs = docsByBucket.get(bucket) ?? [];
            return (
              <section key={bucket} className="space-y-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold">
                    {BUCKET_LABELS[bucket]}
                  </h3>
                  <Badge variant="secondary" className="text-[10px]">
                    {docs.length}
                  </Badge>
                </div>
                <ul className="space-y-1.5">
                  {docs.map((d) => (
                    <DocumentRow
                      key={d.id}
                      doc={d}
                      uploaderName={
                        uploaderNameByUserId.get(d.uploadedByUserId) ??
                        d.uploadedByUserId
                      }
                      supersedingDoc={supersedingByOldId.get(d.id) ?? null}
                      canArchive={canArchive}
                      onView={() => setViewDocId(d.id)}
                      onArchive={() => setArchiveDocId(d.id)}
                    />
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </CardContent>

      <UploadDocumentDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        bid={bid}
      />

      {visibleDoc ? (
        <ViewDocumentDialog
          open={true}
          onOpenChange={(next) => {
            if (!next) setViewDocId(null);
          }}
          bid={bid}
          document={visibleDoc}
          supersedingDocument={supersedingByOldId.get(visibleDoc.id) ?? null}
        />
      ) : null}

      {visibleArchiveDoc ? (
        <ArchiveDocumentDialog
          open={true}
          onOpenChange={(next) => {
            if (!next) setArchiveDocId(null);
          }}
          document={visibleArchiveDoc}
        />
      ) : null}
    </Card>
  );
}

// ---------- Upload button (with permission tooltip) ----------------------

function UploadButton({
  canUpload,
  onClick,
}: {
  canUpload: boolean;
  onClick: () => void;
}) {
  if (canUpload) {
    return (
      <Button size="sm" onClick={onClick}>
        <Upload className="mr-1.5 h-3.5 w-3.5" />
        Upload document
      </Button>
    );
  }
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="inline-flex" aria-label="Upload disabled" />
          }
        >
          <Button size="sm" disabled>
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            Upload document
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          Requires the documents.upload permission.
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ---------- Document row -------------------------------------------------

interface DocumentRowProps {
  doc: Document;
  uploaderName: string;
  supersedingDoc: Document | null;
  canArchive: boolean;
  onView: () => void;
  onArchive: () => void;
}

function DocumentRow({
  doc,
  uploaderName,
  supersedingDoc,
  canArchive,
  onView,
  onArchive,
}: DocumentRowProps) {
  const restore = useRestoreDocument();
  const { currentUser } = useSession();
  const isArchived = doc.status === "archived";
  const isSuperseded = doc.status === "superseded";
  const muted = isArchived || isSuperseded;

  async function handleRestore() {
    const ok = window.confirm("Restore this document to active?");
    if (!ok) return;
    try {
      await restore.mutateAsync({
        id: doc.id,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Document restored.");
    } catch {
      toast.error("Could not restore the document.");
    }
  }

  return (
    <li
      className={`flex flex-wrap items-start gap-3 rounded-md border p-3 ${
        muted ? "bg-muted/20 opacity-80" : "bg-card"
      }`}
    >
      <FileText
        className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
        aria-hidden
      />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onView}
            className="break-words text-left text-sm font-medium text-foreground hover:underline"
          >
            {doc.fileName}
          </button>
          <Badge variant="outline" className="font-mono text-[10px]">
            {mimeTypeLabel(doc.mimeType)}
          </Badge>
          {isArchived ? (
            <Badge variant="secondary" className="text-[10px]">
              Archived
            </Badge>
          ) : null}
          {isSuperseded ? (
            <Badge variant="secondary" className="text-[10px]">
              Superseded
            </Badge>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">
          {formatBytes(doc.sizeBytes)} · Uploaded{" "}
          {formatRelativeTime(doc.uploadedAt)} by{" "}
          <span className="font-medium text-foreground">{uploaderName}</span>
        </p>
        {isArchived && doc.archiveReason ? (
          <p className="text-xs italic text-muted-foreground">
            Reason: {doc.archiveReason}
          </p>
        ) : null}
        {isSuperseded && supersedingDoc ? (
          <p className="text-xs text-muted-foreground">
            Superseded by{" "}
            <span className="font-medium text-foreground">
              {supersedingDoc.fileName}
            </span>
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Button type="button" size="sm" variant="outline" onClick={onView}>
          View
        </Button>
        {isArchived ? (
          <RestoreButton
            canArchive={canArchive}
            onClick={handleRestore}
            disabled={restore.isPending}
          />
        ) : isSuperseded ? null : (
          <ArchiveButton canArchive={canArchive} onClick={onArchive} />
        )}
      </div>
    </li>
  );
}

function ArchiveButton({
  canArchive,
  onClick,
}: {
  canArchive: boolean;
  onClick: () => void;
}) {
  if (canArchive) {
    return (
      <Button type="button" size="sm" variant="ghost" onClick={onClick}>
        Archive
      </Button>
    );
  }
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="inline-flex" aria-label="Archive disabled" />
          }
        >
          <Button type="button" size="sm" variant="ghost" disabled>
            Archive
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          Requires the documents.archive permission.
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function RestoreButton({
  canArchive,
  onClick,
  disabled,
}: {
  canArchive: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  if (canArchive) {
    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={onClick}
        disabled={disabled}
      >
        Restore
      </Button>
    );
  }
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="inline-flex" aria-label="Restore disabled" />
          }
        >
          <Button type="button" size="sm" variant="ghost" disabled>
            Restore
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          Requires the documents.archive permission.
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
