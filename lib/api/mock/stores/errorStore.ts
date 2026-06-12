// lib/api/mock/stores/errorStore.ts
//
// Slice 6 / Phase 0 — Error log store.
//
// Module-scope array, empty on cold start (no seeded errors per
// PRD §7.2). Errors populate organically via `captureError(...)` from
// `lib/errors/capture.ts`. Phase 5 wires `ImageDropzone` validation
// failures; future slices may add defensive handler catch-block
// captures.
//
// Same shape as `auditStore` (getAll / getById / add / getFiltered /
// __reset) for consistency. `add(input)` mints id + timestamp if
// omitted. Defaults `severity` to `'error'` per PRD §6.4.

import type { ErrorLog, ErrorLogFilters } from "@/lib/api/types";
import { seedErrorLogs } from "@/lib/api/mock/fixtures/errorFixtures";

function cloneLog(l: ErrorLog): ErrorLog {
  return {
    ...l,
    metadata: l.metadata ? { ...l.metadata } : undefined,
  };
}

let logs: ErrorLog[] = seedErrorLogs.map(cloneLog);

let nextSeq = 1;

function makeRuntimeId(): string {
  const id = `error-${String(nextSeq).padStart(6, "0")}`;
  nextSeq += 1;
  return id;
}

export interface AddErrorInput {
  id?: string;
  timestamp?: string;
  severity?: "info" | "warning" | "error";
  source: string;
  message: string;
  metadata?: Record<string, unknown>;
  actorUserId?: string | null;
}

function passesFilter(l: ErrorLog, f: ErrorLogFilters): boolean {
  if (f.severity !== undefined && l.severity !== f.severity) return false;
  if (f.source !== undefined && l.source !== f.source) return false;
  if (f.since !== undefined && l.timestamp < f.since) return false;
  if (f.until !== undefined && l.timestamp > f.until) return false;
  return true;
}

export const errorStore = {
  getAll(): ErrorLog[] {
    return logs;
  },
  getById(id: string): ErrorLog | undefined {
    return logs.find((l) => l.id === id);
  },
  add(input: AddErrorInput): ErrorLog {
    const log: ErrorLog = {
      id: input.id ?? makeRuntimeId(),
      timestamp: input.timestamp ?? new Date().toISOString(),
      severity: input.severity ?? "error",
      source: input.source,
      message: input.message,
      metadata: input.metadata,
      actorUserId: input.actorUserId ?? null,
    };
    logs = [...logs, log];
    return log;
  },
  getFiltered(filters: ErrorLogFilters = {}): ErrorLog[] {
    return logs.filter((l) => passesFilter(l, filters));
  },
  __reset(): void {
    logs = seedErrorLogs.map(cloneLog);
    nextSeq = 1;
  },
};
