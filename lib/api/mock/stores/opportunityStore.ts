// lib/api/mock/stores/opportunityStore.ts
//
// Slice 8 / Phase 0 — In-memory Opportunity store.
//
// Seeded from `rfqDemoFixtures.seedOpportunities`. Each fixture row carries
// a pre-computed `rank` (via `computeRank` at fixture-build time).

import type { Opportunity, OpportunityStatus } from "@/lib/api/types";
import { seedOpportunities } from "@/lib/api/mock/fixtures/rfqDemoFixtures";

let opportunities: Opportunity[] = seedOpportunities.map((o) => ({ ...o }));
let nextUserAddedSeq = 1;

function makeOpportunityId(): string {
  const id = `opp-u-${String(nextUserAddedSeq).padStart(3, "0")}`;
  nextUserAddedSeq += 1;
  return id;
}

const ORG_ID = "org-001";

export interface ListOpportunitiesOptions {
  includeArchived?: boolean;
}

export interface AddOpportunityInput {
  id?: string;
  organizationId?: string;
  name: string;
  senderCompanyId?: string;
  senderContactIds?: string[];
  rfqIds?: string[];
  projectDescription?: string;
  scopeNotes?: string;
  deadline?: string;
  status?: OpportunityStatus;
  rank?: number;
  rankSource?: "auto" | "manual";
  createdByUserId: string;
}

export type UpdateOpportunityPatch = Partial<
  Pick<
    Opportunity,
    | "name"
    | "senderCompanyId"
    | "senderContactIds"
    | "projectDescription"
    | "scopeNotes"
    | "deadline"
    | "bidId"
  >
>;

function replaceAt(idx: number, next: Opportunity): void {
  opportunities = [
    ...opportunities.slice(0, idx),
    next,
    ...opportunities.slice(idx + 1),
  ];
}

export const opportunityStore = {
  getAll(options?: ListOpportunitiesOptions): Opportunity[] {
    const includeArchived = options?.includeArchived ?? true;
    return includeArchived
      ? opportunities
      : opportunities.filter((o) => o.status !== "archived");
  },
  getById(id: string): Opportunity | undefined {
    return opportunities.find((o) => o.id === id);
  },
  getByCompanyId(companyId: string): Opportunity[] {
    return opportunities.filter((o) => o.senderCompanyId === companyId);
  },
  add(input: AddOpportunityInput): Opportunity {
    const now = new Date().toISOString();
    const opp: Opportunity = {
      id: input.id ?? makeOpportunityId(),
      organizationId: input.organizationId ?? ORG_ID,
      name: input.name.trim(),
      senderCompanyId: input.senderCompanyId,
      senderContactIds: input.senderContactIds
        ? [...input.senderContactIds]
        : [],
      rfqIds: input.rfqIds ? [...input.rfqIds] : [],
      projectDescription: input.projectDescription,
      scopeNotes: input.scopeNotes,
      deadline: input.deadline,
      status: input.status ?? "new",
      rank: input.rank ?? 50,
      rankSource: input.rankSource ?? "auto",
      createdByUserId: input.createdByUserId,
      createdAt: now,
      updatedAt: now,
    };
    opportunities = [...opportunities, opp];
    return opp;
  },
  update(id: string, patch: UpdateOpportunityPatch): Opportunity | undefined {
    const idx = opportunities.findIndex((o) => o.id === id);
    if (idx === -1) return undefined;
    const next: Opportunity = {
      ...opportunities[idx],
      ...patch,
      id: opportunities[idx].id,
      organizationId: opportunities[idx].organizationId,
      updatedAt: new Date().toISOString(),
    };
    replaceAt(idx, next);
    return next;
  },
  setStatus(id: string, status: OpportunityStatus): Opportunity | undefined {
    const idx = opportunities.findIndex((o) => o.id === id);
    if (idx === -1) return undefined;
    const next: Opportunity = {
      ...opportunities[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    replaceAt(idx, next);
    return next;
  },
  setRank(args: {
    id: string;
    rank: number;
    source: "auto" | "manual";
  }): Opportunity | undefined {
    const idx = opportunities.findIndex((o) => o.id === args.id);
    if (idx === -1) return undefined;
    const next: Opportunity = {
      ...opportunities[idx],
      rank: Math.max(0, Math.min(100, Math.round(args.rank))),
      rankSource: args.source,
      updatedAt: new Date().toISOString(),
    };
    replaceAt(idx, next);
    return next;
  },
  addRfqIds(id: string, rfqIds: string[]): Opportunity | undefined {
    const idx = opportunities.findIndex((o) => o.id === id);
    if (idx === -1) return undefined;
    const existing = new Set(opportunities[idx].rfqIds);
    for (const r of rfqIds) existing.add(r);
    const next: Opportunity = {
      ...opportunities[idx],
      rfqIds: Array.from(existing),
      updatedAt: new Date().toISOString(),
    };
    replaceAt(idx, next);
    return next;
  },
  removeRfqId(id: string, rfqId: string): Opportunity | undefined {
    const idx = opportunities.findIndex((o) => o.id === id);
    if (idx === -1) return undefined;
    const next: Opportunity = {
      ...opportunities[idx],
      rfqIds: opportunities[idx].rfqIds.filter((r) => r !== rfqId),
      updatedAt: new Date().toISOString(),
    };
    replaceAt(idx, next);
    return next;
  },
  setBidId(id: string, bidId: string | undefined): Opportunity | undefined {
    const idx = opportunities.findIndex((o) => o.id === id);
    if (idx === -1) return undefined;
    const next: Opportunity = {
      ...opportunities[idx],
      bidId,
      updatedAt: new Date().toISOString(),
    };
    replaceAt(idx, next);
    return next;
  },
  __reset(): void {
    opportunities = seedOpportunities.map((o) => ({ ...o }));
    nextUserAddedSeq = 1;
  },
};
