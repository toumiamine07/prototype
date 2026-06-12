// app/(app)/settings/audit-log/[eventId]/_components/AuditEventDetailPage.tsx
//
// Slice 6 / Phase 2 — Audit event detail surface.
//
// Renders the full event metadata as a series of cards. For permission-
// change events, the PermissionDiffCard renders the before/after side-
// by-side. Read-only — audit events are immutable per PRD §13 #12.
//
// Sectioned layout (top → bottom):
//   1. Back link    — "← Back to audit log" → /settings/audit-log
//   2. Header card  — event id (small/muted/mono) + action label (large)
//                     + timestamp (relative + absolute tooltip) + Seeded
//                     badge if metadata.seeded === true
//   3. Actor card   — avatar + name + role label; "System" treatment for
//                     null actorUserId; staff link when actorStaffContactId
//                     resolves; defensive "Unknown actor" fallback
//   4. Entity card  — entity type + name + entity detail link where
//                     applicable; defensive "type + id" fallback
//   5. Context card — Organization (from useOrganization) + Office context
//                     + Source module badge + Session/IP/Device "(not
//                     captured)"
//   6. Permission diff card (CONDITIONAL) — only for permission-change
//                     kinds; sourced from metadata.changedPermissions
//   7. Raw metadata card — full pretty-printed JSON dump of the event
//                     for support transparency
//
// Defensive behaviors:
//   - Actor user not found → "Unknown actor (id: ...)"
//   - Entity store lookup misses → fallback to "type + id"
//   - metadata absent → raw card shows "(none)"; diff card omitted
//   - office context id without office record → show id, no link
//
// Entity-detail link map (where a destination exists in the prototype):
//   - office               → /settings/offices (no dedicated detail page)
//   - office_type          → /settings/office-types
//   - staff                → /staff/[id]
//   - staff_role           → /settings/staff-roles
//   - user (linked staff)  → /staff/[linkedStaffId]
//   - permission_template  → /settings/permission-templates/[id]
//   - user_permission      → no dedicated page; id shown
//   - invitation           → no dedicated page; id shown
//   - organization         → no dedicated page; org name shown

"use client";

import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import { useOffices } from "@/lib/hooks/useOffices";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { useStaff } from "@/lib/hooks/useStaff";
import { useTemplates } from "@/lib/hooks/useTemplates";
import { useUsers } from "@/lib/hooks/useUsers";
import type { AuditEvent, User, UserRole } from "@/lib/api/types";
import {
  labelForEntityType,
  labelForKind,
} from "@/app/(app)/settings/audit-log/_lib/actionLabels";
import {
  PERMISSION_DIFF_KINDS,
  PermissionDiffCard,
} from "./PermissionDiffCard";

interface AuditEventDetailPageProps {
  event: AuditEvent;
}

const ROLE_LABELS: Record<UserRole, string> = {
  org_admin: "Org Admin",
  internal_myte_admin: "Internal Myte Admin",
  internal_test: "Internal Test User",
  linked_user: "Linked User",
};

function initials(firstName?: string, lastName?: string): string {
  const a = firstName?.[0] ?? "";
  const b = lastName?.[0] ?? "";
  return `${a}${b}`.toUpperCase() || "?";
}

export function AuditEventDetailPage({ event }: AuditEventDetailPageProps) {
  const usersQuery = useUsers();
  const staffQuery = useStaff({ includeArchived: true });
  const officesQuery = useOffices();
  const templatesQuery = useTemplates({ includeArchived: true });
  const orgQuery = useOrganization();

  const users = usersQuery.data ?? [];
  const staff = staffQuery.data ?? [];
  const offices = officesQuery.data ?? [];
  const templates = templatesQuery.data ?? [];
  const org = orgQuery.data;

  const actorUser: User | undefined = event.actorUserId
    ? users.find((u) => u.id === event.actorUserId)
    : undefined;

  const actorStaff = event.actorStaffContactId
    ? staff.find((s) => s.id === event.actorStaffContactId)
    : undefined;

  const officeContext = event.officeContextId
    ? offices.find((o) => o.id === event.officeContextId)
    : undefined;

  const isSeeded = event.metadata?.seeded === true;
  const isPermissionDiff = PERMISSION_DIFF_KINDS.has(event.kind);

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      {/* 1. Back link */}
      <Link
        href="/settings/audit-log"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        ← Back to audit log
      </Link>

      {/* 2. Header card — event id + action label + timestamp + seeded badge */}
      <Card>
        <CardContent className="space-y-3 px-6 py-6">
          <p className="text-[11px] font-mono uppercase tracking-wide text-muted-foreground">
            {event.id}
          </p>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-semibold tracking-tight">
              {labelForKind(event.kind)}
            </h1>
            {isSeeded ? (
              <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
                Seeded event
              </Badge>
            ) : null}
            {isPermissionDiff ? (
              <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
                Diff
              </Badge>
            ) : null}
          </div>
          <p
            className="text-sm text-muted-foreground"
            title={formatAbsoluteTime(event.timestamp)}
          >
            {formatRelativeTime(event.timestamp)} ·{" "}
            <span className="font-mono">{formatAbsoluteTime(event.timestamp)}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            Kind:{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-[11px]">
              {event.kind}
            </code>
          </p>
        </CardContent>
      </Card>

      {/* 3. Actor card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Actor</CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6">
          {event.actorUserId === null || event.actorUserId === undefined ? (
            // ----- System actor (no actor user) -----
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarFallback className="bg-muted text-muted-foreground">
                  SYS
                </AvatarFallback>
              </Avatar>
              <div className="space-y-0.5">
                <p className="text-sm font-medium">System</p>
                <p className="text-xs text-muted-foreground">
                  No user actor — system-emitted event.
                </p>
              </div>
            </div>
          ) : actorUser ? (
            // ----- Real user actor -----
            <div className="flex items-start gap-3">
              <Avatar>
                {actorUser.profilePictureUrl ? (
                  <AvatarImage
                    src={actorUser.profilePictureUrl}
                    alt={`${actorUser.firstName} ${actorUser.lastName}`}
                  />
                ) : null}
                <AvatarFallback>
                  {initials(actorUser.firstName, actorUser.lastName)}
                </AvatarFallback>
              </Avatar>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  {actorStaff ? (
                    <Link
                      href={`/staff/${actorStaff.id}`}
                      className="text-sm font-medium hover:underline"
                    >
                      {actorUser.firstName} {actorUser.lastName}
                    </Link>
                  ) : (
                    <span className="text-sm font-medium">
                      {actorUser.firstName} {actorUser.lastName}
                    </span>
                  )}
                  <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
                    {ROLE_LABELS[actorUser.role] ?? actorUser.role}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {actorUser.email}
                </p>
                {actorStaff ? (
                  <p className="text-xs text-muted-foreground">
                    Linked staff:{" "}
                    <Link
                      href={`/staff/${actorStaff.id}`}
                      className="underline hover:text-foreground"
                    >
                      {actorStaff.firstName} {actorStaff.lastName}
                    </Link>
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No linked staff record.
                  </p>
                )}
              </div>
            </div>
          ) : (
            // ----- Defensive: actorUserId set but user not found -----
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarFallback>?</AvatarFallback>
              </Avatar>
              <div className="space-y-0.5">
                <p className="text-sm font-medium">Unknown actor</p>
                <p className="text-xs text-muted-foreground">
                  Actor user id:{" "}
                  <code className="rounded bg-muted px-1.5 py-0.5 text-[11px]">
                    {event.actorUserId}
                  </code>
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 4. Entity card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Entity</CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6 space-y-2">
          <EntityResolution
            event={event}
            offices={offices}
            templates={templates}
            users={users}
            staff={staff}
          />
        </CardContent>
      </Card>

      {/* 5. Context card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Context</CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6 space-y-3">
          <ContextRow label="Organization">
            <span className="text-sm">
              {org?.name ?? org?.legalName ?? event.organizationId}
            </span>
          </ContextRow>
          <ContextRow label="Office context">
            {event.officeContextId ? (
              officeContext ? (
                <Link
                  href="/settings/offices"
                  className="text-sm underline hover:text-foreground"
                >
                  {officeContext.name}
                </Link>
              ) : (
                <span className="text-sm text-muted-foreground">
                  <code className="rounded bg-muted px-1.5 py-0.5 text-[11px]">
                    {event.officeContextId}
                  </code>{" "}
                  <span className="italic">(not found)</span>
                </span>
              )
            ) : (
              <span className="text-sm text-muted-foreground">—</span>
            )}
          </ContextRow>
          <ContextRow label="Source module">
            <Badge variant="outline" className="text-xs">
              {event.source}
            </Badge>
          </ContextRow>
          <ContextRow label="Session">
            <span className="text-sm text-muted-foreground italic">
              (not captured)
            </span>
          </ContextRow>
          <ContextRow label="IP address">
            <span className="text-sm text-muted-foreground italic">
              (not captured)
            </span>
          </ContextRow>
          <ContextRow label="Device">
            <span className="text-sm text-muted-foreground italic">
              (not captured)
            </span>
          </ContextRow>
        </CardContent>
      </Card>

      {/* 6. Permission diff card (conditional) */}
      {isPermissionDiff ? (
        <PermissionDiffCard
          changedPermissions={event.metadata?.changedPermissions}
        />
      ) : null}

      {/* 7. Raw metadata / full event JSON */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Raw event data</CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6 space-y-2">
          <p className="text-xs text-muted-foreground">
            Full event payload for support / debugging.
          </p>
          {event.metadata === undefined || event.metadata === null ? (
            <p className="text-xs text-muted-foreground italic">
              No metadata captured on this event. Full event payload below.
            </p>
          ) : null}
          <pre className="rounded-lg border bg-muted/30 px-4 py-3 text-[11px] font-mono whitespace-pre-wrap break-words leading-relaxed">
            {JSON.stringify(event, null, 2)}
          </pre>
        </CardContent>
      </Card>

      {/* Bottom back link — convenient for tall pages */}
      <Link
        href="/settings/audit-log"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        ← Back to audit log
      </Link>
    </main>
  );
}

// ---------- Sub-components -------------------------------------------------

function ContextRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[140px_1fr] items-center gap-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <div>{children}</div>
    </div>
  );
}

interface EntityResolutionProps {
  event: AuditEvent;
  offices: ReturnType<typeof useOffices>["data"] extends infer T
    ? T extends undefined
      ? never[]
      : NonNullable<T>
    : never[];
  templates: ReturnType<typeof useTemplates>["data"] extends infer T
    ? T extends undefined
      ? never[]
      : NonNullable<T>
    : never[];
  users: User[];
  staff: ReturnType<typeof useStaff>["data"] extends infer T
    ? T extends undefined
      ? never[]
      : NonNullable<T>
    : never[];
}

function EntityResolution({
  event,
  offices,
  templates,
  users,
  staff,
}: EntityResolutionProps) {
  const typeLabel = labelForEntityType(event.entityType);

  switch (event.entityType) {
    case "office": {
      const office = offices.find((o) => o.id === event.entityId);
      return (
        <EntityRow
          typeLabel={typeLabel}
          name={office?.name}
          entityId={event.entityId}
          link={office ? "/settings/offices" : undefined}
        />
      );
    }
    case "office_type": {
      return (
        <EntityRow
          typeLabel={typeLabel}
          name={
            (event.metadata?.officeTypeName as string | undefined) ?? undefined
          }
          entityId={event.entityId}
          link="/settings/office-types"
        />
      );
    }
    case "staff": {
      const s = staff.find((st) => st.id === event.entityId);
      const name = s ? `${s.firstName} ${s.lastName}` : undefined;
      return (
        <EntityRow
          typeLabel={typeLabel}
          name={name}
          entityId={event.entityId}
          link={s ? `/staff/${s.id}` : undefined}
        />
      );
    }
    case "staff_role": {
      // Slice 9.8 / Phase 6 — Roles list lives on the unified Roles &
      // Permissions surface now. The old `/settings/staff-roles` URL
      // still redirects here, but the canonical link is direct.
      return (
        <EntityRow
          typeLabel={typeLabel}
          name={
            (event.metadata?.roleName as string | undefined) ?? undefined
          }
          entityId={event.entityId}
          link="/settings/roles-and-permissions/roles"
        />
      );
    }
    case "user": {
      const u = users.find((x) => x.id === event.entityId);
      const name = u ? `${u.firstName} ${u.lastName}` : undefined;
      // If this user has a linked staff record, link to that detail page.
      const linkedStaff = u
        ? staff.find((st) => st.linkedUserId === u.id)
        : undefined;
      return (
        <EntityRow
          typeLabel={typeLabel}
          name={name}
          entityId={event.entityId}
          link={linkedStaff ? `/staff/${linkedStaff.id}` : undefined}
        />
      );
    }
    case "permission_template": {
      // Slice 9.8 / Phase 6 — Templates are no longer surfaced as
      // standalone entities in the UI; their permissions are managed
      // through the linked role on the unified surface. If the
      // template maps to a role (`defaultForRoleId`), deep-link to
      // that role's detail; otherwise fall back to the Roles list.
      const t = templates.find((tt) => tt.id === event.entityId);
      const linkedRoleId = t?.defaultForRoleId ?? undefined;
      return (
        <EntityRow
          typeLabel={typeLabel}
          name={t?.name}
          entityId={event.entityId}
          link={
            linkedRoleId
              ? `/settings/roles-and-permissions/roles/${linkedRoleId}`
              : t
                ? "/settings/roles-and-permissions/roles"
                : undefined
          }
        />
      );
    }
    case "user_permission": {
      // No dedicated detail page; show entity id only.
      return (
        <EntityRow
          typeLabel={typeLabel}
          name={undefined}
          entityId={event.entityId}
        />
      );
    }
    case "invitation": {
      const invitedTo =
        (event.metadata?.invitedToEmail as string | undefined) ?? undefined;
      return (
        <EntityRow
          typeLabel={typeLabel}
          name={invitedTo}
          entityId={event.entityId}
        />
      );
    }
    case "organization": {
      const orgName =
        (event.metadata?.organizationName as string | undefined) ?? undefined;
      return (
        <EntityRow
          typeLabel={typeLabel}
          name={orgName}
          entityId={event.entityId}
        />
      );
    }
    default:
      return (
        <EntityRow
          typeLabel={typeLabel}
          name={undefined}
          entityId={event.entityId}
        />
      );
  }
}

function EntityRow({
  typeLabel,
  name,
  entityId,
  link,
}: {
  typeLabel: string;
  name?: string;
  entityId: string;
  link?: string;
}) {
  return (
    <div className="space-y-1">
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        {typeLabel}
      </p>
      <div className="flex items-center gap-2 flex-wrap">
        {name ? (
          link ? (
            <Link href={link} className="text-sm font-medium hover:underline">
              {name}
            </Link>
          ) : (
            <span className="text-sm font-medium">{name}</span>
          )
        ) : (
          <span className="text-sm text-muted-foreground italic">
            (name not resolvable)
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Id:{" "}
        <code className="rounded bg-muted px-1.5 py-0.5 text-[11px]">
          {entityId}
        </code>
      </p>
    </div>
  );
}
