// lib/api/mock/stores/contactCompanyRelationshipStore.ts
//
// Slice 7 / Phase 0 — Historical contact ↔ company relationship store.
//
// INVARIANT: at most one row per `contactId` has `endedAt === null/undefined`
// (= current). Enforced at this store boundary:
//   - `add()` rejects if `endedAt` is undefined AND a current already exists
//     for the same contactId (THROWS `INVARIANT_MULTIPLE_CURRENT_RELATIONSHIPS`).
//   - `move()` is the atomic helper: it ends the prior current AND
//     (optionally) inserts the new current in one call.
//
// Phase 0 ships READ helpers + add/move (Phase 0 needs the atomic move
// path wired even if the UI shipping it is Phase 5 — staff fixtures land
// no relationships).

import type { ContactCompanyRelationship } from "@/lib/api/types";
import { seedContactCompanyRelationships } from "@/lib/api/mock/fixtures/crmDemoFixtures";

let rels: ContactCompanyRelationship[] = seedContactCompanyRelationships.map(
  (r) => ({ ...r }),
);
let nextUserAddedSeq = 1;

function makeRelId(): string {
  const id = `ccrel-u-${String(nextUserAddedSeq).padStart(3, "0")}`;
  nextUserAddedSeq += 1;
  return id;
}

export const INVARIANT_MULTIPLE_CURRENT_RELATIONSHIPS =
  "contact_company_relationship.multiple_current";

function isCurrent(r: ContactCompanyRelationship): boolean {
  return r.endedAt === undefined || r.endedAt === null;
}

export interface AddRelationshipInput {
  contactId: string;
  companyId: string;
  companyOfficeId?: string;
  roleAtCompany?: string;
  startedAt?: string;
  /** If set, the row is inserted as historical. Otherwise, it must be the
   *  contact's first current (invariant enforced). */
  endedAt?: string;
}

export interface MoveContactArgs {
  contactId: string;
  /** `null` = end the current relationship without creating a new one
   *  ("Move to no company"). */
  toCompanyId: string | null;
  toCompanyOfficeId?: string;
  roleAtCompany?: string;
  effectiveDate: string;
}

export interface MoveContactResult {
  endedRelationshipId: string | null;
  startedRelationshipId: string | null;
}

export const contactCompanyRelationshipStore = {
  getAll(): ContactCompanyRelationship[] {
    return rels;
  },
  getById(id: string): ContactCompanyRelationship | undefined {
    return rels.find((r) => r.id === id);
  },
  listByContactId(
    contactId: string,
    options?: { includeEnded?: boolean },
  ): ContactCompanyRelationship[] {
    const includeEnded = options?.includeEnded ?? true;
    return rels.filter(
      (r) => r.contactId === contactId && (includeEnded || isCurrent(r)),
    );
  },
  getCurrentByContactId(
    contactId: string,
  ): ContactCompanyRelationship | undefined {
    return rels.find((r) => r.contactId === contactId && isCurrent(r));
  },
  listByCompanyId(
    companyId: string,
    options?: { includeEnded?: boolean },
  ): ContactCompanyRelationship[] {
    const includeEnded = options?.includeEnded ?? true;
    return rels.filter(
      (r) => r.companyId === companyId && (includeEnded || isCurrent(r)),
    );
  },
  add(input: AddRelationshipInput): ContactCompanyRelationship {
    if (input.endedAt === undefined) {
      const existingCurrent = rels.find(
        (r) => r.contactId === input.contactId && isCurrent(r),
      );
      if (existingCurrent) {
        throw new Error(INVARIANT_MULTIPLE_CURRENT_RELATIONSHIPS);
      }
    }
    const now = new Date().toISOString();
    const record: ContactCompanyRelationship = {
      id: makeRelId(),
      contactId: input.contactId,
      companyId: input.companyId,
      companyOfficeId: input.companyOfficeId,
      roleAtCompany: input.roleAtCompany,
      startedAt: input.startedAt ?? now,
      endedAt: input.endedAt,
      createdAt: now,
    };
    rels = [...rels, record];
    return record;
  },
  /** Atomic move: ends the contact's prior current (if any), and
   *  optionally inserts a new current with `startedAt = effectiveDate`.
   *  Returns the ids of the ended + started rows (either may be null). */
  move(args: MoveContactArgs): MoveContactResult {
    let endedRelationshipId: string | null = null;
    let startedRelationshipId: string | null = null;

    // 1. End the prior current, if any.
    const priorCurrentIdx = rels.findIndex(
      (r) => r.contactId === args.contactId && isCurrent(r),
    );
    if (priorCurrentIdx !== -1) {
      const prior = rels[priorCurrentIdx];
      const ended: ContactCompanyRelationship = {
        ...prior,
        endedAt: args.effectiveDate,
      };
      rels = [
        ...rels.slice(0, priorCurrentIdx),
        ended,
        ...rels.slice(priorCurrentIdx + 1),
      ];
      endedRelationshipId = prior.id;
    }

    // 2. Insert new current, if a target company was supplied.
    if (args.toCompanyId !== null) {
      const now = new Date().toISOString();
      const created: ContactCompanyRelationship = {
        id: makeRelId(),
        contactId: args.contactId,
        companyId: args.toCompanyId,
        companyOfficeId: args.toCompanyOfficeId,
        roleAtCompany: args.roleAtCompany,
        startedAt: args.effectiveDate,
        endedAt: undefined,
        createdAt: now,
      };
      rels = [...rels, created];
      startedRelationshipId = created.id;
    }

    return { endedRelationshipId, startedRelationshipId };
  },
  __reset(): void {
    rels = seedContactCompanyRelationships.map((r) => ({ ...r }));
    nextUserAddedSeq = 1;
  },
};
