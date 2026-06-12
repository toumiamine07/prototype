// app/(app)/settings/permission-templates/[id]/page.tsx
//
// Slice 9.8 / Phase 6 — IA flip. The per-template editor has been
// retired; role-bound permission editing now lives at
// `/settings/roles-and-permissions/roles/[roleId]`.
//
// Strategy: this page redirects ALL `[id]` values to the unified Roles
// list (option (b) per the Phase 6 brief). A more precise per-id
// resolution would need to look up each template's `defaultForRoleId`
// and route to the corresponding new role detail, but:
//   1. Orphan templates (no `defaultForRoleId`) are hidden from the
//      unified UI, so they have no valid target.
//   2. Resolving server-side against the mock data layer is fragile —
//      the mock stores are client-mutated and the server snapshot may
//      not reflect rename / archive activity.
//   3. Deep-linking into a specific role on landing was never the
//      common path; landing in the Roles list is the right
//      "you are in the unified surface" cue.
//
// Bookmarks targeting a specific template id still land in the right
// area without 404, which is the goal.

import { redirect } from "next/navigation";

export default function PermissionTemplateDetailRedirectPage() {
  redirect("/settings/roles-and-permissions/roles");
}
