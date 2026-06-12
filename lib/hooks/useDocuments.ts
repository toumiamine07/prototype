// lib/hooks/useDocuments.ts
//
// Slice 9 / Phase 0 — Document read hooks (polymorphic).
// Slice 9 / Phase 6 — Mutation hooks added: upload (with optional
// supersede), archive, restore, NDA-view-audit.
//
// All mutations invalidate `documentKeys.byParent` for the touched
// parent + `auditKeys.all` so the bid Documents panel and the audit
// log viewer refresh together. The NDA-view audit-only hook is
// special-cased: it only invalidates `auditKeys.all` (no document
// state mutation happens).

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mockClient,
  type ArchiveDocumentHandlerInput,
  type RecordNDADocumentViewHandlerInput,
  type RestoreDocumentHandlerInput,
  type UploadDocumentHandlerInput,
} from "@/lib/api/mock/handlers";
import { auditKeys } from "@/lib/hooks/useAuditEvents";
import type { DocumentParentType } from "@/lib/api/types";

export const documentKeys = {
  all: ["documents"] as const,
  byParent: (
    parentType: DocumentParentType,
    parentId: string,
    opts?: { includeArchived?: boolean; includeSuperseded?: boolean },
  ) =>
    [
      ...documentKeys.all,
      "byParent",
      parentType,
      parentId,
      opts ?? {},
    ] as const,
  detail: (id: string) => [...documentKeys.all, "detail", id] as const,
};

export function useDocuments(args: {
  parentType: DocumentParentType;
  parentId: string | undefined;
  includeArchived?: boolean;
  includeSuperseded?: boolean;
}) {
  const enabled = !!args.parentId;
  return useQuery({
    queryKey: enabled
      ? documentKeys.byParent(args.parentType, args.parentId as string, {
          includeArchived: args.includeArchived,
          includeSuperseded: args.includeSuperseded,
        })
      : [...documentKeys.all, "byParent", "none"],
    queryFn: () =>
      mockClient.listDocumentsByParent({
        parentType: args.parentType,
        parentId: args.parentId as string,
        includeArchived: args.includeArchived,
        includeSuperseded: args.includeSuperseded,
      }),
    enabled,
  });
}

export function useDocument(id: string | undefined) {
  return useQuery({
    queryKey: id
      ? documentKeys.detail(id)
      : [...documentKeys.all, "detail", "none"],
    queryFn: () => mockClient.getDocument(id as string),
    enabled: !!id,
  });
}

// ---------- Mutations (Phase 6) ------------------------------------------

/**
 * Upload a document (metadata-only). Optional `supersedesDocumentId`
 * triggers the atomic replace flow which also flips the old doc to
 * `'superseded'` and emits a paired `document.superseded` audit event.
 */
export function useUploadDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: UploadDocumentHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.uploadDocument(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      // Invalidate the entire document namespace — easier than threading
      // parentType/parentId here, and the panel is the only consumer.
      qc.invalidateQueries({ queryKey: documentKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
    },
  });
}

export function useArchiveDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: ArchiveDocumentHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.archiveDocument(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: documentKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
    },
  });
}

export function useRestoreDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: RestoreDocumentHandlerInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.restoreDocument(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: documentKeys.all });
      qc.invalidateQueries({ queryKey: auditKeys.all });
    },
  });
}

/**
 * Audit-only — fired from the View dialog when the parent bid is
 * NDA-protected. Does not change any document state; only writes the
 * `document.nda_viewed` row to the audit log (PRD §17.4A).
 */
export function useRecordNDADocumentView() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: RecordNDADocumentViewHandlerInput & {
        actorUserId?: string | null;
      },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.recordNDADocumentView(rest, actorUserId ?? null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: auditKeys.all });
    },
  });
}
