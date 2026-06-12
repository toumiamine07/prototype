// app/(app)/onboarding/_lib/orgOptions.ts
//
// Curated shortlists for the Organization Info step (Phase 4b). Per the
// per-slice PRD §5 and the Phase-4 implementor brief, we ship reasonable
// short lists rather than full IANA / ISO catalogs:
//
//   - Timezones: the four contiguous-US zones + Alaska/Hawaii + UTC and a
//     handful of common international options (Toronto, London, Berlin,
//     Dubai). Total: 10. Covers Red Cedar's likely user base without
//     spinning up a 400-entry IANA list.
//   - Countries: US default. Slice 2+ can widen if the customer base does.
//     Kept as a small list of likely candidates.
//   - Currencies: USD default + CAD/EUR/GBP/MXN. Slice 2+ can widen.
//
// All three lists are deliberately small. Document any addition here so we
// don't drift toward "kitchen sink select" UX before the real-build slice
// owns it.

export interface SelectOption {
  value: string;
  label: string;
}

export const TIMEZONE_OPTIONS: readonly SelectOption[] = [
  { value: "America/New_York", label: "US/Eastern — America/New_York" },
  { value: "America/Chicago", label: "US/Central — America/Chicago" },
  { value: "America/Denver", label: "US/Mountain — America/Denver" },
  { value: "America/Los_Angeles", label: "US/Pacific — America/Los_Angeles" },
  { value: "America/Anchorage", label: "US/Alaska — America/Anchorage" },
  { value: "Pacific/Honolulu", label: "US/Hawaii — Pacific/Honolulu" },
  { value: "America/Toronto", label: "Canada/Eastern — America/Toronto" },
  { value: "Europe/London", label: "UK — Europe/London" },
  { value: "Europe/Berlin", label: "Central Europe — Europe/Berlin" },
  { value: "UTC", label: "UTC" },
];

export const COUNTRY_OPTIONS: readonly SelectOption[] = [
  { value: "United States", label: "United States" },
  { value: "Canada", label: "Canada" },
  { value: "Mexico", label: "Mexico" },
  { value: "United Kingdom", label: "United Kingdom" },
  { value: "Germany", label: "Germany" },
];

export const CURRENCY_OPTIONS: readonly SelectOption[] = [
  { value: "USD", label: "USD — US Dollar" },
  { value: "CAD", label: "CAD — Canadian Dollar" },
  { value: "EUR", label: "EUR — Euro" },
  { value: "GBP", label: "GBP — British Pound" },
  { value: "MXN", label: "MXN — Mexican Peso" },
];

export const DEFAULT_TIMEZONE = "America/New_York";
export const DEFAULT_COUNTRY = "United States";
export const DEFAULT_CURRENCY = "USD";
