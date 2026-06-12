// app/(app)/settings/audit-log/[eventId]/_components/PermissionDiffCard.tsx
//
// Slice 6 / Phase 2 — Permission Before/After diff card.
//
// Rendered ONLY for permission-change kinds:
//   - permission_template.updated
//   - permission_template.lock_changed
//   - user_permission.direct_override_set
//   - user_permission.direct_override_cleared
//   - user.template_changed
//
// Reads `metadata.changedPermissions` per PRD §3.6:
//   [
//     {
//       permissionId: 'office.archive_staff',
//       before: { state: 'allowed' | 'denied', source?: string, locked?: boolean },
//       after:  { state: 'allowed' | 'denied', source?: string, locked?: boolean }
//     }
//   ]
//
// For each entry:
//   - Permission name + description resolved via `getPermissionById()`
//   - Two columns "Before" / "After"
//   - Each column: state badge (Allowed / Denied) + source label
//   - Arrow → between them (lucide ArrowRight)
//   - Lock toggle, if visible in before/after, surfaces below the state row.
//
// Defensive: if `metadata.changedPermissions` is missing or empty for a
// permission-change event, the card renders a small "No diff available
// for this event." message rather than disappearing — keeps the user
// from wondering whether the diff was supposed to be there.

"use client";

import { ArrowRight, Lock, LockOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPermissionById } from "@/lib/api/permissions";

/** State shape per side of the diff. All fields optional defensively. */
interface DiffSide {
  state?: "allowed" | "denied";
  /** Free-form source token from the event emitter (e.g., "template",
   * "direct-allow", "direct-deny", "locked", "default-deny"). */
  source?: string;
  locked?: boolean;
}

interface DiffEntry {
  permissionId: string;
  before?: DiffSide;
  after?: DiffSide;
}

interface PermissionDiffCardProps {
  /** Raw `metadata.changedPermissions` array as written by the emitter. */
  changedPermissions: unknown;
}

/** Map free-form source tokens to a short readable label. Defensive
 * fallback returns the raw token verbatim so future Slice 7+ tokens
 * still render. */
function sourceLabel(source: string | undefined): string {
  if (!source) return "—";
  switch (source) {
    case "template":
      return "From template";
    case "direct":
    case "direct-allow":
      return "Direct allow";
    case "direct-deny":
      return "Direct deny";
    case "locked":
      return "Locked by template";
    case "default":
    case "default-deny":
      return "Default deny";
    default:
      return source;
  }
}

/** Safe cast of the unknown metadata blob into a DiffEntry[] shape.
 * Returns an empty array for any non-array input — the parent component
 * surfaces the "no diff available" message in that case. */
function toDiffEntries(input: unknown): DiffEntry[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((row): row is Record<string, unknown> =>
      typeof row === "object" && row !== null,
    )
    .map((row) => ({
      permissionId: typeof row.permissionId === "string" ? row.permissionId : "",
      before:
        typeof row.before === "object" && row.before !== null
          ? (row.before as DiffSide)
          : undefined,
      after:
        typeof row.after === "object" && row.after !== null
          ? (row.after as DiffSide)
          : undefined,
    }))
    .filter((entry) => entry.permissionId.length > 0);
}

export function PermissionDiffCard({
  changedPermissions,
}: PermissionDiffCardProps) {
  const entries = toDiffEntries(changedPermissions);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Permission changes</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 px-6 pb-6">
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No diff available for this event.
          </p>
        ) : (
          entries.map((entry, idx) => (
            <PermissionDiffRow key={`${entry.permissionId}-${idx}`} entry={entry} />
          ))
        )}
      </CardContent>
    </Card>
  );
}

function PermissionDiffRow({ entry }: { entry: DiffEntry }) {
  const def = getPermissionById(entry.permissionId);
  const name = def?.name ?? entry.permissionId;
  const description = def?.description;

  return (
    <div className="rounded-lg border bg-muted/20 px-4 py-3 space-y-3">
      <div className="space-y-0.5">
        <p className="text-sm font-medium">{name}</p>
        {description ? (
          <p className="text-xs text-muted-foreground">{description}</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            <code className="rounded bg-muted px-1 py-0.5 text-[10px]">
              {entry.permissionId}
            </code>
          </p>
        )}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-3">
        <DiffSideColumn label="Before" side={entry.before} />
        <div className="flex items-center justify-center text-muted-foreground">
          <ArrowRight className="size-4" aria-label="changes to" />
        </div>
        <DiffSideColumn label="After" side={entry.after} />
      </div>
    </div>
  );
}

function DiffSideColumn({
  label,
  side,
}: {
  label: "Before" | "After";
  side: DiffSide | undefined;
}) {
  return (
    <div className="space-y-1.5 rounded-md border bg-card px-3 py-2">
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      {side ? (
        <div className="space-y-1">
          {side.state ? (
            <Badge
              variant={side.state === "allowed" ? "default" : "destructive"}
              className="text-[11px] uppercase tracking-wide"
            >
              {side.state === "allowed" ? "Allowed" : "Denied"}
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          )}
          <p className="text-xs text-muted-foreground">{sourceLabel(side.source)}</p>
          {typeof side.locked === "boolean" ? (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              {side.locked ? (
                <Lock className="size-3" aria-label="locked" />
              ) : (
                <LockOpen className="size-3" aria-label="unlocked" />
              )}
              <span>{side.locked ? "Locked" : "Unlocked"}</span>
            </div>
          ) : null}
        </div>
      ) : (
        <span className="text-xs text-muted-foreground">(no data)</span>
      )}
    </div>
  );
}

/** Permission-change kind set. Exported so the parent detail page can
 * decide whether to mount the card. Mirrors the set used by the list
 * page's "Diff" badge in `_components/AuditLogTable.tsx`. */
export const PERMISSION_DIFF_KINDS = new Set<string>([
  "permission_template.updated",
  "permission_template.lock_changed",
  "user_permission.direct_override_set",
  "user_permission.direct_override_cleared",
  "user.template_changed",
]);
