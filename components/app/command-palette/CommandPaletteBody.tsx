// components/app/command-palette/CommandPaletteBody.tsx
//
// Slice 9.10 — extracted from the original CommandPalette so the heavy
// imports (cmdk + 4 query hooks + the User/Invitation types graph) only
// load when the palette is actually opened, not on every page render.
//
// The thin wrapper at `./CommandPalette.tsx` owns the Cmd+K keyboard
// listener + the `open` state, and lazy-imports THIS component via
// `next/dynamic` only when the key fires.
//
// Dev-only Cmd+K (Ctrl+K on Windows) palette. Lists every user the
// system knows about; picking one signs in as that user and routes via
// `routeForUser`.
//
// SLICE 4 PHASE 5 UPDATE (PRD §5.8) — the palette now lists invited and
// suspended users alongside seeded/activated. Routing parity with the
// pick-a-user landing:
//
//   - `invited`   → routeForUser resolves the user's pending invitation
//                    (looked up from the already-fetched invitation
//                    list) and returns `/accept-invite/{token}`.
//   - `suspended` → routeForUser returns `/` (Cmd+K still switches the
//                    session — the landing then renders the suspended
//                    treatment).
//   - `activated` / `seeded` → unchanged Slice 1 behavior.
//   - `archived`  → filtered out, mirroring the landing.
//
// Renders only when NEXT_PUBLIC_DEV_ROLE_SWITCHER === "true".

"use client";

import { useRouter } from "next/navigation";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useUsers } from "@/lib/hooks/useUsers";
import { useOrganization } from "@/lib/hooks/useOrganization";
import { useOnboardingDraft } from "@/lib/hooks/useOnboarding";
import { useInvitations } from "@/lib/hooks/useInvitations";
import { useSession } from "@/components/app/session/SessionProvider";
import { roleLabelFor } from "@/lib/roles";
import { routeForUser } from "@/lib/session/routeForUser";
import type { Invitation, User } from "@/lib/api/types";

interface CommandPaletteBodyProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
}

// Default export so `next/dynamic` can import this lazily without
// needing to specify a named module member.
export default function CommandPaletteBody({
  open,
  onOpenChange,
}: CommandPaletteBodyProps) {
  const router = useRouter();
  const usersQuery = useUsers();
  const orgQuery = useOrganization();
  const draftQuery = useOnboardingDraft();
  const invitationsQuery = useInvitations();
  const { signInAs, currentUserId } = useSession();

  function handlePick(userId: string) {
    // Snapshot org + draft BEFORE clearing the cache so the route
    // decision is based on the state the user just left. signInAs()
    // calls queryClient.clear() so we cannot rely on the queries after.
    const pickedUser = (usersQuery.data ?? []).find((u) => u.id === userId);
    const invitation =
      pickedUser?.state === "invited"
        ? findActiveInvitation(invitationsQuery.data ?? [], userId)
        : undefined;
    const decision = routeForUser({
      currentUser: pickedUser,
      organization: orgQuery.data,
      onboardingDraft: draftQuery.data,
      invitation,
    });
    signInAs(userId);
    onOpenChange(false);
    router.push(decision.route);
  }

  const allUsers = (usersQuery.data ?? []).filter(
    (u) => u.state !== "archived",
  );
  const signIn = allUsers.filter(
    (u) => u.state === "seeded" || u.state === "activated",
  );
  const invited = allUsers.filter((u) => u.state === "invited");
  const suspended = allUsers.filter((u) => u.state === "suspended");

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Switch user"
      description="Dev-only impersonation. Pick a user to sign in as."
    >
      <CommandInput placeholder="Search users..." />
      <CommandList>
        <CommandEmpty>No users found.</CommandEmpty>
        <UserCommandGroup
          heading="Sign in"
          users={signIn}
          currentUserId={currentUserId}
          onPick={handlePick}
        />
        {invited.length > 0 ? (
          <>
            <CommandSeparator />
            <UserCommandGroup
              heading="Pending invitations"
              users={invited}
              currentUserId={currentUserId}
              onPick={handlePick}
              stateLabel="Invited"
            />
          </>
        ) : null}
        {suspended.length > 0 ? (
          <>
            <CommandSeparator />
            <UserCommandGroup
              heading="Suspended"
              users={suspended}
              currentUserId={currentUserId}
              onPick={handlePick}
              stateLabel="Suspended"
            />
          </>
        ) : null}
      </CommandList>
    </CommandDialog>
  );
}

function UserCommandGroup({
  heading,
  users,
  currentUserId,
  onPick,
  stateLabel,
}: {
  heading: string;
  users: User[];
  currentUserId: string | null;
  onPick: (id: string) => void;
  stateLabel?: string;
}) {
  if (users.length === 0) return null;
  return (
    <CommandGroup heading={heading}>
      {users.map((u) => {
        const active = u.id === currentUserId;
        return (
          <CommandItem
            key={u.id}
            value={`${u.firstName} ${u.lastName} ${u.email} ${u.role} ${u.state}`}
            onSelect={() => onPick(u.id)}
          >
            <div className="flex flex-1 flex-col">
              <span className="text-sm">
                {u.firstName} {u.lastName}
                {active ? " (current)" : ""}
              </span>
              <span className="text-xs text-muted-foreground">
                {roleLabelFor(u.role)} - {u.email}
              </span>
            </div>
            {stateLabel ? (
              <span className="ml-2 text-[10px] uppercase tracking-wide text-muted-foreground">
                {stateLabel}
              </span>
            ) : null}
          </CommandItem>
        );
      })}
    </CommandGroup>
  );
}

/**
 * Mirror of `getInvitationByUserId`: most-recent non-cancelled invitation
 * for the user, if any. Re-implemented against the already-fetched list
 * to avoid mounting per-user queries from the palette.
 */
function findActiveInvitation(
  invitations: Invitation[],
  userId: string,
): Invitation | undefined {
  return invitations
    .filter((inv) => inv.userId === userId && inv.cancelledAt == null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}
