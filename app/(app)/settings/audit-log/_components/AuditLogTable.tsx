// app/(app)/settings/audit-log/_components/AuditLogTable.tsx
//
// Slice 6 / Phase 1 — Audit log table.
//
// Renders the filtered event list as a shadcn `<Table>`.
//
// Columns:
//   - Timestamp  : relative label + native `title` tooltip with the
//                  absolute (long-form) timestamp.
//   - Actor      : Link to `/staff/[actorStaffContactId]` when resolved;
//                  "System" when `actorUserId === null`; user name only
//                  (no link) when the actor is a user without a linked
//                  staff record.
//   - Action     : Human-readable label via `labelForKind` (defensive
//                  fallback returns the raw kind verbatim).
//   - Entity     : Resolved short label like "Office: Main Office"
//                  via the entity stores; defensive fallback to the
//                  raw entity id when the entity can't be resolved.
//   - Source     : Small Badge with the module name.
//   - Details    : "View" link routing to
//                  `/settings/audit-log/[eventId]`. Phase 1 ships a
//                  placeholder destination page so the link resolves
//                  cleanly; Phase 2 builds the real detail page.
//
// Row click: the whole row routes to the detail page (chevron + entire
// row are clickable for fitt's-law-friendliness). Permission-change
// rows carry a small "Diff" badge next to the action label so the
// detail-page diff card is visually previewed.
//
// Empty state: rendered by the parent (`page.tsx`) — this component
// assumes `events.length > 0`.

"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import { useUsers } from "@/lib/hooks/useUsers";
import { useStaff } from "@/lib/hooks/useStaff";
import { useOffices } from "@/lib/hooks/useOffices";
import { useTemplates } from "@/lib/hooks/useTemplates";
import type { AuditEvent } from "@/lib/api/types";
import {
  labelForEntityType,
  labelForKind,
} from "@/app/(app)/settings/audit-log/_lib/actionLabels";

interface AuditLogTableProps {
  events: AuditEvent[];
}

const PERMISSION_DIFF_KINDS = new Set<string>([
  "permission_template.updated",
  "permission_template.lock_changed",
  "user_permission.direct_override_set",
  "user_permission.direct_override_cleared",
  "user.template_changed",
]);

export function AuditLogTable({ events }: AuditLogTableProps) {
  const usersQuery = useUsers();
  const staffQuery = useStaff({ includeArchived: true });
  const officesQuery = useOffices();
  const templatesQuery = useTemplates({ includeArchived: true });

  const users = usersQuery.data ?? [];
  const staff = staffQuery.data ?? [];
  const offices = officesQuery.data ?? [];
  const templates = templatesQuery.data ?? [];

  const resolveActor = (event: AuditEvent): ActorResolution => {
    if (!event.actorUserId) {
      return { kind: "system" };
    }
    const user = users.find((u) => u.id === event.actorUserId);
    const displayName = user
      ? `${user.firstName} ${user.lastName}`
      : event.actorUserId;
    return {
      kind: "user",
      displayName,
      staffContactId: event.actorStaffContactId ?? undefined,
    };
  };

  const resolveEntity = (event: AuditEvent): string => {
    const typeLabel = labelForEntityType(event.entityType);
    switch (event.entityType) {
      case "office": {
        const office = offices.find((o) => o.id === event.entityId);
        return office ? `${typeLabel}: ${office.name}` : `${typeLabel}: ${event.entityId}`;
      }
      case "permission_template": {
        const template = templates.find((t) => t.id === event.entityId);
        return template
          ? `${typeLabel}: ${template.name}`
          : `${typeLabel}: ${event.entityId}`;
      }
      case "user": {
        const user = users.find((u) => u.id === event.entityId);
        return user
          ? `${typeLabel}: ${user.firstName} ${user.lastName}`
          : `${typeLabel}: ${event.entityId}`;
      }
      case "staff": {
        const s = staff.find((st) => st.id === event.entityId);
        return s
          ? `${typeLabel}: ${s.firstName} ${s.lastName}`
          : `${typeLabel}: ${event.entityId}`;
      }
      case "organization": {
        const orgName =
          (event.metadata?.organizationName as string | undefined) ?? null;
        return orgName ? `${typeLabel}: ${orgName}` : typeLabel;
      }
      case "invitation": {
        const invitedTo =
          (event.metadata?.invitedToEmail as string | undefined) ?? null;
        return invitedTo
          ? `${typeLabel}: ${invitedTo}`
          : `${typeLabel}: ${event.entityId}`;
      }
      default:
        return `${typeLabel}: ${event.entityId}`;
    }
  };

  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[160px]">Timestamp</TableHead>
            <TableHead className="w-[180px]">Actor</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Entity</TableHead>
            <TableHead className="w-[130px]">Source</TableHead>
            <TableHead className="w-[80px] text-right">Details</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {events.map((event) => {
            const actor = resolveActor(event);
            const entityLabel = resolveEntity(event);
            const isPermissionDiff = PERMISSION_DIFF_KINDS.has(event.kind);
            const detailHref = `/settings/audit-log/${event.id}`;
            return (
              <TableRow
                key={event.id}
                className="cursor-pointer hover:bg-accent/40"
              >
                {/* Timestamp */}
                <TableCell
                  className="align-top"
                  title={formatAbsoluteTime(event.timestamp)}
                >
                  <Link
                    href={detailHref}
                    className="block text-sm focus-visible:outline-none focus-visible:underline"
                  >
                    {formatRelativeTime(event.timestamp)}
                  </Link>
                </TableCell>

                {/* Actor */}
                <TableCell className="align-top">
                  {actor.kind === "system" ? (
                    <span className="text-sm text-muted-foreground">
                      System
                    </span>
                  ) : actor.staffContactId ? (
                    <Link
                      href={`/staff/${actor.staffContactId}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-sm font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:underline"
                    >
                      {actor.displayName}
                    </Link>
                  ) : (
                    <span className="text-sm">{actor.displayName}</span>
                  )}
                </TableCell>

                {/* Action */}
                <TableCell className="align-top">
                  <Link
                    href={detailHref}
                    className="block focus-visible:outline-none focus-visible:underline"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm">
                        {labelForKind(event.kind)}
                      </span>
                      {isPermissionDiff ? (
                        <Badge
                          variant="secondary"
                          className="text-[10px] uppercase tracking-wide"
                        >
                          Diff
                        </Badge>
                      ) : null}
                    </div>
                  </Link>
                </TableCell>

                {/* Entity */}
                <TableCell className="align-top">
                  <Link
                    href={detailHref}
                    className="block text-sm text-muted-foreground focus-visible:outline-none focus-visible:underline"
                  >
                    {entityLabel}
                  </Link>
                </TableCell>

                {/* Source */}
                <TableCell className="align-top">
                  <Badge variant="outline" className="text-xs">
                    {event.source}
                  </Badge>
                </TableCell>

                {/* Details link */}
                <TableCell className="align-top text-right">
                  <Link
                    href={detailHref}
                    className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:underline"
                  >
                    View →
                  </Link>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

type ActorResolution =
  | { kind: "system" }
  | { kind: "user"; displayName: string; staffContactId?: string };
