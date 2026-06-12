// app/(app)/crm/page.tsx
//
// Slice 9.5 — The old hub-card landing was replaced by a unified tabbed
// directory. The CRM root now redirects to the default tab (Contacts).
// The tab strip lives on /crm/contacts and /crm/companies via the parent
// /crm layout (added in the same slice).

import { redirect } from "next/navigation";

export default function CRMRootRedirect() {
  redirect("/crm/contacts");
}
