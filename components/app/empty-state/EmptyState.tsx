// components/app/empty-state/EmptyState.tsx
//
// Slice 9.5 / Phase C — Branded empty-state component + default I-beam mark.
//
// Centralizes the "no rows / no results" surface across boards. Replaces
// the per-page inline `<Card><CardContent>...title + body...</CardContent></Card>`
// pattern that shipped with Slices 3 / 7 / 8 / 9 with a single branded
// empty card that defaults to a small industrial I-beam icon (Red Cedar
// Steel iconography tie-in).
//
// Callers may pass a different `icon` (e.g. <FileText />, <Bell />) on
// sub-section empties; the page-level empty defaults to the I-beam.

import type { ReactNode } from "react";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={[
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card py-12 px-6 text-center",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="mb-4 text-muted-foreground/60">
        {icon ?? <IBeamMark className="h-10 w-10" />}
      </div>
      <h3 className="text-base font-semibold tracking-tight text-foreground">
        {title}
      </h3>
      {description ? (
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

// ---- IBeamMark ---------------------------------------------------------------
//
// Simplified I-beam cross-section in currentColor. Two horizontal flanges
// (top + bottom) plus a vertical web. Sized 24x24 by default; pass a Tailwind
// height/width class to override.

interface IBeamMarkProps {
  className?: string;
}

export function IBeamMark({ className }: IBeamMarkProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {/* Top flange */}
      <line x1="4" y1="4" x2="20" y2="4" />
      <line x1="4" y1="7" x2="20" y2="7" />
      {/* Vertical web */}
      <line x1="12" y1="7" x2="12" y2="17" />
      {/* Bottom flange */}
      <line x1="4" y1="17" x2="20" y2="17" />
      <line x1="4" y1="20" x2="20" y2="20" />
    </svg>
  );
}
