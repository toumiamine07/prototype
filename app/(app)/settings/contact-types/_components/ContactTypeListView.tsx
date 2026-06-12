// app/(app)/settings/contact-types/_components/ContactTypeListView.tsx
//
// Slice 7 / Phase 8 — Presentational contact-type list. Mirrors
// `OfficeTypeListView` (Slice 2 / Phase 6) with contact-type
// substitutions:
//   - Usage counts are computed from `useContacts({ includeArchived: true })`
//     by counting contacts whose `contactTypeIds.includes(typeId)`. The
//     `archivedAt`-aware list is collapsed to a single count chip;
//     archived contacts are included so archive-warning copy in the
//     confirm dialog matches reality.
//
// Sort: seeded types first (in seed order), then user-added by createdAt
// desc. Same ordering doctrine as the office-type list.
//
// Last-active guard: computed off the FULL type list so toggling
// "Show archived" off doesn't change which type counts as last-active.
//
// AC mapping (Phase 8 underwrites + closes):
//   - AC-5 (Add), AC-18 (Rename + propagation), AC-19 (Archive),
//     AC-20 (Last-active guard).

"use client";

import { Card, CardContent } from "@/components/ui/card";
import { ContactTypeRow } from "./ContactTypeRow";
import { StatusFilterToggle } from "./StatusFilterToggle";
import type { Contact, ContactType } from "@/lib/api/types";
import { seedContactTypes } from "@/lib/api/mock/fixtures/contactTypeFixtures";

// Stable seed order so the registry reads predictably ("Staff" at the
// top is what a reviewer instinctively looks for — it's the type that
// anchors the Slice 3 hybrid migration).
const SEED_ORDER: Record<string, number> = Object.fromEntries(
  seedContactTypes.map((t, i) => [t.id, i]),
);

interface ContactTypeListViewProps {
  contactTypes: ContactType[];
  contacts: Contact[];
  isLoading: boolean;
  showArchived: boolean;
  onShowArchivedChange: (next: boolean) => void;
  onRename: (type: ContactType) => void;
  onArchive: (type: ContactType) => void;
}

export function ContactTypeListView({
  contactTypes,
  contacts,
  isLoading,
  showArchived,
  onShowArchivedChange,
  onRename,
  onArchive,
}: ContactTypeListViewProps) {
  const visibleTypes = showArchived
    ? contactTypes
    : contactTypes.filter((t) => t.status === "active");

  const sortedTypes = [...visibleTypes].sort((a, b) => {
    if (a.isSeeded && !b.isSeeded) return -1;
    if (!a.isSeeded && b.isSeeded) return 1;
    if (a.isSeeded && b.isSeeded) {
      return (SEED_ORDER[a.id] ?? 999) - (SEED_ORDER[b.id] ?? 999);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

  const usageCountByTypeId = countContactsByTypeId(contacts);

  const activeTypeCount = contactTypes.filter(
    (t) => t.status === "active",
  ).length;
  const lastActiveTypeId =
    activeTypeCount === 1
      ? contactTypes.find((t) => t.status === "active")?.id ?? null
      : null;

  return (
    <section className="space-y-4">
      <StatusFilterToggle
        showArchived={showArchived}
        onShowArchivedChange={onShowArchivedChange}
        visibleCount={sortedTypes.length}
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : sortedTypes.length === 0 ? (
        <EmptyState
          variant={
            !showArchived && contactTypes.length > 0
              ? "only-archived-hidden"
              : "no-types"
          }
        />
      ) : (
        <div className="space-y-3">
          {sortedTypes.map((type) => (
            <ContactTypeRow
              key={type.id}
              contactType={type}
              usageCount={usageCountByTypeId.get(type.id) ?? 0}
              isOnlyActiveType={lastActiveTypeId === type.id}
              onRename={onRename}
              onArchive={onArchive}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function countContactsByTypeId(contacts: Contact[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const contact of contacts) {
    for (const typeId of contact.contactTypeIds) {
      map.set(typeId, (map.get(typeId) ?? 0) + 1);
    }
  }
  return map;
}

function LoadingSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <Card key={i} className="animate-pulse">
          <CardContent className="space-y-2 px-4 py-3">
            <div className="h-4 w-1/3 rounded bg-muted" />
            <div className="h-3 w-1/4 rounded bg-muted/70" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function EmptyState({
  variant,
}: {
  variant: "no-types" | "only-archived-hidden";
}) {
  const copy =
    variant === "no-types"
      ? {
          title: "No contact types yet",
          body: "Contact types come pre-seeded with the workspace. If you're seeing this, try Reset on the /debug page.",
        }
      : {
          title: "No active contact types",
          body: "All your contact types are archived. Toggle “Show archived” above to see them.",
        };

  return (
    <Card>
      <CardContent className="space-y-2 px-6 py-10 text-center">
        <h3 className="text-base font-semibold tracking-tight">
          {copy.title}
        </h3>
        <p className="text-sm text-muted-foreground">{copy.body}</p>
      </CardContent>
    </Card>
  );
}
