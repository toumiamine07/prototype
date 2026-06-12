// app/(app)/settings/roles-and-permissions/page.tsx
//
// Slice 9.8 / Phase 1 — Server-side redirect to the default tab
// (Roles). Keeps /settings/roles-and-permissions as a stable entry
// point while letting the tab navigation own the visible URL.

import { redirect } from "next/navigation";

export default function RolesAndPermissionsIndexPage() {
  redirect("/settings/roles-and-permissions/roles");
}
