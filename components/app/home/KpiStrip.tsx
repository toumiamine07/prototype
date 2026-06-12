// components/app/home/KpiStrip.tsx
//
// Slice 9.6 / Phase 2 — Responsive grid wrapper for KPI cards.
//
// Per plan §2 layout: 1 col on small, 2 cols on sm/md, 5 cols at xl.

"use client";

import type { ReactNode } from "react";

interface KpiStripProps {
  children: ReactNode;
  className?: string;
}

export function KpiStrip({ children, className }: KpiStripProps) {
  return (
    <div
      className={[
        "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </div>
  );
}
