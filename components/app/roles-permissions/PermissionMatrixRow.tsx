// components/app/roles-permissions/PermissionMatrixRow.tsx
//
// Slice 9.8 / Phase 6 — Relocated from
// `app/(app)/settings/permission-templates/[id]/_components/` to a
// stable shared location so the unified Role detail page can consume
// it after the old permission-templates surfaces are retired.
//
// File contents unchanged from the Slice 5 / Phase 4 original.
//
// Two modes:
//   - "view"  → state badge (Allowed / Denied) + lock icon (when locked).
//   - "edit"  → state Switch ("Allowed" / "Denied") + lock Switch
//               (with lock icon affordance). Both controls right-aligned,
//               matching the read-only badge placement.
//
// Per Phase 4 brief:
//   - State toggle: shadcn `Switch` (compact for 21 rows). On = Allowed,
//     Off = Denied. Visible label updates on flip ("Allowed" / "Denied"),
//     using muted-foreground for Denied, primary-foreground for Allowed.
//     Intentionally NOT a segmented Allow/Deny button group — that adds
//     more clicks/visual weight than is warranted on a tight matrix.
//   - Lock toggle: shadcn `Switch` with a `Lock` / `LockOpen` icon
//     next to it. On = Locked. Icon swaps with state for clarity. The
//     PRD §6.7 says locks are an Org-Admin tool — everyone who can
//     reach Edit mode (page-level `canManagePermissionTemplates` gate)
//     can toggle locks here. Documented in the page-level file header.
//
// View-mode visual treatment carried over from Phase 3:
//   - Allowed = `secondary` Badge
//   - Denied  = `outline` Badge with muted foreground
//   - Lock icon visible only when `locked: true`

"use client";

import { Lock, LockOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import type { PermissionDefinition } from "@/lib/api/permissions";

interface PermissionMatrixRowProps {
  definition: PermissionDefinition;
  state: "allowed" | "denied";
  locked: boolean;
  /** "view" renders the Phase 3 badge + lock indicator; "edit" renders
   * the Phase 4 Switch controls. */
  mode: "view" | "edit";
  /** Called when the state Switch flips in Edit mode. Ignored in view. */
  onStateChange?: (next: "allowed" | "denied") => void;
  /** Called when the lock Switch flips in Edit mode. Ignored in view. */
  onLockChange?: (next: boolean) => void;
}

export function PermissionMatrixRow({
  definition,
  state,
  locked,
  mode,
  onStateChange,
  onLockChange,
}: PermissionMatrixRowProps) {
  const isEdit = mode === "edit";

  return (
    <li className="flex items-start justify-between gap-4 px-6 py-4">
      <div className="min-w-0 space-y-0.5">
        <p className="text-sm font-medium leading-tight">{definition.name}</p>
        <p className="text-xs text-muted-foreground">{definition.description}</p>
      </div>
      <div className="flex shrink-0 items-center gap-4">
        {isEdit ? (
          <EditControls
            permissionId={definition.id}
            state={state}
            locked={locked}
            onStateChange={onStateChange}
            onLockChange={onLockChange}
          />
        ) : (
          <>
            <StateBadge state={state} />
            {locked ? <LockIndicator /> : null}
          </>
        )}
      </div>
    </li>
  );
}

function EditControls({
  permissionId,
  state,
  locked,
  onStateChange,
  onLockChange,
}: {
  permissionId: string;
  state: "allowed" | "denied";
  locked: boolean;
  onStateChange?: (next: "allowed" | "denied") => void;
  onLockChange?: (next: boolean) => void;
}) {
  const stateOn = state === "allowed";
  return (
    <div className="flex items-center gap-4">
      {/* State toggle — Switch + visible label. */}
      <label
        className="inline-flex items-center gap-2"
        htmlFor={`perm-state-${permissionId}`}
      >
        <span
          className={
            stateOn
              ? "text-xs font-medium text-foreground"
              : "text-xs text-muted-foreground"
          }
          aria-live="polite"
        >
          {stateOn ? "Allowed" : "Denied"}
        </span>
        <Switch
          id={`perm-state-${permissionId}`}
          checked={stateOn}
          onCheckedChange={(checked: boolean) =>
            onStateChange?.(checked ? "allowed" : "denied")
          }
          aria-label={`Toggle ${permissionId} state`}
        />
      </label>

      {/* Lock toggle — Switch + Lock/LockOpen icon. */}
      <label
        className="inline-flex items-center gap-2"
        htmlFor={`perm-lock-${permissionId}`}
        title={
          locked
            ? "Locked — Office Admin cannot override on the per-user matrix"
            : "Unlocked — can be overridden per-user"
        }
      >
        {locked ? (
          <Lock
            className="size-3.5 text-foreground"
            aria-hidden
          />
        ) : (
          <LockOpen
            className="size-3.5 text-muted-foreground"
            aria-hidden
          />
        )}
        <Switch
          id={`perm-lock-${permissionId}`}
          checked={locked}
          onCheckedChange={(checked: boolean) => onLockChange?.(checked)}
          aria-label={`Toggle ${permissionId} lock`}
        />
      </label>
    </div>
  );
}

function StateBadge({ state }: { state: "allowed" | "denied" }) {
  if (state === "allowed") {
    return (
      <Badge
        variant="secondary"
        className="text-[10px] uppercase tracking-wide"
      >
        Allowed
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="text-[10px] uppercase tracking-wide text-muted-foreground"
    >
      Denied
    </Badge>
  );
}

function LockIndicator() {
  return (
    <span
      className="inline-flex items-center text-muted-foreground"
      title="Locked by Org Admin — Office Admin cannot override"
      aria-label="Locked"
    >
      <Lock className="size-3.5" aria-hidden />
    </span>
  );
}
