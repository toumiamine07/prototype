// app/(app)/settings/audit-log/_components/AuditLogFilters.tsx
//
// Slice 6 / Phase 1 — Audit log filter bar.
//
// Four shadcn `<Select>` controls + a "Reset filters" link.
//
//   Entity type  : All / Office / Office Type / Staff / Staff Role / User /
//                  Invitation / Permission Template / User Permission /
//                  Organization
//   Actor        : All / system / <each user by name from `useUsers()`>
//   Source       : All / onboarding / offices / permissions / invitations /
//                  staff / system
//   Date range   : Last 7 days / Last 30 days (default) / Last 90 days /
//                  All time
//
// Filter state is held by the parent (`page.tsx`) so the table + filters
// stay in sync. Reset returns to the cold-start state (date range "Last
// 30 days", everything else "All").
//
// Source + entity-type lists are hardcoded constants (see
// `_lib/actionLabels.ts`). The Actor list is computed from
// `useUsers()`. A defensive note in case future slices add new entity
// types or sources before the constants are extended: the table will
// still render rows that carry the new value, but the filter bar will
// not surface it as a discrete option — wider date filter or "All" on
// the affected dropdown still includes the row.

"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useUsers } from "@/lib/hooks/useUsers";
import {
  KNOWN_ENTITY_TYPES,
  KNOWN_SOURCES,
} from "@/app/(app)/settings/audit-log/_lib/actionLabels";

/** Date range token used in URL state + filter dropdown. */
export type DateRangeKey = "7d" | "30d" | "90d" | "all";

/** Token used in the Actor select to mean "system events (no actor)". */
export const ACTOR_SYSTEM = "__system__" as const;
/** "All" sentinel for every Select that supports an unset state. */
export const FILTER_ALL = "__all__" as const;

export const DATE_RANGE_DEFAULT: DateRangeKey = "30d";

export interface AuditLogFiltersState {
  entityType: string; // FILTER_ALL or a KNOWN_ENTITY_TYPES value
  actorUserId: string; // FILTER_ALL or ACTOR_SYSTEM or a user id
  source: string; // FILTER_ALL or a KNOWN_SOURCES value
  dateRange: DateRangeKey;
}

export const FILTERS_DEFAULT: AuditLogFiltersState = {
  entityType: FILTER_ALL,
  actorUserId: FILTER_ALL,
  source: FILTER_ALL,
  dateRange: DATE_RANGE_DEFAULT,
};

export function isDefaultFilters(state: AuditLogFiltersState): boolean {
  return (
    state.entityType === FILTERS_DEFAULT.entityType &&
    state.actorUserId === FILTERS_DEFAULT.actorUserId &&
    state.source === FILTERS_DEFAULT.source &&
    state.dateRange === FILTERS_DEFAULT.dateRange
  );
}

interface AuditLogFiltersProps {
  state: AuditLogFiltersState;
  onChange: (next: AuditLogFiltersState) => void;
}

export function AuditLogFilters({ state, onChange }: AuditLogFiltersProps) {
  const usersQuery = useUsers();
  const users = usersQuery.data ?? [];

  // Stable ordering for the actor list: by last + first name. Excludes
  // archived users? — Lite mode: include everyone so historical events
  // remain filterable even after a user is archived.
  const sortedUsers = [...users].sort((a, b) => {
    const aName = `${a.lastName} ${a.firstName}`.toLowerCase();
    const bName = `${b.lastName} ${b.firstName}`.toLowerCase();
    return aName.localeCompare(bName);
  });

  const reset = () => onChange(FILTERS_DEFAULT);
  const showReset = !isDefaultFilters(state);

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-end gap-4">
        {/* Entity type */}
        <div className="space-y-1.5">
          <Label
            htmlFor="audit-filter-entity-type"
            className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
          >
            Entity type
          </Label>
          <Select
            value={state.entityType}
            onValueChange={(v) =>
              onChange({ ...state, entityType: (v as string) ?? FILTER_ALL })
            }
          >
            <SelectTrigger
              id="audit-filter-entity-type"
              className="w-[180px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTER_ALL}>All entity types</SelectItem>
              {KNOWN_ENTITY_TYPES.map((e) => (
                <SelectItem key={e.value} value={e.value}>
                  {e.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Actor */}
        <div className="space-y-1.5">
          <Label
            htmlFor="audit-filter-actor"
            className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
          >
            Actor
          </Label>
          <Select
            value={state.actorUserId}
            onValueChange={(v) =>
              onChange({ ...state, actorUserId: (v as string) ?? FILTER_ALL })
            }
          >
            <SelectTrigger id="audit-filter-actor" className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTER_ALL}>All actors</SelectItem>
              <SelectItem value={ACTOR_SYSTEM}>System (no actor)</SelectItem>
              {sortedUsers.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.firstName} {u.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Source module */}
        <div className="space-y-1.5">
          <Label
            htmlFor="audit-filter-source"
            className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
          >
            Source module
          </Label>
          <Select
            value={state.source}
            onValueChange={(v) =>
              onChange({ ...state, source: (v as string) ?? FILTER_ALL })
            }
          >
            <SelectTrigger id="audit-filter-source" className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTER_ALL}>All sources</SelectItem>
              {KNOWN_SOURCES.map((s) => (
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
            htmlFor="audit-filter-date-range"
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
            <SelectTrigger id="audit-filter-date-range" className="w-[160px]">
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
