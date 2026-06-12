// app/(app)/onboarding/review/page.tsx
//
// Wizard Step 7 — Review & Finish (Phase 4g). PRD §4.2 step 8 + §4.5
// done-when bullets 1–7 + AC-18 / AC-19.
//
// Layout: review summary cards for Profile, Organization, Offices,
// Defaults. Each card has an Edit link routing back to the relevant step
// (preserves the user's place — they can navigate forward via Next again).
//
// Finish:
//   - Calls useCompleteOnboarding({ ownerUserId: currentUserId }) which:
//       * sets organization.onboardingComplete = true
//       * transitions currentUser.state seeded → activated
//       * clears the OrgOnboardingDraft
//     All in one handler (see lib/api/mock/handlers.ts → completeOnboarding;
//     `// AUDIT: kind=onboarding.completed` marker lives there. The user
//     state transition delegates to userStore.transitionState which itself
//     is reached through the in-handler call; the dedicated
//     `// AUDIT: kind=user.state_transition` marker on transitionUserState
//     is the existing landing point for an "activated" audit emission in
//     the real build. No additional markers needed.)
//   - Disabled while in flight; shows "Finishing..." copy.
//   - On success → router.push("/home").
//
// Back returns to step 6 (Defaults).

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/app/session/SessionProvider";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { useOffices } from "@/lib/hooks/useOffices";
import { useCompleteOnboarding } from "@/lib/hooks/useOnboarding";
import { WizardShell } from "@/components/app/wizard/WizardShell";
import {
  getStepBySlug,
  routeForStep,
} from "@/app/(app)/onboarding/_lib/steps";
import { useWizardNav } from "@/app/(app)/onboarding/_lib/useWizardNav";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import type { Office, Organization, User } from "@/lib/api/types";

const STEP = getStepBySlug("review")!;

export default function ReviewStepPage() {
  const router = useRouter();
  const { currentUser, currentUserId } = useSession();
  const orgQuery = useOrganization();
  const officesQuery = useOffices();
  const complete = useCompleteOnboarding();
  const nav = useWizardNav(STEP);

  const [submitError, setSubmitError] = useState<string | null>(null);

  const isLoading =
    orgQuery.isPending || officesQuery.isPending || !currentUser;

  async function handleFinish() {
    setSubmitError(null);
    if (!currentUserId) return;
    try {
      await complete.mutateAsync({ ownerUserId: currentUserId });
      router.push("/home");
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not complete onboarding. Please try again.",
      );
    }
  }

  const isFinishing = complete.isPending;
  const offices = officesQuery.data ?? [];

  return (
    <WizardShell
      current={STEP}
      onBack={nav.back}
      onNext={handleFinish}
      nextDisabled={isFinishing || isLoading}
      nextLabel={isFinishing ? "Finishing..." : "Finish"}
    >
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading your summary...</p>
      ) : (
        <div className="space-y-6">
          <p className="text-sm text-muted-foreground">
            Quick check before we finish. Use any Edit link to jump back and
            make changes — your progress is preserved.
          </p>

          <ProfileCard user={currentUser!} />
          <OrganizationCard organization={orgQuery.data!} />
          <OfficesCard
            offices={offices}
            assignedOfficeId={currentUser?.officeId}
          />
          <DefaultsCard />

          {submitError ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {submitError}
            </div>
          ) : null}
        </div>
      )}
    </WizardShell>
  );
}

// ---------- card chrome --------------------------------------------------

function SummaryCard({
  title,
  editTarget,
  editLabel = "Edit",
  children,
}: {
  title: string;
  editTarget: string;
  editLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
        <CardTitle>{title}</CardTitle>
        <Link
          href={editTarget}
          className="text-xs font-medium text-primary underline-offset-4 hover:underline"
        >
          {editLabel}
        </Link>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

function SummaryRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-3 gap-3 text-sm">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="col-span-2">
        {value || (
          <span className="italic text-muted-foreground">Not provided</span>
        )}
      </span>
    </div>
  );
}

// ---------- profile -------------------------------------------------------

function ProfileCard({ user }: { user: User }) {
  const initials =
    ((user.firstName?.[0] ?? "") + (user.lastName?.[0] ?? "")).toUpperCase() ||
    "?";
  const fullName = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
  return (
    <SummaryCard title="Your profile" editTarget={routeForStep(1)}>
      <div className="flex items-center gap-4">
        <Avatar className="size-14">
          {user.profilePictureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.profilePictureUrl}
              alt=""
              className="size-full object-cover"
            />
          ) : (
            <AvatarFallback>{initials}</AvatarFallback>
          )}
        </Avatar>
        <div className="space-y-0.5">
          <p className="text-sm font-medium">{fullName || "Unnamed"}</p>
          <p className="text-xs text-muted-foreground">{user.email}</p>
          {user.phone ? (
            <p className="text-xs text-muted-foreground">{user.phone}</p>
          ) : null}
        </div>
      </div>
    </SummaryCard>
  );
}

// ---------- organization --------------------------------------------------

function OrganizationCard({ organization }: { organization: Organization }) {
  const o = organization;
  const unitsLabel =
    o.defaultUnits === "metric"
      ? "Metric"
      : o.defaultUnits === "imperial"
        ? "Imperial"
        : "";
  return (
    <SummaryCard title="Organization" editTarget={routeForStep(2)}>
      <div className="flex items-start gap-4">
        {o.logoUrl ? (
          <div className="size-16 shrink-0 overflow-hidden rounded-md border bg-muted">
            {/* MOCK: real build stores in S3; this is a data URL in memory. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={o.logoUrl}
              alt="Organization logo"
              className="size-full object-contain"
            />
          </div>
        ) : (
          <div className="flex size-16 shrink-0 items-center justify-center rounded-md border border-dashed bg-muted/30 text-[10px] uppercase tracking-wide text-muted-foreground">
            No logo
          </div>
        )}
        <div className="flex-1 space-y-1">
          <p className="text-sm font-medium">{o.name || "Unnamed"}</p>
          {o.legalName ? (
            <p className="text-xs text-muted-foreground">
              Legal name: {o.legalName}
            </p>
          ) : null}
        </div>
      </div>

      <Separator />

      <div className="space-y-2">
        <SummaryRow
          label="Address"
          value={
            o.mainAddress ? (
              <span className="whitespace-pre-line">{o.mainAddress}</span>
            ) : null
          }
        />
        <SummaryRow label="Phone" value={o.mainPhone} />
        <SummaryRow label="Email" value={o.mainEmail} />
        <SummaryRow
          label="Website"
          value={
            o.website ? (
              <a
                href={o.website.includes("://") ? o.website : `https://${o.website}`}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline-offset-4 hover:underline"
              >
                {o.website}
              </a>
            ) : null
          }
        />
      </div>

      <Separator />

      <div className="space-y-2">
        <SummaryRow label="Timezone" value={o.defaultTimezone} />
        <SummaryRow
          label="Country"
          value={[o.defaultCountry, o.defaultState].filter(Boolean).join(", ")}
        />
        <SummaryRow label="Units" value={unitsLabel} />
        <SummaryRow label="Currency" value={o.defaultCurrency} />
      </div>
    </SummaryCard>
  );
}

// ---------- offices -------------------------------------------------------

function OfficesCard({
  offices,
  assignedOfficeId,
}: {
  offices: Office[];
  assignedOfficeId: string | undefined;
}) {
  return (
    <SummaryCard title="Offices" editTarget={routeForStep(4)}>
      {offices.length === 0 ? (
        <p className="text-sm italic text-muted-foreground">
          No offices added yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {offices.map((o) => {
            const isAssigned = o.id === assignedOfficeId;
            return (
              <li
                key={o.id}
                className="flex items-start justify-between gap-3 rounded-lg border bg-card p-3"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">{o.name}</p>
                    {isAssigned ? (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-primary">
                        Your office
                      </span>
                    ) : null}
                  </div>
                  <p className="whitespace-pre-line text-xs text-muted-foreground">
                    {o.address}
                  </p>
                  <p className="pt-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                    {o.typeName}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {!assignedOfficeId && offices.length > 0 ? (
        <p className="text-xs italic text-muted-foreground">
          You haven&apos;t assigned yourself to an office yet —{" "}
          <Link
            href={routeForStep(5)}
            className="text-primary underline-offset-4 hover:underline"
          >
            assign yourself
          </Link>
          .
        </p>
      ) : null}
    </SummaryCard>
  );
}

// ---------- defaults ------------------------------------------------------

function DefaultsCard() {
  return (
    <SummaryCard title="Defaults" editTarget={routeForStep(6)} editLabel="Review">
      <p className="text-sm">Using seeded defaults.</p>
      <p className="text-xs text-muted-foreground">
        Office types, staff roles, company types, and notification defaults
        come pre-seeded. You can manage them later in Settings.
      </p>
    </SummaryCard>
  );
}
