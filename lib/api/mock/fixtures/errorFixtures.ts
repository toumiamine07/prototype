// lib/api/mock/fixtures/errorFixtures.ts
//
// Slice 6 / Phase 0 — empty error log seed.
//
// The error log is empty on cold start by design. Errors populate
// organically as `captureError(...)` is called from instrumented
// surfaces (Phase 5 wires `ImageDropzone` validation failures; future
// slices may add defensive handler catch-block captures).
//
// `/debug` reset clears `errorStore` back to this empty array.

import type { ErrorLog } from "@/lib/api/types";

export const seedErrorLogs: ErrorLog[] = [];
