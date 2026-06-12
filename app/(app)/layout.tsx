// app/(app)/layout.tsx
//
// Shell layout for every authenticated-ish route. Slice 9.5 / Phase B
// converted the old sticky top AppHeader into a left navigation rail
// (AppSidebar) + a thin top strip (AppTopStrip) that hosts the
// notification bell, breadcrumb, and mobile hamburger.
//
// Responsive shape:
//   - >= md: sidebar visible (collapsed icon-only at md→lg, expanded at lg+)
//   - <  md: sidebar hidden; AppTopStrip's hamburger opens it as a Sheet
//
// Lite mode: no real auth here. Per-route guards (e.g. RouteGuard on the
// onboarding subtree) handle session + capability checks. AppSidebar
// gracefully hides its user footer when there is no active user.

import type { ReactNode } from "react";
import { AppSidebar } from "@/components/app/app-shell/AppSidebar";
import { AppTopStrip } from "@/components/app/app-shell/AppTopStrip";

export default function AppShellLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-full">
      {/* Fixed sidebar — pinned to viewport on md+. Below md it's hidden
          and the AppTopStrip hamburger opens it as a Sheet drawer. */}
      <AppSidebar className="hidden md:flex fixed inset-y-0 left-0 z-40" />

      {/* Main content column — offset by the sidebar's width on md+. */}
      <div className="flex min-h-full flex-col md:pl-14 lg:pl-60">
        <AppTopStrip />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
