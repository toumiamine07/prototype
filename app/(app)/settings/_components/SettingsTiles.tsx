// app/(app)/settings/_components/SettingsTiles.tsx
//
// Slice 11 — Shared tile-rendering primitives for the tabbed Settings
// surface. Extracted from the prior flat `/settings/page.tsx` so each
// of the 4 tab pages (Organization / Vocabularies / Governance /
// Communication) can import a single source of truth for:
//
//   1. the full list of section definitions
//   2. the per-row gate computations (permissions + role)
//   3. the Card-list visual primitive
//
// The tab pages filter the full list by `section.key` and pass the
// subset to `<SettingsSectionList />`. All gating semantics are
// preserved unchanged from the prior hub:
//
//   - Audit log / Telemetry — gated on `canViewAuditLogs`; disabled
//     with tooltip when denied.
//   - Error logs — HIDDEN entirely when the viewer lacks
//     `canViewErrorLogs` (role-based, NOT permission-based — PRD §3.4).
//   - Contact types / Company types — gated on their respective
//     manage predicates.
//   - Roles & Permissions — always live (sub-page handles its own
//     gating).
//   - Notification defaults — "Coming soon" placeholder.
//
// DO NOT collapse the Error log dual-gating to a disabled row for
// "consistency" — locked product decision (PRD §3.4 / §5.1 R11).
//
// The list is computed in a `useSettingsSections()` hook because the
// gate predicates depend on `useEffectivePermissions()` + `useSession()`.

"use client";

import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useSession } from "@/components/app/session/SessionProvider";
import {
  canViewAuditLogs,
  canViewErrorLogs,
  canManageContactTypes,
  canManageCompanyTypes,
} from "@/lib/roles";

export interface SettingsSection {
  key: string;
  title: string;
  description: string;
  href?: string;
  /**
   * `"live"`        — live link, always clickable.
   * `"gated"`       — live link IF the viewer passes the row-specific
   *                   gate (`gateAllowed === true`); otherwise renders
   *                   disabled with a `gateDeniedTooltip` title.
   * `"coming-soon"` — placeholder card; not a link.
   */
  status: "live" | "gated" | "coming-soon";
  gateAllowed?: boolean;
  gateDeniedTooltip?: string;
  comingInSlice?: string;
}

/**
 * Returns the full list of Settings section definitions with per-row
 * gate state already resolved. Filter by `section.key` from a tab page.
 *
 * Important: this includes/excludes the Error log row based on
 * `canViewErrorLogs(currentUser)` — the row is NOT pushed at all when
 * the viewer is not an Internal Myte Admin (intentional hidden gating).
 */
export function useSettingsSections(): SettingsSection[] {
  const { permissions, isLoading: permsLoading } = useEffectivePermissions();
  const { currentUser } = useSession();

  const showErrorLogRow = canViewErrorLogs(currentUser);

  const sections: SettingsSection[] = [
    {
      key: "offices",
      title: "Offices",
      description: "Manage office locations.",
      href: "/settings/offices",
      status: "live",
    },
    {
      key: "office-types",
      title: "Office types",
      description: "Manage your office type vocabulary.",
      href: "/settings/office-types",
      status: "live",
    },
    {
      key: "roles-and-permissions",
      title: "Roles & Permissions",
      description:
        "Manage who can do what across your organization. Define roles, edit role permissions, and set per-member overrides.",
      href: "/settings/roles-and-permissions",
      status: "live",
    },
    {
      key: "audit-log",
      title: "Audit log",
      description:
        "Browse every change in the system. Filter by entity, actor, source, or date range.",
      href: "/settings/audit-log",
      status: "gated",
      gateAllowed: !permsLoading && canViewAuditLogs(permissions),
      gateDeniedTooltip: "You don't have permission to view audit logs",
    },
    {
      key: "telemetry",
      title: "Telemetry",
      description:
        "High-level system activity counters across users, staff, permissions, offices, and governance.",
      href: "/settings/telemetry",
      status: "gated",
      gateAllowed: !permsLoading && canViewAuditLogs(permissions),
      gateDeniedTooltip: "You don't have permission to view telemetry",
    },
    // Error log row — ROLE-based hidden visibility (PRD §3.4). Pushed
    // only when the viewer is an Internal Myte Admin. Org Admins,
    // Linked Users, and Internal Test users don't see it at all.
    ...(showErrorLogRow
      ? ([
          {
            key: "error-logs",
            title: "Error logs",
            description: "System errors and warnings. Internal use only.",
            href: "/settings/errors",
            status: "live",
          } as SettingsSection,
        ] as const)
      : ([] as const)),
    {
      key: "contact-types",
      title: "Contact types",
      description: "Manage the contact-directory type vocabulary.",
      href: "/settings/contact-types",
      status: "gated",
      gateAllowed: !permsLoading && canManageContactTypes(permissions),
      gateDeniedTooltip: "You don't have permission to manage contact types",
    },
    {
      key: "company-types",
      title: "Company types",
      description: "Manage the company-directory type vocabulary.",
      href: "/settings/company-types",
      status: "gated",
      gateAllowed: !permsLoading && canManageCompanyTypes(permissions),
      gateDeniedTooltip: "You don't have permission to manage company types",
    },
    {
      key: "notification-defaults",
      title: "Notification defaults",
      description: "Set default notification channels for the org.",
      status: "coming-soon",
      comingInSlice: "Slice 8+",
    },
  ];

  return sections;
}

interface SettingsSectionListProps {
  sections: SettingsSection[];
}

/**
 * Renders a filtered subset of Settings sections as a vertical Card
 * list. Visual matches the prior flat hub for continuity.
 */
export function SettingsSectionList({ sections }: SettingsSectionListProps) {
  if (sections.length === 0) {
    return null;
  }
  return (
    <div className="space-y-3">
      {sections.map((section) => (
        <SectionRow key={section.key} section={section} />
      ))}
    </div>
  );
}

function SectionRow({ section }: { section: SettingsSection }) {
  // Live link path — either always-live ("live") or gated-and-allowed.
  if (
    (section.status === "live" || section.status === "gated") &&
    section.href &&
    (section.status === "live" || section.gateAllowed === true)
  ) {
    return (
      <Link
        href={section.href}
        className="block rounded-xl border bg-card transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Card className="border-0 shadow-none bg-transparent">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="text-base">{section.title}</CardTitle>
                <CardDescription>{section.description}</CardDescription>
              </div>
              <span
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                })}
              >
                Open
              </span>
            </div>
          </CardHeader>
        </Card>
      </Link>
    );
  }

  // Gated-but-denied path — visible card, disabled appearance, tooltip
  // explains the missing permission. Not a link.
  if (section.status === "gated") {
    return (
      <Card
        aria-disabled="true"
        title={section.gateDeniedTooltip}
        className="opacity-60 bg-muted/20 cursor-not-allowed"
      >
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">{section.title}</CardTitle>
                <Badge variant="secondary" className="text-[10px] uppercase">
                  Locked
                </Badge>
              </div>
              <CardDescription>{section.description}</CardDescription>
            </div>
            <span className="text-xs text-muted-foreground">No permission</span>
          </div>
        </CardHeader>
      </Card>
    );
  }

  // Coming-soon placeholder — visually dimmed, not a link.
  return (
    <Card aria-disabled="true" className="opacity-60 bg-muted/20">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">{section.title}</CardTitle>
              <Badge variant="secondary" className="text-[10px] uppercase">
                Coming soon
              </Badge>
            </div>
            <CardDescription>{section.description}</CardDescription>
          </div>
          {section.comingInSlice ? (
            <CardContent className="p-0 text-xs text-muted-foreground">
              {section.comingInSlice}
            </CardContent>
          ) : null}
        </div>
      </CardHeader>
    </Card>
  );
}
