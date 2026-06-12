// app/(app)/onboarding/[step]/page.tsx
//
// As of Phase 4g, all seven wizard step slugs (profile, organization,
// logo, office, assign, defaults, review) are backed by dedicated static
// page files (`app/(app)/onboarding/<slug>/page.tsx`). Next.js routes
// those static files in preference over this dynamic route, so this file
// no longer renders any real step.
//
// Decision (Phase 4e/f/g — see CHANGELOG): keep this file as a permanent
// 404 catch-all for unknown slugs (e.g. /onboarding/bogus) rather than
// deleting it, so typos / link rot don't accidentally fall through to the
// wizard layout's loading state. Cheaper than re-introducing this file
// later if a future slice adds a new slug that needs explicit handling.

import { notFound } from "next/navigation";

export default function UnknownWizardStepPage() {
  notFound();
}
