// components/app/home/KpiCard.tsx
//
// Slice 9.6 / Phase 2 — Single KPI card.
//
// Title (small uppercase muted), value (large foreground), optional
// caption (xs muted), optional icon (top-right). If `href` is set the
// entire card becomes a Next `Link` with a hover ring; otherwise it's
// a static surface.

"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

interface KpiCardProps {
  title: string;
  value: number | string;
  caption?: string;
  icon?: LucideIcon;
  href?: string;
  className?: string;
}

export function KpiCard({
  title,
  value,
  caption,
  icon: Icon,
  href,
  className,
}: KpiCardProps) {
  const inner = (
    <CardContent className="flex items-start justify-between gap-3 p-5">
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {title}
        </p>
        <p className="text-3xl font-semibold tabular-nums text-foreground">
          {value}
        </p>
        {caption ? (
          <p className="text-xs text-muted-foreground">{caption}</p>
        ) : null}
      </div>
      {Icon ? (
        <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      ) : null}
    </CardContent>
  );

  const card = (
    <Card
      className={[
        "h-full transition-colors",
        href
          ? "hover:border-primary/40 hover:bg-accent/40 focus-within:ring-2 focus-within:ring-ring"
          : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {inner}
    </Card>
  );

  if (!href) return card;

  return (
    <Link
      href={href}
      className="block h-full rounded-xl focus-visible:outline-none"
    >
      {card}
    </Link>
  );
}
