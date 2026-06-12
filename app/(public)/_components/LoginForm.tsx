// app/(public)/_components/LoginForm.tsx
//
// Slice 12 — OAuth-shaped sign-in form for the public landing.
//
// PASSWORD IS COSMETIC. Visual realism only. Lite-mode prototype has no
// real auth. Do not add validation. The password input is `type="password"`
// purely so the browser masks input and the OAuth-shape illusion is sold.
//
// DEFAULT FALLBACK (R4 mitigation from plan): when the email field is
// empty, we resolve to the first non-internal Org Admin via
//   users.find(u => u.role === "org_admin" && !u.isInternalMyte)
// NOT positional access. Future contributors: do NOT simplify this to
// `users[0]` — a fixture reorder or a new earlier internal admin would
// silently change the demo default.
//
// ROUTE TIMING (R2 mitigation): `signInAs` clears the React Query cache
// (see SessionProvider). The decision MUST be computed BEFORE calling
// signInAs, otherwise the queries would refetch mid-flight and the
// decision would be stale. Order: decide → signInAs → router.push.

"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUsers } from "@/lib/hooks/useUsers";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { useOnboardingDraft } from "@/lib/hooks/useOnboarding";
import { useInvitations } from "@/lib/hooks/useInvitations";
import { useSession } from "@/components/app/session/SessionProvider";
import { routeForUser } from "@/lib/session/routeForUser";
import type { Invitation, User } from "@/lib/api/types";

const UNKNOWN_EMAIL_ERROR =
  "No account found for that email. Try one of the seeded demo users, or leave blank to sign in as the default Org Admin.";
const SUSPENDED_ERROR = "This account is suspended. Contact support.";
const NO_USERS_ERROR = "Demo data not loaded yet — try refresh.";

export function LoginForm() {
  const usersQuery = useUsers();
  const orgQuery = useOrganization();
  const draftQuery = useOnboardingDraft();
  const invitationsQuery = useInvitations();
  const { signInAs } = useSession();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(""); // cosmetic — never read
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const usersLoading = usersQuery.isPending || invitationsQuery.isPending;

  function resolveUser(rawEmail: string, users: User[]): User | null {
    const trimmed = rawEmail.trim();
    if (trimmed === "") {
      // Default fallback — first non-internal Org Admin (Cassandra
      // Butzler on a fresh seed). DO NOT change this to `users[0]`
      // (see header note).
      return (
        users.find((u) => u.role === "org_admin" && !u.isInternalMyte) ?? null
      );
    }
    const lower = trimmed.toLowerCase();
    return users.find((u) => u.email.toLowerCase() === lower) ?? null;
  }

  function findInvitationFor(userId: string): Invitation | undefined {
    const invitations = invitationsQuery.data ?? [];
    return invitations
      .filter((inv) => inv.userId === userId && inv.cancelledAt == null)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const users = usersQuery.data ?? [];
    if (users.length === 0) {
      setFormError(NO_USERS_ERROR);
      return;
    }

    const matched = resolveUser(email, users);

    if (!matched) {
      setFormError(UNKNOWN_EMAIL_ERROR);
      return;
    }

    // Defensive: archived users should be filtered out of the list, but
    // a future fixture change could expose one. Treat as unknown email.
    if (matched.state === "archived") {
      setFormError(UNKNOWN_EMAIL_ERROR);
      return;
    }

    if (matched.state === "suspended") {
      setFormError(SUSPENDED_ERROR);
      return;
    }

    setSubmitting(true);

    const invitation =
      matched.state === "invited" ? findInvitationFor(matched.id) : undefined;

    // Decide BEFORE signInAs (cache clear). See header comment.
    const decision = routeForUser({
      currentUser: matched,
      organization: orgQuery.data,
      onboardingDraft: draftQuery.data,
      invitation,
    });

    signInAs(matched.id);
    router.push(decision.route);
  }

  const submitDisabled = submitting || usersLoading;
  const submitLabel = submitting
    ? "Signing in…"
    : usersLoading
      ? "Loading…"
      : "Sign in";

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@redcedar.example"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={submitting}
        />
      </div>

      {formError !== null ? (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      ) : null}

      <Button
        type="submit"
        variant="default"
        className="w-full"
        disabled={submitDisabled}
      >
        {submitLabel}
      </Button>
    </form>
  );
}
