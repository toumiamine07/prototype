// app/(app)/settings/roles-and-permissions/_components/MemberPermissionRow.tsx
//
// Slice 9.8 / Phase 5 — Single permission row inside the unified
// Member detail matrix.
//
// Each row renders:
//   - Permission name + description (left).
//   - Source label (middle, muted): "From {role}", "Override: Allow",
//     "Override: Deny", or "Override (matches template)" when the
//     override duplicates what the template already does.
//   - Effective state badge: Allowed / Denied.
//   - 3-state segmented control on the right:
//       [ Inherit | Allow | Deny ]
//     Clicking a non-active button fires the matching mutation
//     (set/clear override). Clicking the already-active button is a
//     no-op.
//
// Locked rows replace the segmented control with a disabled "Locked"
// badge + tooltip ("Locked by role — cannot be overridden per
// member."). The resolver enforces lock-beats-direct already; this is
// the visual mirror so the admin sees why the control is gone.
//
// Read-only mode (`canEdit=false`) collapses the control to the
// effective-state badge only.

"use client";

import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { PermissionDefinition, PermissionId } from "@/lib/api/permissions";

/** Three-state row state. `null` ≡ no override (inheriting from role). */
export type OverrideRowState = "allow" | "deny" | null;

interface MemberPermissionRowProps {
  definition: PermissionDefinition;
  /** Current override state. `null` means no override — the row
   *  inherits from the role's template. */
  overrideState: OverrideRowState;
  /** Effective state (post-resolver). Drives the "Allowed" / "Denied"
   *  badge. Already accounts for template + override + lock. */
  effectiveState: "allowed" | "denied";
  /** State the role-derived template would produce for this row, used
   *  for source-label classification + "matches template" detection. */
  templateAllows: boolean;
  /** Template-level lock flag. When true the segmented control is
   *  replaced with a Locked badge. */
  isLocked: boolean;
  /** Display name of the role driving the template — surfaced in the
   *  "From {role}" source label. */
  roleName: string;
  /** When false, render the row read-only (no segmented control). */
  canEdit: boolean;
  /** Pending state for any of the row's two mutations — disables the
   *  control briefly so a double-click doesn't queue. */
  isPending: boolean;
  onSetAllow: (permissionId: PermissionId) => void;
  onSetDeny: (permissionId: PermissionId) => void;
  onClearOverride: (permissionId: PermissionId) => void;
}

export function MemberPermissionRow({
  definition,
  overrideState,
  effectiveState,
  templateAllows,
  isLocked,
  roleName,
  canEdit,
  isPending,
  onSetAllow,
  onSetDeny,
  onClearOverride,
}: MemberPermissionRowProps) {
  const sourceLabel = buildSourceLabel({
    overrideState,
    templateAllows,
    roleName,
    isLocked,
  });

  return (
    <li className="flex items-start justify-between gap-4 px-6 py-4">
      <div className="min-w-0 space-y-0.5">
        <p className="text-sm font-medium leading-tight">{definition.name}</p>
        <p className="text-xs text-muted-foreground">
          {definition.description}
        </p>
        <p className="pt-1 text-[11px] text-muted-foreground italic">
          {sourceLabel}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <StateBadge state={effectiveState} />

        {isLocked ? (
          <LockedControl />
        ) : canEdit ? (
          <SegmentedControl
            permissionId={definition.id}
            value={overrideState}
            disabled={isPending}
            onSetAllow={onSetAllow}
            onSetDeny={onSetDeny}
            onClearOverride={onClearOverride}
          />
        ) : null}
      </div>
    </li>
  );
}

// ---------- Source label composition ------------------------------------

function buildSourceLabel({
  overrideState,
  templateAllows,
  roleName,
  isLocked,
}: {
  overrideState: OverrideRowState;
  templateAllows: boolean;
  roleName: string;
  isLocked: boolean;
}): string {
  if (isLocked) {
    return `Locked by ${roleName} — cannot be overridden per member.`;
  }
  if (overrideState === null) {
    return `From ${roleName}`;
  }
  // Override exists — flag the redundant case (override matches what
  // the template would have produced) with a softer "matches template"
  // label so the admin sees the pin is informational.
  const overrideAllows = overrideState === "allow";
  if (overrideAllows === templateAllows) {
    return overrideAllows
      ? "Override: Allow (matches template)"
      : "Override: Deny (matches template)";
  }
  return overrideAllows ? "Override: Allow" : "Override: Deny";
}

// ---------- Effective state badge ---------------------------------------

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

// ---------- Locked indicator --------------------------------------------

function LockedControl() {
  return (
    <TooltipProvider delay={150}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="inline-flex items-center gap-1 rounded-md border border-dashed bg-muted/30 px-2 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">
              <Lock className="size-3" aria-hidden="true" />
              Locked
            </span>
          }
        />
        <TooltipContent>
          Locked by role — cannot be overridden per member.
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ---------- Segmented control -------------------------------------------

interface SegmentedControlProps {
  permissionId: PermissionId;
  value: OverrideRowState;
  disabled: boolean;
  onSetAllow: (permissionId: PermissionId) => void;
  onSetDeny: (permissionId: PermissionId) => void;
  onClearOverride: (permissionId: PermissionId) => void;
}

function SegmentedControl({
  permissionId,
  value,
  disabled,
  onSetAllow,
  onSetDeny,
  onClearOverride,
}: SegmentedControlProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Override this permission"
      className="inline-flex items-center gap-1 rounded-md border bg-card p-0.5"
    >
      <SegButton
        active={value === null}
        label="Inherit"
        intent="inherit"
        disabled={disabled}
        onClick={() => {
          if (value === null) return;
          onClearOverride(permissionId);
        }}
      />
      <SegButton
        active={value === "allow"}
        label="Allow"
        intent="allow"
        disabled={disabled}
        onClick={() => {
          if (value === "allow") return;
          onSetAllow(permissionId);
        }}
      />
      <SegButton
        active={value === "deny"}
        label="Deny"
        intent="deny"
        disabled={disabled}
        onClick={() => {
          if (value === "deny") return;
          onSetDeny(permissionId);
        }}
      />
    </div>
  );
}

function SegButton({
  active,
  label,
  intent,
  disabled,
  onClick,
}: {
  active: boolean;
  label: string;
  intent: "inherit" | "allow" | "deny";
  disabled: boolean;
  onClick: () => void;
}) {
  const base =
    "rounded-sm px-2 py-1 text-[10px] uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  let stateClasses = "text-muted-foreground hover:text-foreground";
  if (active) {
    if (intent === "allow") {
      stateClasses = "bg-secondary text-secondary-foreground";
    } else if (intent === "deny") {
      stateClasses =
        "bg-destructive/10 text-destructive border border-destructive/40";
    } else {
      stateClasses = "bg-muted text-foreground";
    }
  }
  return (
    <Button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      disabled={disabled}
      variant="ghost"
      size="sm"
      className={`${base} ${stateClasses}`}
    >
      {label}
    </Button>
  );
}
