// app/(app)/rfqs/page.tsx
//
// Slice 9.5 — The old hub-card landing was replaced by a unified tabbed
// directory. The RFQs root now redirects to the default tab (Inbox).
// The tab strip lives on /rfqs/inbox and /rfqs/opportunities via the
// parent /rfqs layout (added in the same slice).

import { redirect } from "next/navigation";

export default function RFQsRootRedirect() {
  redirect("/rfqs/inbox");
}
