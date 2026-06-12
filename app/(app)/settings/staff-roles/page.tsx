// app/(app)/settings/staff-roles/page.tsx
//
// Slice 9.8 / Phase 6 — IA flip. The standalone Staff roles registry has
// been retired in favor of the unified `/settings/roles-and-permissions`
// surface (Roles tab). This page is preserved as a server-side redirect
// so bookmarks and deep-links from old surfaces (audit-log rows, etc.)
// land cleanly on the new equivalent without any client-side flash.
//
// The original list + dialogs (`_components/*`) were removed in the same
// phase since nothing else imports from them.

import { redirect } from "next/navigation";

export default function StaffRolesRedirectPage() {
  redirect("/settings/roles-and-permissions/roles");
}
