// app/(app)/rfqs/opportunities/[id]/_components/OpportunityProjectMetadataCard.tsx
//
// Slice 8 / Phase 7 — Opportunity project metadata card with block-edit.
//
// Layout:
//   - Default render: 3 read-only labelled rows (description / scope
//     notes / deadline). Em-dash on empty.
//   - "Edit" button at top-right (canManageOpportunities required).
//   - In edit mode: all 3 fields become editable simultaneously +
//     Save / Cancel buttons at the bottom.
//   - Save → useUpdateOpportunity({ patch: { ...changedFields } }) →
//     toast → revert to display mode.
//   - Cancel with dirty fields → window.confirm.
//
// Per R8 docs in the handler: this DOES NOT auto-recompute rank even
// when deadline changes. Admin uses the rank chip's "Reset to auto" to
// pick up the new deadline in the formula. Keeps the rank-override
// surface unambiguous.

"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateOpportunity } from "@/lib/hooks/useOpportunities";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { canManageOpportunities } from "@/lib/roles";
import { useSession } from "@/components/app/session/SessionProvider";
import type { Opportunity } from "@/lib/api/types";

interface OpportunityProjectMetadataCardProps {
  opportunity: Opportunity;
}

export function OpportunityProjectMetadataCard({
  opportunity,
}: OpportunityProjectMetadataCardProps) {
  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const canManage = permissions ? canManageOpportunities(permissions) : false;
  const terminal =
    opportunity.status === "converted_to_bid" ||
    opportunity.status === "rejected" ||
    opportunity.status === "archived";
  const editable = canManage && !terminal;

  const updateOpp = useUpdateOpportunity();
  const [editing, setEditing] = useState(false);
  const [description, setDescription] = useState(
    opportunity.projectDescription ?? "",
  );
  const [scopeNotes, setScopeNotes] = useState(opportunity.scopeNotes ?? "");
  const [deadline, setDeadline] = useState(
    toDateInputValue(opportunity.deadline),
  );
  const [error, setError] = useState<string | null>(null);
  // Derived-state sync (avoids set-state-in-effect lint rule).
  // When not in edit mode, mirror the latest opportunity values so that
  // a successful save / external change refreshes the read-only display
  // without a flash.
  const [lastSyncedUpdatedAt, setLastSyncedUpdatedAt] = useState(
    opportunity.updatedAt,
  );
  if (!editing && opportunity.updatedAt !== lastSyncedUpdatedAt) {
    setLastSyncedUpdatedAt(opportunity.updatedAt);
    setDescription(opportunity.projectDescription ?? "");
    setScopeNotes(opportunity.scopeNotes ?? "");
    setDeadline(toDateInputValue(opportunity.deadline));
    setError(null);
  }

  const isDirty =
    editing &&
    ((description ?? "") !== (opportunity.projectDescription ?? "") ||
      (scopeNotes ?? "") !== (opportunity.scopeNotes ?? "") ||
      (deadline ?? "") !== toDateInputValue(opportunity.deadline));

  function startEdit() {
    setEditing(true);
    setError(null);
  }

  function cancelEdit() {
    if (isDirty) {
      const ok = window.confirm(
        "Discard changes? Your edits will be lost.",
      );
      if (!ok) return;
    }
    setEditing(false);
    setDescription(opportunity.projectDescription ?? "");
    setScopeNotes(opportunity.scopeNotes ?? "");
    setDeadline(toDateInputValue(opportunity.deadline));
    setError(null);
  }

  async function handleSave() {
    // Build a patch of only the actually-changed fields so the audit
    // `changedFields` metadata is accurate.
    const patch: Record<string, string | undefined> = {};
    const nextDesc = description.trim() || undefined;
    const nextScope = scopeNotes.trim() || undefined;
    const nextDeadline = deadline ? toISODateValue(deadline) : undefined;

    if (nextDesc !== opportunity.projectDescription) {
      patch.projectDescription = nextDesc;
    }
    if (nextScope !== opportunity.scopeNotes) {
      patch.scopeNotes = nextScope;
    }
    if (nextDeadline !== opportunity.deadline) {
      patch.deadline = nextDeadline;
    }

    if (Object.keys(patch).length === 0) {
      setEditing(false);
      return;
    }

    try {
      await updateOpp.mutateAsync({
        id: opportunity.id,
        patch,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Opportunity updated.");
      setEditing(false);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save changes. Please try again.",
      );
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>Project metadata</CardTitle>
            <CardDescription>
              Scope and deadline captured for this opportunity.
            </CardDescription>
          </div>
          {editable && !editing ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={startEdit}
            >
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Edit
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {editing ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="opp-desc">Project description</Label>
              <Textarea
                id="opp-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Short description of the project."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="opp-scope">Scope notes</Label>
              <Textarea
                id="opp-scope"
                value={scopeNotes}
                onChange={(e) => setScopeNotes(e.target.value)}
                rows={3}
                placeholder="Detailed scope, exclusions, prevailing-wage flags, etc."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="opp-deadline">Deadline</Label>
              <Input
                id="opp-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="max-w-[12rem]"
              />
              <p className="text-[11px] text-muted-foreground">
                Editing the deadline does not recompute rank automatically.
                Use the rank chip&apos;s &quot;Reset to auto&quot; if you want a
                refreshed auto rank.
              </p>
            </div>
            {error ? (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            ) : null}
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={cancelEdit}
                disabled={updateOpp.isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSave}
                disabled={updateOpp.isPending || !isDirty}
              >
                {updateOpp.isPending ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </>
        ) : (
          <>
            <Field
              label="Project description"
              value={opportunity.projectDescription}
              multiline
            />
            <Field
              label="Scope notes"
              value={opportunity.scopeNotes}
              multiline
            />
            <Field
              label="Deadline"
              value={
                opportunity.deadline
                  ? formatDateOnly(opportunity.deadline)
                  : null
              }
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  value,
  multiline,
}: {
  label: string;
  value: string | null | undefined;
  multiline?: boolean;
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      {value ? (
        <p
          className={
            multiline
              ? "whitespace-pre-wrap break-words text-sm text-foreground"
              : "text-sm text-foreground"
          }
        >
          {value}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">—</p>
      )}
    </div>
  );
}

function toDateInputValue(iso: string | undefined): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const d = new Date(t);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function toISODateValue(input: string): string {
  // `<input type="date">` returns "YYYY-MM-DD". Persist as that string —
  // matches the seed-fixture deadline format.
  return input;
}

function formatDateOnly(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return iso;
  return new Date(t).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
