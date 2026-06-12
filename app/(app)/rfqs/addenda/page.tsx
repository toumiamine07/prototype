// app/(app)/rfqs/addenda/page.tsx
//
// Slice 10 / Phase D — Addendum Review Queue (S3).
//
// Lists inbound addendum emails for admin triage. Defaults to the
// Unmatched view — the work queue. Each row routes to
// /rfqs/addenda/[addendumId] for the email preview + match review.
//
// Inherits the /rfqs section chrome (RFQs heading + tab strip) from
// the parent layout. Detail routes /rfqs/addenda/[id] skip the chrome
// per the layout's shouldShowChrome rule.
//
// No page-action right slot — addenda arrive via fixtures in the
// prototype, no manual-entry CTA per plan.

"use client";

import { useAddenda } from "@/lib/hooks/useAddenda";
import { AddendumListView } from "./_components/AddendumListView";

export default function AddendaReviewQueuePage() {
  const addendaQuery = useAddenda();

  return (
    <div className="space-y-4">
      <AddendumListView
        addenda={addendaQuery.data ?? []}
        isLoading={addendaQuery.isPending}
      />
    </div>
  );
}
