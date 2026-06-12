// app/(app)/rfqs/addenda/[addendumId]/page.tsx
//
// Slice 10 / Phase D — Addendum detail / review page.
//
// Two-column layout (stacks on narrow):
//   Left  → email preview (subject, sender, body)
//   Right → match review card, variant-switched on addendum.status:
//             unmatched → suggested matches + manual picker + dismiss
//             matched   → matched-bid summary + re-match affordance
//             dismissed → terminal message + audit info
//
// Chrome is hidden on this route via the parent layout's
// shouldShowChrome rule (matches the inbox/opportunity detail pattern).

"use client";

import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { useAddendum } from "@/lib/hooks/useAddenda";
import { AddendumEmailPreviewCard } from "./_components/AddendumEmailPreviewCard";
import { AddendumMatchReviewCard } from "./_components/AddendumMatchReviewCard";

export default function AddendumDetailPage() {
  const params = useParams<{ addendumId: string }>();
  const id = params?.addendumId;

  const addendumQuery = useAddendum(id);
  const addendum = addendumQuery.data;

  if (addendumQuery.isPending) {
    return <DetailSkeleton />;
  }

  if (!addendum) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      <Link
        href="/rfqs/addenda"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        {"←"} Back to addenda
      </Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AddendumEmailPreviewCard addendum={addendum} />
        <AddendumMatchReviewCard addendum={addendum} />
      </div>

      <div className="pt-2">
        <Link
          href="/rfqs/addenda"
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          {"←"} Back to addenda
        </Link>
      </div>
    </main>
  );
}

function DetailSkeleton() {
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      <div className="h-3 w-40 animate-pulse rounded bg-muted" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="px-6 py-6">
            <div className="space-y-3">
              <div className="h-5 w-72 animate-pulse rounded bg-muted" />
              <div className="h-3 w-40 animate-pulse rounded bg-muted/70" />
              <div className="h-40 animate-pulse rounded bg-muted/40" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="px-6 py-6">
            <div className="h-40 animate-pulse rounded bg-muted/40" />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
