// app/(app)/crm/layout.tsx
//
// Slice 7 / Phase 2 — Wraps every /crm/* route with the CRMAccessGuard.
//
// Slice 9.5 — Adds the unified section chrome: page title + description
// + Contacts | Companies tab strip. Replaces the old hub-card landing.
// Child directory pages (/crm/contacts, /crm/companies) render just
// their list + filters + page-specific action button; the section
// heading + tab navigation lives here.
//
// Detail pages (/crm/contacts/[id], /crm/companies/[id]) skip the
// section chrome — they're full-page surfaces that own their own
// header. The access guard still wraps them via file-system nesting.

"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { CRMAccessGuard } from "@/app/(app)/crm/_components/CRMAccessGuard";
import { TabsNav, type TabsNavItem } from "@/components/app/tabs-nav/TabsNav";

const CRM_TABS: TabsNavItem[] = [
  { href: "/crm/contacts", label: "Contacts", matchPrefix: "/crm/contacts" },
  { href: "/crm/companies", label: "Companies", matchPrefix: "/crm/companies" },
];

// Section chrome (title + tabs) is shown on the two directory pages
// only. Detail pages own their own header, so we strip the chrome for
// any route deeper than /crm/contacts or /crm/companies.
function shouldShowChrome(pathname: string | null): boolean {
  if (!pathname) return true;
  if (pathname === "/crm/contacts" || pathname === "/crm/companies") return true;
  // /crm root will server-redirect to /crm/contacts before render.
  if (pathname === "/crm") return true;
  return false;
}

export default function CRMLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const showChrome = shouldShowChrome(pathname);

  if (!showChrome) {
    return <CRMAccessGuard>{children}</CRMAccessGuard>;
  }

  return (
    <CRMAccessGuard>
      <div className="mx-auto max-w-7xl px-6 py-8 space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">CRM</h1>
          <p className="text-sm text-muted-foreground">
            Manage external contacts, companies, and the relationships
            between them.
          </p>
        </header>

        <TabsNav items={CRM_TABS} />

        <div>{children}</div>
      </div>
    </CRMAccessGuard>
  );
}
