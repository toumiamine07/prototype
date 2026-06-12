// app/(app)/settings/governance/page.tsx
//
// Slice 11 — Governance tab of the tabbed Settings hub. Houses the
// governance surfaces: Roles & Permissions, Audit log, Telemetry, and
// Error logs (Internal Myte Admin only — hidden entirely otherwise per
// PRD §3.4).
//
// All gating semantics are inherited unchanged from the shared
// `useSettingsSections()` hook — the Error log row is filtered in at
// the hook level via `canViewErrorLogs(currentUser)`.

"use client";

import {
  SettingsSectionList,
  useSettingsSections,
} from "../_components/SettingsTiles";

const GOVERNANCE_KEYS = [
  "roles-and-permissions",
  "audit-log",
  "telemetry",
  "error-logs",
];

export default function GovernanceSettingsPage() {
  const sections = useSettingsSections();
  return (
    <SettingsSectionList
      sections={sections.filter((s) => GOVERNANCE_KEYS.includes(s.key))}
    />
  );
}
