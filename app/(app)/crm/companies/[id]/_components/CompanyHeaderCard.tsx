// app/(app)/crm/companies/[id]/_components/CompanyHeaderCard.tsx
//
// Slice 7 / Phase 6 + Phase 7 — Company detail header card.
//
// Phase 6 shipped read-only layout. Phase 7 adds:
//   - Edit mode toggle (mirrors ContactHeaderCard pattern from Phase 4):
//       view mode → name + type chips render
//       edit mode → name input + multi-select checkbox list of types
//   - Save / Cancel buttons inside the action slot during edit mode.
//   - Archive / Restore buttons gated on `canArchive` in view mode.
//   - Edit + Archive permission gates passed in from the parent page.
//
// Layout (view mode):
//   - Avatar with initials.
//   - Company name (large heading).
//   - Multi-type chips inline.
//   - Status badge.
//   - "Last updated {relative}" subtext.
//   - Action slot: Edit + Archive (Restore when archived).

"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import { formatRelativeTime } from "@/lib/format/relativeTime";
import type { Company, CompanyType } from "@/lib/api/types";

interface CompanyHeaderCardProps {
  company: Company;
  /** Resolved company-type names (catalog order). */
  companyTypeNames: string[];

  /** Phase 7 — edit-mode props. */
  mode: "view" | "edit";
  canEdit: boolean;
  canArchive: boolean;
  isSaving: boolean;
  isRestoring: boolean;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onArchive: () => void;
  onRestore: () => void;
  submitError?: string | null;

  /** Edit-mode controlled fields (only valid when mode === 'edit'). */
  editName?: string;
  editCompanyTypeIds?: string[];
  onEditNameChange?: (next: string) => void;
  onToggleCompanyType?: (typeId: string, next: boolean) => void;
  allCompanyTypes?: CompanyType[];
  editErrors?: {
    name?: string | null;
    companyTypeIds?: string | null;
  };
}

function initialsFor(name: string): string {
  const parts = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (parts.length === 0) return "?";
  return parts.map((p) => p.charAt(0).toUpperCase()).join("");
}

export function CompanyHeaderCard({
  company,
  companyTypeNames,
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
  editName,
  editCompanyTypeIds,
  onEditNameChange,
  onToggleCompanyType,
  allCompanyTypes,
  editErrors,
}: CompanyHeaderCardProps) {
  const initials = initialsFor(
    mode === "edit" ? (editName ?? company.name) : company.name,
  );
  const relativeUpdated = formatRelativeTime(company.updatedAt);
  const isArchived = company.status === "archived";
  const isEditing = mode === "edit";

  const sortedTypes = (allCompanyTypes ?? [])
    .slice()
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );

  return (
    <Card>
      <CardContent className="px-6 py-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-1 items-start gap-4">
            <Avatar className="size-16">
              <AvatarFallback className="text-base font-medium">
                {initials}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1 space-y-2">
              {isEditing ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="company-edit-name" className="text-xs">
                      Company name
                      <span className="text-destructive" aria-hidden>
                        *
                      </span>
                    </Label>
                    <Input
                      id="company-edit-name"
                      value={editName ?? ""}
                      onChange={(e) => onEditNameChange?.(e.target.value)}
                      aria-invalid={!!editErrors?.name}
                      autoFocus
                    />
                    <FieldError message={editErrors?.name} />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">
                      Company types
                      <span className="text-destructive" aria-hidden>
                        *
                      </span>
                    </Label>
                    <div
                      role="group"
                      aria-label="Company types"
                      className="max-h-40 space-y-1 overflow-y-auto rounded-md border bg-muted/20 px-3 py-2"
                    >
                      {sortedTypes.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          No active company types.
                        </p>
                      ) : (
                        sortedTypes.map((t) => {
                          const checked =
                            editCompanyTypeIds?.includes(t.id) ?? false;
                          return (
                            <label
                              key={t.id}
                              className="flex cursor-pointer items-center gap-2 text-sm"
                            >
                              <input
                                type="checkbox"
                                className="size-4 rounded border-input accent-foreground"
                                checked={checked}
                                onChange={(e) =>
                                  onToggleCompanyType?.(
                                    t.id,
                                    e.target.checked,
                                  )
                                }
                              />
                              <span className="text-foreground">{t.name}</span>
                            </label>
                          );
                        })
                      )}
                    </div>
                    <FieldError message={editErrors?.companyTypeIds} />
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-semibold tracking-tight">
                      {company.name}
                    </h1>
                    <CompanyStatusBadge status={company.status} />
                  </div>

                  {companyTypeNames.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {companyTypeNames.map((name) => (
                        <Badge
                          key={name}
                          variant="outline"
                          className="text-[10px] uppercase tracking-wide"
                        >
                          {name}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-muted-foreground">
                      No company types assigned.
                    </p>
                  )}

                  <p
                    className="pt-1.5 text-xs text-muted-foreground"
                    title={company.updatedAt}
                  >
                    Last updated {relativeUpdated}
                  </p>
                </>
              )}

              {submitError ? (
                <p
                  role="alert"
                  className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-xs text-destructive"
                >
                  {submitError}
                </p>
              ) : null}
            </div>
          </div>

          {/* Action slot — Edit / Save / Cancel / Archive / Restore */}
          <div className="flex shrink-0 items-center gap-2">
            {isEditing ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onCancel}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button size="sm" onClick={onSave} disabled={isSaving}>
                  {isSaving ? "Saving..." : "Save"}
                </Button>
              </>
            ) : (
              <>
                {canEdit && !isArchived ? (
                  <Button size="sm" variant="outline" onClick={onEdit}>
                    Edit
                  </Button>
                ) : null}
                {canArchive ? (
                  isArchived ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onRestore}
                      disabled={isRestoring}
                    >
                      {isRestoring ? "Restoring..." : "Restore"}
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={onArchive}>
                      Archive
                    </Button>
                  )
                ) : null}
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function CompanyStatusBadge({ status }: { status: Company["status"] }) {
  if (status === "archived") {
    return (
      <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
        Archived
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
      Active
    </Badge>
  );
}
