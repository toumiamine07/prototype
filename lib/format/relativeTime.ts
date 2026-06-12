// lib/format/relativeTime.ts
//
// Tiny zero-dep relative + absolute time helpers used by Slice 2 Phase 4
// (Office notes log). Uses native Intl.RelativeTimeFormat and
// Intl.DateTimeFormat — no date-fns dependency. Good enough for prototype
// demoability; real build can swap in a richer formatter later.
//
// Behavior:
//   - `formatRelativeTime(iso)` → human label like "just now", "2 minutes
//     ago", "yesterday at 3:14 PM", "Mar 4 at 9:02 AM", etc.
//   - `formatAbsoluteTime(iso)` → long absolute label suitable for
//     hover tooltips (e.g. "Tuesday, May 27, 2026 at 3:14 PM").
//
// Intentionally not exhaustive — only the buckets needed by the notes
// log surface. Anything older than ~30 days falls through to an
// absolute date-only label.

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const rtf =
  typeof Intl !== "undefined" && typeof Intl.RelativeTimeFormat === "function"
    ? new Intl.RelativeTimeFormat(undefined, { numeric: "auto" })
    : null;

const timeOfDay =
  typeof Intl !== "undefined"
    ? new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

const monthDay =
  typeof Intl !== "undefined"
    ? new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
      })
    : null;

const longAbsolute =
  typeof Intl !== "undefined"
    ? new Intl.DateTimeFormat(undefined, {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

function fallback(date: Date): string {
  return date.toISOString();
}

/**
 * Returns a human-friendly relative time label. Buckets:
 *  - < 45 seconds   → "just now"
 *  - < 1 hour       → "N minutes ago"
 *  - < 24 hours     → "N hours ago"
 *  - same calendar yesterday → "yesterday at 3:14 PM"
 *  - < 7 days       → "3 days ago"
 *  - < 30 days      → "N weeks ago"
 *  - else           → "Mar 4 at 9:02 AM" (or "Mar 4, 2025" if past year)
 */
export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const now = Date.now();
  const diffMs = now - date.getTime();

  if (diffMs < 0) {
    // Clock skew or future timestamp — degrade to absolute.
    return timeOfDay ? timeOfDay.format(date) : fallback(date);
  }

  if (diffMs < 45 * SECOND) return "just now";

  if (diffMs < HOUR && rtf) {
    const minutes = Math.max(1, Math.round(diffMs / MINUTE));
    return rtf.format(-minutes, "minute");
  }

  if (diffMs < DAY && rtf) {
    const hours = Math.max(1, Math.round(diffMs / HOUR));
    return rtf.format(-hours, "hour");
  }

  // Day-bucket logic: was the entry created on the calendar day directly
  // before today? Then "yesterday at <time>".
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfYesterday = new Date(startOfToday.getTime() - DAY);

  if (
    date.getTime() >= startOfYesterday.getTime() &&
    date.getTime() < startOfToday.getTime() &&
    timeOfDay
  ) {
    return `yesterday at ${timeOfDay.format(date)}`;
  }

  if (diffMs < 7 * DAY && rtf) {
    const days = Math.max(1, Math.round(diffMs / DAY));
    return rtf.format(-days, "day");
  }

  if (diffMs < 30 * DAY && rtf) {
    const weeks = Math.max(1, Math.round(diffMs / (7 * DAY)));
    return rtf.format(-weeks, "week");
  }

  // Older than ~30 days → absolute date label.
  if (monthDay && timeOfDay) {
    const sameYear = date.getFullYear() === new Date().getFullYear();
    if (sameYear) {
      return `${monthDay.format(date)} at ${timeOfDay.format(date)}`;
    }
    return new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(date);
  }
  return fallback(date);
}

/** Long absolute label for tooltips. */
export function formatAbsoluteTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  if (longAbsolute) return longAbsolute.format(date);
  return fallback(date);
}
