// app/(app)/onboarding/_lib/validators.ts
//
// Shared light-touch validators for wizard forms. Lite mode: no zod, no
// react-hook-form — controlled inputs + manual validation matches the
// existing codebase pattern and keeps deps small.
//
// Each validator returns `null` on success or a short user-facing error
// string. Required-vs-optional is the caller's concern (validators here
// only check format, not presence).

/** Tolerant email check — enough for "looks like an email" without being strict. */
export function isEmail(value: string): boolean {
  // Local-part @ domain with at least one dot in the domain.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** Tolerant URL check — accepts with or without protocol. */
export function isUrl(value: string): boolean {
  try {
    const v = value.includes("://") ? value : `https://${value}`;
    const u = new URL(v);
    // Require at least a dot in the hostname to reject "foo".
    return u.hostname.includes(".");
  } catch {
    return false;
  }
}

/** Very loose phone check — allows digits, spaces, +, -, parens, dots. Minimum 7 digits. */
export function isPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 7) return false;
  // Reject characters that are not in the loose allow-set.
  return /^[+\d()\-.\s]+$/.test(value);
}

export function requiredText(value: string, label: string): string | null {
  if (!value.trim()) return `${label} is required.`;
  return null;
}

export function emailField(
  value: string,
  { required, label }: { required: boolean; label: string },
): string | null {
  const trimmed = value.trim();
  if (!trimmed) return required ? `${label} is required.` : null;
  return isEmail(trimmed) ? null : "Enter a valid email address.";
}

export function phoneField(
  value: string,
  { required, label }: { required: boolean; label: string },
): string | null {
  const trimmed = value.trim();
  if (!trimmed) return required ? `${label} is required.` : null;
  return isPhone(trimmed) ? null : "Enter a valid phone number.";
}

export function urlField(
  value: string,
  { required, label }: { required: boolean; label: string },
): string | null {
  const trimmed = value.trim();
  if (!trimmed) return required ? `${label} is required.` : null;
  return isUrl(trimmed) ? null : "Enter a valid URL.";
}
