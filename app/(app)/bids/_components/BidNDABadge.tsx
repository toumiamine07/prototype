// app/(app)/bids/_components/BidNDABadge.tsx
//
// Slice 9 / Phase 3 — Small lock chip rendered when `bid.ndaProtected`
// is true.
// Slice 9.5 / Phase C — Repaints from amber to the new brand-red `nda`
// token utility set so the chip reads as a Red Cedar Steel attention
// signal rather than a generic "warning" amber.
//
// Renders nothing when `ndaProtected === false` so callers can mount
// it unconditionally without a wrapper guard. No hex codes — only
// semantic tokens (`bg-nda/10`, `text-nda`, `border-nda/30`).

"use client";

interface BidNDABadgeProps {
  ndaProtected: boolean;
  className?: string;
}

export function BidNDABadge({ ndaProtected, className }: BidNDABadgeProps) {
  if (!ndaProtected) return null;
  const base =
    "inline-flex items-center gap-1 rounded-md border border-nda/30 bg-nda/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-nda";
  const cls = className ? `${base} ${className}` : base;
  return (
    <span className={cls} title="NDA protected">
      <span aria-hidden="true">{"\u{1F512}"}</span>
      NDA
    </span>
  );
}
