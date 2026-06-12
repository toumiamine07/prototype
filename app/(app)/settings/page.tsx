// app/(app)/settings/page.tsx
//
// Slice 11 — The flat 9-tile hub was reorganized into a 4-tab surface
// (Organization / Vocabularies / Governance / Communication). The
// /settings root now server-redirects to the default landing tab
// (Organization). Tab content lives in:
//   - /settings/organization
//   - /settings/vocabularies
//   - /settings/governance
//   - /settings/communication
//
// Shared tile rendering + gating logic lives in
// `_components/SettingsTiles.tsx`. The section chrome (page title +
// tab strip) lives in `layout.tsx`.

import { redirect } from "next/navigation";

export default function SettingsHubPage() {
  redirect("/settings/organization");
}
