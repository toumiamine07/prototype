// lib/hooks/useAuditEvents.ts
//
// Slice 6 / Phase 0 — Audit events domain hooks.
//
// Read-only in Slice 6: there are no mutation hooks here. Writes flow
// through `emitAudit(...)` (called by Slice 7+ mutation handlers); the
// downstream cache invalidation in those slices' mutation hooks must
// include `auditKeys.all` so the audit log viewer reflects new events
// immediately.
//
// Filter shape mirrors `AuditEventFilters` from `lib/api/types.ts`.
// The query key folds the filter into the key tuple so different
// filter combos cache independently.

"use client";

import { useQuery } from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import type { AuditEvent, AuditEventFilters } from "@/lib/api/types";

export const auditKeys = {
  all: ["auditEvents"] as const,
  list: (filters?: AuditEventFilters) =>
    [...auditKeys.all, "list", filters ?? {}] as const,
  detail: (id: string) => [...auditKeys.all, "detail", id] as const,
};

export function useAuditEvents(filters?: AuditEventFilters) {
  return useQuery<AuditEvent[]>({
    queryKey: auditKeys.list(filters),
    queryFn: () => mockClient.listAuditEvents(filters ?? {}),
  });
}

export function useAuditEvent(id: string | undefined) {
  return useQuery<AuditEvent | null>({
    queryKey: id ? auditKeys.detail(id) : [...auditKeys.all, "detail", "none"],
    queryFn: () => mockClient.getAuditEvent(id as string),
    enabled: !!id,
  });
}
