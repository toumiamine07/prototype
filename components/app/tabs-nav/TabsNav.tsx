// components/app/tabs-nav/TabsNav.tsx
//
// Slice 9.5 — Link-based tab strip used on hub pages that previously
// forced a two-step drill (e.g. /crm → Contacts | Companies,
// /rfqs → Inbox | Opportunities). Each tab is a real Next.js Link so
// deep-links and back-button behavior stay intact; active state is
// derived from pathname against each tab's `matchPrefix`.

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export interface TabsNavItem {
  href: string;
  label: string;
  /** Path prefix that marks this tab active. */
  matchPrefix: string;
}

interface TabsNavProps {
  items: TabsNavItem[];
  className?: string;
}

export function TabsNav({ items, className }: TabsNavProps) {
  const pathname = usePathname();

  return (
    <div
      role="tablist"
      aria-orientation="horizontal"
      className={cn(
        "flex items-center gap-1 border-b border-border",
        className,
      )}
    >
      {items.map((item) => {
        const isActive = pathname?.startsWith(item.matchPrefix) ?? false;
        return (
          <Link
            key={item.href}
            role="tab"
            aria-selected={isActive}
            href={item.href}
            className={cn(
              "relative -mb-px inline-flex items-center px-4 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "border-b-2 border-primary text-foreground"
                : "border-b-2 border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
