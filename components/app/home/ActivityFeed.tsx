// components/app/home/ActivityFeed.tsx
//
// Slice 9.6 / Phase 2 — Recent activity feed on /home.
//
// Reads `useAuditEvents()` org-wide and filters per scope:
//   - "org"  → last N events (admin role on the page side).
//   - "mine" → events where actorUserId === currentUser.id, last N.
//
// Reuses `labelForKind` / `labelForEntityType` / `formatRelativeTime`
// helpers from the existing audit-log surface to avoid duplication.
// Row format: relative time · actor name · humanized kind · entity label.
//
// Empty state: branded EmptyState with "No recent activity".

"use client";

import { useMemo } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/app/empty-state/EmptyState";
import { useAuditEvents } from "@/lib/hooks/useAuditEvents";
import { useUsers } from "@/lib/hooks/useUsers";
import { useSession } from "@/components/app/session/SessionProvider";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import {
  labelForEntityType,
  labelForKind,
} from "@/app/(app)/settings/audit-log/_lib/actionLabels";

interface ActivityFeedProps {
  scope: "org" | "mine";
  limit: number;
  className?: string;
}

export function ActivityFeed({ scope, limit, className }: ActivityFeedProps) {
  const auditQuery = useAuditEvents();
  const usersQuery = useUsers();
  const { currentUser } = useSession();

  const events = auditQuery.data ?? [];
  const users = usersQuery.data ?? [];

  const rows = useMemo(() => {
    let filtered = events;
    if (scope === "mine" && currentUser) {
      filtered = events.filter((e) => e.actorUserId === currentUser.id);
    }
    // Audit list comes ordered desc; if not, sort defensively.
    const sorted = [...filtered].sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
    return sorted.slice(0, limit);
  }, [events, scope, currentUser, limit]);

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Recent activity
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {rows.length === 0 ? (
          <EmptyState
            title="No recent activity"
            description="As work happens across the org, it'll appear here."
            className="py-8"
          />
        ) : (
          <ul className="space-y-3">
            {rows.map((e) => {
              const actor = e.actorUserId
                ? users.find((u) => u.id === e.actorUserId)
                : null;
              const actorName = actor
                ? `${actor.firstName} ${actor.lastName}`
                : e.actorUserId
                  ? "Unknown user"
                  : "System";
              const entityLabel = `${labelForEntityType(e.entityType)}`;
              return (
                <li
                  key={e.id}
                  className="flex flex-col gap-0.5 border-b border-border/40 pb-3 last:border-0 last:pb-0"
                >
                  <p className="text-sm text-foreground">
                    <span className="font-medium">{actorName}</span>{" "}
                    <span className="text-muted-foreground">
                      {labelForKind(e.kind).toLowerCase()}
                    </span>{" "}
                    <span className="text-foreground">{entityLabel}</span>
                  </p>
                  <p
                    className="text-xs text-muted-foreground"
                    title={formatAbsoluteTime(e.timestamp)}
                  >
                    {formatRelativeTime(e.timestamp)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
