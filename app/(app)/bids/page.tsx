// app/(app)/bids/page.tsx
//
// Slice 9 / Phase 3 — `/bids` board (S1). REAL surface; replaces the
// Phase-2 stub.
//
// Read-only first pass per the Phase 3 task spec:
//   - "+ Create bid" CTA is DISABLED with tooltip "Coming in Phase 4."
//     Mirrors the Slice 8 RFQ Inbox "+ Add manual RFQ" disabled-with-
//     tooltip pattern.
//   - Row click → `/bids/[id]` (Slice 8 friendly placeholder until
//     Phase 4 replaces it).
//
// Filter behavior is owned by `BidBoardView` per PRD §5.1:
//   - Scope toggle ("Global" / "My office") drives the office Select.
//   - Status / Office / Estimator / Client / NDA / Due date filters.
//   - Show archived toggle (default OFF).
//   - Sort: due date ASC (urgency first per PRD §16.1); bids with no
//     due date sink and tie-break by updatedAt DESC.
//
// Sits inside the (app) shell + the `/bids` layout's `BidsAccessGuard`.
// Linked Users (Sarah, Toumi) never reach this page — they hit the
// guard's denial panel.
//
// Source-of-truth queries (all `includeArchived` where supported so
// historical references still resolve in the table):
//   - `useBids()` — every bid (the view's "Show archived" toggle filters)
//   - `useOffices()` — for office name resolution + filter Select
//   - `useStaff({ includeArchived: true })` — estimator name resolution +
//     filter Select (filtered to Estimator + Estimating Manager inside
//     the view)
//   - `useCompanies({ includeArchived: true })` — for client filter
//     options + per-bid client name resolution
//   - `useAllContactRelationships({ includeEnded: true })` — for
//     resolving each bid's primary recipient → current company

"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useBids } from "@/lib/hooks/useBids";
import { useOffices } from "@/lib/hooks/useOffices";
import { useStaff } from "@/lib/hooks/useStaff";
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useAllContactRelationships } from "@/lib/hooks/useContactRelationships";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canCreateBids } from "@/lib/roles";
import { useSession } from "@/components/app/session/SessionProvider";
import { BidBoardView } from "./_components/BidBoardView";
import { BidFormDialog } from "./_components/BidFormDialog";

export default function BidsBoardPage() {
  const bidsQuery = useBids();
  const officesQuery = useOffices();
  const staffQuery = useStaff({ includeArchived: true });
  const companiesQuery = useCompanies({ includeArchived: true });
  const relationshipsQuery = useAllContactRelationships({
    includeEnded: true,
  });
  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const canCreate = !!permissions && canCreateBids(permissions);

  const [isCreateOpen, setCreateOpen] = useState(false);

  const isLoading =
    bidsQuery.isPending ||
    officesQuery.isPending ||
    staffQuery.isPending ||
    companiesQuery.isPending ||
    relationshipsQuery.isPending;

  // Scope default: Global for Org Admin / Internal Myte Admin (who have
  // no fixed office) OR any user without a resolvable `officeId`; else
  // My office. The toggle is still user-overrideable.
  const viewerRole = currentUser?.role ?? null;
  const viewerOfficeId = currentUser?.officeId ?? null;
  const defaultScopeGlobal =
    !viewerOfficeId ||
    viewerRole === "org_admin" ||
    viewerRole === "internal_myte_admin";

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-10">
      <Link
        href="/home"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        {"←"} Back to home
      </Link>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Bids</h1>
          <p className="text-sm text-muted-foreground">
            Manage active and historical bids. Filter by office,
            estimator, status, or due date.
          </p>
        </div>
        <div className="flex items-start">
          {/* Phase 4 — M1 Create Bid dialog wired. CTA enabled when the
              viewer has `bid.create` (Org Admin / Estimating Manager /
              Estimator / Sales Rep per the Phase 0 template matrix).
              Sarah / Toumi (Linked User) never reach this page — the
              BidsAccessGuard fallback fires first. */}
          {canCreate ? (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              + Create bid
            </Button>
          ) : (
            <TooltipProvider delay={150}>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span
                      className="inline-flex"
                      aria-label="Create bid (requires Create bid permission)"
                    />
                  }
                >
                  <Button
                    variant="outline"
                    size="sm"
                    disabled
                    className="pointer-events-none"
                  >
                    + Create bid
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  Requires Create bid permission
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </header>

      <BidBoardView
        bids={bidsQuery.data ?? []}
        offices={officesQuery.data ?? []}
        staff={staffQuery.data ?? []}
        companies={companiesQuery.data ?? []}
        relationships={relationshipsQuery.data ?? []}
        viewerOfficeId={viewerOfficeId}
        defaultScopeGlobal={defaultScopeGlobal}
        isLoading={isLoading}
      />

      {canCreate ? (
        <BidFormDialog open={isCreateOpen} onOpenChange={setCreateOpen} />
      ) : null}
    </main>
  );
}
