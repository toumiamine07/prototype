// components/app/app-shell/AppSidebar.tsx
//
// Slice 9.5 / Phase B — Left navigation rail for the (app) shell.
//
// Replaces the old top AppHeader nav slot. Three stacked regions:
//   - Brand row (logo + Red Cedar / Steel wordmark, links to /home)
//   - Primary nav (Home, Staff, CRM, RFQs, Bids)
//   - Secondary nav (Settings) under a divider
//   - Footer (avatar + name + RoleBadge + Sign out) pinned via mt-auto
//
// Responsive width:
//   - >= lg (1024px): expanded `w-60`, labels visible
//   - md→lg: collapsed `w-14`, icon-only
//   - < md: hidden (parent layout applies `hidden md:flex`); a Sheet
//     in AppTopStrip mounts this same component with `forceExpanded`
//
// Active-state cue: red 2px left rail + muted hover bg. Keeps the
// brand red present without saturating the whole row.

"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Users,
  Building2,
  Inbox,
  Briefcase,
  Rocket,
  Settings,
  LogOut,
  type LucideIcon,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/app/role-badge/RoleBadge";
import { useSession } from "@/components/app/session/SessionProvider";
import { useOnboardingProgress } from "@/lib/hooks/useOnboardingProgress";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /**
   * Active when the current pathname starts with this prefix. Allows
   * sub-routes (e.g. `/bids/abc123`) to keep the parent nav highlighted.
   */
  matchPrefix: string;
}

const PRIMARY_NAV: NavItem[] = [
  { href: "/home", label: "Home", icon: Home, matchPrefix: "/home" },
  { href: "/staff", label: "Staff", icon: Users, matchPrefix: "/staff" },
  { href: "/crm", label: "CRM", icon: Building2, matchPrefix: "/crm" },
  { href: "/rfqs", label: "RFQs", icon: Inbox, matchPrefix: "/rfqs" },
  { href: "/bids", label: "Bids", icon: Briefcase, matchPrefix: "/bids" },
];

// Slice 9.6 Phase 1 — surfaced between Bids and the divider while
// onboarding is still in flight. Hidden once `isComplete` to keep the
// nav from carrying a vestigial link after setup.
const ONBOARDING_NAV: NavItem = {
  href: "/onboarding",
  label: "Onboarding",
  icon: Rocket,
  matchPrefix: "/onboarding",
};

const SECONDARY_NAV: NavItem[] = [
  {
    href: "/settings",
    label: "Settings",
    icon: Settings,
    matchPrefix: "/settings",
  },
];

interface AppSidebarProps {
  className?: string;
  /**
   * When true, the sidebar renders in fully-expanded mode regardless of
   * viewport width. Used by the mobile Sheet wrapper in AppTopStrip.
   */
  forceExpanded?: boolean;
  /**
   * Optional callback invoked on any nav link click. Used by the mobile
   * Sheet wrapper to auto-close the drawer after navigation.
   */
  onNavigate?: () => void;
}

export function AppSidebar({
  className,
  forceExpanded = false,
  onNavigate,
}: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, signOut } = useSession();
  const { isComplete, isLoading: onboardingLoading } = useOnboardingProgress();
  // Pre-Slice 13: only surface while !isComplete to keep the nav clean
  // post-onboarding. Demo override: ALWAYS surface the Onboarding link
  // (even when the org is fully set up) so the wizard can be reached
  // from any page mid-meeting without resetting seed state. Real users
  // never get stuck — the index page renders the "Setup complete"
  // view and the wizard step pages are guarded by OnboardingGuard
  // (which only bypasses its state checks when `?demo=true`).
  const showOnboardingNav = !!currentUser && !onboardingLoading;
  void isComplete; // kept for future re-gating if demo mode is removed

  const initials = currentUser
    ? `${currentUser.firstName[0] ?? ""}${currentUser.lastName[0] ?? ""}`.toUpperCase() ||
      "?"
    : "?";

  function handleSignOut() {
    signOut();
    router.push("/");
  }

  // Width + label-visibility classes:
  //   - forceExpanded → always w-60 with labels (mobile Sheet)
  //   - default       → w-14 on md, w-60 on lg+; labels appear at lg
  const widthClass = forceExpanded ? "w-60" : "w-14 lg:w-60";
  const labelVisibility = forceExpanded ? "inline" : "hidden lg:inline";
  const wordmarkVisibility = forceExpanded ? "block" : "hidden lg:block";
  const footerExpandedOnly = forceExpanded ? "flex" : "hidden lg:flex";
  const footerCollapsedOnly = forceExpanded ? "hidden" : "flex lg:hidden";

  function renderNavRow(item: NavItem) {
    const isActive = pathname?.startsWith(item.matchPrefix) ?? false;
    const Icon = item.icon;

    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={isActive ? "page" : undefined}
        onClick={onNavigate}
        className={cn(
          "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground border-l-2 border-sidebar-primary -ml-px pl-[calc(0.75rem-1px)]"
            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        )}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        <span className={labelVisibility}>{item.label}</span>
        <span className="sr-only">{item.label}</span>
      </Link>
    );
  }

  return (
    <aside
      className={cn(
        "bg-sidebar text-sidebar-foreground border-r border-sidebar-border flex flex-col",
        widthClass,
        className,
      )}
    >
      {/* Brand row */}
      <Link
        href="/home"
        onClick={onNavigate}
        className="flex h-14 shrink-0 items-center gap-2 border-b border-sidebar-border px-3"
      >
        <Image
          src="/Untitled+design+(8).webp"
          alt="Red Cedar Steel"
          width={32}
          height={32}
          className="h-8 w-8 shrink-0 object-contain"
          priority
        />
        <span
          className={cn(
            "truncate text-sm font-bold uppercase tracking-wide",
            wordmarkVisibility,
          )}
        >
          Red Cedar Steel
        </span>
      </Link>

      {/* Primary nav */}
      <nav className="flex-1 px-2 py-3 space-y-1">
        {PRIMARY_NAV.map(renderNavRow)}

        {/* Conditional Onboarding link — only while setup is incomplete. */}
        {showOnboardingNav ? renderNavRow(ONBOARDING_NAV) : null}

        {/* Divider */}
        <div className="border-t border-sidebar-border my-2" />

        {/* Secondary nav */}
        {SECONDARY_NAV.map(renderNavRow)}
      </nav>

      {/* Footer — pinned via flex-1 nav above */}
      <div className="mt-auto border-t border-sidebar-border p-3">
        {currentUser ? (
          <>
            {/* Expanded footer (lg+ or forceExpanded) */}
            <div
              className={cn(
                "flex-col gap-2",
                footerExpandedOnly,
              )}
            >
              <div className="flex items-center gap-2">
                <Avatar size="sm">
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm">
                    {currentUser.firstName} {currentUser.lastName}
                  </span>
                </div>
              </div>
              <RoleBadge onDark />
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
                className="justify-start text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              >
                <LogOut className="size-4" aria-hidden />
                <span>Sign out</span>
              </Button>
            </div>

            {/* Collapsed footer (md→lg) — icon-only */}
            <div
              className={cn(
                "flex-col items-center gap-2",
                footerCollapsedOnly,
              )}
            >
              <Avatar size="sm">
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              >
                <LogOut className="size-4" aria-hidden />
              </Button>
            </div>
          </>
        ) : null}
      </div>
    </aside>
  );
}
