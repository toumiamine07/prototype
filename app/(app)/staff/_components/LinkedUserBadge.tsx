// app/(app)/staff/_components/LinkedUserBadge.tsx
//
// Slice 3 / Phase 2 — small badge surfacing the linked-user-account state
// for a staff row. One of 5 states per PRD §5.3:
//
//   no_user   → "No user"        (grey neutral)
//   invited   → "Invited"        (grey neutral — Slice 4 may upgrade)
//   active    → "Active user"    (one subtle accent to read "good")
//   suspended → "Suspended"      (grey neutral)
//   archived  → "Archived user"  (grey neutral)
//
// Per PRD §11 Q10: Slice 3 ships with neutral muted variants and exactly
// one accent for the "Active" state so reviewers can scan the column at
// a glance without colour-coding every state. Slice 4 (invitations) will
// own a richer palette when the `invited` and `suspended` states actually
// get exercised by mutations.
//
// No hex codes — Tailwind tokens + shadcn `Badge` variants only.

"use client";

import { Badge } from "@/components/ui/badge";
import type { UserAccountState } from "@/lib/api/types";

interface LinkedUserBadgeProps {
  state: UserAccountState;
}

const LABELS: Record<UserAccountState, string> = {
  no_user: "No user",
  invited: "Invited",
  active: "Active user",
  suspended: "Suspended",
  archived: "Archived user",
};

export function LinkedUserBadge({ state }: LinkedUserBadgeProps) {
  const label = LABELS[state];

  // Active = the one accent state ("secondary" reads as a soft positive).
  // Everything else = "outline" muted neutral.
  if (state === "active") {
    return (
      <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
        {label}
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className="text-[10px] uppercase tracking-wide text-muted-foreground"
    >
      {label}
    </Badge>
  );
}
