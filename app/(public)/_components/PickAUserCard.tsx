// app/(public)/_components/PickAUserCard.tsx
//
// Slice 4 Phase 5 — Pick-a-user landing card.
//
// Extracted from `app/(public)/page.tsx` to host four variants without
// the inline switch growing unwieldy. Threshold call: 3 visible variants
// (seeded/active, invited, suspended) on the landing today; refactor is
// justified per "three instances" rule.
//
// Variants (one per `User.state` we render):
//
//   - `seeded`     → Slice 1 default. Card normal. CTA "Sign in as this
//                    user". Click → `routeForUser` (org-onboarding branches).
//   - `activated`  → same shape as `seeded`. Click → `routeForUser`
//                    (lands on `/home`). Allows demo replay after a user
//                    has activated via invite flow.
//   - `invited`    → subtle info-tone accent border. "Invited — pending
//                    acceptance" badge. CTA label flips to "Open
//                    invitation". Click → `routeForUser` (invitation-
//                    aware; returns `/accept-invite/{token}`).
//   - `suspended`  → muted dashed border + greyed surface (matches Slice
//                    3 archived-staff treatment). "Suspended" badge in
//                    destructive tone. Disabled CTA. Inline message
//                    "This account is suspended. Contact your admin to
//                    restore access." per PRD §5.8.
//
// Archived users do NOT reach this component — the landing filters them
// out before rendering (PRD §5.8 AC-15).
//
// Optional dev-only state badge gated on NEXT_PUBLIC_DEV_ROLE_SWITCHER
// (Q11 LOCKED yes per plan §9) — small grey badge with the raw state,
// helps demo viewers spot the variant choice at a glance.

"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { roleLabelFor } from "@/lib/roles";
import type { User } from "@/lib/api/types";

const DEV_SWITCHER_ENABLED =
  process.env.NEXT_PUBLIC_DEV_ROLE_SWITCHER === "true";

export type PickAUserCardVariant =
  | "seeded"
  | "activated"
  | "invited"
  | "suspended";

export interface PickAUserCardProps {
  user: User;
  variant: PickAUserCardVariant;
  /** Fires when the CTA is clicked. NOT invoked for `suspended` variant. */
  onPick: (user: User) => void;
}

/**
 * Map a `User.state` to the card variant we render. `archived` users
 * are filtered before reaching this card; callers should not pass them.
 */
export function variantForUser(user: User): PickAUserCardVariant {
  switch (user.state) {
    case "invited":
      return "invited";
    case "suspended":
      return "suspended";
    case "activated":
      return "activated";
    case "seeded":
      return "seeded";
    case "archived":
      // Defensive — landing filters these out. Fall back to seeded so a
      // hard-to-spot card still renders rather than throwing.
      return "seeded";
  }
}

export function PickAUserCard({ user, variant, onPick }: PickAUserCardProps) {
  switch (variant) {
    case "invited":
      return <InvitedCard user={user} onPick={onPick} />;
    case "suspended":
      return <SuspendedCard user={user} />;
    case "activated":
    case "seeded":
    default:
      return <SignInCard user={user} onPick={onPick} />;
  }
}

// ----- Variants ----------------------------------------------------------

function SignInCard({
  user,
  onPick,
}: {
  user: User;
  onPick: (user: User) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <CardTitle>
            {user.firstName} {user.lastName}
          </CardTitle>
          <DevStateBadge state={user.state} />
        </div>
        <CardDescription>{user.email}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">Role</p>
        <p className="text-sm">{roleLabelFor(user.role)}</p>
      </CardContent>
      <CardFooter>
        <Button
          variant="default"
          onClick={() => onPick(user)}
          className="w-full"
        >
          Sign in as this user
        </Button>
      </CardFooter>
    </Card>
  );
}

function InvitedCard({
  user,
  onPick,
}: {
  user: User;
  onPick: (user: User) => void;
}) {
  return (
    <Card className="border-primary/40 bg-primary/[0.03]">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <CardTitle>
            {user.firstName} {user.lastName}
          </CardTitle>
          <DevStateBadge state={user.state} />
        </div>
        <CardDescription>{user.email}</CardDescription>
        <div className="pt-2">
          <Badge variant="secondary" className="border-primary/40 bg-primary/10">
            Invited — pending acceptance
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">Role</p>
        <p className="text-sm">{roleLabelFor(user.role)}</p>
      </CardContent>
      <CardFooter>
        <Button
          variant="default"
          onClick={() => onPick(user)}
          className="w-full"
        >
          Open invitation
        </Button>
      </CardFooter>
    </Card>
  );
}

function SuspendedCard({ user }: { user: User }) {
  return (
    <Card className="border-dashed border-muted-foreground/30 bg-muted/30 opacity-90">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-muted-foreground">
            {user.firstName} {user.lastName}
          </CardTitle>
          <DevStateBadge state={user.state} />
        </div>
        <CardDescription className="text-muted-foreground">
          {user.email}
        </CardDescription>
        <div className="pt-2">
          <Badge variant="destructive">Suspended</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">Role</p>
        <p className="text-sm text-muted-foreground">
          {roleLabelFor(user.role)}
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          This account is suspended. Contact your admin to restore access.
        </p>
      </CardContent>
      <CardFooter>
        <Button variant="secondary" disabled className="w-full">
          Sign-in unavailable
        </Button>
      </CardFooter>
    </Card>
  );
}

// ----- Dev-only debug helper --------------------------------------------

function DevStateBadge({ state }: { state: User["state"] }) {
  if (!DEV_SWITCHER_ENABLED) return null;
  return (
    <Badge
      variant="outline"
      className="text-[10px] uppercase tracking-wide text-muted-foreground"
      title="Dev-only — raw User.state"
    >
      {state}
    </Badge>
  );
}
