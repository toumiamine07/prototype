// lib/hooks/useErrorLogs.ts
//
// Slice 6 / Phase 0 — Error log domain hooks.
//
// Read-only. Writes flow through `captureError(...)` from
// `lib/errors/capture.ts`. Phase 5 wires `ImageDropzone`; consumers
// that call `captureError` should invalidate `errorKeys.all` if they
// want the error viewer to refresh while still mounted (Slice 6 viewer
// is not yet mounted in Phase 0, so no invalidation wiring is needed
// here yet).

"use client";

import { useQuery } from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import type { ErrorLog, ErrorLogFilters } from "@/lib/api/types";

export const errorKeys = {
  all: ["errorLogs"] as const,
  list: (filters?: ErrorLogFilters) =>
    [...errorKeys.all, "list", filters ?? {}] as const,
  detail: (id: string) => [...errorKeys.all, "detail", id] as const,
};

export function useErrorLogs(filters?: ErrorLogFilters) {
  return useQuery<ErrorLog[]>({
    queryKey: errorKeys.list(filters),
    queryFn: () => mockClient.listErrorLogs(filters ?? {}),
  });
}

export function useErrorLog(id: string | undefined) {
  return useQuery<ErrorLog | null>({
    queryKey: id ? errorKeys.detail(id) : [...errorKeys.all, "detail", "none"],
    queryFn: () => mockClient.getErrorLog(id as string),
    enabled: !!id,
  });
}
