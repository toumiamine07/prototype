// app/(app)/settings/permission-templates/page.tsx
//
// Slice 9.8 / Phase 6 — IA flip. The standalone Permission templates
// list has been retired; permission editing now lives inside each role
// on the unified `/settings/roles-and-permissions` surface (Roles tab).
//
// This page is preserved as a server-side redirect so existing
// bookmarks and inline links (e.g. `InviteStaffDialog`, audit-log
// rows, the onboarding defaults card) land on the new Roles list with
// no client-side flash.

import { redirect } from "next/navigation";

export default function PermissionTemplatesListRedirectPage() {
  redirect("/settings/roles-and-permissions/roles");
}
