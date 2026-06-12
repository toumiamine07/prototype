// app/(public)/accept-invite/[token]/_components/PreviewBanner.tsx
//
// Slice 4 / Phase 3 — Admin "Preview mode" banner overlay.
//
// Rendered at the top of the acceptance page when:
//   - URL has `?preview=true` (set by Phase 2's M1 Send + Phase 6's
//     Resend route push), AND
//   - process.env.NEXT_PUBLIC_DEV_ROLE_SWITCHER === 'true'.
//
// Both gates must hold. The env gate is the hard "this is a dev/demo
// build" signal; the query-param gate is the per-navigation signal that
// distinguishes admin entry (Send / Resend) from invitee-direct entry
// (clicking their own card on the pick-a-user landing).
//
// Per plan §Phase 3 + the per-slice PRD §5.6: the banner is purely
// informational — it does NOT block the Accept CTA at the protocol
// level (admins can technically click through), but per Q12 the
// implementor was asked to disable the Accept button in preview mode
// with the suggested tooltip "Switch to {firstName}'s view via Cmd+K
// to accept." That gating lives in the parent page; this banner only
// renders the chrome + the two affordances:
//
//   - [Back to staff] → routes to /staff/{staffContactId} (admin's
//     entry context). The plan suggested router.back(); we use an
//     explicit Link to /staff/{id} instead so a reviewer who bookmarked
//     the URL or hit refresh in preview mode still has a working back
//     link. Documented deviation.
//
//   - [Dismiss preview] → strips the `?preview=true` query param from
//     the URL via router.replace (no history entry), so the page
//     re-renders without the banner + with the Accept button enabled.
//     Matches the Q12 fallback "implementor pick".
//
// Visual treatment: muted info banner using shadcn tokens (border +
// muted bg). Not destructive, not warning — informational. Sits at top
// of page above the centered card.

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

interface PreviewBannerProps {
  /** Display first name in the banner copy. */
  inviteeFirstName: string;
  /** Staff contact id — drives the [Back to staff] link target. */
  staffContactId: string;
}

export function PreviewBanner({
  inviteeFirstName,
  staffContactId,
}: PreviewBannerProps) {
  const router = useRouter();
  const pathname = usePathname();

  function handleDismiss() {
    // Strip the ?preview=true query param. router.replace (vs push) so
    // the dismiss action doesn't pollute history — a back press from
    // the dismissed page goes wherever the admin was before the
    // preview URL, not to the same URL with the banner.
    router.replace(pathname);
  }

  return (
    <div
      role="status"
      aria-label="Admin preview banner"
      className="border-b border-border bg-muted/60"
    >
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-6 py-3 text-sm">
        <p className="text-foreground">
          <span className="font-semibold">Preview mode</span>
          <span className="text-muted-foreground">
            {" "}
            — this is what {inviteeFirstName} will see when they open the
            invitation.
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <Link
            href={`/staff/${staffContactId}`}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            ← Back to staff
          </Link>
          <button
            type="button"
            onClick={handleDismiss}
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Dismiss preview
          </button>
        </div>
      </div>
    </div>
  );
}
