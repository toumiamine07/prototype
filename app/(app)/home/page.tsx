// app/(app)/home/page.tsx
//
// Slice 9.6 / Phase 2 — Real daily-ops dashboard.
//
// Replaces the Phase 1 placeholder with the full /home surface:
//   1. Soft onboarding banner (only while setup is incomplete)
//   2. Page header — H1 "Home" + greeting + right-aligned Quick Actions
//   3. KPI strip — 5 cards (active bids, RFQ inbox, live opportunities,
//      my reminders, unread notifications)
//   4. 2-col grid below lg — My Work (2/3) + Activity Feed (1/3);
//      stacked on smaller widths.
//
// Hook field-name deviations from the plan are documented inline:
//   - `Reminder.ownerUserId` (not `recipientUserId`) — verified in types.
//   - Mention notification kind is `"bid.mentioned_in_note"` (not "mention").
//   - "Active bids" uses BidStatus enum literally; opportunity statuses
//     pulled straight from the OpportunityStatus union (`new`,
//     `under_review`, `partially_accepted`); RFQ inbox uses `new` and
//     `needs_review` (the actual RFQStatus values — the plan's
//     `triaging` is not in the union).
//
// Wrapped in HomeGuard (no-session redirect only).

"use client";

import { useMemo } from "react";
import {
  Bell,
  BellRing,
  Inbox,
  Hammer,
  Mail,
  Plus,
  Sparkles,
  UserPlus,
} from "lucide-react";

import { HomeGuard } from "@/app/(app)/home/_components/HomeGuard";
import { OnboardingBanner } from "@/components/app/home/OnboardingBanner";
import { KpiCard } from "@/components/app/home/KpiCard";
import { KpiStrip } from "@/components/app/home/KpiStrip";
import { QuickActions } from "@/components/app/home/QuickActions";
import { MyWorkPanel } from "@/components/app/home/MyWorkPanel";
import { ActivityFeed } from "@/components/app/home/ActivityFeed";
import { useSession } from "@/components/app/session/SessionProvider";
import { useBids } from "@/lib/hooks/useBids";
import { useRFQs } from "@/lib/hooks/useRFQs";
import { useOpportunities } from "@/lib/hooks/useOpportunities";
import { useRemindersForRecipient } from "@/lib/hooks/useReminders";
import { useNotifications } from "@/lib/hooks/useNotifications";

const ADMIN_ROLES = new Set(["org_admin", "internal_myte_admin"]);

export default function HomePage() {
  return (
    <HomeGuard>
      <HomeContent />
    </HomeGuard>
  );
}

function HomeContent() {
  const { currentUser } = useSession();
  const bidsQuery = useBids();
  const rfqsQuery = useRFQs({ includeArchived: false });
  const oppsQuery = useOpportunities({ includeArchived: false });
  const remindersQuery = useRemindersForRecipient(currentUser?.id);
  const notifQuery = useNotifications(currentUser?.id, { includeRead: false });

  const bids = bidsQuery.data ?? [];
  const rfqs = rfqsQuery.data ?? [];
  const opps = oppsQuery.data ?? [];
  const reminders = remindersQuery.data ?? [];
  const notifications = notifQuery.data ?? [];

  // ---- KPI 1: Active bids -----------------------------------------------
  const activeBids = useMemo(() => {
    const live = bids.filter(
      (b) =>
        !b.archivedAt &&
        (b.status === "in_progress" || b.status === "submitted"),
    );
    return live.length;
  }, [bids]);

  // ---- KPI 2: RFQ inbox awaiting triage --------------------------------
  const rfqInbox = useMemo(() => {
    return rfqs.filter(
      (r) => r.status === "new" || r.status === "needs_review",
    ).length;
  }, [rfqs]);

  const rfqNewCount = useMemo(
    () => rfqs.filter((r) => r.status === "new").length,
    [rfqs],
  );

  // ---- KPI 3: Live opportunities ----------------------------------------
  const liveOpps = useMemo(() => {
    return opps.filter(
      (o) =>
        o.status === "new" ||
        o.status === "under_review" ||
        o.status === "partially_accepted",
    ).length;
  }, [opps]);

  // ---- KPI 4: My reminders due today / overdue --------------------------
  const myReminders = useMemo(() => {
    if (!currentUser) return 0;
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    return reminders.filter(
      (r) =>
        !r.completedAt &&
        r.status !== "archived" &&
        new Date(r.dueAt).getTime() <= endOfToday.getTime(),
    ).length;
  }, [reminders, currentUser]);

  const overdueReminders = useMemo(() => {
    const now = Date.now();
    return reminders.filter(
      (r) =>
        !r.completedAt &&
        r.status !== "archived" &&
        new Date(r.dueAt).getTime() < now,
    ).length;
  }, [reminders]);

  // ---- KPI 5: Unread notifications --------------------------------------
  const unread = notifications.length;
  const mentionCount = useMemo(
    () =>
      notifications.filter((n) => n.kind === "bid.mentioned_in_note").length,
    [notifications],
  );

  // ---- Activity scope ---------------------------------------------------
  const isAdmin = currentUser ? ADMIN_ROLES.has(currentUser.role) : false;
  const activityScope: "org" | "mine" = isAdmin ? "org" : "mine";
  const activityLimit = isAdmin ? 20 : 10;

  const greeting = currentUser
    ? `Welcome back, ${currentUser.firstName}.`
    : "Welcome back.";

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
      <OnboardingBanner />

      {/* Page header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-foreground">Home</h1>
          <p className="text-sm text-muted-foreground">{greeting}</p>
        </div>
        <QuickActions
          actions={[
            {
              label: "New bid",
              href: "/bids",
              variant: "default",
              icon: Plus,
            },
            {
              label: "Add contact",
              href: "/crm/contacts",
              variant: "outline",
              icon: UserPlus,
            },
            {
              label: "View inbox",
              href: "/rfqs/inbox",
              variant: "outline",
              icon: Inbox,
            },
          ]}
        />
      </header>

      {/* KPI strip */}
      <KpiStrip>
        <KpiCard
          title="Active bids"
          value={activeBids}
          caption={
            bids.filter((b) => !b.archivedAt && b.status === "in_progress")
              .length > 0
              ? `${
                  bids.filter(
                    (b) => !b.archivedAt && b.status === "in_progress",
                  ).length
                } in progress`
              : undefined
          }
          icon={Hammer}
          href="/bids"
        />
        <KpiCard
          title="RFQ inbox"
          value={rfqInbox}
          caption={rfqNewCount > 0 ? `${rfqNewCount} new` : undefined}
          icon={Mail}
          href="/rfqs/inbox"
        />
        <KpiCard
          title="Live opportunities"
          value={liveOpps}
          icon={Sparkles}
          href="/rfqs/opportunities"
        />
        <KpiCard
          title="My reminders"
          value={myReminders}
          caption={
            overdueReminders > 0 ? `${overdueReminders} overdue` : undefined
          }
          icon={Bell}
        />
        <KpiCard
          title="Unread"
          value={unread}
          caption={
            mentionCount > 0 ? `${mentionCount} mentions` : undefined
          }
          icon={BellRing}
        />
      </KpiStrip>

      {/* 2-col grid: MyWork 2/3, ActivityFeed 1/3 at lg+ */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <MyWorkPanel className="lg:col-span-2" />
        <ActivityFeed scope={activityScope} limit={activityLimit} />
      </div>
    </main>
  );
}
