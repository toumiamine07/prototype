// app/(app)/settings/communication/page.tsx
//
// Slice 11 — Communication tab of the tabbed Settings hub. Currently
// houses only the Notification defaults placeholder ("Coming soon").
// Future communication-channel settings land here.

"use client";

import {
  SettingsSectionList,
  useSettingsSections,
} from "../_components/SettingsTiles";

const COMMUNICATION_KEYS = ["notification-defaults"];

export default function CommunicationSettingsPage() {
  const sections = useSettingsSections();
  return (
    <SettingsSectionList
      sections={sections.filter((s) => COMMUNICATION_KEYS.includes(s.key))}
    />
  );
}
