// app/(app)/settings/errors/_components/ErrorLogFilters.tsx
//
// Slice 6 / Phase 4 — Error log filter bar.
//
// Three shadcn `<Select>` controls + a "Reset filters" link:
//
//   Severity     : All / info / warning / error
//   Source       : All / ImageDropzone / debug / system / handler
//                  (hardcoded — see KNOWN_ERROR_SOURCES below; rationale
//                  in the file-header comment on that constant)
//   Date range   : Last 7 days / Last 30 days (default) / Last 90 days /
//                  All time
//
// Why HARDCODED sources (not derived from the error log):
//   - On cold start the error log is empty, so a derived list would be
//     empty (no useful filter values for the PM walkthrough until
//     errors accumulate).
//   - Phase 5 wires `ImageDropzone` as the first known source; future
//     handler catch-block instrumentation will add more. Keeping the
//     list hardcoded mirrors the Phase 1 audit log filter bar's
//     `KNOWN_SOURCES` pattern (`_lib/actionLabels.ts`) and makes the
//     filter bar predictable across reset cycles.
//   - Defensive note: rows carrying source values NOT in this list still
//     render in the table; they're just not surfaced as a discrete
//     filter option until this constant is extended.

"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

/** Date range token used in the filter dropdown. */
export type DateRangeKey = "7d" | "30d" | "90d" | "all";

/** "All" sentinel for every Select that supports an unset state. */
export const FILTER_ALL = "__all__" as const;

export const DATE_RANGE_DEFAULT: DateRangeKey = "30d";

/**
 * Known severity tokens. Mirrors `ErrorLog.severity` in
 * `lib/api/types.ts`. Ordered low → high for the dropdown.
 */
export const KNOWN_SEVERITIES = ["info", "warning", "error"] as const;
export type KnownSeverity = (typeof KNOWN_SEVERITIES)[number];

/**
 * Known source tokens surfaced in the filter dropdown. Hardcoded per
 * the file-header rationale above. Extend as new sources land.
 */
export const KNOWN_ERROR_SOURCES = [
  "ImageDropzone",
  "debug",
  "system",
  "handler",
] as const;

export interface ErrorLogFiltersState {
  severity: string; // FILTER_ALL or a KNOWN_SEVERITIES value
  source: string; // FILTER_ALL or a KNOWN_ERROR_SOURCES value
  dateRange: DateRangeKey;
}

export const FILTERS_DEFAULT: ErrorLogFiltersState = {
  severity: FILTER_ALL,
  source: FILTER_ALL,
  dateRange: DATE_RANGE_DEFAULT,
};

export function isDefaultFilters(state: ErrorLogFiltersState): boolean {
  return (
    state.severity === FILTERS_DEFAULT.severity &&
    state.source === FILTERS_DEFAULT.source &&
    state.dateRange === FILTERS_DEFAULT.dateRange
  );
}

interface ErrorLogFiltersProps {
  state: ErrorLogFiltersState;
  onChange: (next: ErrorLogFiltersState) => void;
}

export function ErrorLogFilters({ state, onChange }: ErrorLogFiltersProps) {
  const reset = () => onChange(FILTERS_DEFAULT);
  const showReset = !isDefaultFilters(state);

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-end gap-4">
        {/* Severity */}
        <div className="space-y-1.5">
          <Label
            htmlFor="error-filter-severity"
            className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
          >
            Severity
          </Label>
          <Select
            value={state.severity}
            onValueChange={(v) =>
              onChange({ ...state, severity: (v as string) ?? FILTER_ALL })
            }
          >
            <SelectTrigger
              id="error-filter-severity"
              className="w-[160px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTER_ALL}>All severities</SelectItem>
              {KNOWN_SEVERITIES.map((s) => (
                <SelectItem key={s} value={s} className="capitalize">
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Source */}
        <div className="space-y-1.5">
          <Label
            htmlFor="error-filter-source"
            className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
          >
            Source
          </Label>
          <Select
            value={state.source}
            onValueChange={(v) =>
              onChange({ ...state, source: (v as string) ?? FILTER_ALL })
            }
          >
            <SelectTrigger id="error-filter-source" className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTER_ALL}>All sources</SelectItem>
              {KNOWN_ERROR_SOURCES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Date range */}
        <div className="space-y-1.5">
          <Label
            htmlFor="error-filter-date-range"
            className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
          >
            Date range
          </Label>
          <Select
            value={state.dateRange}
            onValueChange={(v) =>
              onChange({
                ...state,
                dateRange: (v as DateRangeKey) ?? DATE_RANGE_DEFAULT,
              })
            }
          >
            <SelectTrigger id="error-filter-date-range" className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="all">All time</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Reset link */}
        <div className="ml-auto">
          {showReset ? (
            <button
              type="button"
              onClick={reset}
              className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:underline"
            >
              Reset filters
            </button>
          ) : (
            <span className="text-xs text-muted-foreground/60">
              Defaults applied
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
