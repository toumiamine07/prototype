// app/(app)/crm/contacts/[id]/_components/ContactHeaderCard.tsx
//
// Slice 7 / Phase 3 + Phase 4 — Contact detail header card.
//
// View mode (Phase 3, unchanged):
//   - Avatar, name, status badge + multi-type chips, "Last updated".
//   - Action slot:
//       * Active contact + canEdit → "Edit" + "Archive".
//       * Archived contact + canEdit → "Edit" + "Restore".
//       * canArchive-only (no canEdit) → "Archive"/"Restore" alone.
//       * No permissions → no action buttons.
//
// Edit mode (Phase 4, NEW):
//   - Name fields (first/last) become editable Inputs side-by-side.
//   - Contact types become an inline checkbox list (multi-select).
//     Staff type is read-only and disabled (cannot toggle from this UI
//     per PRD §5.3 / assumption — staff/non-staff transitions are not in
//     scope; admins use the Staff Directory for staff records).
//   - Status badge stays visible but is not editable (Archive/Restore
//     handle the lifecycle separately).
//   - Action slot swaps to "Save" + "Cancel".

"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRelativeTime } from "@/lib/format/relativeTime";
import type { Contact, ContactStatus, ContactType } from "@/lib/api/types";
import { CONTACT_TYPE_STAFF_ID } from "@/lib/api/mock/fixtures/contactTypeFixtures";

interface ContactHeaderCardProps {
  contact: Contact;
  /** Resolved contact-type names (catalog order). View-mode display. */
  contactTypeNames: string[];
  /** Profile picture from linked StaffProfile (if any). */
  profilePictureUrl: string | undefined;
  /** Phase 4 — view vs edit mode. */
  mode: "view" | "edit";
  /** Phase 4 — view-mode action slot. */
  canEdit: boolean;
  canArchive: boolean;
  isSaving: boolean;
  isRestoring: boolean;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onArchive: () => void;
  onRestore: () => void;
  submitError: string | null;
  /** Phase 4 — edit-mode form state (only used when `mode === 'edit'`). */
  editFirstName?: string;
  editLastName?: string;
  editContactTypeIds?: string[];
  onEditFirstNameChange?: (value: string) => void;
  onEditLastNameChange?: (value: string) => void;
  onToggleContactType?: (typeId: string, next: boolean) => void;
  /** Phase 4 — active contact types available for the edit checkbox list. */
  allContactTypes?: ContactType[];
  /** Phase 4 — field-level error messages for the edit form. */
  editErrors?: {
    firstName?: string | null;
    lastName?: string | null;
    contactTypeIds?: string | null;
  };
}

export function ContactHeaderCard({
  contact,
  contactTypeNames,
  profilePictureUrl,
  mode,
  canEdit,
  canArchive,
  isSaving,
  isRestoring,
  onEdit,
  onSave,
  onCancel,
  onArchive,
  onRestore,
  submitError,
  editFirstName,
  editLastName,
  editContactTypeIds,
  onEditFirstNameChange,
  onEditLastNameChange,
  onToggleContactType,
  allContactTypes,
  editErrors,
}: ContactHeaderCardProps) {
  const initials =
    `${contact.firstName.charAt(0)}${contact.lastName.charAt(0)}`.toUpperCase();
  const relativeUpdated = formatRelativeTime(contact.updatedAt);
  const isArchived = contact.status === "archived";

  return (
    <Card>
      <CardContent className="px-6 py-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-1 items-start gap-4">
            <Avatar className="size-16">
              {profilePictureUrl ? (
                <AvatarImage
                  src={profilePictureUrl}
                  alt={`${contact.firstName} ${contact.lastName}`}
                />
              ) : null}
              <AvatarFallback className="text-base font-medium">
                {initials}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1 space-y-1.5">
              {mode === "edit" ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="contact-edit-first-name">
                        First name
                        <span className="text-destructive" aria-hidden>
                          *
                        </span>
                      </Label>
                      <Input
                        id="contact-edit-first-name"
                        value={editFirstName ?? ""}
                        onChange={(e) =>
                          onEditFirstNameChange?.(e.target.value)
                        }
                        aria-invalid={!!editErrors?.firstName}
                      />
                      {editErrors?.firstName ? (
                        <p className="text-xs text-destructive">
                          {editErrors.firstName}
                        </p>
                      ) : null}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="contact-edit-last-name">
                        Last name
                        <span className="text-destructive" aria-hidden>
                          *
                        </span>
                      </Label>
                      <Input
                        id="contact-edit-last-name"
                        value={editLastName ?? ""}
                        onChange={(e) =>
                          onEditLastNameChange?.(e.target.value)
                        }
                        aria-invalid={!!editErrors?.lastName}
                      />
                      {editErrors?.lastName ? (
                        <p className="text-xs text-destructive">
                          {editErrors.lastName}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>
                      Contact types
                      <span className="text-destructive" aria-hidden>
                        *
                      </span>
                    </Label>
                    <div
                      role="group"
                      aria-label="Contact types"
                      className="max-h-40 space-y-1.5 overflow-y-auto rounded-md border bg-muted/20 px-3 py-2"
                    >
                      {(allContactTypes ?? []).map((t) => {
                        const checked = (editContactTypeIds ?? []).includes(
                          t.id,
                        );
                        const isStaff = t.id === CONTACT_TYPE_STAFF_ID;
                        return (
                          <label
                            key={t.id}
                            className={`flex items-center gap-2 text-sm ${
                              isStaff ? "cursor-not-allowed" : "cursor-pointer"
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="size-4 rounded border-input accent-foreground"
                              checked={checked}
                              disabled={isStaff}
                              onChange={(e) =>
                                onToggleContactType?.(
                                  t.id,
                                  e.target.checked,
                                )
                              }
                            />
                            <span
                              className={
                                isStaff
                                  ? "text-muted-foreground"
                                  : "text-foreground"
                              }
                            >
                              {t.name}
                              {isStaff ? (
                                <span className="ml-1 text-xs italic">
                                  (staff — managed in Staff Directory)
                                </span>
                              ) : null}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    {editErrors?.contactTypeIds ? (
                      <p className="text-xs text-destructive">
                        {editErrors.contactTypeIds}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <>
                  <h1 className="text-2xl font-semibold tracking-tight">
                    {contact.firstName} {contact.lastName}
                  </h1>
                  <p className="text-xs text-muted-foreground">
                    Last updated {relativeUpdated}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <ContactStatusBadge status={contact.status} />
                    {contactTypeNames.map((name) => (
                      <Badge
                        key={name}
                        variant="outline"
                        className="text-[10px] uppercase tracking-wide"
                      >
                        {name}
                      </Badge>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Action slot */}
          <div className="flex shrink-0 flex-col items-end gap-2">
            {mode === "view" ? (
              <div className="flex items-center gap-2">
                {isArchived
                  ? canArchive && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={onRestore}
                        disabled={isRestoring}
                      >
                        {isRestoring ? "Restoring..." : "Restore contact"}
                      </Button>
                    )
                  : canArchive && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={onArchive}
                      >
                        Archive
                      </Button>
                    )}
                {canEdit ? (
                  <Button type="button" size="sm" onClick={onEdit}>
                    Edit
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onCancel}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={onSave}
                  disabled={isSaving}
                >
                  {isSaving ? "Saving..." : "Save"}
                </Button>
              </div>
            )}
            {submitError ? (
              <p
                role="alert"
                className="max-w-xs rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive"
              >
                {submitError}
              </p>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ContactStatusBadge({ status }: { status: ContactStatus }) {
  if (status === "archived") {
    return (
      <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
        Archived
      </Badge>
    );
  }
  if (status === "inactive") {
    return (
      <Badge
        variant="outline"
        className="text-[10px] uppercase tracking-wide text-muted-foreground"
      >
        Inactive
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
      Active
    </Badge>
  );
}
