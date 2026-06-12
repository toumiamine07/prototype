// app/(app)/onboarding/defaults/page.tsx
//
// Wizard Step 6 — Defaults Review (Phase 4f). PRD §4.2 step 7 + Slice 1
// locked decision #4 + AC-16 / AC-17.
//
// Read-only summary. No editing UI in this slice — the page surfaces the
// seeded registry defaults so the Org Admin knows they exist and can be
// managed later, without forcing them to make registry decisions during
// onboarding.
//
// Sections (one per registry category from PRD §3.1):
//   - Office types          → Slice 2 owns the management UI
//   - Staff roles           → Slice 3 owns the management UI
//   - Permission templates  → Slice 5 owns the management UI (LIVE
//                              registry as of Slice 5 / Phase 8 —
//                              per per-slice PRD §4 OnboardingDefaults
//                              + AC-29).
//   - Contact types         → Slice 7 / Phase 8 owns the management UI
//                              (LIVE registry as of Slice 7 close).
//   - Company types         → Slice 7 / Phase 9 owns the management UI
//                              (LIVE registry as of Slice 7 close).
//   - Notification defs     → Slice 7 owns the management UI
//
// Every section ends with the locked copy line "Manage these later in
// Settings." per PRD §4.2 step 7. No mutation happens on this page; Next
// just advances to the Review step.

"use client";

import { WizardShell } from "@/components/app/wizard/WizardShell";
import { getStepBySlug } from "@/app/(app)/onboarding/_lib/steps";
import { useWizardNav } from "@/app/(app)/onboarding/_lib/useWizardNav";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  MANAGE_LATER_COPY,
  NOTIFICATION_DEFAULTS,
  OFFICE_TYPE_DEFAULTS,
  STAFF_ROLE_DEFAULTS,
} from "@/lib/api/mock/fixtures/registryDefaults";
import { useTemplates } from "@/lib/hooks/useTemplates";
import { useStaffRoles } from "@/lib/hooks/useStaffRoles";
import { useContactTypes } from "@/lib/hooks/useContactTypes";
import { useCompanyTypes } from "@/lib/hooks/useCompanyTypes";

const STEP = getStepBySlug("defaults")!;

export default function DefaultsStepPage() {
  const nav = useWizardNav(STEP);

  return (
    <WizardShell
      current={STEP}
      onBack={nav.back}
      onNext={nav.next}
      nextDisabled={nav.isPending}
    >
      <div className="space-y-6">
        <p className="text-sm text-muted-foreground">
          Here&apos;s what&apos;s seeded by default. You can manage all of
          this later in Settings — no changes needed right now.
        </p>

        <DefaultsSection
          title="Office types"
          subtitle="Used when classifying offices in your organization."
          items={OFFICE_TYPE_DEFAULTS}
        />

        <DefaultsSection
          title="Staff roles & job titles"
          subtitle="Used when adding staff and setting permissions."
          items={STAFF_ROLE_DEFAULTS}
        />

        <PermissionTemplatesSection />

        <ContactTypesSection />

        <CompanyTypesSection />

        <NotificationDefaultsSection />
      </div>
    </WizardShell>
  );
}

// ---------- generic list section -----------------------------------------

function DefaultsSection({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle: string;
  items: readonly string[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">{subtitle}</p>
        <ul className="flex flex-wrap gap-2">
          {items.map((item) => (
            <li
              key={item}
              className="rounded-full border bg-muted/40 px-3 py-1 text-xs text-foreground"
            >
              {item}
            </li>
          ))}
        </ul>
        <p className="pt-1 text-[11px] uppercase tracking-wide text-muted-foreground">
          {MANAGE_LATER_COPY}
        </p>
      </CardContent>
    </Card>
  );
}

// ---------- permission templates section (Slice 5 / Phase 8) -------------

/**
 * Read-only list of the 5 seeded permission templates. Live data from
 * `useTemplates({ includeArchived: false })` — matches per-slice PRD §4
 * OnboardingDefaults row + AC-29. Mirrors the `DefaultsSection` chip
 * style for visual consistency with Office types / Staff roles, with
 * the addition of a "Default for {RoleName}" chip alongside templates
 * that map to a staff role (the Linked User default is intentionally
 * fallback-only and has no role mapping per fixture).
 *
 * No editing affordance — onboarding is review-only; admins manage
 * role permissions after onboarding on the unified
 * `/settings/roles-and-permissions` surface.
 */
function PermissionTemplatesSection() {
  const templatesQuery = useTemplates({ includeArchived: false });
  const staffRolesQuery = useStaffRoles({ includeArchived: false });
  const templates = templatesQuery.data ?? [];
  const roleNameById: Record<string, string> = {};
  for (const r of staffRolesQuery.data ?? []) {
    roleNameById[r.id] = r.name;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Permission templates</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Pre-configured permission sets for staff roles. New users
          inherit a template at invite time.
        </p>
        {templates.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Loading permission templates…
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {templates.map((t) => {
              const roleName = t.defaultForRoleId
                ? roleNameById[t.defaultForRoleId]
                : undefined;
              return (
                <li
                  key={t.id}
                  className="flex items-center gap-1.5 rounded-full border bg-muted/40 px-3 py-1 text-xs text-foreground"
                >
                  <span>{t.name}</span>
                  {roleName ? (
                    <span className="rounded-full bg-background px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                      Default for {roleName}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        <p className="pt-1 text-[11px] uppercase tracking-wide text-muted-foreground">
          Manage these later in Settings — Permission templates.
        </p>
      </CardContent>
    </Card>
  );
}

// ---------- contact types section (Slice 7 / Phase 8) --------------------

/**
 * Read-only list of the seeded contact types. Live data from
 * `useContactTypes({ includeArchived: false })` — matches per-slice PRD
 * §5.10 + AC-5/AC-18 by surfacing the live registry rather than a
 * hardcoded fixture mirror. Chip style matches the `DefaultsSection`
 * presentation for visual consistency.
 */
function ContactTypesSection() {
  const contactTypesQuery = useContactTypes({ includeArchived: false });
  const types = contactTypesQuery.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Contact types</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Used when classifying contacts in your CRM (staff, client
          contacts, subcontractor contacts, and more).
        </p>
        {types.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Loading contact types…
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {types.map((t) => (
              <li
                key={t.id}
                className="rounded-full border bg-muted/40 px-3 py-1 text-xs text-foreground"
              >
                {t.name}
              </li>
            ))}
          </ul>
        )}
        <p className="pt-1 text-[11px] uppercase tracking-wide text-muted-foreground">
          Manage these later in Settings — Contact types.
        </p>
      </CardContent>
    </Card>
  );
}

// ---------- company types section (Slice 7 / Phase 9) --------------------

/**
 * Read-only list of the seeded company types. Live data from
 * `useCompanyTypes({ includeArchived: false })`. Replaces the prior
 * static `COMPANY_TYPE_DEFAULTS` mirror so the wizard reflects what the
 * org will actually see post-onboarding.
 */
function CompanyTypesSection() {
  const companyTypesQuery = useCompanyTypes({ includeArchived: false });
  const types = companyTypesQuery.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Company types</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Used when classifying companies in your CRM.
        </p>
        {types.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Loading company types…
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {types.map((t) => (
              <li
                key={t.id}
                className="rounded-full border bg-muted/40 px-3 py-1 text-xs text-foreground"
              >
                {t.name}
              </li>
            ))}
          </ul>
        )}
        <p className="pt-1 text-[11px] uppercase tracking-wide text-muted-foreground">
          Manage these later in Settings — Company types.
        </p>
      </CardContent>
    </Card>
  );
}

// ---------- notification section (small table) ---------------------------

function NotificationDefaultsSection() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Notification defaults</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Channel-level defaults for staff notifications. Individual users
          can opt in or out per channel later.
        </p>
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Channel</th>
                <th className="px-3 py-2 text-left font-medium">Default</th>
              </tr>
            </thead>
            <tbody>
              {NOTIFICATION_DEFAULTS.map((row, i) => (
                <tr
                  key={row.channel}
                  className={
                    i < NOTIFICATION_DEFAULTS.length - 1 ? "border-b" : ""
                  }
                >
                  <td className="px-3 py-2 font-medium">{row.channel}</td>
                  <td className="px-3 py-2">
                    <span
                      className={
                        row.on
                          ? "rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary"
                          : "rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                      }
                    >
                      {row.policy}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="pt-1 text-[11px] uppercase tracking-wide text-muted-foreground">
          {MANAGE_LATER_COPY}
        </p>
      </CardContent>
    </Card>
  );
}
