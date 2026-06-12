// app/(app)/crm/companies/[id]/_components/CompanyMethodsCard.tsx
//
// Slice 7 / Phase 6 + Phase 7 — Company contact-methods card.
//
// Phase 6 shipped view-only mode. Phase 7 adds edit-mode controlled
// fields (address textarea, phone, email, website) that the parent page
// gates via the page-level Edit toggle. View / edit semantics mirror the
// Phase 4 ContactMethodsCard pattern.
//
// Fields (per PRD §5.5):
//   - Main address — multi-line
//   - Main phone — plain text
//   - Main email — mailto link in view; email input in edit
//   - Website — external link in view; url input in edit
//
// Missing values render as a muted em-dash in view mode.

"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import type { Company } from "@/lib/api/types";

interface CompanyMethodsCardProps {
  company: Company;

  /** Phase 7 — edit-mode props. */
  mode?: "view" | "edit";
  editMainAddress?: string;
  editMainPhone?: string;
  editMainEmail?: string;
  editWebsite?: string;
  onEditMainAddressChange?: (next: string) => void;
  onEditMainPhoneChange?: (next: string) => void;
  onEditMainEmailChange?: (next: string) => void;
  onEditWebsiteChange?: (next: string) => void;
  editErrors?: {
    mainPhone?: string | null;
    mainEmail?: string | null;
    website?: string | null;
  };
}

export function CompanyMethodsCard({
  company,
  mode = "view",
  editMainAddress,
  editMainPhone,
  editMainEmail,
  editWebsite,
  onEditMainAddressChange,
  onEditMainPhoneChange,
  onEditMainEmailChange,
  onEditWebsiteChange,
  editErrors,
}: CompanyMethodsCardProps) {
  const isEditing = mode === "edit";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Contact methods</CardTitle>
        <CardDescription>
          Main address, phone, email, and website for this company.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isEditing ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="company-edit-address" className="text-xs">
                Main address
              </Label>
              <Textarea
                id="company-edit-address"
                value={editMainAddress ?? ""}
                onChange={(e) => onEditMainAddressChange?.(e.target.value)}
                rows={3}
                placeholder="123 Main St&#10;Suite 400&#10;Seattle, WA 98101"
              />
            </div>
            <Separator />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="company-edit-phone" className="text-xs">
                  Main phone
                </Label>
                <Input
                  id="company-edit-phone"
                  type="tel"
                  value={editMainPhone ?? ""}
                  onChange={(e) => onEditMainPhoneChange?.(e.target.value)}
                  aria-invalid={!!editErrors?.mainPhone}
                />
                <FieldError message={editErrors?.mainPhone} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="company-edit-email" className="text-xs">
                  Main email
                </Label>
                <Input
                  id="company-edit-email"
                  type="email"
                  value={editMainEmail ?? ""}
                  onChange={(e) => onEditMainEmailChange?.(e.target.value)}
                  aria-invalid={!!editErrors?.mainEmail}
                />
                <FieldError message={editErrors?.mainEmail} />
              </div>
            </div>
            <Separator />
            <div className="space-y-1.5">
              <Label htmlFor="company-edit-website" className="text-xs">
                Website
              </Label>
              <Input
                id="company-edit-website"
                type="url"
                value={editWebsite ?? ""}
                onChange={(e) => onEditWebsiteChange?.(e.target.value)}
                aria-invalid={!!editErrors?.website}
                placeholder="https://example.com"
              />
              <FieldError message={editErrors?.website} />
            </div>
          </>
        ) : (
          <>
            <AddressField label="Main address" value={company.mainAddress} />
            <Separator />
            <Field label="Main phone" value={company.mainPhone} />
            <Separator />
            <EmailField label="Main email" value={company.mainEmail} />
            <Separator />
            <WebsiteField label="Website" value={company.website} />
          </>
        )}
      </CardContent>
    </Card>
  );
}

function FieldShell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      {children}
    </div>
  );
}

function Field({ label, value }: { label: string; value?: string }) {
  const hasValue = value !== undefined && value !== null && value !== "";
  return (
    <FieldShell label={label}>
      {hasValue ? (
        <span className="text-sm text-foreground">{value}</span>
      ) : (
        <span className="text-sm text-muted-foreground">—</span>
      )}
    </FieldShell>
  );
}

function AddressField({ label, value }: { label: string; value?: string }) {
  const hasValue = value !== undefined && value !== null && value !== "";
  return (
    <FieldShell label={label}>
      {hasValue ? (
        <span className="whitespace-pre-line text-sm text-foreground">
          {value}
        </span>
      ) : (
        <span className="text-sm text-muted-foreground">—</span>
      )}
    </FieldShell>
  );
}

function EmailField({ label, value }: { label: string; value?: string }) {
  const hasValue = value !== undefined && value !== null && value !== "";
  return (
    <FieldShell label={label}>
      {hasValue ? (
        <a
          href={`mailto:${value}`}
          className="text-sm text-foreground underline-offset-2 hover:underline"
        >
          {value}
        </a>
      ) : (
        <span className="text-sm text-muted-foreground">—</span>
      )}
    </FieldShell>
  );
}

function WebsiteField({ label, value }: { label: string; value?: string }) {
  const hasValue = value !== undefined && value !== null && value !== "";
  return (
    <FieldShell label={label}>
      {hasValue ? (
        <a
          href={value}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-foreground underline-offset-2 hover:underline"
        >
          {value}
        </a>
      ) : (
        <span className="text-sm text-muted-foreground">—</span>
      )}
    </FieldShell>
  );
}
