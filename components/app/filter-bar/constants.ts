// components/app/filter-bar/constants.ts
//
// Slice 9.7 — Unified "All" sentinel for FilterBar.Select.
//
// Filter callers expose `value: string | null` and `onValueChange:
// (next: string | null) => void`. `FilterBar.Select` translates at the
// boundary: `null` ↔ FILTER_ALL_VALUE. Callers never see this token.

export const FILTER_ALL_VALUE = "__all"
