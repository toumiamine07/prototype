// app/(app)/onboarding/assign/page.tsx
//
// Wizard Step 5 — Admin Office Assignment (Phase 4e). PRD §4.2 step 6 +
// §4.5 done-when bullet 6: the Org Admin assigns themselves to one office
// after offices exist. Slice 1 locked decision: single-select; admin
// assigns themselves only (not other staff).
//
// Behavior
//   - Reads useSession().currentUser + useOffices().
//   - Empty-state fallback per PRD §9.3 (defensive — Step 4 blocks Next
//     without an office, so this should be unreachable): info panel +
//     "Go back to offices" link.
//   - One office → pre-select it but still require confirmation via Next
//     (don't auto-skip — Ahmed should see the screen so the assignment
//     is intentional, not invisible).
//   - 2+ offices → render as a radio-card list, no pre-selection unless
//     the user already has officeId set (in which case keep that highlighted).
//   - On Next: useAssignAdminToOffice({ userId, officeId }) mutates
//     user.officeId. Handler carries `// AUDIT: kind=office.member_assigned`.
//   - Helper copy: "You can change this later in Settings." (matches the
//     no-governance-UI-in-Slice-1 tone).

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/app/session/SessionProvider";
import {
  useAssignAdminToOffice,
  useOffices,
} from "@/lib/hooks/useOffices";
import { WizardShell } from "@/components/app/wizard/WizardShell";
import { getStepBySlug } from "@/app/(app)/onboarding/_lib/steps";
import { useWizardNav } from "@/app/(app)/onboarding/_lib/useWizardNav";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { buttonVariants } from "@/components/ui/button";
import type { Office } from "@/lib/api/types";

const STEP = getStepBySlug("assign")!;

export default function AssignStepPage() {
  const { currentUser, currentUserId } = useSession();
  const officesQuery = useOffices();
  const assign = useAssignAdminToOffice();
  const nav = useWizardNav(STEP);

  const offices = useMemo<Office[]>(
    () => officesQuery.data ?? [],
    [officesQuery.data],
  );
  const hasOffices = offices.length > 0;
  const onlyOne = offices.length === 1;

  // Default selection rules (computed from props/query each render to
  // avoid the React 19 set-state-in-effect lint rule):
  //   - If the user already has an officeId in the list → keep it.
  //   - Else if exactly one office exists → pre-select it (PRD AC-14
  //     intent; we still require the user to click Next).
  //   - Else null until the user picks one.
  // A local override kicks in only when the user actually picks something —
  // same derived-from-query pattern as the logo step (Phase 4c).
  const derivedSelectedOfficeId: string | null = (() => {
    const existing = currentUser?.officeId;
    if (existing && offices.some((o) => o.id === existing)) return existing;
    if (onlyOne) return offices[0].id;
    return null;
  })();
  const [override, setOverride] = useState<{ value: string | null } | null>(
    null,
  );
  const selectedOfficeId: string | null = override
    ? override.value
    : derivedSelectedOfficeId;
  const [pickError, setPickError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  function pick(officeId: string) {
    setOverride({ value: officeId });
    if (pickError) setPickError(null);
  }

  async function handleNext() {
    setSubmitError(null);
    if (!currentUserId) {
      // RouteGuard upstream should prevent this; bail safely.
      return;
    }
    if (!selectedOfficeId) {
      setPickError("Pick the office you'll work out of to continue.");
      return;
    }
    try {
      // Only mutate when the value actually changed — avoids a redundant
      // store write + AUDIT marker noise if the user just clicks Next
      // without changing the pre-selection on a return visit.
      if (currentUser?.officeId !== selectedOfficeId) {
        await assign.mutateAsync({
          userId: currentUserId,
          officeId: selectedOfficeId,
        });
      }
      await nav.next();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not save your office assignment. Please try again.",
      );
    }
  }

  const isSaving = assign.isPending || nav.isPending;

  return (
    <WizardShell
      current={STEP}
      onBack={nav.back}
      onNext={handleNext}
      nextDisabled={isSaving || officesQuery.isPending}
    >
      {officesQuery.isPending ? (
        <p className="text-sm text-muted-foreground">Loading offices...</p>
      ) : !hasOffices ? (
        <EmptyOfficesPanel />
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Pick your office</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Which office will you work out of? This anchors your default
                location for things like reporting and document headers. You
                can change this later in Settings.
              </p>

              <RadioGroup
                value={selectedOfficeId ?? undefined}
                onValueChange={(v) => pick(v as string)}
                className="gap-3"
              >
                {offices.map((o) => (
                  <OfficeRadioCard
                    key={o.id}
                    office={o}
                    isSelected={o.id === selectedOfficeId}
                    isOnlyOne={onlyOne}
                  />
                ))}
              </RadioGroup>

              {pickError ? (
                <p
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {pickError}
                </p>
              ) : null}
            </CardContent>
          </Card>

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

// ---------- empty fallback (PRD §9.3) ------------------------------------

function EmptyOfficesPanel() {
  return (
    <Card>
      <CardContent className="space-y-4 py-6">
        <div className="space-y-1">
          <p className="text-sm font-medium">No office found.</p>
          <p className="text-sm text-muted-foreground">
            You need at least one office before you can assign yourself.
            Go back to the previous step to add one.
          </p>
        </div>
        <Link
          href="/onboarding/office"
          className={buttonVariants({ variant: "outline" })}
        >
          Go back to offices
        </Link>
      </CardContent>
    </Card>
  );
}

// ---------- radio card ----------------------------------------------------

function OfficeRadioCard({
  office,
  isSelected,
  isOnlyOne,
}: {
  office: Office;
  isSelected: boolean;
  isOnlyOne: boolean;
}) {
  const id = `office-pick-${office.id}`;
  // First line of the address — enough to disambiguate at a glance without
  // shoving a full multi-line address into a radio label.
  const firstAddrLine = office.address
    .split("\n")
    .map((s) => s.trim())
    .find((s) => s.length > 0) ?? office.address;

  return (
    <label
      htmlFor={id}
      data-checked={isSelected ? "true" : undefined}
      className="flex cursor-pointer items-start gap-3 rounded-lg border border-input bg-card p-3 transition-colors hover:bg-accent/30 has-[[data-checked]]:border-primary has-[[data-checked]]:bg-primary/5"
    >
      <RadioGroupItem id={id} value={office.id} className="mt-0.5" />
      <span className="flex-1 space-y-0.5">
        <span className="flex items-center gap-2">
          <Label htmlFor={id} className="cursor-pointer text-sm font-medium">
            {office.name}
          </Label>
          {isOnlyOne ? (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
              Pre-selected
            </span>
          ) : null}
        </span>
        <span className="block text-xs text-muted-foreground">
          {firstAddrLine}
        </span>
        <span className="block pt-1 text-[10px] uppercase tracking-wide text-muted-foreground">
          {office.typeName}
        </span>
      </span>
    </label>
  );
}
