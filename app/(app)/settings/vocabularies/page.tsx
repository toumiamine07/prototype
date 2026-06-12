// app/(app)/settings/vocabularies/page.tsx
//
// Slice 11 — Vocabularies tab of the tabbed Settings hub. Houses the
// three type-vocabulary registries: Office types, Contact types,
// Company types. Gating for Contact/Company types is preserved from
// the prior flat hub (disabled-with-tooltip when the viewer lacks the
// manage permission).

"use client";

import {
  SettingsSectionList,
  useSettingsSections,
} from "../_components/SettingsTiles";

const VOCABULARY_KEYS = ["office-types", "contact-types", "company-types"];

export default function VocabulariesSettingsPage() {
  const sections = useSettingsSections();
  return (
    <SettingsSectionList
      sections={sections.filter((s) => VOCABULARY_KEYS.includes(s.key))}
    />
  );
}
