// components/app/filter-bar/FilterBar.tsx
//
// Slice 9.7 — Unified board FilterBar.
//
// Replaces the per-board "labeled select" pattern (13 per-filter
// components + 6 StatusFilterToggle copies) with a single compound
// component:
//
//   <FilterBar>
//     <FilterBar.Filters>
//       <FilterBar.Select label="Status" value={...} onValueChange={...} options={...} />
//       <FilterBar.OverflowMenu>...</FilterBar.OverflowMenu>
//     </FilterBar.Filters>
//     <FilterBar.RightSlot>
//       <FilterBar.Sort value={...} onValueChange={...} options={...} />
//       <FilterBar.ArchivedToggle value={...} onValueChange={...} />
//     </FilterBar.RightSlot>
//   </FilterBar>
//   <FilterBar.ResultStrip visibleCount={...} totalCount={...} ... />
//
// Visual: pill triggers ("Label: Value ▾"). Active pills get
// `border-primary text-foreground`; default pills stay
// `border-border text-muted-foreground`. Active state communicates
// "this filter is narrowing your list."
//
// Sentinels: the unified "All" sentinel `FILTER_ALL_VALUE` is used
// internally by FilterBar.Select to bridge `string | null` ↔ Select's
// required string value. Per-meaning sentinels (`__no_company__`,
// `__unassigned__`, etc.) stay as normal SelectItem values supplied
// by the caller via `options`.

"use client"

import * as React from "react"
import {
  ArrowUpDown,
  Archive,
  Plus,
  X,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { FILTER_ALL_VALUE } from "./constants"

// ---------- Types ---------------------------------------------------------

export interface FilterBarSelectOption {
  value: string
  label: React.ReactNode
}

interface FilterBarProps {
  children: React.ReactNode
  className?: string
}

interface FilterBarFiltersProps {
  children: React.ReactNode
  className?: string
}

interface FilterBarRightSlotProps {
  children: React.ReactNode
  className?: string
}

interface FilterBarSelectProps {
  label: string
  value: string | null
  onValueChange: (next: string | null) => void
  options: FilterBarSelectOption[]
  /** Label shown for the "All" baseline. Default: "All". */
  allLabel?: string
  /** Hide the "All …" item — for filters whose every option is meaningful. */
  hideAllOption?: boolean
  /**
   * Treat this value as "default/inert" for active-state styling. Used
   * when the filter's default is a meaningful non-null value (e.g.
   * date range "30d"). Ignored when `value` is null.
   */
  inertValue?: string
  disabled?: boolean
  /** When set, render the pill at full width (used inside OverflowMenu). */
  fullWidth?: boolean
  /**
   * Render the field label ABOVE the trigger (used inside OverflowMenu
   * where horizontal space is generous). Default false.
   */
  stackedLabel?: boolean
  id?: string
}

interface FilterBarSortProps {
  value: string
  onValueChange: (next: string) => void
  options: FilterBarSelectOption[]
  /** Default: "Sort". Lets callers customize the prefix label. */
  label?: string
  id?: string
}

interface FilterBarArchivedToggleProps {
  value: boolean
  onValueChange: (next: boolean) => void
  label?: string
  /** Optional aria-label override (defaults to `label`). */
  ariaLabel?: string
}

interface FilterBarOverflowMenuProps {
  children: React.ReactNode
  triggerLabel?: string
  /** Number of active filters inside the popover; drives the badge on the trigger. */
  activeCount?: number
}

interface FilterBarResultStripProps {
  visibleCount: number
  totalCount: number
  noun?: string
  hasActiveFilters: boolean
  showArchived?: boolean
  onClearAll?: () => void
}

// ---------- Root + clusters ----------------------------------------------

function FilterBarRoot({ children, className }: FilterBarProps) {
  return (
    <div
      data-slot="filter-bar"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3",
        className,
      )}
    >
      {children}
    </div>
  )
}

function FilterBarFilters({ children, className }: FilterBarFiltersProps) {
  return (
    <div
      data-slot="filter-bar-filters"
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      {children}
    </div>
  )
}

function FilterBarRightSlot({ children, className }: FilterBarRightSlotProps) {
  return (
    <div
      data-slot="filter-bar-right-slot"
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      {children}
    </div>
  )
}

// ---------- Pill Select --------------------------------------------------

function FilterBarSelect({
  label,
  value,
  onValueChange,
  options,
  allLabel = "All",
  hideAllOption = false,
  inertValue,
  disabled,
  fullWidth,
  stackedLabel = false,
  id,
}: FilterBarSelectProps) {
  // Boundary translation: null ↔ FILTER_ALL_VALUE.
  const selectValue = value ?? FILTER_ALL_VALUE

  // Build labels map for the SelectValue render-prop (stops raw token leak).
  const labelMap = React.useMemo<Record<string, React.ReactNode>>(() => {
    const map: Record<string, React.ReactNode> = {}
    if (!hideAllOption) {
      map[FILTER_ALL_VALUE] = allLabel
    }
    for (const opt of options) {
      // The trigger uses a string label; keep `label` as-is here so
      // ReactNode labels (e.g. with icons) still render in the dropdown.
      map[opt.value] = opt.label
    }
    return map
  }, [options, allLabel, hideAllOption])

  // Active-state: the value is narrowing the list.
  // - null or FILTER_ALL_VALUE → inert
  // - inertValue match → inert
  // - anything else → active
  const isActive =
    value !== null &&
    value !== FILTER_ALL_VALUE &&
    (inertValue === undefined || value !== inertValue)

  const triggerLabel = labelMap[selectValue] ?? allLabel

  // Composed trigger: "Label: Value"
  const triggerInner = stackedLabel ? (
    <span className="font-medium text-foreground">{triggerLabel}</span>
  ) : (
    <span className="flex items-center gap-1">
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-medium">{triggerLabel}</span>
    </span>
  )

  return (
    <div
      className={cn(
        stackedLabel ? "flex flex-col gap-1" : "contents",
        fullWidth && "w-full",
      )}
    >
      {stackedLabel && (
        <label
          htmlFor={id}
          className="text-xs text-muted-foreground"
        >
          {label}
        </label>
      )}
      <Select
        value={selectValue}
        onValueChange={(next) =>
          onValueChange(next === FILTER_ALL_VALUE ? null : next)
        }
        disabled={disabled}
      >
        <SelectTrigger
          id={id}
          size="sm"
          data-active={isActive ? "true" : "false"}
          className={cn(
            "rounded-full border transition-colors",
            "border-border text-muted-foreground",
            "data-[active=true]:border-primary data-[active=true]:text-foreground",
            fullWidth && "w-full",
          )}
        >
          <SelectValue labels={labelMap} placeholder={allLabel}>
            {triggerInner}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {!hideAllOption && (
            <>
              <SelectItem value={FILTER_ALL_VALUE}>{allLabel}</SelectItem>
              <SelectSeparator />
            </>
          )}
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

// ---------- Sort pill ----------------------------------------------------

function FilterBarSort({
  value,
  onValueChange,
  options,
  label = "Sort",
  id,
}: FilterBarSortProps) {
  const labelMap = React.useMemo<Record<string, React.ReactNode>>(() => {
    const map: Record<string, React.ReactNode> = {}
    for (const opt of options) map[opt.value] = opt.label
    return map
  }, [options])

  const currentLabel = labelMap[value] ?? ""

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (next != null) onValueChange(next)
      }}
    >
      <SelectTrigger
        id={id}
        size="sm"
        className="rounded-full border border-border text-foreground"
      >
        <SelectValue labels={labelMap}>
          <span className="flex items-center gap-1.5">
            <ArrowUpDown className="size-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">{label}:</span>
            <span className="font-medium">{currentLabel}</span>
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem key={opt.value} value={opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// ---------- Archive toggle -----------------------------------------------

function FilterBarArchivedToggle({
  value,
  onValueChange,
  label = "Show archived",
  ariaLabel,
}: FilterBarArchivedToggleProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-pressed={value}
      aria-label={ariaLabel ?? label}
      onClick={() => onValueChange(!value)}
      className={cn(
        "h-7 rounded-full border px-3 text-sm transition-colors",
        value
          ? "border-border bg-muted text-foreground hover:bg-muted"
          : "border-transparent text-muted-foreground hover:bg-muted",
      )}
    >
      <Archive className="size-3.5" />
      <span>{label}</span>
    </Button>
  )
}

// ---------- Overflow menu ------------------------------------------------

function FilterBarOverflowMenu({
  children,
  triggerLabel = "More filters",
  activeCount,
}: FilterBarOverflowMenuProps) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 rounded-full border-dashed text-sm text-muted-foreground"
          >
            <Plus className="size-3.5" />
            <span>{triggerLabel}</span>
            {activeCount !== undefined && activeCount > 0 ? (
              <Badge
                variant="default"
                className="ml-1 h-4 min-w-4 rounded-full px-1 text-[10px] leading-none"
              >
                {activeCount}
              </Badge>
            ) : null}
          </Button>
        }
      />
      <PopoverContent align="start" className="w-72 space-y-3">
        {children}
      </PopoverContent>
    </Popover>
  )
}

// ---------- Result strip --------------------------------------------------

function FilterBarResultStrip({
  visibleCount,
  totalCount,
  noun = "items",
  hasActiveFilters,
  showArchived = false,
  onClearAll,
}: FilterBarResultStripProps) {
  // Quiet by default: hide the strip unless filters are active, archive
  // is on, or the counts diverge.
  const shouldShow =
    hasActiveFilters || showArchived || visibleCount !== totalCount
  if (!shouldShow) return null

  const summary =
    hasActiveFilters || showArchived
      ? `Showing ${visibleCount} of ${totalCount} ${noun}`
      : `${visibleCount} ${noun}`

  return (
    <div
      data-slot="filter-bar-result-strip"
      className="flex items-center justify-between gap-3 py-2 text-xs text-muted-foreground"
    >
      <span>{summary}</span>
      {hasActiveFilters && onClearAll ? (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto gap-1 p-0 text-xs text-muted-foreground hover:text-foreground"
          onClick={onClearAll}
        >
          <X className="size-3" />
          Clear filters
        </Button>
      ) : null}
    </div>
  )
}

// ---------- Compound export ----------------------------------------------

type FilterBarComponent = typeof FilterBarRoot & {
  Filters: typeof FilterBarFilters
  RightSlot: typeof FilterBarRightSlot
  Select: typeof FilterBarSelect
  Sort: typeof FilterBarSort
  ArchivedToggle: typeof FilterBarArchivedToggle
  OverflowMenu: typeof FilterBarOverflowMenu
  ResultStrip: typeof FilterBarResultStrip
}

export const FilterBar = FilterBarRoot as FilterBarComponent
FilterBar.Filters = FilterBarFilters
FilterBar.RightSlot = FilterBarRightSlot
FilterBar.Select = FilterBarSelect
FilterBar.Sort = FilterBarSort
FilterBar.ArchivedToggle = FilterBarArchivedToggle
FilterBar.OverflowMenu = FilterBarOverflowMenu
FilterBar.ResultStrip = FilterBarResultStrip

export { FILTER_ALL_VALUE }
