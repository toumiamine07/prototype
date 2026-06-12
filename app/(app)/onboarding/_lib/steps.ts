// app/(app)/onboarding/_lib/steps.ts
//
// Canonical step manifest for the Slice 1 organization onboarding wizard.
// One in-wizard step per row, ordered. Login is OUTSIDE the wizard (S0
// pick-a-user landing). PRD §4.2 step numbering counts login as step 1;
// the wizard chrome itself only renders these 7 post-login steps.
//
// Slug doubles as the dynamic route segment under
// `app/(app)/onboarding/[step]/page.tsx` (kept readable, not numeric).

import type { OnboardingStep } from "@/lib/api/types";

export interface WizardStepDef {
  /** 1-based ordinal used by OnboardingStep + progress display. */
  id: OnboardingStep;
  /** URL segment under /onboarding/<slug>. Human readable. */
  slug: string;
  /** Short label shown in progress chrome + page heading. */
  label: string;
  /** One-line context shown beneath the label. */
  blurb: string;
}

export const WIZARD_STEPS: readonly WizardStepDef[] = [
  {
    id: 1,
    slug: "profile",
    label: "Your profile",
    blurb: "Confirm your name, email, and contact details.",
  },
  {
    id: 2,
    slug: "organization",
    label: "Organization info",
    blurb: "Identify your organization and set its defaults.",
  },
  {
    id: 3,
    slug: "logo",
    label: "Logo",
    blurb: "Upload your organization's logo. Optional.",
  },
  {
    id: 4,
    slug: "office",
    label: "First office",
    blurb: "Add your main office location.",
  },
  {
    id: 5,
    slug: "assign",
    label: "Assign yourself",
    blurb: "Place yourself in the office you just created.",
  },
  {
    id: 6,
    slug: "defaults",
    label: "Defaults",
    blurb: "Review seeded defaults you can manage later in Settings.",
  },
  {
    id: 7,
    slug: "review",
    label: "Review & finish",
    blurb: "Confirm everything and finish onboarding.",
  },
] as const;

export const TOTAL_WIZARD_STEPS = WIZARD_STEPS.length;

export function getStepBySlug(slug: string): WizardStepDef | undefined {
  return WIZARD_STEPS.find((s) => s.slug === slug);
}

export function getStepById(id: OnboardingStep): WizardStepDef {
  // id is 1..7; constant manifest guarantees a hit.
  return WIZARD_STEPS[id - 1];
}

export function routeForStep(id: OnboardingStep): string {
  return `/onboarding/${getStepById(id).slug}`;
}

export function nextStepId(id: OnboardingStep): OnboardingStep | null {
  if (id >= TOTAL_WIZARD_STEPS) return null;
  return (id + 1) as OnboardingStep;
}

export function prevStepId(id: OnboardingStep): OnboardingStep | null {
  if (id <= 1) return null;
  return (id - 1) as OnboardingStep;
}

export function isValidStepId(n: number): n is OnboardingStep {
  return Number.isInteger(n) && n >= 1 && n <= TOTAL_WIZARD_STEPS;
}
