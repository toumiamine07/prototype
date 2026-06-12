// app/(app)/settings/telemetry/_components/TelemetryCardGrid.tsx
//
// Slice 6 / Phase 3 — grouped counter-card grid for `/settings/telemetry`.
//
// Six logical groups per task spec (PRD §6.3 + the implementor brief
// expanding the PRD's 5-card minimum to 6 themed groups for richer
// PM demoability):
//
//   1. Users & Identity   — Logins ("n/a"), Active users, Suspended users
//   2. Staff              — Active / Archived / Total
//   3. Invitations        — Pending / Total sent
//   4. Permissions        — Templates / Direct overrides
//   5. Offices            — Active / Archived
//   6. Governance         — Audit events / Error logs
//
// Each group renders a small section header followed by a responsive
// card row. The full container is a single `<section>` stack so the
// page can place a single header + helper above and a single refresh
// footer below.
//
// Responsive grid (per task spec):
//   - 1 column on mobile (default)
//   - 2 columns on `sm:`
//   - 3 columns on `lg:`
//
// 4-column-desktop was offered as an option in the task spec; chose
// 3 because every group has 2 or 3 cards — 3 fills cleanly without
// stretching, and the page already constrains max-width to keep the
// reading rhythm calm.

"use client";

import type { TelemetrySnapshot } from "@/lib/hooks/useTelemetry";
import { TelemetryCard } from "./TelemetryCard";

interface TelemetryCardGridProps {
  telemetry: TelemetrySnapshot;
}

export function TelemetryCardGrid({ telemetry }: TelemetryCardGridProps) {
  return (
    <div className="space-y-8">
      <Group title="Users & Identity">
        <TelemetryCard
          variant="muted"
          value="n/a"
          label="Logins"
          helper="Will appear when a real auth layer ships."
        />
        <TelemetryCard
          value={telemetry.activeUsersCount}
          label="Active users"
          helper="Users currently activated."
        />
        <TelemetryCard
          value={telemetry.suspendedUsersCount}
          label="Suspended users"
          helper="Activated users currently suspended."
        />
      </Group>

      <Group title="Staff">
        <TelemetryCard
          value={telemetry.staffActive}
          label="Active staff"
          helper="Staff records not archived."
        />
        <TelemetryCard
          value={telemetry.staffArchived}
          label="Archived staff"
          helper="Archive-only — never deleted."
        />
        <TelemetryCard
          value={telemetry.staffTotal}
          label="Total staff"
          helper="All staff records, archived included."
        />
      </Group>

      <Group title="Invitations">
        <TelemetryCard
          value={telemetry.invitationsPending}
          label="Pending invitations"
          helper="Invitations awaiting acceptance."
        />
        <TelemetryCard
          value={telemetry.invitationsTotal}
          label="Total invitations sent"
          helper="Lifetime invitations sent."
        />
      </Group>

      <Group title="Permissions">
        <TelemetryCard
          value={telemetry.permissionTemplatesCount}
          label="Permission templates"
          helper="Active templates."
        />
        <TelemetryCard
          value={telemetry.directOverridesCount}
          label="Direct overrides"
          helper="Per-user permission overrides across all users."
        />
      </Group>

      <Group title="Offices">
        <TelemetryCard
          value={telemetry.officesActive}
          label="Active offices"
          helper="Offices currently in service."
        />
        <TelemetryCard
          value={telemetry.officesArchived}
          label="Archived offices"
          helper="Archive-only — never deleted."
        />
      </Group>

      <Group title="Governance">
        <TelemetryCard
          value={telemetry.auditEventsCount}
          label="Audit events"
          helper="Total events in the audit log."
        />
        <TelemetryCard
          value={telemetry.errorLogsCount}
          label="Error logs"
          helper="Total client-side errors captured."
        />
      </Group>
    </div>
  );
}

function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {children}
      </div>
    </section>
  );
}
