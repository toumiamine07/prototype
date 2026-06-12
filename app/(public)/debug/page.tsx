// app/(public)/debug/page.tsx
//
// DEV-ONLY debug dump of the mock stores. Not part of any user flow.
// Mounted under the public route group so it bypasses any future auth shell.
// Route: /debug (Next.js reserves the "__"-prefixed path).
//
// Phase 6 add: dev-only "Reset onboarding" button (gated on
// NEXT_PUBLIC_DEV_ROLE_SWITCHER, same flag as the Cmd+K palette and the
// RoleBadge). Lets a reviewer replay the demo without a hard reload.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient, useMutation, useQuery } from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import { useUsers } from "@/lib/hooks/useUsers";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { useOffices } from "@/lib/hooks/useOffices";
import { useStaff } from "@/lib/hooks/useStaff";
import { useStaffRoles } from "@/lib/hooks/useStaffRoles";
import { useOnboardingDraft } from "@/lib/hooks/useOnboarding";
import { useTemplates } from "@/lib/hooks/useTemplates";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useAuditEvents, auditKeys } from "@/lib/hooks/useAuditEvents";
import { useErrorLogs } from "@/lib/hooks/useErrorLogs";
import { useTelemetry } from "@/lib/hooks/useTelemetry";
// Slice 7 / Phase 0 — CRM verification surfaces on /debug.
import { useContacts } from "@/lib/hooks/useContacts";
import { useContactTypes } from "@/lib/hooks/useContactTypes";
import { useCompanies } from "@/lib/hooks/useCompanies";
import { useCompanyTypes } from "@/lib/hooks/useCompanyTypes";
import { useStaffProfiles } from "@/lib/hooks/useStaffProfiles";
// Slice 8 / Phase 0 — RFQ verification surface on /debug.
import { useRFQs } from "@/lib/hooks/useRFQs";
import { useOpportunities } from "@/lib/hooks/useOpportunities";
import { useBids } from "@/lib/hooks/useBids";
// Slice 9 / Phase 0 — bid documents / follow-ups / reminders /
// notifications / status transitions verification.
import { useNotifications } from "@/lib/hooks/useNotifications";
import { useSession } from "@/components/app/session/SessionProvider";
import { Button } from "@/components/ui/button";
import { PERMISSION_CATALOG } from "@/lib/api/permissions";
// Slice 6 / Phase 6 — demo of the going-forward emission convention.
// Reuses the existing `office.archived` AUDIT kind so the 44-marker
// baseline is preserved (R9 PM-locked).
import { emitAudit } from "@/lib/audit/emit";

const DEV_SWITCHER_ENABLED =
  process.env.NEXT_PUBLIC_DEV_ROLE_SWITCHER === "true";

export default function DebugPage() {
  const users = useUsers();
  const org = useOrganization();
  const offices = useOffices();
  const staff = useStaff({ includeArchived: true });
  const staffRoles = useStaffRoles({ includeArchived: true });
  const draft = useOnboardingDraft();
  const templates = useTemplates({ includeArchived: true });
  // All overrides across users (read directly off the store via the
  // handler surface — Phase 0 doesn't have a per-user-listing in the
  // /debug UI, just a global dump).
  const overrides = useQuery({
    queryKey: ["debug", "allOverrides"],
    queryFn: async () => {
      const allUsers = await mockClient.listUsers();
      const lists = await Promise.all(
        allUsers.map((u) =>
          mockClient
            .listUserPermissionOverrides(u.id)
            .then((rows) => rows.map((r) => ({ ...r }))),
        ),
      );
      return lists.flat();
    },
  });

  return (
    <main className="mx-auto max-w-3xl px-6 py-10 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Mock Store Debug
        </h1>
        <p className="text-sm text-muted-foreground">
          Dev-only. Shows the current state of the in-memory mock stores.
        </p>
      </header>

      {DEV_SWITCHER_ENABLED ? <ResetOnboardingPanel /> : null}
      {DEV_SWITCHER_ENABLED ? <FireTestAuditEventPanel /> : null}

      <DebugBlock title="Users" data={users.data} pending={users.isPending} />
      <DebugBlock title="Organization" data={org.data} pending={org.isPending} />
      <DebugBlock
        title="Offices"
        data={offices.data}
        pending={offices.isPending}
      />
      <DebugBlock
        title="StaffContacts"
        data={staff.data}
        pending={staff.isPending}
      />
      <DebugBlock
        title="StaffRoles"
        data={staffRoles.data}
        pending={staffRoles.isPending}
      />
      <DebugBlock
        title="OnboardingDraft"
        data={draft.data}
        pending={draft.isPending}
      />
      {/* Slice 5 Phase 0 — permission data layer verification surfaces. */}
      <DebugBlock
        title="PermissionTemplates"
        data={templates.data}
        pending={templates.isPending}
      />
      <DebugBlock
        title="UserPermissionOverrides"
        data={overrides.data}
        pending={overrides.isPending}
      />
      <EffectivePermissionsPanel />
      {/* Slice 6 / Phase 0 — audit + errors + telemetry verification surfaces. */}
      <AuditEventsPanel />
      <ErrorLogsPanel />
      <TelemetryPanel />
      {/* Slice 7 / Phase 0 — CRM data layer verification surfaces. */}
      <CrmPanel />
      {/* Slice 8 / Phase 0 — RFQ / Opportunity / Bid verification. */}
      <RfqPanel />
      {/* Slice 9 / Phase 0 — Bids module data layer verification. */}
      <BidsModulePanel />
    </main>
  );
}

/**
 * Slice 9 / Phase 0 — Bids module verification panel.
 *
 * Shows totals + recent samples for the 5 new stores (bids extended,
 * documents, follow-up bubbles, reminders, notifications, status
 * transitions). All empty on cold start — Phase 0+1 ships ZERO seeded
 * fixtures for these. The empty counts ARE the success signal at this
 * phase: stores wired + read handlers wired + hooks wired + reset path
 * wired, with nothing seeded yet.
 *
 * Notifications panel uses the current session's user id when
 * available; otherwise renders a hint. The query is enabled-only when
 * a recipient id is known.
 */
function BidsModulePanel() {
  const bids = useBids();
  // Read directly from mockClient for the bid-child collections so we
  // get aggregate counts across all bids (the per-bid hooks scope by
  // bidId and we have no bidId at /debug load time).
  const docCount = useQuery({
    queryKey: ["debug", "documentCount"],
    queryFn: async () => {
      // Sample across all bids; Phase 0 has no seeded bids so the count
      // is trivially 0, but the wiring is exercised end-to-end.
      const allBids = await mockClient.listBids();
      let total = 0;
      for (const b of allBids) {
        total += (
          await mockClient.listDocumentsByParent({
            parentType: "bid",
            parentId: b.id,
            includeArchived: true,
            includeSuperseded: true,
          })
        ).length;
      }
      return total;
    },
  });
  const followUpCount = useQuery({
    queryKey: ["debug", "bidFollowUpCount"],
    queryFn: async () => {
      const allBids = await mockClient.listBids();
      let total = 0;
      for (const b of allBids) {
        total += (
          await mockClient.listBidFollowUpBubbles(b.id, {
            includeArchived: true,
          })
        ).length;
      }
      return total;
    },
  });
  const reminderCount = useQuery({
    queryKey: ["debug", "reminderCount"],
    queryFn: async () => {
      const allBids = await mockClient.listBids();
      let total = 0;
      for (const b of allBids) {
        total += (
          await mockClient.listRemindersByParent({
            parentType: "bid",
            parentId: b.id,
            includeCompleted: true,
            includeArchived: true,
          })
        ).length;
      }
      return total;
    },
  });
  const transitionCount = useQuery({
    queryKey: ["debug", "bidStatusTransitionCount"],
    queryFn: async () => {
      const allBids = await mockClient.listBids();
      let total = 0;
      for (const b of allBids) {
        total += (await mockClient.listBidStatusTransitions(b.id)).length;
      }
      return total;
    },
  });

  const { currentUser } = useSession();
  const notifications = useNotifications(currentUser?.id, {
    includeRead: true,
    limit: 5,
  });

  const recentBids = (bids.data ?? []).slice(0, 3).map((b) => ({
    id: b.id,
    title: b.title,
    status: b.status,
    officeId: b.officeId ?? null,
    estimatorContactId: b.estimatorContactId ?? null,
    ndaProtected: b.ndaProtected,
    recipientCount: b.proposalRecipientContactIds.length,
    archivedAt: b.archivedAt ?? null,
    createdFromOpportunityId: b.createdFromOpportunityId ?? null,
    createdFromRfqId: b.createdFromRfqId ?? null,
  }));

  const summary = {
    bids: {
      total: bids.data?.length ?? 0,
      recent: recentBids,
    },
    documents: { total: docCount.data ?? 0 },
    bidFollowUps: { total: followUpCount.data ?? 0 },
    reminders: { total: reminderCount.data ?? 0 },
    statusTransitions: { total: transitionCount.data ?? 0 },
    notifications: currentUser
      ? {
          recipient: currentUser.email,
          total: notifications.data?.length ?? 0,
          recent: notifications.data ?? [],
        }
      : "Sign in (Cmd+K) to see notifications for the current user.",
  };

  return (
    <section className="rounded-xl ring-1 ring-foreground/10 bg-card p-4">
      <h2 className="text-sm font-medium mb-1">
        Bids module (Slice 9) — Phase 0+1
      </h2>
      <p className="text-xs text-muted-foreground mb-3">
        Bid extension + 5 new stores (documents, follow-up bubbles,
        reminders, notifications, status transitions). Phase 0+1 ships
        ZERO seeded fixtures; empty counts confirm the wiring without
        committing fixture state.
      </p>
      <pre className="text-xs whitespace-pre-wrap break-all text-muted-foreground">
        {JSON.stringify(summary, null, 2)}
      </pre>
    </section>
  );
}

/**
 * Slice 8 / Phase 0 — RFQ + Opportunity + Bid verification panel.
 * Shows counts, the 3 most recent RFQs (with computed matched-sender
 * fields), and the 2 most recent Opportunities (with computed rank).
 * Surfaces let a reviewer confirm the matching + rank algorithms
 * resolved correctly at fixture seed time without opening the console.
 */
function RfqPanel() {
  const rfqs = useRFQs({ includeArchived: true });
  const opps = useOpportunities({ includeArchived: true });
  const bids = useBids();

  const recentRfqs = (rfqs.data ?? []).slice(0, 3).map((r) => ({
    id: r.id,
    subject: r.subject,
    senderEmail: r.senderEmail,
    senderName: r.senderName,
    status: r.status,
    confidence: r.matchedSenderConfidence,
    matchedContactId: r.matchedSenderContactId,
    matchedCompanyId: r.matchedSenderCompanyId,
    opportunityId: r.opportunityId,
  }));
  const recentOpps = (opps.data ?? []).slice(0, 2).map((o) => ({
    id: o.id,
    name: o.name,
    senderCompanyId: o.senderCompanyId,
    rfqIds: o.rfqIds,
    status: o.status,
    rank: o.rank,
    rankSource: o.rankSource,
    deadline: o.deadline,
  }));

  const confidenceBreakdown = (rfqs.data ?? []).reduce(
    (acc, r) => {
      const key = r.matchedSenderConfidence ?? "unset";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const summary = {
    rfqs: {
      total: rfqs.data?.length ?? 0,
      byConfidence: confidenceBreakdown,
      recent: recentRfqs,
    },
    opportunities: {
      total: opps.data?.length ?? 0,
      recent: recentOpps,
    },
    bids: {
      total: bids.data?.length ?? 0,
    },
  };

  return (
    <section className="rounded-xl ring-1 ring-foreground/10 bg-card p-4">
      <h2 className="text-sm font-medium mb-1">RFQ / Opportunity / Bid (Slice 8)</h2>
      <p className="text-xs text-muted-foreground mb-3">
        Inbound RFQ workflow data layer. Pre-computed matches and ranks
        at fixture-seed time. Phase 0 — read-only foundation.
      </p>
      <pre className="text-xs whitespace-pre-wrap break-all text-muted-foreground">
        {JSON.stringify(summary, null, 2)}
      </pre>
    </section>
  );
}

/**
 * Slice 7 / Phase 0 — single CRM panel covering contacts, companies,
 * types, staff profiles, relationships, and CRM notes counts. Single
 * panel keeps /debug compact; expand the JSON to inspect specific rows.
 */
function CrmPanel() {
  const allContacts = useContacts({ includeArchived: true });
  const contactTypes = useContactTypes({ includeArchived: true });
  const allCompanies = useCompanies({ includeArchived: true });
  const companyTypes = useCompanyTypes({ includeArchived: true });
  const profiles = useStaffProfiles();
  // Relationships + CRM notes are read directly off the mock client
  // because they don't yet have a Phase 0 list-all read hook (Phase
  // 3+ hooks scope by entity).
  const relationships = useQuery({
    queryKey: ["debug", "allContactRelationships"],
    queryFn: async () => {
      const contacts = await mockClient.listContacts({ includeArchived: true });
      const lists = await Promise.all(
        contacts.map((c) =>
          mockClient.listContactRelationships(c.id, { includeEnded: true }),
        ),
      );
      return lists.flat();
    },
  });
  const noteCounts = useQuery({
    queryKey: ["debug", "crmNoteCounts"],
    queryFn: async () => {
      // No bulk listCrmNotes — sample each entity type for counts via
      // listCrmNotes on the seeded entities. Use the loaded sets above.
      const contacts = await mockClient.listContacts({ includeArchived: true });
      const companies = await mockClient.listCompanies({
        includeArchived: true,
      });
      let contactNotes = 0;
      let companyNotes = 0;
      let officeNotes = 0;
      for (const c of contacts) {
        contactNotes += (
          await mockClient.listCrmNotes({
            entityType: "contact",
            entityId: c.id,
          })
        ).length;
      }
      for (const c of companies) {
        companyNotes += (
          await mockClient.listCrmNotes({
            entityType: "company",
            entityId: c.id,
          })
        ).length;
        const offices = await mockClient.listCompanyOffices(c.id, {
          includeArchived: true,
        });
        for (const o of offices) {
          officeNotes += (
            await mockClient.listCrmNotes({
              entityType: "company_office",
              entityId: o.id,
            })
          ).length;
        }
      }
      return { contactNotes, companyNotes, officeNotes };
    },
  });

  const summary = {
    contacts: {
      total: allContacts.data?.length ?? 0,
      recent: (allContacts.data ?? []).slice(0, 5).map((c) => ({
        id: c.id,
        name: `${c.firstName} ${c.lastName}`,
        types: c.contactTypeIds,
        status: c.status,
      })),
    },
    companies: {
      total: allCompanies.data?.length ?? 0,
      recent: (allCompanies.data ?? []).slice(0, 5).map((c) => ({
        id: c.id,
        name: c.name,
        types: c.companyTypeIds,
        status: c.status,
      })),
    },
    contactTypesCount: contactTypes.data?.length ?? 0,
    companyTypesCount: companyTypes.data?.length ?? 0,
    staffProfilesCount: profiles.data?.length ?? 0,
    contactRelationshipsTotal: relationships.data?.length ?? 0,
    contactRelationshipsCurrent: (relationships.data ?? []).filter(
      (r) => r.endedAt === undefined || r.endedAt === null,
    ).length,
    crmNotes: noteCounts.data ?? "loading...",
  };

  return (
    <section className="rounded-xl ring-1 ring-foreground/10 bg-card p-4">
      <h2 className="text-sm font-medium mb-1">CRM (Slice 7)</h2>
      <p className="text-xs text-muted-foreground mb-3">
        Contacts, companies, types, staff profiles, relationships, and CRM
        notes. Phase 0+1 — foundation + Slice 3 hybrid migration.
      </p>
      <pre className="text-xs whitespace-pre-wrap break-all text-muted-foreground">
        {JSON.stringify(summary, null, 2)}
      </pre>
    </section>
  );
}

/**
 * Slice 6 / Phase 0 — Audit events panel.
 * Shows total count + 5 newest events (deserialized from JSON).
 */
function AuditEventsPanel() {
  const audits = useAuditEvents();
  const all = audits.data ?? [];
  const recent = all.slice(0, 5);
  return (
    <section className="rounded-xl ring-1 ring-foreground/10 bg-card p-4">
      <h2 className="text-sm font-medium mb-1">Audit events</h2>
      <p className="text-xs text-muted-foreground mb-3">
        Total: {audits.isPending ? "..." : all.length}. Showing 5 most recent.
      </p>
      {audits.isPending ? (
        <p className="text-xs text-muted-foreground">Loading...</p>
      ) : (
        <pre className="text-xs whitespace-pre-wrap break-all text-muted-foreground">
          {JSON.stringify(recent, null, 2)}
        </pre>
      )}
    </section>
  );
}

/**
 * Slice 6 / Phase 0 — Error logs panel.
 * Empty on cold start; populates organically via captureError().
 */
function ErrorLogsPanel() {
  const errors = useErrorLogs();
  const all = errors.data ?? [];
  const recent = all.slice(0, 5);
  return (
    <section className="rounded-xl ring-1 ring-foreground/10 bg-card p-4">
      <h2 className="text-sm font-medium mb-1">Error logs</h2>
      <p className="text-xs text-muted-foreground mb-3">
        Total: {errors.isPending ? "..." : all.length}. Showing 5 most recent.
      </p>
      {errors.isPending ? (
        <p className="text-xs text-muted-foreground">Loading...</p>
      ) : all.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No errors logged. captureError() calls populate this list.
        </p>
      ) : (
        <pre className="text-xs whitespace-pre-wrap break-all text-muted-foreground">
          {JSON.stringify(recent, null, 2)}
        </pre>
      )}
    </section>
  );
}

/**
 * Slice 6 / Phase 0 — Telemetry snapshot panel.
 * Renders the result of useTelemetry() — derived counters from existing
 * stores. Logins shows "n/a (no auth)" per PRD §11.
 */
function TelemetryPanel() {
  const t = useTelemetry();
  return (
    <section className="rounded-xl ring-1 ring-foreground/10 bg-card p-4">
      <h2 className="text-sm font-medium mb-1">Telemetry snapshot</h2>
      <p className="text-xs text-muted-foreground mb-3">
        Derived point-in-time counters. Refreshes on mount.
      </p>
      {t.isLoading ? (
        <p className="text-xs text-muted-foreground">Loading...</p>
      ) : (
        <pre className="text-xs whitespace-pre-wrap break-all text-muted-foreground">
          {JSON.stringify(
            {
              logins:
                t.loginsTotal === null
                  ? "n/a (no auth)"
                  : t.loginsTotal,
              staff: {
                active: t.staffActive,
                inactive: t.staffInactive,
                archived: t.staffArchived,
                total: t.staffTotal,
              },
              users: {
                active: t.activeUsersCount,
                suspended: t.suspendedUsersCount,
              },
              invitations: {
                pending: t.invitationsPending,
                total: t.invitationsTotal,
              },
              permissions: {
                templates: t.permissionTemplatesCount,
                directOverrides: t.directOverridesCount,
              },
              offices: {
                active: t.officesActive,
                archived: t.officesArchived,
              },
              auditEvents: t.auditEventsCount,
              errorLogs: t.errorLogsCount,
              lastUpdate: t.lastUpdate,
            },
            null,
            2,
          )}
        </pre>
      )}
    </section>
  );
}

/**
 * Slice 5 Phase 0 — render the currently signed-in user's effective
 * permissions as a table. Without UI yet, this is the verification
 * surface for the resolver. If no user is signed in, surfaces a hint.
 */
function EffectivePermissionsPanel() {
  const { currentUser } = useSession();
  const { permissions, isLoading } = useEffectivePermissions();

  if (!currentUser) {
    return (
      <section className="rounded-xl ring-1 ring-foreground/10 bg-card p-4">
        <h2 className="text-sm font-medium mb-2">
          Effective Permissions for Current User
        </h2>
        <p className="text-xs text-muted-foreground">
          No user signed in. Sign in (Cmd+K dev switcher) to see resolved
          effective permissions.
        </p>
      </section>
    );
  }

  if (isLoading || !permissions) {
    return (
      <section className="rounded-xl ring-1 ring-foreground/10 bg-card p-4">
        <h2 className="text-sm font-medium mb-2">
          Effective Permissions for Current User
        </h2>
        <p className="text-xs text-muted-foreground">Loading...</p>
      </section>
    );
  }

  return (
    <section className="rounded-xl ring-1 ring-foreground/10 bg-card p-4">
      <h2 className="text-sm font-medium mb-1">
        Effective Permissions for Current User
      </h2>
      <p className="text-xs text-muted-foreground mb-3">
        Signed in as {currentUser.firstName} {currentUser.lastName}{" "}
        (template: {currentUser.permissionTemplateId ?? "none"}).
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="text-muted-foreground">
            <tr className="border-b border-foreground/10">
              <th className="text-left py-1 pr-3">Permission</th>
              <th className="text-left py-1 pr-3">State</th>
              <th className="text-left py-1">Source</th>
            </tr>
          </thead>
          <tbody>
            {PERMISSION_CATALOG.map((def) => {
              const eff = permissions.get(def.id);
              if (!eff) return null;
              return (
                <tr key={def.id} className="border-b border-foreground/5">
                  <td className="py-1 pr-3 font-mono">{def.id}</td>
                  <td className="py-1 pr-3">{eff.state}</td>
                  <td className="py-1 text-muted-foreground">{eff.source}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Slice 6 / Phase 6 — Going-forward emission convention demo.
 *
 * Single-click demo that fires a real `emitAudit(...)` call end-to-end:
 *   - Reuses the existing `office.archived` AUDIT kind (44-marker
 *     baseline preserved — R9 PM-locked).
 *   - `entityId: 'demo-office'` + `source: 'debug'` + `metadata.demo: true`
 *     so the seeded historical archive event (Slice 2 demo office) and
 *     the opportunistic real `archiveOffice` activation events are easy
 *     to tell apart in the viewer.
 *   - `actorUserId` resolved from the current session so Cmd+K → Toumi
 *     attributes the demo event to Toumi, not Jeff.
 *   - Invalidates the audit-log query cache after firing so a quick
 *     navigation to `/settings/audit-log` shows the new row immediately
 *     without a hard reload.
 *
 * Visible only when `NEXT_PUBLIC_DEV_ROLE_SWITCHER === 'true'` (matches
 * the existing `/debug` dev-tool gating pattern — Reset onboarding is
 * gated the same way).
 */
function FireTestAuditEventPanel() {
  const { currentUser } = useSession();
  const qc = useQueryClient();
  const [confirmation, setConfirmation] = useState<string | null>(null);

  function handleFire() {
    const event = emitAudit({
      kind: "office.archived",
      actorUserId: currentUser?.id ?? null,
      entityType: "office",
      entityId: "demo-office",
      source: "debug",
      metadata: { demo: true, firedFrom: "/debug" },
    });
    // Invalidate the audit-log cache so the new event appears at the top
    // of `/settings/audit-log` on next visit without a hard reload.
    qc.invalidateQueries({ queryKey: auditKeys.all });
    setConfirmation(
      `Audit event fired (id: ${event.id}). Check /settings/audit-log.`,
    );
  }

  return (
    <section className="rounded-xl border border-dashed bg-muted/20 p-4 space-y-3">
      <div className="space-y-1">
        <h2 className="text-sm font-medium">Fire test audit event</h2>
        <p className="text-xs text-muted-foreground">
          Dev-only. Demonstrates the Slice 6+ going-forward emission
          convention: emits a real{" "}
          <code className="font-mono">emitAudit(...)</code> call with the
          existing <code className="font-mono">office.archived</code> kind
          (no new kind introduced; 44-marker baseline preserved).
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={handleFire}>
        Fire test audit event
      </Button>
      {confirmation ? (
        <p
          className="text-xs text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          {confirmation}
        </p>
      ) : null}
    </section>
  );
}

function ResetOnboardingPanel() {
  const router = useRouter();
  const qc = useQueryClient();
  const { signOut } = useSession();
  const resetMutation = useMutation({
    mutationFn: () => mockClient.resetOnboarding(),
    onSuccess: () => {
      // Clear the cache so all consumers re-read from the now-seeded stores.
      qc.clear();
      // Drop the session so the user lands on /' cleanly (no stale identity
      // pointing at a now-re-seeded record).
      signOut();
      router.push("/");
    },
  });

  function handleReset() {
    const ok = window.confirm(
      "Reset onboarding?\n\nThis wipes the organization, offices, the onboarding draft, and resets all seeded users back to their starting state. You will be signed out.\n\nContinue?",
    );
    if (!ok) return;
    resetMutation.mutate();
  }

  return (
    <section className="rounded-xl border border-dashed bg-muted/20 p-4 space-y-3">
      <div className="space-y-1">
        <h2 className="text-sm font-medium">Reset onboarding</h2>
        <p className="text-xs text-muted-foreground">
          Dev-only. Wipes all onboarding state back to seed so the demo can be
          replayed. Routes back to the sign-in screen on success.
        </p>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={handleReset}
        disabled={resetMutation.isPending}
      >
        {resetMutation.isPending ? "Resetting..." : "Reset onboarding"}
      </Button>
    </section>
  );
}

function DebugBlock({
  title,
  data,
  pending,
}: {
  title: string;
  data: unknown;
  pending: boolean;
}) {
  return (
    <section className="rounded-xl ring-1 ring-foreground/10 bg-card p-4">
      <h2 className="text-sm font-medium mb-2">{title}</h2>
      {pending ? (
        <p className="text-xs text-muted-foreground">Loading...</p>
      ) : (
        <pre className="text-xs whitespace-pre-wrap break-all text-muted-foreground">
          {JSON.stringify(data, null, 2)}
        </pre>
      )}
    </section>
  );
}
