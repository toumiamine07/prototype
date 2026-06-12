// app/(app)/crm/contacts/[id]/_components/ContactMethodsCard.tsx
//
// Slice 7 / Phase 3 + Phase 4 — Contact methods card.
//
// View mode: read-only email (`mailto:` link) + phone (text).
// Edit mode (Phase 4): email + phone Inputs with format validation.
//
// Missing values in view mode render as a muted em-dash.

"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

interface ContactMethodsCardProps {
  email: string | undefined;
  phone: string | undefined;
  /** Phase 4 — view vs edit mode. */
  mode: "view" | "edit";
  /** Phase 4 — edit-mode form values (only used when `mode === 'edit'`). */
  editEmail?: string;
  editPhone?: string;
  onEditEmailChange?: (value: string) => void;
  onEditPhoneChange?: (value: string) => void;
  editErrors?: {
    email?: string | null;
    phone?: string | null;
  };
}

export function ContactMethodsCard({
  email,
  phone,
  mode,
  editEmail,
  editPhone,
  onEditEmailChange,
  onEditPhoneChange,
  editErrors,
}: ContactMethodsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Contact methods</CardTitle>
        <CardDescription>Email and phone for this contact.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {mode === "edit" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contact-edit-email">Email</Label>
              <Input
                id="contact-edit-email"
                type="email"
                value={editEmail ?? ""}
                onChange={(e) => onEditEmailChange?.(e.target.value)}
                aria-invalid={!!editErrors?.email}
                placeholder="name@example.com"
              />
              {editErrors?.email ? (
                <p className="text-xs text-destructive">{editErrors.email}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-edit-phone">Phone</Label>
              <Input
                id="contact-edit-phone"
                type="tel"
                value={editPhone ?? ""}
                onChange={(e) => onEditPhoneChange?.(e.target.value)}
                aria-invalid={!!editErrors?.phone}
                placeholder="e.g. (555) 123-4567"
              />
              {editErrors?.phone ? (
                <p className="text-xs text-destructive">{editErrors.phone}</p>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            <Field label="Email" htmlEmail={email} />
            <Separator />
            <Field label="Phone" value={phone} />
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  value,
  htmlEmail,
}: {
  label: string;
  value?: string | undefined;
  htmlEmail?: string | undefined;
}) {
  const hasEmail = !!htmlEmail && htmlEmail.length > 0;
  const hasValue = value !== undefined && value !== null && value !== "";

  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      {hasEmail ? (
        <a
          href={`mailto:${htmlEmail}`}
          className="text-sm text-foreground underline-offset-2 hover:underline"
        >
          {htmlEmail}
        </a>
      ) : hasValue ? (
        <span className="text-sm text-foreground">{value}</span>
      ) : (
        <span className="text-sm text-muted-foreground">—</span>
      )}
    </div>
  );
}
