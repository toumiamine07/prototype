// components/app/role-badge/RoleBadge.tsx
//
// Dev-only header pill showing the active user + their role. Gated on
// NEXT_PUBLIC_DEV_ROLE_SWITCHER === "true" so it can be silenced for
// stakeholder demos where impersonation is off. Pure read; clicking it
// does nothing here — the Cmd+K palette is the actual switcher surface.

"use client";

import { useSession } from "@/components/app/session/SessionProvider";
import { roleLabelFor } from "@/lib/roles";
import { cn } from "@/lib/utils";

const DEV_SWITCHER_ENABLED =
  process.env.NEXT_PUBLIC_DEV_ROLE_SWITCHER === "true";

interface RoleBadgeProps {
  /**
   * When true, renders with sidebar-friendly tokens (light text on
   * dark surface) instead of the default light-surface treatment.
   */
  onDark?: boolean;
}

export function RoleBadge({ onDark = false }: RoleBadgeProps) {
  const { currentUser } = useSession();
  if (!DEV_SWITCHER_ENABLED) return null;
  if (!currentUser) return null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium",
        onDark
          ? "border-sidebar-border bg-sidebar-accent/40 text-sidebar-foreground/80"
          : "border-border bg-muted text-muted-foreground",
      )}
    >
      <span className={onDark ? "text-sidebar-foreground/60" : "text-muted-foreground"}>
        Role:
      </span>
      <span>{roleLabelFor(currentUser.role)}</span>
    </span>
  );
}
