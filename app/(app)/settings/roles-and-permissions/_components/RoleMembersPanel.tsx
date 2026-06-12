// app/(app)/settings/roles-and-permissions/_components/RoleMembersPanel.tsx
//
// Slice 9.8 / Phase 3 — Read-only "Members on this role" card that
// renders below the permission matrix on the unified role detail page.
//
// Layout: one row per active staff member with avatar (or initials) +
// name + email. The whole row links to the Members tab placeholder for
// that user — Phase 5 wires the real per-member detail.
//
// Empty state: lightweight inline copy. We intentionally don't show the
// EmptyState component here because the card itself is already a
// secondary container; the EmptyState chrome would compete with the
// matrix above for visual weight.
//
// Override-count column is intentionally OUT of scope for Phase 3 (see
// the Phase 3 brief). Phase 4 / 5 add it once the override list query
// is wired into this surface.

"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { StaffContact } from "@/lib/api/types";

interface RoleMembersPanelProps {
  members: StaffContact[];
}

export function RoleMembersPanel({ members }: RoleMembersPanelProps) {
  const sorted = useMemo(() => {
    return [...members].sort((a, b) =>
      `${a.firstName} ${a.lastName}`.localeCompare(
        `${b.firstName} ${b.lastName}`,
        undefined,
        { sensitivity: "base" },
      ),
    );
  }, [members]);

  const count = sorted.length;
  const countLabel =
    count === 0
      ? "No members yet"
      : count === 1
        ? "1 member"
        : `${count} members`;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <span>Members on this role</span>
          <span className="text-xs font-normal text-muted-foreground">
            {countLabel}
          </span>
        </CardTitle>
        <CardDescription>
          Staff currently assigned this role. Click a member to see their
          effective permissions and overrides.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No staff are assigned this role yet. Assign this role to staff
            from the staff directory and they&apos;ll appear here.
          </p>
        ) : (
          <ul className="divide-y rounded-md border">
            {sorted.map((member) => (
              <li key={member.id}>
                <MemberRow member={member} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function MemberRow({ member }: { member: StaffContact }) {
  const detailHref = member.linkedUserId
    ? `/settings/roles-and-permissions/members/${member.linkedUserId}`
    : `/staff/${member.id}`;

  const fullName = `${member.firstName} ${member.lastName}`.trim();
  const initials =
    `${member.firstName.charAt(0)}${member.lastName.charAt(0)}`.toUpperCase() ||
    "??";

  return (
    <Link
      href={detailHref}
      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      aria-label={`Open ${fullName}'s member detail`}
    >
      <Avatar size="sm">
        {member.profilePictureUrl ? (
          <AvatarImage src={member.profilePictureUrl} alt={fullName} />
        ) : null}
        <AvatarFallback className="text-[10px] font-medium">
          {initials}
        </AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">
          {fullName}
        </p>
        {member.email ? (
          <p className="truncate text-xs text-muted-foreground">
            {member.email}
          </p>
        ) : null}
      </div>

      <span
        className="text-xs text-muted-foreground"
        aria-hidden="true"
      >
        →
      </span>
    </Link>
  );
}
