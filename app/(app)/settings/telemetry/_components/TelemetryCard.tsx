// app/(app)/settings/telemetry/_components/TelemetryCard.tsx
//
// Slice 6 / Phase 3 — single counter card primitive used by the
// `/settings/telemetry` viewer. Two variants in one component:
//
//   variant="number" (default)
//     Large numeric counter + label + optional helper text.
//
//   variant="muted"
//     Used for the "Logins" card per PRD §6.3 — renders an "n/a"
//     muted value with helper "Will appear when a real auth layer
//     ships." Visually distinct from a counter at 0 (which would
//     mislead — "0 logins" implies tracking, "n/a" admits the
//     metric is unavailable).
//
// Visual notes:
//   - Counter is `text-3xl font-semibold` (matches the prototype's
//     other "headline number" treatments — `/home` org tile,
//     `/debug` telemetry block).
//   - Label is `text-sm text-muted-foreground`.
//   - Helper text is `text-xs text-muted-foreground` and wraps.
//   - Card body has comfortable padding; the grid container handles
//     gap.

"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface BaseProps {
  label: string;
  helper?: string;
}

interface NumberCardProps extends BaseProps {
  variant?: "number";
  value: number;
}

interface MutedCardProps extends BaseProps {
  variant: "muted";
  /** Display string for the value slot (e.g., "n/a"). */
  value: string;
}

export type TelemetryCardProps = NumberCardProps | MutedCardProps;

export function TelemetryCard(props: TelemetryCardProps) {
  const isMuted = props.variant === "muted";

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle
          className={
            isMuted
              ? "text-3xl font-semibold text-muted-foreground"
              : "text-3xl font-semibold tabular-nums"
          }
        >
          {isMuted ? props.value : formatCounter(props.value)}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        <p className="text-sm font-medium">{props.label}</p>
        {props.helper ? (
          <p className="text-xs text-muted-foreground">{props.helper}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

/**
 * Locale-aware integer formatting. For the seeded counts (single
 * digits / low-double-digits) this is identity, but it protects
 * against future fixture bumps producing 4-digit values like 1,234
 * that would otherwise render as 1234 and feel unpolished.
 */
function formatCounter(n: number): string {
  if (!Number.isFinite(n)) return "—";
  try {
    return new Intl.NumberFormat(undefined).format(Math.trunc(n));
  } catch {
    return String(n);
  }
}
