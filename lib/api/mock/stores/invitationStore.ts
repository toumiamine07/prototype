// lib/api/mock/stores/invitationStore.ts
//
// Slice 4 — Invitation store. Module-scope array, seeded from
// `invitationFixtures`. Mirrors the shape of `staffNoteStore` etc.
//
// Resend doctrine (Slice 4 PRD assumption #2 / plan Q3 LOCKED):
//   The existing Invitation record + token are REUSED on resend.
//   `setResent` just bumps `resentAt`; it never creates a new row and
//   never rotates the token. This keeps the invitation lifecycle as
//   one record per (user, attempt), which simplifies the audit story
//   and the URL stability for the demo.
//
// Cancel doctrine (Slice 4 PRD §5.3):
//   Cancel marks the row dead (sets `cancelledAt`) but never deletes.
//   The User row persists in `'seeded'` state so the same User can be
//   re-invited without duplicate-row drift.

import type { Invitation } from "@/lib/api/types";
import { seedInvitations } from "@/lib/api/mock/fixtures/invitationFixtures";

let invitations: Invitation[] = seedInvitations.map((i) => ({ ...i }));

let nextInvitationSeq = 2; // 001 used by Sarah pre-seed.

function makeInvitationId(): string {
  const id = `invitation-${String(nextInvitationSeq).padStart(3, "0")}`;
  nextInvitationSeq += 1;
  return id;
}

export interface AddInvitationInput {
  token: string;
  userId: string;
  staffContactId: string;
  invitedByUserId: string;
  invitedToEmail: string;
  // Slice 5 / Phase 8 — the picked permission template at invite time.
  // The slot was reserved on the Invitation type in Slice 4 Phase 0;
  // Phase 8 begins writing meaningful values. Nullable for forward-
  // compat (an admin invoking the handler without a template picker —
  // e.g. legacy script — still works; resolver falls through to
  // default-deny).
  permissionTemplateId?: string;
}

export const invitationStore = {
  getAll(): Invitation[] {
    return invitations;
  },
  getById(id: string): Invitation | undefined {
    return invitations.find((i) => i.id === id);
  },
  getByToken(token: string): Invitation | undefined {
    return invitations.find((i) => i.token === token);
  },
  /**
   * Most-recent non-cancelled invitation for a user (or undefined if
   * none). Per per-slice PRD §6.4 + plan Q9: "most recent regardless
   * of accepted state, excluding cancelled". Sort by createdAt desc
   * with id tiebreaker for determinism.
   */
  getByUserId(userId: string): Invitation | undefined {
    return invitations
      .filter((i) => i.userId === userId && !i.cancelledAt)
      .slice()
      .sort((a, b) => {
        if (a.createdAt === b.createdAt) {
          return a.id < b.id ? 1 : -1;
        }
        return a.createdAt < b.createdAt ? 1 : -1;
      })[0];
  },
  add(input: AddInvitationInput): Invitation {
    const now = new Date().toISOString();
    const record: Invitation = {
      id: makeInvitationId(),
      token: input.token,
      userId: input.userId,
      staffContactId: input.staffContactId,
      invitedByUserId: input.invitedByUserId,
      invitedToEmail: input.invitedToEmail,
      permissionTemplateId: input.permissionTemplateId,
      createdAt: now,
    };
    invitations = [...invitations, record];
    return record;
  },
  setAccepted(id: string): Invitation | undefined {
    const idx = invitations.findIndex((i) => i.id === id);
    if (idx === -1) return undefined;
    const next: Invitation = {
      ...invitations[idx],
      acceptedAt: new Date().toISOString(),
    };
    invitations = [...invitations.slice(0, idx), next, ...invitations.slice(idx + 1)];
    return next;
  },
  setCancelled(id: string): Invitation | undefined {
    const idx = invitations.findIndex((i) => i.id === id);
    if (idx === -1) return undefined;
    const next: Invitation = {
      ...invitations[idx],
      cancelledAt: new Date().toISOString(),
    };
    invitations = [...invitations.slice(0, idx), next, ...invitations.slice(idx + 1)];
    return next;
  },
  /**
   * Slice 4 — Resend bumps the `resentAt` audit-display timestamp.
   * Token + record are reused per plan Q3 LOCKED.
   */
  setResent(id: string): Invitation | undefined {
    const idx = invitations.findIndex((i) => i.id === id);
    if (idx === -1) return undefined;
    const next: Invitation = {
      ...invitations[idx],
      resentAt: new Date().toISOString(),
    };
    invitations = [...invitations.slice(0, idx), next, ...invitations.slice(idx + 1)];
    return next;
  },
  __reset(): void {
    invitations = seedInvitations.map((i) => ({ ...i }));
    nextInvitationSeq = 2;
  },
};
