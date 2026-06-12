// lib/api/mock/stores/rfqStore.ts
//
// Slice 8 / Phase 0 — In-memory RFQ store.
//
// Seeded from `rfqDemoFixtures.seedRfqs`. Each fixture row already carries
// pre-computed matched-sender fields (matcher runs at fixture-build time
// so cold-start state shows the matching algorithm working without
// re-running on every render).
//
// Lite mode store contract: module-scope mutable array, immutable rows
// (every update splices a new row). `__reset()` restores the seed.

import type { MatchConfidence, RFQ, RFQDecision, RFQStatus } from "@/lib/api/types";
import { seedRfqs } from "@/lib/api/mock/fixtures/rfqDemoFixtures";

let rfqs: RFQ[] = seedRfqs.map((r) => ({ ...r }));
let nextUserAddedSeq = 1;

function makeRfqId(): string {
  const id = `rfq-u-${String(nextUserAddedSeq).padStart(3, "0")}`;
  nextUserAddedSeq += 1;
  return id;
}

const ORG_ID = "org-001";

export interface ListRfqsOptions {
  includeArchived?: boolean;
}

export interface AddRfqInput {
  id?: string;
  organizationId?: string;
  messageId?: string;
  subject: string;
  body: string;
  senderEmail: string;
  senderName?: string;
  to: string[];
  cc?: string[];
  receivedAt?: string;
  mirroredAt?: string;
  status?: RFQStatus;
  attachments?: RFQ["attachments"];
}

export type UpdateRfqPatch = Partial<
  Pick<
    RFQ,
    | "subject"
    | "body"
    | "senderName"
    | "to"
    | "cc"
    | "status"
    | "attachments"
  >
>;

function replaceAt(idx: number, next: RFQ): void {
  rfqs = [...rfqs.slice(0, idx), next, ...rfqs.slice(idx + 1)];
}

export const rfqStore = {
  getAll(options?: ListRfqsOptions): RFQ[] {
    const includeArchived = options?.includeArchived ?? true;
    return includeArchived
      ? rfqs
      : rfqs.filter((r) => r.status !== "archived");
  },
  getById(id: string): RFQ | undefined {
    return rfqs.find((r) => r.id === id);
  },
  getByOpportunityId(opportunityId: string): RFQ[] {
    return rfqs.filter((r) => r.opportunityId === opportunityId);
  },
  add(input: AddRfqInput): RFQ {
    const now = new Date().toISOString();
    const rfq: RFQ = {
      id: input.id ?? makeRfqId(),
      organizationId: input.organizationId ?? ORG_ID,
      messageId: input.messageId,
      subject: input.subject,
      body: input.body,
      senderEmail: input.senderEmail.trim().toLowerCase(),
      senderName: input.senderName,
      to: [...input.to],
      cc: input.cc ? [...input.cc] : undefined,
      receivedAt: input.receivedAt ?? now,
      mirroredAt: input.mirroredAt ?? now,
      status: input.status ?? "new",
      attachments: input.attachments,
      createdAt: now,
      updatedAt: now,
    };
    rfqs = [...rfqs, rfq];
    return rfq;
  },
  update(id: string, patch: UpdateRfqPatch): RFQ | undefined {
    const idx = rfqs.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const next: RFQ = {
      ...rfqs[idx],
      ...patch,
      id: rfqs[idx].id,
      organizationId: rfqs[idx].organizationId,
      updatedAt: new Date().toISOString(),
    };
    replaceAt(idx, next);
    return next;
  },
  setStatus(id: string, status: RFQStatus): RFQ | undefined {
    const idx = rfqs.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const next: RFQ = {
      ...rfqs[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    replaceAt(idx, next);
    return next;
  },
  setDecision(id: string, decision: RFQDecision | undefined): RFQ | undefined {
    const idx = rfqs.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const next: RFQ = {
      ...rfqs[idx],
      decision,
      updatedAt: new Date().toISOString(),
    };
    replaceAt(idx, next);
    return next;
  },
  setMatchedSenderContact(
    id: string,
    contactId: string | undefined,
    confidence: MatchConfidence,
  ): RFQ | undefined {
    const idx = rfqs.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const next: RFQ = {
      ...rfqs[idx],
      matchedSenderContactId: contactId,
      matchedSenderConfidence: confidence,
      updatedAt: new Date().toISOString(),
    };
    replaceAt(idx, next);
    return next;
  },
  setMatchedSenderCompany(
    id: string,
    companyId: string | undefined,
    confidence: MatchConfidence,
  ): RFQ | undefined {
    const idx = rfqs.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const next: RFQ = {
      ...rfqs[idx],
      matchedSenderCompanyId: companyId,
      matchedSenderConfidence: confidence,
      updatedAt: new Date().toISOString(),
    };
    replaceAt(idx, next);
    return next;
  },
  setOpportunityId(id: string, opportunityId: string | null): RFQ | undefined {
    const idx = rfqs.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const next: RFQ = {
      ...rfqs[idx],
      opportunityId: opportunityId ?? undefined,
      updatedAt: new Date().toISOString(),
    };
    replaceAt(idx, next);
    return next;
  },
  __reset(): void {
    rfqs = seedRfqs.map((r) => ({ ...r }));
    nextUserAddedSeq = 1;
  },
};
