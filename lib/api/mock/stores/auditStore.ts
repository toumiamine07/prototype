// lib/api/mock/stores/auditStore.ts
//
// Slice 6 / Phase 0 — Append-only audit event store.
//
// Module-scope array seeded from `auditFixtures`. The store exposes
// `getAll` / `getById` / `add` / `getFiltered` / `__reset` — NO update,
// NO delete (audit events are append-only by doctrine per PRD §13 #12).
//
// `add(input)` fills `id` and `timestamp` if the caller omits them,
// so handler-side `emitAudit(...)` callers don't have to think about
// id schemes. Ids use a `audit-{seq}` format for grep-ability in
// `/debug` dumps; seeded fixture ids use `audit-seed-NNN` so they
// remain visually distinct from runtime emissions.
//
// Filter shape mirrors `AuditEventFilters` from `lib/api/types.ts`.
// Empty / undefined filter fields mean "no constraint" (AND-combined).

import type { AuditEvent, AuditEventFilters } from "@/lib/api/types";
import { seedAuditEvents } from "@/lib/api/mock/fixtures/auditFixtures";

function cloneEvent(e: AuditEvent): AuditEvent {
  return {
    ...e,
    metadata: e.metadata ? { ...e.metadata } : undefined,
  };
}

let events: AuditEvent[] = seedAuditEvents.map(cloneEvent);

// Runtime emissions start at a high enough sequence that they cannot
// collide with `audit-seed-NNN` fixture ids.
let nextSeq = 1;

function makeRuntimeId(): string {
  const id = `audit-${String(nextSeq).padStart(6, "0")}`;
  nextSeq += 1;
  return id;
}

export interface AddAuditInput {
  /** Caller may pass; if omitted, store mints a runtime id. */
  id?: string;
  /** Caller may pass an ISO string; if omitted, store stamps `new Date()`. */
  timestamp?: string;
  kind: string;
  actorUserId?: string | null;
  actorStaffContactId?: string | null;
  entityType: string;
  entityId: string;
  organizationId: string;
  officeContextId?: string | null;
  source: string;
  metadata?: Record<string, unknown>;
  sessionId?: string | null;
  ipAddress?: string | null;
  deviceInfo?: string | null;
}

function passesFilter(e: AuditEvent, f: AuditEventFilters): boolean {
  if (f.entityType !== undefined && e.entityType !== f.entityType) return false;
  if (f.actorUserId !== undefined && e.actorUserId !== f.actorUserId) {
    return false;
  }
  if (f.source !== undefined && e.source !== f.source) return false;
  if (f.since !== undefined && e.timestamp < f.since) return false;
  if (f.until !== undefined && e.timestamp > f.until) return false;
  return true;
}

export const auditStore = {
  getAll(): AuditEvent[] {
    return events;
  },
  getById(id: string): AuditEvent | undefined {
    return events.find((e) => e.id === id);
  },
  /** Append-only insert. Returns the created event. */
  add(input: AddAuditInput): AuditEvent {
    const event: AuditEvent = {
      id: input.id ?? makeRuntimeId(),
      timestamp: input.timestamp ?? new Date().toISOString(),
      kind: input.kind,
      actorUserId: input.actorUserId ?? null,
      actorStaffContactId: input.actorStaffContactId ?? null,
      entityType: input.entityType,
      entityId: input.entityId,
      organizationId: input.organizationId,
      officeContextId: input.officeContextId ?? null,
      source: input.source,
      metadata: input.metadata,
      sessionId: input.sessionId ?? null,
      ipAddress: input.ipAddress ?? null,
      deviceInfo: input.deviceInfo ?? null,
    };
    events = [...events, event];
    return event;
  },
  /**
   * Filtered query. Empty / undefined filter fields = no constraint;
   * fields are AND-combined. Result is returned in insertion order
   * (oldest first); consumers (handlers / hooks) sort newest-first
   * for display.
   */
  getFiltered(filters: AuditEventFilters = {}): AuditEvent[] {
    return events.filter((e) => passesFilter(e, filters));
  },
  __reset(): void {
    events = seedAuditEvents.map(cloneEvent);
    nextSeq = 1;
  },
};
