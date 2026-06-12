// app/(app)/onboarding/profile/page.tsx
//
// Wizard Step 1 — Profile Confirmation (Phase 4a). PRD §4.2 step 2 / §5
// wizard flow spec row "Step 1": Org Admin confirms their own profile basics
// (name, email, phone, optional profile picture).
//
// Static slug page promoted out of the dynamic `[step]/page.tsx` per Next.js
// route specificity (static wins over dynamic; the dynamic file still backs
// the other 5 unbuilt slugs).
//
// Form pattern: controlled inputs + manual validation. Matches the rest of
// the prototype (Lite SOP mode — no react-hook-form/zod dependency).
//
// Submit (Next): writes to the User record via useUpdateUserProfile and
// advances via useWizardNav.next() (which persists currentStep +
// completedSteps to the draft).
//
// Profile picture: now wired (Phase 4c retrofit) using the shared
// ImageDropzone. Circle preview, smaller 3 MB soft cap (faces don't need
// 5 MB), optional. Persisted on the User record via
// useUpdateUserProfile -> mockClient.updateUserProfile (existing AUDIT
// marker).
// MOCK: real build stores in S3; this is a data URL in memory.

"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/app/session/SessionProvider";
import { useUpdateUserProfile } from "@/lib/hooks/useUsers";
import { WizardShell } from "@/components/app/wizard/WizardShell";
import { getStepBySlug } from "@/app/(app)/onboarding/_lib/steps";
import { useWizardNav } from "@/app/(app)/onboarding/_lib/useWizardNav";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import {
  emailField,
  phoneField,
  requiredText,
} from "@/app/(app)/onboarding/_lib/validators";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ImageDropzone } from "@/components/app/file-upload/ImageDropzone";

interface ProfileFormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  profilePictureUrl: string | null;
}

const PROFILE_PICTURE_MAX_BYTES = 3_000_000;

interface ProfileErrors {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  submit?: string | null;
}

const STEP = getStepBySlug("profile")!;

export default function ProfileStepPage() {
  const router = useRouter();
  const { currentUser, isLoading: sessionLoading, currentUserId } = useSession();
  const updateProfile = useUpdateUserProfile();
  const nav = useWizardNav(STEP);

  const [form, setForm] = useState<ProfileFormState>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    profilePictureUrl: null,
  });
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [hydrated, setHydrated] = useState(false);

  // Pre-fill from the current user once the session resolves. We only
  // hydrate once — re-hydrating on every render would discard in-progress
  // edits.
  useEffect(() => {
    if (hydrated) return;
    if (!currentUser) return;
    setForm({
      firstName: currentUser.firstName ?? "",
      lastName: currentUser.lastName ?? "",
      email: currentUser.email ?? "",
      phone: currentUser.phone ?? "",
      profilePictureUrl: currentUser.profilePictureUrl ?? null,
    });
    setHydrated(true);
  }, [currentUser, hydrated]);

  const initials = useMemo(() => {
    const first = (form.firstName || currentUser?.firstName || "").trim();
    const last = (form.lastName || currentUser?.lastName || "").trim();
    return ((first[0] ?? "") + (last[0] ?? "")).toUpperCase() || "?";
  }, [form.firstName, form.lastName, currentUser]);

  function setField<K extends keyof ProfileFormState>(
    key: K,
    value: ProfileFormState[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    // Clear the field's prior error on edit; full validation runs on Next.
    if (errors[key as keyof ProfileErrors]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  function validate(): ProfileErrors {
    return {
      firstName: requiredText(form.firstName, "First name"),
      lastName: requiredText(form.lastName, "Last name"),
      email: emailField(form.email, { required: true, label: "Email" }),
      phone: phoneField(form.phone, { required: false, label: "Phone" }),
    };
  }

  async function handleNext() {
    if (!currentUserId) {
      // RouteGuard upstream should prevent this; bail safely.
      router.push("/");
      return;
    }
    const v = validate();
    setErrors(v);
    const hasError = Object.values(v).some((m) => !!m);
    if (hasError) return;

    try {
      await updateProfile.mutateAsync({
        id: currentUserId,
        patch: {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          // Persist empty phone as undefined so the field reads "blank" not "".
          phone: form.phone.trim() || undefined,
          // Persist empty picture as undefined so the store reads "blank".
          profilePictureUrl: form.profilePictureUrl ?? undefined,
        },
      });
      await nav.next();
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : "Could not save your profile. Please try again.",
      }));
    }
  }

  const isSaving = updateProfile.isPending || nav.isPending;

  return (
    <WizardShell
      current={STEP}
      onBack={undefined /* Back is disabled on S1 by WizardShell */}
      onNext={handleNext}
      nextDisabled={isSaving || sessionLoading}
    >
      {sessionLoading || !currentUser ? (
        <p className="text-sm text-muted-foreground">Loading your profile...</p>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="First name" htmlFor="profile-first" required>
                  <Input
                    id="profile-first"
                    value={form.firstName}
                    onChange={(e) => setField("firstName", e.target.value)}
                    aria-invalid={!!errors.firstName}
                    aria-describedby={
                      errors.firstName ? "profile-first-error" : undefined
                    }
                    autoComplete="given-name"
                  />
                  <FieldError
                    id="profile-first-error"
                    message={errors.firstName}
                  />
                </Field>

                <Field label="Last name" htmlFor="profile-last" required>
                  <Input
                    id="profile-last"
                    value={form.lastName}
                    onChange={(e) => setField("lastName", e.target.value)}
                    aria-invalid={!!errors.lastName}
                    aria-describedby={
                      errors.lastName ? "profile-last-error" : undefined
                    }
                    autoComplete="family-name"
                  />
                  <FieldError
                    id="profile-last-error"
                    message={errors.lastName}
                  />
                </Field>
              </div>

              <Field label="Email" htmlFor="profile-email" required>
                <Input
                  id="profile-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setField("email", e.target.value)}
                  aria-invalid={!!errors.email}
                  aria-describedby={
                    errors.email ? "profile-email-error" : undefined
                  }
                  autoComplete="email"
                />
                <FieldError id="profile-email-error" message={errors.email} />
              </Field>

              <Field
                label="Phone"
                htmlFor="profile-phone"
                hint="Optional. Used for account contact only."
              >
                <Input
                  id="profile-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setField("phone", e.target.value)}
                  aria-invalid={!!errors.phone}
                  aria-describedby={
                    errors.phone ? "profile-phone-error" : undefined
                  }
                  autoComplete="tel"
                  placeholder="e.g. (555) 123-4567"
                />
                <FieldError id="profile-phone-error" message={errors.phone} />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3">
                <Avatar className="size-12">
                  {form.profilePictureUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.profilePictureUrl}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    <AvatarFallback>{initials}</AvatarFallback>
                  )}
                </Avatar>
                <div className="space-y-0.5">
                  <Label className="block">Profile picture</Label>
                  <p className="text-xs text-muted-foreground">
                    Optional. Used in the app header and on shared documents.
                  </p>
                </div>
              </div>
              {/* MOCK: real build stores in S3; this is a data URL in memory. */}
              <ImageDropzone
                value={form.profilePictureUrl}
                onChange={(url) => setField("profilePictureUrl", url)}
                shape="circle"
                maxBytes={PROFILE_PICTURE_MAX_BYTES}
                helperText="PNG, JPG, or SVG up to 3 MB. Square images work best."
                previewAlt="Profile picture preview"
              />
            </CardContent>
          </Card>

          {errors.submit ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {errors.submit}
            </div>
          ) : null}
        </div>
      )}
    </WizardShell>
  );
}

function Field({
  label,
  htmlFor,
  required,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>
        {label}
        {required ? (
          <span className="text-destructive" aria-hidden>
            *
          </span>
        ) : null}
      </Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
