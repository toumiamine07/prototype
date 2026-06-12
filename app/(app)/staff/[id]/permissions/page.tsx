// app/(app)/staff/[id]/permissions/page.tsx
//
// Slice 9.8 / Phase 6 — IA flip. The per-user permissions matrix has
// been retired in favor of the unified Member detail at
// `/settings/roles-and-permissions/members/[userId]`.
//
// This page resolves the staff record's `linkedUserId` and routes the
// viewer to the appropriate destination:
//   - Staff has a linked user account → unified Member detail
//   - Staff has NO linked user account → staff detail (`/staff/[id]`),
//     since there's no User and therefore no permissions to manage
//
// Why a client-side redirect (not server-side `redirect()`):
// the resolution depends on staff data that lives in the mock client
// data layer (mutated by TanStack Query). A server-component redirect
// would only see the seeded fixtures, not any subsequent edits, so a
// freshly-invited user wouldn't resolve correctly. The redirect runs
// in a `useEffect` with `router.replace` — single render of a tiny
// skeleton, then the navigation completes.
//
// Bookmarks and any inline link still in the codebase that points to
// this route (e.g. the `PermissionsSummaryCard` "View permissions"
// button on the staff detail page) land cleanly on the new equivalent.

"use client";

import { useEffect } from "react";
import { notFound, useParams, useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { useStaffById } from "@/lib/hooks/useStaff";

export default function StaffPermissionsRedirectPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const router = useRouter();

  const staffQuery = useStaffById(id);
  const staff = staffQuery.data;
  const isPending = staffQuery.isPending;

  useEffect(() => {
    if (isPending) return;
    if (!staff) return; // notFound handled below

    if (staff.linkedUserId) {
      router.replace(
        `/settings/roles-and-permissions/members/${staff.linkedUserId}`,
      );
    } else {
      // No linked user account → nothing to manage permissions for.
      // Drop the viewer back to the staff detail page so they can
      // decide whether to invite a user.
      router.replace(`/staff/${staff.id}`);
    }
  }, [isPending, staff, router]);

  if (isPending) return <PageSkeleton />;

  if (!staff) {
    notFound();
  }

  // Render a skeleton while the `router.replace` completes — avoids a
  // flash of empty content.
  return <PageSkeleton />;
}

function PageSkeleton() {
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div className="h-3 w-40 animate-pulse rounded bg-muted" />
      <Card>
        <CardContent className="px-6 py-6 space-y-3">
          <div className="h-6 w-64 animate-pulse rounded bg-muted" />
          <div className="h-3 w-48 animate-pulse rounded bg-muted/70" />
        </CardContent>
      </Card>
    </main>
  );
}
