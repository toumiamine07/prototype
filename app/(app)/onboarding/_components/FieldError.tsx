// app/(app)/onboarding/_components/FieldError.tsx
//
// Tiny error line shown beneath a form field. Hidden when message is empty.
// Centralised so every wizard step renders inline validation identically.

"use client";

import { cn } from "@/lib/utils";

export function FieldError({
  message,
  className,
  id,
}: {
  message?: string | null;
  className?: string;
  /** Pair with the field's aria-describedby for a11y. */
  id?: string;
}) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className={cn("mt-1 text-xs text-destructive", className)}
    >
      {message}
    </p>
  );
}
