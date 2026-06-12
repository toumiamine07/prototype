// app/(app)/onboarding/page.tsx
//
// Slice 9.6 Phase 1 — Onboarding index page.
//
// Replaces the old redirector with a real landing page that shows:
//   - Hero header (copy varies by state)
//   - ProgressMeter (X of 7)
//   - StepChecklist (per-row done / current / pending)
//   - Primary CTA (Start / Resume / Back to home)
//
// State matrix (driven by routeForUser + useOnboardingProgress):
//   no-session            → useEffect router.replace("/"); render null.
//   wizard-start          → 0/7, all pending, "Start setup" → /onboarding/profile
//   wizard-resume         → N/7, done/current/pending, "Resume setup" → decision.route
//   home-complete         → 7/7, all done, "Back to home" link
//   home-other-owner      → friendly panel + checklist (read-only, current highlighted)
//   home-cannot-onboard   → friendly panel + checklist (read-only, all pending)
//
// Lite mode: no audit emission, no permission gate beyond what
// routeForUser already encodes.

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Rocket } from "lucide-react";

import { useSession } from "@/components/app/session/SessionProvider";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { useOnboardingDraft } from "@/lib/hooks/useOnboarding";
import { useUsers } from "@/lib/hooks/useUsers";
import { useOnboardingProgress } from "@/lib/hooks/useOnboardingProgress";
import { routeForUser } from "@/lib/session/routeForUser";
import {
  WIZARD_STEPS,
  TOTAL_WIZARD_STEPS,
  routeForStep,
} from "@/app/(app)/onboarding/_lib/steps";

import { ProgressMeter } from "@/components/app/onboarding/ProgressMeter";
import { StepChecklist } from "@/components/app/onboarding/StepChecklist";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function OnboardingIndexPage() {
  const router = useRouter();
  const { currentUser, isLoading: sessionLoading } = useSession();
  const orgQuery = useOrganization();
  const draftQuery = useOnboardingDraft();
  const usersQuery = useUsers();
  const progress = useOnboardingProgress();

  const loading =
    sessionLoading ||
    orgQuery.isPending ||
    draftQuery.isPending ||
    progress.isLoading;

  const decision = routeForUser({
    currentUser,
    organization: orgQuery.data,
    onboardingDraft: draftQuery.data,
  });

  // Preserve sign-in gate: no session → bounce to landing.
  useEffect(() => {
    if (loading) return;
    if (decision.kind === "no-session") {
      router.replace("/");
    }
  }, [loading, decision.kind, router]);

  if (loading || decision.kind === "no-session") {
    return (
      <main className="mx-auto max-w-3xl px-6 py-10">
        <p className="text-sm text-muted-foreground">Loading onboarding...</p>
      </main>
    );
  }

  const { isComplete, hasDraft, resumeStep } = progress;

  // The checklist's "current" step. For complete or cold-start runs we
  // hand it null so the icon set degrades cleanly.
  const currentStepId: number | null = isComplete
    ? null
    : hasDraft
      ? resumeStep
      : null;

  const completedCount = isComplete
    ? TOTAL_WIZARD_STEPS
    : hasDraft
      ? Math.max(0, resumeStep - 1)
      : 0;

  // ----- home-other-owner --------------------------------------------------
  if (decision.kind === "home-other-owner") {
    const owner = decision.draftOwnerUserId
      ? (usersQuery.data ?? []).find(
          (u) => u.id === decision.draftOwnerUserId,
        )
      : undefined;
    const ownerName = owner
      ? `${owner.firstName} ${owner.lastName}`
      : "another admin";

    return (
      <main className="mx-auto max-w-3xl px-6 py-10 space-y-6">
        <PageHeader
          title="Onboarding"
          subtitle="Get Red Cedar Steel ready to use."
        />
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Onboarding in progress by {ownerName}
            </CardTitle>
            <CardDescription>
              Another admin started the organization setup. You&apos;ll see
              the full home view once they finish. You can switch users
              with{" "}
              <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[10px]">
                {"⌘"}K
              </kbd>{" "}
              if you need to continue as them.
            </CardDescription>
          </CardHeader>
        </Card>
        <StepChecklist
          steps={WIZARD_STEPS}
          currentStepId={hasDraft ? resumeStep : null}
          isComplete={false}
          showResumeLink={false}
        />
      </main>
    );
  }

  // ----- home-cannot-onboard ----------------------------------------------
  if (decision.kind === "home-cannot-onboard") {
    return (
      <main className="mx-auto max-w-3xl px-6 py-10 space-y-6">
        <PageHeader
          title="Onboarding"
          subtitle="Get Red Cedar Steel ready to use."
        />
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Onboarding hasn&apos;t started yet
            </CardTitle>
            <CardDescription>
              The Client Org Admin (or Internal Myte Admin) needs to walk
              the onboarding wizard first. Switch users with{" "}
              <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[10px]">
                {"⌘"}K
              </kbd>{" "}
              to continue as someone who can.
            </CardDescription>
          </CardHeader>
        </Card>
        <StepChecklist
          steps={WIZARD_STEPS}
          currentStepId={null}
          isComplete={false}
          showResumeLink={false}
        />
      </main>
    );
  }

  // ----- home-complete -----------------------------------------------------
  if (isComplete || decision.kind === "home-complete") {
    return (
      <main className="mx-auto max-w-3xl px-6 py-10 space-y-6">
        <PageHeader
          title="Setup complete"
          subtitle="Red Cedar Steel is ready to use."
        />
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <CardTitle className="text-base">
                  All onboarding steps complete
                </CardTitle>
                <CardDescription>
                  You can revisit setup at any time from this page.
                </CardDescription>
              </div>
              <span className="rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                7 / 7
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <ProgressMeter
              completedCount={TOTAL_WIZARD_STEPS}
              totalCount={TOTAL_WIZARD_STEPS}
            />
          </CardContent>
        </Card>
        <StepChecklist
          steps={WIZARD_STEPS}
          currentStepId={null}
          isComplete={true}
          showResumeLink={false}
        />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {/* Demo affordance: re-walk the wizard from step 1 without
              touching seed state. The `?demo=true` query param tells
              OnboardingGuard not to bounce back even though the org is
              complete. See OnboardingGuard.tsx for the bypass logic. */}
          <Link
            href={`${routeForStep(1)}?demo=true`}
            className={buttonVariants({ variant: "outline" })}
          >
            <Rocket className="size-4" aria-hidden />
            Walk wizard (demo)
          </Link>
          <Link
            href="/home"
            className={buttonVariants({ variant: "default" })}
          >
            Back to home →
          </Link>
        </div>
      </main>
    );
  }

  // ----- wizard-start / wizard-resume (capable user) -----------------------
  const isResume = hasDraft;
  const heroTitle = isResume
    ? "Continue setting up Red Cedar Steel"
    : "Set up Red Cedar Steel";
  const heroSubtitle = isResume
    ? `Pick up at step ${resumeStep} of ${TOTAL_WIZARD_STEPS}.`
    : `Walk through ${TOTAL_WIZARD_STEPS} short steps to get the workspace ready.`;
  const ctaLabel = isResume ? "Resume setup" : "Start setup";
  const ctaHref = isResume ? decision.route : routeForStep(1);

  return (
    <main className="mx-auto max-w-3xl px-6 py-10 space-y-6">
      <PageHeader
        title={isResume ? "Welcome back" : "Onboarding"}
        subtitle="Get Red Cedar Steel ready to use."
      />
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="text-lg">{heroTitle}</CardTitle>
              <CardDescription>{heroSubtitle}</CardDescription>
            </div>
            <Link
              href={ctaHref}
              className={cn(
                buttonVariants({ variant: "default" }),
                "shrink-0",
              )}
            >
              <Rocket className="size-4" aria-hidden />
              {ctaLabel}
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <ProgressMeter
            completedCount={completedCount}
            totalCount={TOTAL_WIZARD_STEPS}
          />
        </CardContent>
      </Card>
      <StepChecklist
        steps={WIZARD_STEPS}
        currentStepId={currentStepId}
        isComplete={false}
        showResumeLink={true}
      />
    </main>
  );
}

// ---------- helpers ------------------------------------------------------

function PageHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div className="space-y-1">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}
