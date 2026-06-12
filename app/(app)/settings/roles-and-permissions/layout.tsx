// app/(app)/settings/roles-and-permissions/layout.tsx
//
// Slice 9.8 / Phase 1 — Shell + routes for the unified Roles &
// Permissions surface. Lives under /settings/* so the parent
// SettingsAccessGuard (app/(app)/settings/layout.tsx) already gates
// access via `canManageOffices`; this layout only adds the section
// chrome (title + description + Roles | Members tab strip).
//
// Detail pages (/roles/[roleId], /members/[userId]) skip the section
// chrome — they own their own header. Matches the CRM / RFQs layout
// pattern (Slice 9.5).
//
// Phase 1 is shell only: tabs route to placeholder pages. Real
// list / detail rendering lands in Phases 2–5. Old surfaces
// (/settings/staff-roles, /settings/permission-templates,
// /staff/[id]/permissions) remain fully functional until Phase 6.

"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { TabsNav, type TabsNavItem } from "@/components/app/tabs-nav/TabsNav";

const ROLES_AND_PERMISSIONS_TABS: TabsNavItem[] = [
  {
    href: "/settings/roles-and-permissions/roles",
    label: "Roles",
    matchPrefix: "/settings/roles-and-permissions/roles",
  },
  {
    href: "/settings/roles-and-permissions/members",
    label: "Members",
    matchPrefix: "/settings/roles-and-permissions/members",
  },
];

// Section chrome shown on the two directory pages only. Detail pages
// own their own header, so we strip the chrome for any route deeper
// than /roles or /members.
function shouldShowChrome(pathname: string | null): boolean {
  if (!pathname) return true;
  if (
    pathname === "/settings/roles-and-permissions/roles" ||
    pathname === "/settings/roles-and-permissions/members"
  ) {
    return true;
  }
  // The /settings/roles-and-permissions root will server-redirect to
  // /roles before render, but keep chrome on as a safe default.
  if (pathname === "/settings/roles-and-permissions") return true;
  return false;
}

export default function RolesAndPermissionsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const showChrome = shouldShowChrome(pathname);

  if (!showChrome) {
    return <>{children}</>;
  }

  return (
    <div className="mx-auto max-w-7xl px-6 py-8 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Roles & Permissions
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage who can do what across your organization.
        </p>
      </header>

      <TabsNav items={ROLES_AND_PERMISSIONS_TABS} />

      <div>{children}</div>
    </div>
  );
}
