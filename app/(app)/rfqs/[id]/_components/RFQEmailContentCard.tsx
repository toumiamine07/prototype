// app/(app)/rfqs/[id]/_components/RFQEmailContentCard.tsx
//
// Slice 8 / Phase 3 — Read-only email content surface for the RFQ
// detail page.
//
// Renders the parsed envelope (From / To / CC / Subject) above the
// body. Body is rendered in a <pre> with `whitespace-pre-wrap
// break-words font-sans` so line breaks survive without forcing a
// monospace look (raw inbound text reads better in sans).
//
// Attachments are METADATA ONLY per PRD §6.1 — no parsing, no
// download. The helper copy is honest about this so PM reviewers don't
// expect a file pane.

"use client";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatBytes } from "@/lib/format/bytes";
import type { RFQ, RFQAttachment } from "@/lib/api/types";

interface RFQEmailContentCardProps {
  rfq: RFQ;
}

export function RFQEmailContentCard({ rfq }: RFQEmailContentCardProps) {
  const senderDisplay = rfq.senderName?.trim() || rfq.senderEmail;
  const ccList = rfq.cc ?? [];
  const attachments = rfq.attachments ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Email</CardTitle>
        <CardDescription className="space-y-1 pt-1 text-xs">
          <div>
            <span className="font-medium text-foreground">From:</span>{" "}
            {senderDisplay} &lt;{rfq.senderEmail}&gt;
          </div>
          <div>
            <span className="font-medium text-foreground">To:</span>{" "}
            {rfq.to.length > 0 ? rfq.to.join(", ") : "—"}
          </div>
          {ccList.length > 0 ? (
            <div>
              <span className="font-medium text-foreground">CC:</span>{" "}
              {ccList.join(", ")}
            </div>
          ) : null}
          <div>
            <span className="font-medium text-foreground">Subject:</span>{" "}
            {rfq.subject}
          </div>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-foreground">
          {rfq.body}
        </pre>

        {attachments.length > 0 ? (
          <div className="space-y-2 border-t pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Attachments
            </h3>
            <ul className="space-y-1.5">
              {attachments.map((att, idx) => (
                <AttachmentRow key={`${att.fileName}-${idx}`} attachment={att} />
              ))}
            </ul>
            <p className="text-[11px] italic text-muted-foreground">
              Attachments are metadata-only — not stored in the prototype.
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function AttachmentRow({ attachment }: { attachment: RFQAttachment }) {
  return (
    <li className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-medium text-foreground">{attachment.fileName}</span>
      <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
        {attachment.mimeType}
      </Badge>
      <span className="text-xs text-muted-foreground">
        {formatBytes(attachment.sizeBytes)}
      </span>
    </li>
  );
}
