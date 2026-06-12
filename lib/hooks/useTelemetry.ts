// lib/hooks/useTelemetry.ts
//
// Slice 6 / Phase 0 — Derived telemetry counters.
//
// `useTelemetry()` composes existing domain hooks into a single
// point-in-time counter snapshot. No separate query / cache; the
// snapshot recomputes from the latest store reads on every mount.
// Per PRD §3.3 + plan §2.6: simple aggregation, no time-series,
// no charts.
//
// LOGINS COUNTER:
//   The PRD's "logins" counter is deferred per §11 (no auth in Lite
//   mode). Phase 3 (`/settings/telemetry` viewer) renders this as
//   "n/a (no auth)" rather than `0` — `loginsTotal` is `null` here
//   to give the viewer a deliberate "unavailable" signal, not a
//   numeric zero that could mislead.
//
// FRESHNESS:
//   `lastUpdate` is the ISO timestamp at hook resolve time. The
//   telemetry page renders this as "Last update {relative}". With
//   ~4 users + 5 templates + small fixtures, recomputation cost is
//   trivial; no memoization needed (plan R8).
//
// NOTE — error-log + audit-log counts:
//   Included for symmetry with `/debug` and the Phase 3 viewer's
//   foundation row. The Phase 3 PRD §6.3 calls out 5 cards (Logins,
//   Staff, Permissions, Offices, Invitations); audit + errors counts
//   surface in `/debug` snapshot first and may be promoted into a
//   6th card in a future slice if PM requests it.

"use client";

import { useUsers } from "@/lib/hooks/useUsers";
import { useStaff } from "@/lib/hooks/useStaff";
import { useOffices } from "@/lib/hooks/useOffices";
import { useTemplates } from "@/lib/hooks/useTemplates";
import { useInvitations } from "@/lib/hooks/useInvitations";
import { useAuditEvents } from "@/lib/hooks/useAuditEvents";
import { useErrorLogs } from "@/lib/hooks/useErrorLogs";
import { useQuery } from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";

export interface TelemetrySnapshot {
  // Logins
  /** Deferred per PRD §11 — no auth in Lite mode. */
  loginsTotal: number | null;

  // Staff
  staffActive: number;
  staffInactive: number;
  staffArchived: number;
  staffTotal: number;

  // Invitations
  invitationsPending: number;
  invitationsTotal: number;

  // Users
  activeUsersCount: number;
  suspendedUsersCount: number;

  // Permissions
  permissionTemplatesCount: number;
  directOverridesCount: number;

  // Offices
  officesActive: number;
  officesArchived: number;

  // Audit + errors (foundation row — surfaces on /debug in Phase 0)
  auditEventsCount: number;
  errorLogsCount: number;

  /** ISO timestamp at hook resolve time. */
  lastUpdate: string;

  /** True until every contributing query has resolved at least once. */
  isLoading: boolean;
}

/** Aggregate query for all overrides across users — same pattern as /debug. */
function useAllOverrides() {
  return useQuery({
    queryKey: ["telemetry", "allOverrides"],
    queryFn: async () => {
      const allUsers = await mockClient.listUsers();
      const lists = await Promise.all(
        allUsers.map((u) => mockClient.listUserPermissionOverrides(u.id)),
      );
      return lists.flat();
    },
  });
}

export function useTelemetry(): TelemetrySnapshot {
  const users = useUsers();
  const staff = useStaff({ includeArchived: true });
  const offices = useOffices();
  const templates = useTemplates({ includeArchived: true });
  const invitations = useInvitations();
  const audits = useAuditEvents();
  const errors = useErrorLogs();
  const overrides = useAllOverrides();

  const isLoading =
    users.isLoading ||
    staff.isLoading ||
    offices.isLoading ||
    templates.isLoading ||
    invitations.isLoading ||
    audits.isLoading ||
    errors.isLoading ||
    overrides.isLoading;

  // Users
  const allUsers = users.data ?? [];
  const activeUsersCount = allUsers.filter((u) => u.state === "activated").length;
  const suspendedUsersCount = allUsers.filter(
    (u) => u.state === "suspended",
  ).length;

  // Staff
  const allStaff = staff.data ?? [];
  const staffActive = allStaff.filter((s) => s.status === "active").length;
  const staffInactive = allStaff.filter((s) => s.status === "inactive").length;
  const staffArchived = allStaff.filter((s) => s.status === "archived").length;

  // Invitations: pending = not accepted AND not cancelled.
  const allInvites = invitations.data ?? [];
  const invitationsPending = allInvites.filter(
    (i) => !i.acceptedAt && !i.cancelledAt,
  ).length;

  // Templates: active only.
  const allTemplates = templates.data ?? [];
  const permissionTemplatesCount = allTemplates.filter(
    (t) => t.status === "active",
  ).length;

  // Offices.
  const allOffices = offices.data ?? [];
  const officesActive = allOffices.filter((o) => o.status === "active").length;
  const officesArchived = allOffices.filter(
    (o) => o.status === "archived",
  ).length;

  return {
    loginsTotal: null,
    staffActive,
    staffInactive,
    staffArchived,
    staffTotal: allStaff.length,
    invitationsPending,
    invitationsTotal: allInvites.length,
    activeUsersCount,
    suspendedUsersCount,
    permissionTemplatesCount,
    directOverridesCount: (overrides.data ?? []).length,
    officesActive,
    officesArchived,
    auditEventsCount: (audits.data ?? []).length,
    errorLogsCount: (errors.data ?? []).length,
    lastUpdate: new Date().toISOString(),
    isLoading,
  };
}
