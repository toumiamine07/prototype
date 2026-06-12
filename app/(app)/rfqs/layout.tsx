// app/(app)/rfqs/layout.tsx
//
// Slice 8 / Phase 1 — Wraps every /rfqs/* route with the RFQsAccessGuard.
//
// Slice 9.5 — Adds the unified section chrome: page title + description
// + Inbox | Opportunities tab strip. Replaces the old hub-card landing.
// Child directory pages (/rfqs/inbox, /rfqs/opportunities) render just
// their list + filters + page-specific action button; the section
// heading + tab navigation lives here.
//
// Detail pages (/rfqs/[id], /rfqs/opportunities/[id]) skip the section
// chrome — they're full-page surfaces that own their own header. The
// access guard still wraps them via file-system nesting.

"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { RFQsAccessGuard } from "@/app/(app)/rfqs/_components/RFQsAccessGuard";
import { TabsNav, type TabsNavItem } from "@/components/app/tabs-nav/TabsNav";

const RFQ_TABS: TabsNavItem[] = [
  { href: "/rfqs/inbox", label: "Inbox", matchPrefix: "/rfqs/inbox" },
  {
    href: "/rfqs/opportunities",
    label: "Opportunities",
    matchPrefix: "/rfqs/opportunities",
  },
  // Slice 10 / Phase D — Addendum Review Queue.
  { href: "/rfqs/addenda", label: "Addenda", matchPrefix: "/rfqs/addenda" },
];

// Section chrome shown on directory pages only. Detail pages own their
// own header.
function shouldShowChrome(pathname: string | null): boolean {
  if (!pathname) return true;
  if (
    pathname === "/rfqs/inbox" ||
    pathname === "/rfqs/opportunities" ||
    pathname === "/rfqs/addenda"
  ) {
    return true;
  }
  // /rfqs root will server-redirect to /rfqs/inbox before render.
  if (pathname === "/rfqs") return true;
  return false;
}

export default function RFQsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const showChrome = shouldShowChrome(pathname);

  if (!showChrome) {
    return <RFQsAccessGuard>{children}</RFQsAccessGuard>;
  }

  return (
    <RFQsAccessGuard>
      <div className="mx-auto max-w-7xl px-6 py-8 space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">RFQs</h1>
          <p className="text-sm text-muted-foreground">
            Review incoming RFQs, group them into opportunities, and
            convert them into bids.
          </p>
        </header>

        <TabsNav items={RFQ_TABS} />

        <div>{children}</div>
      </div>
    </RFQsAccessGuard>
  );
}
