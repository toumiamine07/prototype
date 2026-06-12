// lib/errors/capture.ts
//
// Slice 6 / Phase 0 — Error capture helper.
//
// `captureError(...)` is the canonical way to write a client-side error
// row to the `errorStore`. Manual capture only (PRD §11 Q6) — no
// higher-order-function wrapper auto-instruments handler catch blocks
// in Slice 6. Real consumers in this slice:
//
//   - Phase 5: `ImageDropzone.tsx` calls `captureError(...)` on
//     file-too-large + wrong-MIME validation failures (severity
//     `'warning'`, source `'ImageDropzone'`).
//   - Mutation handlers MAY opportunistically call `captureError` from
//     their catch blocks for handlers touching multiple stores. Not
//     required; Lite-mode handlers don't normally throw.
//
// DEFAULTS:
//   - `severity` defaults to `'error'`.
//   - `timestamp` defaults to `new Date().toISOString()` (handled by
//     `errorStore.add`).
//   - `actorUserId` is OPTIONAL on input. Callers running in a React
//     component should pass `currentUser?.id` from `useSession()`;
//     module-level callers (handlers, store side-effects) typically
//     leave it null.
//
// SIDE EFFECTS:
//   Writes to `errorStore`. Returns the created `ErrorLog`. Synchronous.

import type { ErrorLog } from "@/lib/api/types";
import { errorStore } from "@/lib/api/mock/stores/errorStore";

export interface CaptureErrorInput {
  message: string;
  source: string;
  /** Defaults to `'error'`. */
  severity?: "info" | "warning" | "error";
  metadata?: Record<string, unknown>;
  /** Pass from `useSession().currentUser?.id` when called from a component. */
  actorUserId?: string | null;
  /** Caller may pass; defaults to `new Date().toISOString()`. */
  timestamp?: string;
}

export function captureError(input: CaptureErrorInput): ErrorLog {
  return errorStore.add({
    message: input.message,
    source: input.source,
    severity: input.severity ?? "error",
    metadata: input.metadata,
    actorUserId: input.actorUserId ?? null,
    timestamp: input.timestamp,
  });
}
