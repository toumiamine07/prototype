// components/app/home/QuickActions.tsx
//
// Slice 9.6 / Phase 2 — Page-header quick-action row.
//
// Renders 3-5 buttons as Next `Link`s wrapped in `buttonVariants`.
// Wraps to a second line below `md`. Keyboard-accessible by virtue
// of native anchors + the button variant focus ring.

"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

export interface QuickAction {
  label: string;
  href: string;
  variant?: "default" | "secondary" | "outline";
  icon?: LucideIcon;
}

interface QuickActionsProps {
  actions: QuickAction[];
  className?: string;
}

export function QuickActions({ actions, className }: QuickActionsProps) {
  if (actions.length === 0) return null;

  return (
    <div
      className={[
        "flex flex-wrap items-center gap-2",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {actions.map((a) => {
        const Icon = a.icon;
        return (
          <Link
            key={a.label}
            href={a.href}
            className={buttonVariants({
              variant: a.variant ?? "outline",
              size: "sm",
            })}
          >
            {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
            <span>{a.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
