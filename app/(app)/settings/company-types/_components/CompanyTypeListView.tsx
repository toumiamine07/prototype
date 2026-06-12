// app/(app)/settings/company-types/_components/CompanyTypeListView.tsx
//
// Slice 7 / Phase 9 — Presentational company-type list. Mirrors
// `ContactTypeListView` with company-type substitutions.
//
// Usage counts come from `useCompanies({ includeArchived: true })` —
// archived companies are included for audit-correct count truthfulness.

"use client";

import { Card, CardContent } from "@/components/ui/card";
import { CompanyTypeRow } from "./CompanyTypeRow";
import { StatusFilterToggle } from "./StatusFilterToggle";
import type { Company, CompanyType } from "@/lib/api/types";
import { seedCompanyTypes } from "@/lib/api/mock/fixtures/companyTypeFixtures";

const SEED_ORDER: Record<string, number> = Object.fromEntries(
  seedCompanyTypes.map((t, i) => [t.id, i]),
);

interface CompanyTypeListViewProps {
  companyTypes: CompanyType[];
  companies: Company[];
  isLoading: boolean;
  showArchived: boolean;
  onShowArchivedChange: (next: boolean) => void;
  onRename: (type: CompanyType) => void;
  onArchive: (type: CompanyType) => void;
}

export function CompanyTypeListView({
  companyTypes,
  companies,
  isLoading,
  showArchived,
  onShowArchivedChange,
  onRename,
  onArchive,
}: CompanyTypeListViewProps) {
  const visibleTypes = showArchived
    ? companyTypes
    : companyTypes.filter((t) => t.status === "active");

  const sortedTypes = [...visibleTypes].sort((a, b) => {
    if (a.isSeeded && !b.isSeeded) return -1;
    if (!a.isSeeded && b.isSeeded) return 1;
    if (a.isSeeded && b.isSeeded) {
      return (SEED_ORDER[a.id] ?? 999) - (SEED_ORDER[b.id] ?? 999);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

  const usageCountByTypeId = countCompaniesByTypeId(companies);

  const activeTypeCount = companyTypes.filter(
    (t) => t.status === "active",
  ).length;
  const lastActiveTypeId =
    activeTypeCount === 1
      ? companyTypes.find((t) => t.status === "active")?.id ?? null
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
            !showArchived && companyTypes.length > 0
              ? "only-archived-hidden"
              : "no-types"
          }
        />
      ) : (
        <div className="space-y-3">
          {sortedTypes.map((type) => (
            <CompanyTypeRow
              key={type.id}
              companyType={type}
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

function countCompaniesByTypeId(companies: Company[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const company of companies) {
    for (const typeId of company.companyTypeIds) {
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
          title: "No company types yet",
          body: "Company types come pre-seeded with the workspace. If you're seeing this, try Reset on the /debug page.",
        }
      : {
          title: "No active company types",
          body: "All your company types are archived. Toggle “Show archived” above to see them.",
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
