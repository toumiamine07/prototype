// app/(app)/onboarding/logo/page.tsx
//
// Wizard Step 3 — Logo upload (Phase 4c). PRD §4.2 step 4 + §4.3 (logoUrl
// — stored in S3 in the real build; data URL in the prototype) + §9.2 (logo
// error states).
//
// Decision: logo is OPTIONAL for Slice 1.
//   - PRD §4.5 done-when bullet 4 says "Organization logo can be uploaded"
//     (capability, not requirement).
//   - PRD §5 wizard-flow row "Step 3 / Logo file" marks Skip allowed = YES.
//   - AC-10 explicitly: "Next without uploading a logo → wizard advances."
// So Next is always enabled. Helper copy encourages but does not require.
//
// MOCK: real build stores in S3; this is a data URL in memory.

"use client";

import { useState } from "react";
import {
  useOrganization,
  useUpsertOrganization,
} from "@/lib/hooks/useOrganization";
import { WizardShell } from "@/components/app/wizard/WizardShell";
import { getStepBySlug } from "@/app/(app)/onboarding/_lib/steps";
import { useWizardNav } from "@/app/(app)/onboarding/_lib/useWizardNav";
import { Card, CardContent } from "@/components/ui/card";
import { ImageDropzone } from "@/components/app/file-upload/ImageDropzone";

const STEP = getStepBySlug("logo")!;

export default function LogoStepPage() {
  const orgQuery = useOrganization();
  const upsert = useUpsertOrganization();
  const nav = useWizardNav(STEP);

  // Derive the displayed value from the stored org record. We only switch
  // to a local override when the user actually touches the dropzone — that
  // avoids the "hydrate-once useEffect + setState" pattern that the React
  // 19 set-state-in-effect lint rule flags as a cascading render.
  const storedLogoUrl = orgQuery.data?.logoUrl ?? null;
  const [override, setOverride] = useState<{ value: string | null } | null>(
    null,
  );
  const logoUrl: string | null = override ? override.value : storedLogoUrl;
  function setLogoUrl(next: string | null) {
    setOverride({ value: next });
  }
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleNext() {
    setSubmitError(null);
    const stored = orgQuery.data?.logoUrl ?? null;
    const changed = logoUrl !== stored;
    try {
      if (changed) {
        // Persist the new value (or explicit removal). undefined writes
        // "blank" on the store; the upsert merges by spread so omitting
        // the field would leave the old value in place.
        await upsert.mutateAsync({
          logoUrl: logoUrl ?? undefined,
        });
      }
      await nav.next();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not save the logo. Please try again.",
      );
    }
  }

  const isSaving = upsert.isPending || nav.isPending;

  return (
    <WizardShell
      current={STEP}
      onBack={nav.back}
      onNext={handleNext}
      nextDisabled={isSaving || orgQuery.isPending}
    >
      {orgQuery.isPending ? (
        <p className="text-sm text-muted-foreground">
          Loading organization details...
        </p>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-4">
              {/* MOCK: real build stores in S3; this is a data URL in memory. */}
              <ImageDropzone
                label="Organization logo"
                value={logoUrl}
                onChange={setLogoUrl}
                shape="square"
                helperText="PNG, JPG, or SVG up to 5 MB. Used in the app header and on documents."
                aspectHint="A square or near-square logo works best."
                previewAlt="Organization logo preview"
              />
              <p className="text-xs text-muted-foreground">
                Logo upload is optional. You can add or change it later from
                organization settings.
              </p>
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
