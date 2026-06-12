// components/app/app-shell/AppTopStrip.tsx
//
// Slice 9.5 / Phase B — Thin top chrome above the main content area.
//
// Three slots:
//   left  — mobile-only hamburger that opens AppSidebar in a Sheet
//            from the left + lightweight path-derived breadcrumb
//   right — Cmd+K dev hint (gated on NEXT_PUBLIC_DEV_ROLE_SWITCHER) +
//            NotificationBell
//
// Lite mode: breadcrumb is path-derived only (split + title-case).
// No ID→name resolution; `/bids/abc123` shows as "Bids / abc123".

"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { NotificationBell } from "@/components/app/notifications/NotificationBell";
import { AppSidebar } from "@/components/app/app-shell/AppSidebar";

const DEV_SWITCHER_ENABLED =
  process.env.NEXT_PUBLIC_DEV_ROLE_SWITCHER === "true";

function titleCase(segment: string): string {
  if (!segment) return segment;
  return segment.charAt(0).toUpperCase() + segment.slice(1);
}

function buildBreadcrumb(pathname: string | null): string {
  if (!pathname) return "";
  const segments = pathname
    .split("/")
    .filter(Boolean)
    // Drop Next.js route group segments like (app)
    .filter((s) => !(s.startsWith("(") && s.endsWith(")")));

  if (segments.length === 0) return "";
  return segments.map(titleCase).join(" / ");
}

export function AppTopStrip() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const breadcrumb = buildBreadcrumb(pathname);

  return (
    <header className="sticky top-0 z-30 h-12 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 flex items-center gap-3 px-4">
      {/* Mobile hamburger — opens sidebar drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="md:hidden"
              aria-label="Open navigation"
            />
          }
        >
          <Menu className="size-4" aria-hidden />
        </SheetTrigger>
        <SheetContent side="left" className="p-0 w-60 max-w-[80vw]">
          <AppSidebar
            forceExpanded
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Breadcrumb */}
      <span className="text-sm text-muted-foreground truncate">
        {breadcrumb}
      </span>

      {/* Right slot */}
      <div className="ml-auto flex items-center gap-3">
        {DEV_SWITCHER_ENABLED ? (
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Press{" "}
            <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[10px]">
              {"⌘"}K
            </kbd>{" "}
            to switch user
          </span>
        ) : null}

        <NotificationBell />
      </div>
    </header>
  );
}
