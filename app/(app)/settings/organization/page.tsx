// app/(app)/settings/organization/page.tsx
//
// Slice 11 — Organization tab of the tabbed Settings hub. Default
// landing tab (the /settings root redirects here). Renders the
// Organization-scoped subset of tiles (currently just Offices).

"use client";

import {
  SettingsSectionList,
  useSettingsSections,
} from "../_components/SettingsTiles";

const ORGANIZATION_KEYS = ["offices"];

export default function OrganizationSettingsPage() {
  const sections = useSettingsSections();
  return (
    <SettingsSectionList
      sections={sections.filter((s) => ORGANIZATION_KEYS.includes(s.key))}
    />
  );
}
