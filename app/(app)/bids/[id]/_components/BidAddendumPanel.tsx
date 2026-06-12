// app/(app)/bids/[id]/_components/BidAddendumPanel.tsx
//
// Slice 10 / Phase E — Bid-side Addendum panel.
//
// Lives in the bid detail page Group C "Activity" section (per Slice
// 9.5 §7 grouping). The section wrapper carries `id="addenda"` so the
// deep-link from /rfqs/addenda Confirm-Match flow
// (`/bids/[id]#addenda`) scrolls the user straight here.
//
// Data shape
//   - useAddendumFilesByBid(bidId) → all files matched to this bid
//     (cheap aggregate, already sorted version DESC per addendum).
//   - To render the per-addendum email header we also need the
//     addendum records themselves. SIMPLIFICATION: instead of adding
//     a dedicated useAddendaForBid hook, we fetch all matched addenda
//     org-wide via useAddenda({ status: 'matched' }) and filter by
//     matchedBidId === bidId. Fine for prototype scale (≤5 fixtures).
//
// Permission model (per Phase E spec)
//   No dedicated canEditBidAddenda predicate exists yet. Fall back to
//   "any signed-in user" — anyone in session can upload. Archived
//   bids hard-disable upload via tooltip (existing files still
//   visible — addenda are historical record).
//
// Empty state
//   No matched addenda → branded EmptyState pointing back to the
//   /rfqs/addenda review queue.
//
// Doctrine note: file content is never stored — the upload dialog
// captures filename + plan-room URL + notes only. Mirrors Slice 9
// Phase 6 BidDocumentsPanel "metadata-only" doctrine.

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, FileText, Mail, Plus } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { EmptyState } from "@/components/app/empty-state/EmptyState";
import {
  useAddenda,
  useAddendumFilesByBid,
} from "@/lib/hooks/useAddenda";
import { useStaff } from "@/lib/hooks/useStaff";
import { useUsers } from "@/lib/hooks/useUsers";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { Addendum, AddendumFile } from "@/lib/api/types";
import { UploadAddendumFileDialog } from "./UploadAddendumFileDialog";

interface BidAddendumPanelProps {
  bidId: string;
  isArchived: boolean;
}

export function BidAddendumPanel({
  bidId,
  isArchived,
}: BidAddendumPanelProps) {
  const filesQuery = useAddendumFilesByBid(bidId);
  const matchedQuery = useAddenda({ status: "matched" });
  const staffQuery = useStaff({ includeArchived: true });
  const usersQuery = useUsers();

  const [uploadOpenForAddendumId, setUploadOpenForAddendumId] = useState<
    string | null
  >(null);

  // Addenda matched to this bid, sorted by confirmedAt desc.
  const addendaForBid = useMemo<Addendum[]>(() => {
    return (matchedQuery.data ?? [])
      .filter((a) => a.matchedBidId === bidId)
      .sort((a, b) =>
        (b.confirmedAt ?? "").localeCompare(a.confirmedAt ?? ""),
      );
  }, [matchedQuery.data, bidId]);

  // Group files by addendumId (already sorted version DESC by the hook).
  const filesByAddendumId = useMemo(() => {
    const map = new Map<string, AddendumFile[]>();
    for (const f of filesQuery.data ?? []) {
      const arr = map.get(f.addendumId);
      if (arr) arr.push(f);
      else map.set(f.addendumId, [f]);
    }
    // Defensive sort — version DESC.
    for (const arr of map.values()) {
      arr.sort((a, b) => b.version - a.version);
    }
    return map;
  }, [filesQuery.data]);

  // Uploader-name lookup: linkedUserId → "First Last". Fallback to
  // the users directory by id, then the raw user id.
  const uploaderNameByUserId = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of staffQuery.data ?? []) {
      if (s.linkedUserId) {
        const label =
          `${s.firstName} ${s.lastName}`.trim() ||
          s.email ||
          s.linkedUserId;
        map.set(s.linkedUserId, label);
      }
    }
    for (const u of usersQuery.data ?? []) {
      if (!map.has(u.id)) {
        const label =
          `${u.firstName} ${u.lastName}`.trim() || u.email || u.id;
        map.set(u.id, label);
      }
    }
    return map;
  }, [staffQuery.data, usersQuery.data]);

  const activeUploadAddendumId = uploadOpenForAddendumId;

  return (
    <section
      id="addenda"
      aria-labelledby="addenda-heading"
      className="scroll-mt-20 space-y-3"
    >
      <h3
        id="addenda-heading"
        className="text-sm font-semibold text-foreground"
      >
        Addenda
      </h3>

      {addendaForBid.length === 0 ? (
        <EmptyState
          icon={<Mail className="h-8 w-8" aria-hidden />}
          title="No addenda matched to this bid"
          description="When an addendum is matched to this bid via the Addenda review queue, you'll see file versions here."
          action={
            <Link
              href="/rfqs/addenda"
              className="text-sm text-primary underline-offset-4 hover:underline"
            >
              Open the Addenda review queue
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {addendaForBid.map((addendum) => (
            <AddendumGroupCard
              key={addendum.id}
              addendum={addendum}
              files={filesByAddendumId.get(addendum.id) ?? []}
              uploaderNameByUserId={uploaderNameByUserId}
              isArchived={isArchived}
              onOpenUpload={() => setUploadOpenForAddendumId(addendum.id)}
            />
          ))}
        </div>
      )}

      {activeUploadAddendumId ? (
        <UploadAddendumFileDialog
          open={true}
          onOpenChange={(next) => {
            if (!next) setUploadOpenForAddendumId(null);
          }}
          addendumId={activeUploadAddendumId}
          bidId={bidId}
        />
      ) : null}
    </section>
  );
}

// ---------- Per-addendum card -------------------------------------------

interface AddendumGroupCardProps {
  addendum: Addendum;
  files: AddendumFile[];
  uploaderNameByUserId: Map<string, string>;
  isArchived: boolean;
  onOpenUpload: () => void;
}

function AddendumGroupCard({
  addendum,
  files,
  uploaderNameByUserId,
  isArchived,
  onOpenUpload,
}: AddendumGroupCardProps) {
  const { sourceEmail } = addendum;
  const currentVersion = files.length > 0 ? files[0]?.version ?? null : null;

  return (
    <Card>
      <CardHeader className="space-y-2 pb-3">
        <details className="group">
          <summary className="flex cursor-pointer list-none items-start gap-2 text-left">
            <span
              className="mt-1 inline-block shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
              aria-hidden
            >
              {"▸"}
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <CardTitle className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                {sourceEmail.subject}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                <span className="text-foreground">
                  {sourceEmail.fromName?.trim() || sourceEmail.fromEmail}
                </span>
                {sourceEmail.fromName ? (
                  <span className="ml-1">
                    &lt;{sourceEmail.fromEmail}&gt;
                  </span>
                ) : null}
                <span className="mx-1.5">·</span>
                <span title={formatAbsoluteTime(sourceEmail.receivedAt)}>
                  Received {formatRelativeTime(sourceEmail.receivedAt)}
                </span>
              </p>
            </div>
          </summary>
          <div className="mt-3 max-h-[40vh] overflow-y-auto rounded-md border border-border bg-muted/30 p-3">
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-foreground">
              {sourceEmail.body}
            </pre>
          </div>
        </details>
      </CardHeader>

      <CardContent className="space-y-3">
        {files.length === 0 ? (
          <p className="rounded-md border border-dashed bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            No files uploaded for this addendum yet.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {files.map((f) => (
              <AddendumFileRow
                key={f.id}
                file={f}
                isCurrent={f.version === currentVersion}
                uploaderName={
                  uploaderNameByUserId.get(f.uploadedByUserId) ??
                  f.uploadedByUserId
                }
              />
            ))}
          </ul>
        )}

        <div className="flex justify-end">
          <AddendumUploadTrigger
            isArchived={isArchived}
            onClick={onOpenUpload}
          />
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- File row -----------------------------------------------------

interface AddendumFileRowProps {
  file: AddendumFile;
  isCurrent: boolean;
  uploaderName: string;
}

function AddendumFileRow({
  file,
  isCurrent,
  uploaderName,
}: AddendumFileRowProps) {
  return (
    <li
      className={`flex flex-wrap items-start gap-3 rounded-md border p-3 ${
        isCurrent ? "bg-card" : "bg-muted/20 opacity-80"
      }`}
    >
      <FileText
        className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
        aria-hidden
      />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={isCurrent ? "default" : "secondary"}
            className="font-mono text-[10px]"
          >
            v{file.version}
          </Badge>
          {isCurrent ? (
            <Badge variant="outline" className="text-[10px]">
              current
            </Badge>
          ) : null}
          <span className="break-words text-sm font-medium text-foreground">
            {file.filename}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Uploaded {formatRelativeTime(file.uploadedAt)} by{" "}
          <span className="font-medium text-foreground">{uploaderName}</span>
        </p>
        {file.notes ? (
          <p className="text-xs italic text-muted-foreground">
            {file.notes}
          </p>
        ) : null}
      </div>

      {file.planRoomUrl ? (
        <div className="flex shrink-0 items-center">
          <a
            href={file.planRoomUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ size: "sm", variant: "outline" })}
          >
            <ExternalLink className="mr-1.5 h-3.5 w-3.5" aria-hidden />
            Plan room
          </a>
        </div>
      ) : null}
    </li>
  );
}

// ---------- Upload trigger (handles archived tooltip) -------------------

function AddendumUploadTrigger({
  isArchived,
  onClick,
}: {
  isArchived: boolean;
  onClick: () => void;
}) {
  if (!isArchived) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={onClick}>
        <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden />
        Upload addendum file
      </Button>
    );
  }
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              className="inline-flex"
              aria-label="Upload disabled — bid is archived"
            />
          }
        >
          <Button type="button" size="sm" variant="outline" disabled>
            <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden />
            Upload addendum file
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          Bid is archived. Restore to upload addendum files.
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
