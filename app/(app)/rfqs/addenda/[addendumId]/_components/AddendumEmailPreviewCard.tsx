// app/(app)/rfqs/addenda/[addendumId]/_components/AddendumEmailPreviewCard.tsx
//
// Slice 10 / Phase D — Email preview (left column of addendum detail).
//
// Renders the seeded sourceEmail in a card. Status chip lives in the
// header-right corner. Body uses whitespace-pre-wrap so email line
// breaks survive without monospace styling.

"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/app/status/StatusBadge";
import { formatAbsoluteTime } from "@/lib/format/relativeTime";
import type { Addendum } from "@/lib/api/types";

interface AddendumEmailPreviewCardProps {
  addendum: Addendum;
}

export function AddendumEmailPreviewCard({
  addendum,
}: AddendumEmailPreviewCardProps) {
  const { sourceEmail } = addendum;

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="line-clamp-2 text-base font-semibold leading-snug">
            {sourceEmail.subject}
          </CardTitle>
          <StatusBadge status={addendum.status} kind="addendum" />
        </div>
        <div className="space-y-0.5 text-xs text-muted-foreground">
          <div>
            <span className="text-foreground">
              {sourceEmail.fromName?.trim() || sourceEmail.fromEmail}
            </span>
            {sourceEmail.fromName ? (
              <span className="ml-1 text-muted-foreground">
                &lt;{sourceEmail.fromEmail}&gt;
              </span>
            ) : null}
          </div>
          <div>Received {formatAbsoluteTime(sourceEmail.receivedAt)}</div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="max-h-[60vh] overflow-y-auto rounded-md border border-border bg-muted/30 p-4">
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground">
            {sourceEmail.body}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}
