// app/(public)/onboard-profile/page.tsx
//
// Slice 4 / Phase 4 — Profile onboarding form (S3).
//
// Single-page form (NOT a wizard) reached at the end of the invitation
// loop:
//
//   /accept-invite/[token]  → click Accept → useAcceptInvitation fires →
//   router.push('/onboard-profile') → THIS PAGE → click Complete setup
//   → useCompleteUserProfile fires → router.push('/home')
//
// Renders inside the `(public)` route group with its own minimal chrome
// (PublicHeader — small "Red Cedar" wordmark, no AppHeader, no Cmd+K
// mounted). Matches Phase 3's per-page chrome pattern; no shared
// `(public)/layout.tsx` (Phase 3 decision).
//
// Soft guard (per task brief — Phase 4 owns the gate at the page level):
//
//   currentUser    | invitation context             | decision
//   ---------------|--------------------------------|--------------------
//   null           | n/a                            | replace('/')
//   activated      | n/a                            | replace('/home')
//   invited        | latest acceptedAt set          | render the form
//   invited        | latest acceptedAt null         | replace('/accept-invite/{token}')
//   invited        | no invitation at all           | replace('/')
//   seeded /       | n/a                            | replace('/')
//   suspended /    |
//   archived       |
//
// The guard runs as a useEffect + router.replace once relevant queries
// resolve; while waiting we render nothing (avoids a one-tick form flash
// for ineligible users). The Slice 4 plan's `routeForUser` extension
// implements the same matrix at the routing layer; this page-level guard
// is a defensive belt-and-braces (R6 mitigation) for the case where
// someone deep-links here directly.
//
// Notification preferences default (Q5 LOCKED per plan): Email ON,
// In-app ON, SMS OFF — hardcoded here, NOT read from the Slice 1 org
// notification registry. Rationale per the task brief: simpler,
// demoable, and the values match the registry defaults already locked
// in Slice 1 Phase 4f. If the registry diverges later, this is the one
// place to update.
//
// Dirty-cancel: per task brief, no leave-prompt. This is a page (not a
// dialog) and the soft guard will route the user back here if they
// remain in the `invited` + `acceptedAt set` state. They can always
// re-enter via the routing helper.

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useSession } from "@/components/app/session/SessionProvider";
import { useStaff } from "@/lib/hooks/useStaff";
import { useOffices } from "@/lib/hooks/useOffices";
import { useInvitationByUserId } from "@/lib/hooks/useInvitations";
import { useCompleteUserProfile } from "@/lib/hooks/useUsers";
import { roleLabelFor } from "@/lib/roles";
import {
  phoneField,
  requiredText,
} from "@/app/(app)/onboarding/_lib/validators";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import { ImageDropzone } from "@/components/app/file-upload/ImageDropzone";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { UserNotificationPreferences } from "@/lib/api/types";

const PROFILE_PICTURE_MAX_BYTES = 3_000_000;

// Q5 LOCKED default notification preferences for invitees.
// Defaults to Email ON / In-app ON / SMS OFF per PRD §5.7 / plan Q5.
const DEFAULT_NOTIFICATION_PREFERENCES: UserNotificationPreferences = {
  email: true,
  inApp: true,
  sms: false,
};

interface ProfileFormState {
  firstName: string;
  lastName: string;
  phone: string;
  profilePictureUrl: string | null;
  notifications: UserNotificationPreferences;
}

interface ProfileErrors {
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  submit?: string | null;
}

export default function OnboardProfilePage() {
  const router = useRouter();
  const { currentUser, isLoading: sessionLoading, currentUserId } = useSession();

  // We need staff for office context + pre-fill (phone falls back to
  // staff.phone if the user record has none). Include archived because
  // the staff might have been archived between invite and onboard
  // (edge case AC-19-adjacent — we don't block onboarding on it).
  const staffQuery = useStaff({ includeArchived: true });
  const officesQuery = useOffices();
  const invitationQuery = useInvitationByUserId(currentUserId ?? undefined);

  const completeProfile = useCompleteUserProfile();

  // ----- Resolve related records (linked staff, office) -----

  const linkedStaff = useMemo(() => {
    if (!currentUserId) return undefined;
    return (staffQuery.data ?? []).find(
      (s) => s.linkedUserId === currentUserId,
    );
  }, [staffQuery.data, currentUserId]);

  const office = useMemo(() => {
    if (!linkedStaff?.officeId) return undefined;
    return (officesQuery.data ?? []).find((o) => o.id === linkedStaff.officeId);
  }, [officesQuery.data, linkedStaff]);

  // ----- Form state -----

  const [form, setForm] = useState<ProfileFormState>({
    firstName: "",
    lastName: "",
    phone: "",
    profilePictureUrl: null,
    notifications: DEFAULT_NOTIFICATION_PREFERENCES,
  });
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [hydrated, setHydrated] = useState(false);

  // Pre-fill once. Re-running would discard in-progress edits if the
  // session re-resolves mid-form. Hydrate-once + setState in effect is
  // the same pattern used by the org-onboarding profile step
  // (`app/(app)/onboarding/profile/page.tsx`); the lint rule fires on
  // primitive state but tolerates object/form setState in practice —
  // we disable it explicitly to match the established prototype pattern
  // (see CHANGELOG note on `OfficeTypeFormDialog`).
  useEffect(() => {
    if (hydrated) return;
    if (!currentUser) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm({
      // User record gets first crack; staff record is the fallback for
      // any field the user hasn't set yet.
      firstName: currentUser.firstName || linkedStaff?.firstName || "",
      lastName: currentUser.lastName || linkedStaff?.lastName || "",
      phone: currentUser.phone || linkedStaff?.phone || "",
      profilePictureUrl:
        currentUser.profilePictureUrl ?? linkedStaff?.profilePictureUrl ?? null,
      notifications:
        currentUser.notificationPreferences ?? DEFAULT_NOTIFICATION_PREFERENCES,
    });
    setHydrated(true);
  }, [currentUser, linkedStaff, hydrated]);

  // ----- Soft guard -----
  //
  // We do not gate render on `staffQuery` / `officesQuery` — they're
  // pre-fill data, not access-decision data. We gate on session +
  // invitation only, and only after those have resolved.

  const sessionResolved = !sessionLoading && currentUserId !== null;
  const invitationResolved =
    !currentUserId || !invitationQuery.isPending;

  const guardKind: GuardKind = useMemo(() => {
    if (!sessionResolved) return "wait";
    if (!currentUser) return "redirect-landing";

    if (currentUser.state === "activated") return "redirect-home";
    if (currentUser.state === "seeded") return "redirect-landing";
    if (currentUser.state === "suspended") return "redirect-landing";
    if (currentUser.state === "archived") return "redirect-landing";

    // state === "invited"
    if (!invitationResolved) return "wait";
    const invitation = invitationQuery.data;
    if (!invitation) return "redirect-landing";
    if (!invitation.acceptedAt) {
      return { kind: "redirect-accept", token: invitation.token };
    }
    return "render";
  }, [
    sessionResolved,
    currentUser,
    invitationResolved,
    invitationQuery.data,
  ]);

  useEffect(() => {
    if (guardKind === "wait" || guardKind === "render") return;
    if (guardKind === "redirect-home") {
      router.replace("/home");
      return;
    }
    if (guardKind === "redirect-landing") {
      router.replace("/");
      return;
    }
    // redirect-accept (object form)
    router.replace(`/accept-invite/${guardKind.token}`);
  }, [guardKind, router]);

  // ----- Form helpers -----

  function setField<K extends keyof ProfileFormState>(
    key: K,
    value: ProfileFormState[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key as keyof ProfileErrors]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  function setNotification(key: keyof UserNotificationPreferences, next: boolean) {
    setForm((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, [key]: next },
    }));
  }

  function validate(): ProfileErrors {
    return {
      firstName: requiredText(form.firstName, "First name"),
      lastName: requiredText(form.lastName, "Last name"),
      phone: phoneField(form.phone, { required: false, label: "Phone" }),
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUserId) return; // guard should have routed away.

    const v = validate();
    setErrors(v);
    const hasError = Object.values(v).some((m) => !!m);
    if (hasError) return;

    try {
      await completeProfile.mutateAsync({
        userId: currentUserId,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        // Persist empty phone as undefined so the store reads "blank".
        phone: form.phone.trim() || undefined,
        profilePictureUrl: form.profilePictureUrl ?? undefined,
        notificationPreferences: form.notifications,
      });
      toast.success("Welcome to Red Cedar!");
      router.push("/home");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not complete your profile. Please try again.";
      setErrors((prev) => ({ ...prev, submit: message }));
      toast.error(message);
    }
  }

  // ----- Render gate -----

  // While waiting OR redirecting, render nothing. The router.replace in
  // the guard effect handles the bounce; this prevents a flash of the
  // form for users who shouldn't see it.
  if (guardKind !== "render") {
    return (
      <main className="min-h-screen bg-background flex flex-col">
        <PublicHeader />
      </main>
    );
  }

  if (!currentUser) {
    // Type-narrow safety; guardKind === "render" implies currentUser is set.
    return null;
  }

  // ----- Derived display data for the confirmation block -----

  const roleLabel = linkedStaff?.roleName || roleLabelFor(currentUser.role);
  const officeName = office?.name || "your office";

  // Avatar initials fall back to user record then "?".
  const initials =
    ((form.firstName || currentUser.firstName || "")[0] ?? "").toUpperCase() +
      ((form.lastName || currentUser.lastName || "")[0] ?? "").toUpperCase() ||
    "?";

  const isPending = completeProfile.isPending;

  return (
    <main className="min-h-screen bg-background flex flex-col">
      <PublicHeader />

      <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-10">
        {/* Read-only confirmation block per PRD §7.2 / §5.4 */}
        <div className="space-y-1 text-center sm:text-left">
          <h1 className="text-2xl font-semibold tracking-tight">
            Complete your profile
          </h1>
          <p className="text-sm text-muted-foreground">
            Welcome, {currentUser.firstName || form.firstName || "there"}!
            You&apos;ve been invited as a{" "}
            <span className="font-medium text-foreground">{roleLabel}</span> at{" "}
            <span className="font-medium text-foreground">{officeName}</span>.
            Confirm your details below to get started.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {/* ----- Name + email + phone ----- */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Your details</CardTitle>
              <CardDescription>
                Pre-filled from your staff record. Edit if anything is off.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="First name" htmlFor="onboard-first" required>
                  <Input
                    id="onboard-first"
                    value={form.firstName}
                    onChange={(e) => setField("firstName", e.target.value)}
                    aria-invalid={!!errors.firstName}
                    aria-describedby={
                      errors.firstName ? "onboard-first-error" : undefined
                    }
                    autoComplete="given-name"
                  />
                  <FieldError
                    id="onboard-first-error"
                    message={errors.firstName}
                  />
                </Field>

                <Field label="Last name" htmlFor="onboard-last" required>
                  <Input
                    id="onboard-last"
                    value={form.lastName}
                    onChange={(e) => setField("lastName", e.target.value)}
                    aria-invalid={!!errors.lastName}
                    aria-describedby={
                      errors.lastName ? "onboard-last-error" : undefined
                    }
                    autoComplete="family-name"
                  />
                  <FieldError
                    id="onboard-last-error"
                    message={errors.lastName}
                  />
                </Field>
              </div>

              {/* Email is read-only per AC-24 / PRD assumption #7. */}
              <Field
                label="Email"
                htmlFor="onboard-email"
                hint="Contact your admin to change your email."
              >
                <Input
                  id="onboard-email"
                  type="email"
                  value={currentUser.email}
                  readOnly
                  disabled
                  aria-readonly
                  autoComplete="email"
                />
              </Field>

              <Field
                label="Phone"
                htmlFor="onboard-phone"
                hint="Optional. Used for account contact only."
              >
                <Input
                  id="onboard-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setField("phone", e.target.value)}
                  aria-invalid={!!errors.phone}
                  aria-describedby={
                    errors.phone ? "onboard-phone-error" : undefined
                  }
                  autoComplete="tel"
                  placeholder="e.g. (555) 123-4567"
                />
                <FieldError id="onboard-phone-error" message={errors.phone} />
              </Field>
            </CardContent>
          </Card>

          {/* ----- Profile picture ----- */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Profile picture</CardTitle>
              <CardDescription>
                Optional. Used in the app header and on shared documents.
              </CardDescription>
            </CardHeader>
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
                <p className="text-xs text-muted-foreground">
                  Pick an image, or skip and add one later.
                </p>
              </div>
              {/* MOCK: real build stores in S3; this is a data URL in memory. */}
              <ImageDropzone
                value={form.profilePictureUrl}
                onChange={(url) => setField("profilePictureUrl", url)}
                shape="circle"
                maxBytes={PROFILE_PICTURE_MAX_BYTES}
                helperText="PNG, JPG, or SVG up to 3 MB."
                previewAlt="Profile picture preview"
              />
            </CardContent>
          </Card>

          {/* ----- Notification preferences ----- */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Notification preferences
              </CardTitle>
              <CardDescription>
                Manage these later in Settings — coming soon.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <NotificationToggle
                id="onboard-notify-email"
                label="Email notifications"
                description="Get updates about your work delivered to your inbox."
                checked={form.notifications.email}
                onCheckedChange={(next) => setNotification("email", next)}
              />
              <NotificationToggle
                id="onboard-notify-inapp"
                label="In-app notifications"
                description="See alerts inside Red Cedar when you sign in."
                checked={form.notifications.inApp}
                onCheckedChange={(next) => setNotification("inApp", next)}
              />
              <NotificationToggle
                id="onboard-notify-sms"
                label="SMS notifications"
                description="Receive urgent alerts via text. Off by default."
                checked={form.notifications.sms}
                onCheckedChange={(next) => setNotification("sms", next)}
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

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button
              type="submit"
              className="sm:w-auto"
              disabled={isPending}
            >
              {isPending ? "Completing…" : "Complete setup"}
            </Button>
          </div>
        </form>
      </section>
    </main>
  );
}

// -------------------- Soft guard kind --------------------

type GuardKind =
  | "wait"
  | "render"
  | "redirect-home"
  | "redirect-landing"
  | { kind: "redirect-accept"; token: string };

// -------------------- Header --------------------

function PublicHeader() {
  // Minimal public-route chrome: brand wordmark only, no nav, no
  // AppHeader. Mirrors Phase 3's PublicHeader pattern verbatim.
  return (
    <header className="border-b">
      <div className="mx-auto max-w-5xl px-6 py-4">
        <Link
          href="/"
          className="text-sm font-semibold tracking-tight text-foreground"
        >
          Red Cedar
        </Link>
      </div>
    </header>
  );
}

// -------------------- Field wrapper --------------------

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

// -------------------- Notification toggle row --------------------

function NotificationToggle({
  id,
  label,
  description,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-0.5">
        <Label htmlFor={id} className="cursor-pointer">
          {label}
        </Label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(Boolean(next))}
        aria-label={label}
      />
    </div>
  );
}
