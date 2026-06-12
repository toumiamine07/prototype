// app/(app)/settings/layout.tsx
//
// Wraps every /settings/* route with the SettingsAccessGuard
// (capability check — canManageOffices) — EXCEPT `/settings/errors`,
// which uses its own role-based gate (`canViewErrorLogs`) per Slice 6
// Phase 4. Errors are a Myte support concern, NOT an org-delegated
// capability, so requiring `canManageOffices` to even reach the
// `/settings/errors` subtree would be wrong (PRD §3.4 / §5.1 / §11 Q2).
//
// Slice 11 — Adds the unified section chrome (page title + 4-tab
// strip) to the Settings hub. Matches the CRM / RFQs / Roles &
// Permissions pattern (Slice 9.5 / 9.8). Chrome is shown on the four
// tab routes (and the /settings redirect root). Detail routes like
// /settings/offices, /settings/audit-log, /settings/roles-and-permissions/*,
// etc. own their own headers and skip the chrome via
// `shouldShowChrome()`.
//
// Composition (Slice 5 doctrine):
//   - Jeff / Ahmed (canManageOffices true) → SettingsAccessGuard passes
//     for every Settings page EXCEPT `/settings/errors`, which uses its
//     own role gate instead.
//   - Toumi (canManageOffices false) → SettingsAccessGuard denies for
//     every Settings page EXCEPT `/settings/errors`, which renders its
//     own role-based denial panel.
//
// The pathname-aware /settings/errors bypass is the DELIBERATE Slice 6
// deviation. Do not fold it back under the broad guard for
// "consistency" — the dual-gating pattern is a locked product decision.
//
// Lite mode: this is a soft gate. No real auth, no audit emission, no
// 403 response. The fallback keeps the user inside the (app) shell so
// they can Cmd+K to a permitted user or sign out.

"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SettingsAccessGuard } from "@/app/(app)/settings/_components/SettingsAccessGuard";
import { TabsNav, type TabsNavItem } from "@/components/app/tabs-nav/TabsNav";

const SETTINGS_TABS: TabsNavItem[] = [
  {
    href: "/settings/organization",
    label: "Organization",
    matchPrefix: "/settings/organization",
  },
  {
    href: "/settings/vocabularies",
    label: "Vocabularies",
    matchPrefix: "/settings/vocabularies",
  },
  {
    href: "/settings/governance",
    label: "Governance",
    matchPrefix: "/settings/governance",
  },
  {
    href: "/settings/communication",
    label: "Communication",
    matchPrefix: "/settings/communication",
  },
];

// Section chrome shown on the 4 tab routes only (plus the /settings
// redirect root as a safe default during the redirect frame). Detail
// pages own their own header, so we strip the chrome for any deeper or
// sibling route (e.g. /settings/offices, /settings/audit-log,
// /settings/roles-and-permissions/*, /settings/errors, etc.).
function shouldShowChrome(pathname: string | null): boolean {
  if (!pathname) return true;
  if (
    pathname === "/settings/organization" ||
    pathname === "/settings/vocabularies" ||
    pathname === "/settings/governance" ||
    pathname === "/settings/communication"
  ) {
    return true;
  }
  if (pathname === "/settings") return true;
  return false;
}

export default function SettingsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  // Slice 6 Phase 4 — `/settings/errors` (and any nested route under it)
  // bypasses the broad SettingsAccessGuard. The nested
  // `app/(app)/settings/errors/layout.tsx` applies the role-based
  // `canViewErrorLogs(viewer)` gate instead.
  if (
    pathname === "/settings/errors" ||
    pathname?.startsWith("/settings/errors/")
  ) {
    return <>{children}</>;
  }

  const showChrome = shouldShowChrome(pathname);

  if (!showChrome) {
    return <SettingsAccessGuard>{children}</SettingsAccessGuard>;
  }

  return (
    <SettingsAccessGuard>
      <main className="mx-auto max-w-3xl px-6 py-10 space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Configure your organization.
          </p>
        </header>

        <TabsNav items={SETTINGS_TABS} />

        <div>{children}</div>
      </main>
    </SettingsAccessGuard>
  );
}
