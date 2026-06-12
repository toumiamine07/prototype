// lib/audit/emit.ts
//
// Slice 6 / Phase 0 — Audit event emission helper.
//
// `emitAudit(...)` is the canonical way to write an audit event from a
// mutation handler. Resolves `actorStaffContactId` + `officeContextId`
// from the actor's linked staff record (if any); defaults
// `organizationId` to the single-org prototype (`org-001`); stamps a
// fresh ISO `timestamp`; calls `auditStore.add(...)`.
//
// =====================================================================
// SLICE 6+ GOING-FORWARD EMISSION CONVENTION (PRD §7)
// =====================================================================
// Every NEW mutation handler in Slices 7+ adds an `emitAudit(...)` call
// ALONGSIDE the existing `// AUDIT: kind=...` comment marker. The
// comment stays as documentation; the real call ships in parallel.
//
// Existing Slice 1-5 handlers are NOT migrated retroactively — their
// 44 unique `// AUDIT: kind=...` comment markers stay as comments.
// Opportunistic activation is allowed but not required (PRD §3.1 "while
// you're in here" rule). Slice 6 Phase 6 demonstrated this pattern by
// activating `archiveOffice` (Slice 2) as a single opportunistic
// example; the rest stay inert until a future implementor naturally
// touches them.
//
// Example pattern for every new Slice 7+ mutation:
//
//   async function someMutation(input, actorUserId?: string | null) {
//     // ... do the mutation ...
//     someStore.update(...);
//     // AUDIT: kind=some.kind
//     emitAudit({
//       kind: 'some.kind',
//       actorUserId,
//       entityType: 'some_entity',
//       entityId: id,
//       source: 'some_module',
//       metadata: { ... },
//     });
//   }
//
// HARD RULES
//   1. The `// AUDIT: kind=...` comment marker stays — it is grep-able
//      documentation of every audit-emitting site.
//   2. The `emitAudit(...)` call ships alongside, immediately after the
//      mutation.
//   3. The `kind` passed to `emitAudit` MUST match the comment marker.
//   4. `source` matches the module owner (`'offices'`, `'permissions'`,
//      `'invitations'`, etc.).
//   5. `actorUserId` is defensive-optional on the handler signature so
//      existing callers don't break, but every NEW call site should
//      pass `useSession().currentUser?.id`.
//   6. Permission-change handlers additionally include
//      `metadata.changedPermissions: [{ permissionId, before, after }]`
//      per PRD §3.6 — the S2 detail page's `PermissionDiffCard` renders
//      this shape.
//
// MARKER BASELINE
//   The 44-unique-kind comment-marker baseline is a PM-locked product
//   contract (R9 / PRD §13 #13). Reuse existing kinds whenever possible.
//   Slice 6 introduced ZERO new kinds. Slice 7+ may introduce new kinds
//   when the doctrine requires, but the addition must be documented in
//   `prototype/CHANGELOG.md` as a deliberate baseline increment.
// =====================================================================
//
// SCOPED CHARTER OVERRIDE (PRD §1.1):
//   Charter Lite mode dropped "audit emission from mock handlers" as a
//   Slice 1-5 accelerator. Slice 6 partially reverses that for the
//   specific concern of emitting events GOING FORWARD. This helper is
//   real and writes to the real `auditStore`. It does NOT retroactively
//   activate the 44 existing `// AUDIT: kind=...` comment markers in
//   Slice 1-5 handlers — those stay as comments.
//
// SIDE EFFECTS:
//   Writes to `auditStore`. Pure otherwise — does NOT throw on lookup
//   misses (a missing staff record → `actorStaffContactId: null`,
//   `officeContextId: null`; the event still lands).
//
// THIS IS NOT ASYNC IN LITE MODE:
//   `auditStore.add` is synchronous. The helper returns the created
//   event directly. If real-build persistence becomes async later, the
//   signature can be upgraded to `Promise<AuditEvent>` without breaking
//   call sites that await the return.

import type { AuditEvent } from "@/lib/api/types";
import { auditStore } from "@/lib/api/mock/stores/auditStore";
// Slice 7 — actor-context resolution moved from `staffStore` to
// `staffProfileStore`. The denormalized officeId now lives on
// `StaffProfile`; the staff Contact has no `officeId` field. The lookup
// is by linked user id (same as Slice 6).
import { staffProfileStore } from "@/lib/api/mock/stores/staffProfileStore";

const DEFAULT_ORG_ID = "org-001";

export interface EmitAuditInput {
  kind: string;
  actorUserId?: string | null;
  entityType: string;
  entityId: string;
  source: string;
  /** Defaults to `'org-001'` (single-org prototype). */
  organizationId?: string;
  /** Free-form. Permission events use `changedPermissions[]` (PRD §3.6). */
  metadata?: Record<string, unknown>;
  /** Caller may pass an explicit timestamp (defaults to `new Date().toISOString()`). */
  timestamp?: string;
}

/**
 * Resolve the actor's linked staff contact id + office id (if any).
 * Returns `{ staffContactId: null, officeContextId: null }` when:
 *   - `actorUserId` is null / undefined (system events), OR
 *   - no staff record links to this user.
 */
function resolveActorContext(actorUserId: string | null | undefined): {
  staffContactId: string | null;
  officeContextId: string | null;
} {
  if (!actorUserId) {
    return { staffContactId: null, officeContextId: null };
  }
  const profile = staffProfileStore.getByLinkedUserId(actorUserId);
  if (!profile) {
    return { staffContactId: null, officeContextId: null };
  }
  return {
    // StaffProfile.id === Contact.id (R6 invariant), so this is the
    // same staffContactId the Slice 6 implementation returned.
    staffContactId: profile.id,
    officeContextId: profile.officeId ?? null,
  };
}

/**
 * Emit a real audit event. Returns the created `AuditEvent` with all
 * fields populated (id + timestamp minted by the store; actor staff +
 * office context resolved here).
 */
export function emitAudit(input: EmitAuditInput): AuditEvent {
  const actor = resolveActorContext(input.actorUserId);
  return auditStore.add({
    kind: input.kind,
    actorUserId: input.actorUserId ?? null,
    actorStaffContactId: actor.staffContactId,
    entityType: input.entityType,
    entityId: input.entityId,
    organizationId: input.organizationId ?? DEFAULT_ORG_ID,
    officeContextId: actor.officeContextId,
    source: input.source,
    metadata: input.metadata,
    timestamp: input.timestamp,
  });
}
