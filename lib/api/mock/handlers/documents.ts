// lib/api/mock/handlers/documents.ts
//
// Per-domain slab of the original `lib/api/mock/handlers.ts` monolith.
// Function bodies are preserved verbatim (including the load-bearing
// `// AUDIT: kind=...` comment markers per the project's marker
// convention). The `mockClient` facade barrel in `../handlers.ts`
// re-exports everything from this file so existing call sites
// (`import { mockClient } from "@/lib/api/mock/handlers"`) keep working
// without modification.

import type {
  AuditEvent,
  AuditEventFilters,
  Bid,
  BidFollowUpBubble,
  BidStatus,
  BidStatusTransition,
  Document,
  DocumentParentType,
  Notification,
  Reminder,
  Company,
  CompanyDomain,
  CompanyOffice,
  CompanyType,
  Contact,
  ContactCompanyRelationship,
  ContactType,
  CrmNote,
  CrmNoteEntityType,
  EffectivePermission,
  ErrorLog,
  ErrorLogFilters,
  Invitation,
  MatchConfidence,
  Office,
  OfficeNote,
  OfficeType,
  OnboardingStep,
  Opportunity,
  OpportunityStatus,
  Organization,
  OrgOnboardingDraft,
  PermissionState,
  PermissionTemplate,
  RFQ,
  RFQDecision,
  StaffContact,
  StaffNote,
  StaffProfile,
  StaffRole,
  User,
  UserAccountState,
  UserNotificationPreferences,
  UserPermissionOverride,
} from "@/lib/api/types";
import type { PermissionId } from "@/lib/api/permissions";
import { getEffectivePermissions } from "@/lib/permissions/resolve";
import { userStore } from "@/lib/api/mock/stores/userStore";
import { orgStore } from "@/lib/api/mock/stores/orgStore";
import { invitationStore } from "@/lib/api/mock/stores/invitationStore";
import { permissionTemplateStore } from "@/lib/api/mock/stores/permissionTemplateStore";
import { userPermissionOverrideStore } from "@/lib/api/mock/stores/userPermissionOverrideStore";
import {
  officeStore,
  type AddOfficeInput,
  type UpdateOfficePatch,
} from "@/lib/api/mock/stores/officeStore";
import { officeTypeStore } from "@/lib/api/mock/stores/officeTypeStore";
import {
  officeNoteStore,
  type AddOfficeNoteInput,
} from "@/lib/api/mock/stores/officeNoteStore";
import { contactStore } from "@/lib/api/mock/stores/contactStore";
import { staffProfileStore } from "@/lib/api/mock/stores/staffProfileStore";
import {
  listStaffProjections,
  getStaffProjection,
} from "@/lib/api/mock/stores/staffProjection";
import { staffRoleStore } from "@/lib/api/mock/stores/staffRoleStore";
import {
  staffNoteStore,
  type AddStaffNoteInput,
} from "@/lib/api/mock/stores/staffNoteStore";
import { contactTypeStore } from "@/lib/api/mock/stores/contactTypeStore";
import { companyStore } from "@/lib/api/mock/stores/companyStore";
import { companyTypeStore } from "@/lib/api/mock/stores/companyTypeStore";
import { companyOfficeStore } from "@/lib/api/mock/stores/companyOfficeStore";
import { companyDomainStore } from "@/lib/api/mock/stores/companyDomainStore";
import { contactCompanyRelationshipStore } from "@/lib/api/mock/stores/contactCompanyRelationshipStore";
import { crmNoteStore } from "@/lib/api/mock/stores/crmNoteStore";
import { CONTACT_TYPE_STAFF_ID } from "@/lib/api/mock/fixtures/contactTypeFixtures";
import { rfqStore } from "@/lib/api/mock/stores/rfqStore";
import { opportunityStore } from "@/lib/api/mock/stores/opportunityStore";
import { bidStore } from "@/lib/api/mock/stores/bidStore";
import { documentStore } from "@/lib/api/mock/stores/documentStore";
import { bidFollowUpBubbleStore } from "@/lib/api/mock/stores/bidFollowUpBubbleStore";
import { reminderStore } from "@/lib/api/mock/stores/reminderStore";
import { notificationStore } from "@/lib/api/mock/stores/notificationStore";
import { bidStatusTransitionStore } from "@/lib/api/mock/stores/bidStatusTransitionStore";
import { onboardingStore } from "@/lib/api/mock/stores/onboardingStore";
import { computeRank } from "@/lib/rfq/rank";
import { COMPANY_TYPE_GENERAL_CONTRACTOR_ID } from "@/lib/api/mock/fixtures/companyTypeFixtures";
import { CONTACT_TYPE_CLIENT_ID } from "@/lib/api/mock/fixtures/contactTypeFixtures";
import { auditStore } from "@/lib/api/mock/stores/auditStore";
import { errorStore } from "@/lib/api/mock/stores/errorStore";
import { emitAudit } from "@/lib/audit/emit";
import {
  fireNotification,
  fireNotificationToMany,
} from "@/lib/notifications/fire";
import {
  ok,
  resolveLinkedUserIdForContact,
  resolveBidTeamUserIds,
} from "./shared";

// ---------- Slice 9 / Phase 0 — read handlers ----------------------------
//
// Phase 0 ships READ handlers for the 5 new stores (documents,
// follow-up bubbles, reminders, notifications, status transitions).
// Mutation handlers + their paired emitAudit calls land in Phases 4-8
// alongside the dialog wiring. Marker baseline stays unchanged in
// Phase 0+1 (88 unique kinds / 62 emitAudit call sites).

export function listDocumentsByParent(args: {
  parentType: DocumentParentType;
  parentId: string;
  includeArchived?: boolean;
  includeSuperseded?: boolean;
}): Promise<Document[]> {
  return ok(documentStore.getByParent(args));
}

export function getDocument(id: string): Promise<Document | undefined> {
  return ok(documentStore.getById(id));
}
// ---------- Documents mutations (Slice 9 / Phase 6) -----------------------
//
// Five new AUDIT marker kinds land with this phase:
//   - document.uploaded     (1 call site — every upload)
//   - document.superseded   (1 call site — only when supersedesDocumentId set,
//                            emitted ALONGSIDE document.uploaded by the same
//                            handler invocation)
//   - document.archived     (1 call site)
//   - document.restored     (1 call site)
//   - document.nda_viewed   (1 call site — audit-only, no store mutation;
//                            fired from UI when a doc is viewed on an
//                            NDA-protected bid per PRD §17.4A)
//
// Marker baseline pre-Phase-6: 96 unique kinds / 71 emitAudit call sites.
// Marker baseline post-Phase-6: 101 unique kinds / 76 emitAudit call sites.
//
// METADATA-ONLY DOCTRINE (R11): the upload handler never receives blob
// content — only fileName / mimeType / sizeBytes / etc. The M2 upload
// dialog reads file metadata via the browser File API and discards the
// blob before calling this handler. No storage layer, no "would store"
// stub — the prototype is honest about what it persists.

export interface UploadDocumentHandlerInput {
  parentType: DocumentParentType;
  parentId: string;
  bucket: import("@/lib/api/types").BucketType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  /** When set, the new doc supersedes this existing document atomically. */
  supersedesDocumentId?: string;
}

/**
 * Slice 9 / Phase 6 — Upload document (M2).
 *
 * Metadata-only per R11. When `supersedesDocumentId` is provided, runs
 * the atomic `documentStore.supersede` helper which writes the new doc
 * with the supersedes link AND flips the old doc's status to
 * `'superseded'` in one call. Emits TWO audit events on the supersede
 * path: `document.uploaded` (covers the new doc) + `document.superseded`
 * (covers the replacement event with both ids in metadata).
 *
 * On the non-supersede path: ONE audit event (`document.uploaded`).
 */
export function uploadDocument(
  input: UploadDocumentHandlerInput,
  actorUserId?: string | null,
): Promise<{
  document: Document;
  supersededDocument: Document | undefined;
}> {
  const uploaderUserId = actorUserId ?? "system";
  if (input.supersedesDocumentId) {
    const { oldDocument, newDocument } = documentStore.supersede({
      oldDocumentId: input.supersedesDocumentId,
      newDocumentInput: {
        parentType: input.parentType,
        parentId: input.parentId,
        bucket: input.bucket,
        fileName: input.fileName,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        uploadedByUserId: uploaderUserId,
      },
    });
    // AUDIT: kind=document.uploaded | actor=<actorUserId> | documentId=<new.id> | parentType=<parentType> | parentId=<parentId> | bucket=<bucket> | replacedDocumentId=<old.id>
    emitAudit({
      kind: "document.uploaded",
      actorUserId: actorUserId ?? null,
      entityType: "document",
      entityId: newDocument.id,
      source: "documents",
      metadata: {
        parentType: input.parentType,
        parentId: input.parentId,
        bucket: input.bucket,
        fileName: input.fileName,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        replacedDocumentId: input.supersedesDocumentId,
      },
    });
    // AUDIT: kind=document.superseded | actor=<actorUserId> | oldDocumentId=<old.id> | newDocumentId=<new.id>
    emitAudit({
      kind: "document.superseded",
      actorUserId: actorUserId ?? null,
      entityType: "document",
      entityId: input.supersedesDocumentId,
      source: "documents",
      metadata: {
        oldDocumentId: input.supersedesDocumentId,
        newDocumentId: newDocument.id,
        parentType: input.parentType,
        parentId: input.parentId,
        fileName: oldDocument?.fileName ?? null,
      },
    });
    return ok({ document: newDocument, supersededDocument: oldDocument });
  }

  const newDocument = documentStore.add({
    parentType: input.parentType,
    parentId: input.parentId,
    bucket: input.bucket,
    fileName: input.fileName,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
    uploadedByUserId: uploaderUserId,
  });
  // AUDIT: kind=document.uploaded | actor=<actorUserId> | documentId=<id> | parentType=<parentType> | parentId=<parentId> | bucket=<bucket>
  emitAudit({
    kind: "document.uploaded",
    actorUserId: actorUserId ?? null,
    entityType: "document",
    entityId: newDocument.id,
    source: "documents",
    metadata: {
      parentType: input.parentType,
      parentId: input.parentId,
      bucket: input.bucket,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    },
  });
  return ok({ document: newDocument, supersededDocument: undefined });
}

export interface ArchiveDocumentHandlerInput {
  id: string;
  reason?: string;
}

/**
 * Slice 9 / Phase 6 — Archive document (M7). Reason optional.
 * Archived docs are excluded from default panel views but preserved
 * for history; show-archived toggle surfaces them.
 */
export function archiveDocument(
  input: ArchiveDocumentHandlerInput,
  actorUserId?: string | null,
): Promise<Document | undefined> {
  const existing = documentStore.getById(input.id);
  if (!existing) return ok(undefined);

  const updated = documentStore.archive(
    input.id,
    actorUserId ?? "system",
    input.reason,
  );
  if (!updated) return ok(undefined);

  // AUDIT: kind=document.archived | actor=<actorUserId> | documentId=<id> | parentBidId=<parentId>
  emitAudit({
    kind: "document.archived",
    actorUserId: actorUserId ?? null,
    entityType: "document",
    entityId: input.id,
    source: "documents",
    metadata: {
      fileName: existing.fileName,
      parentType: existing.parentType,
      parentBidId: existing.parentId,
      bucket: existing.bucket,
      reason: input.reason ?? null,
    },
  });

  return ok(updated);
}

export interface RestoreDocumentHandlerInput {
  id: string;
}

/**
 * Slice 9 / Phase 6 — Restore archived document (M8).
 *
 * Restore reverts the doc to `'active'` status (not `'superseded'`).
 * Per task spec: superseded docs are not restorable from the UI —
 * restore is exposed only for the archived path.
 */
export function restoreDocument(
  input: RestoreDocumentHandlerInput,
  actorUserId?: string | null,
): Promise<Document | undefined> {
  const existing = documentStore.getById(input.id);
  if (!existing) return ok(undefined);

  const updated = documentStore.restore(input.id);
  if (!updated) return ok(undefined);

  // AUDIT: kind=document.restored | actor=<actorUserId> | documentId=<id> | parentBidId=<parentId>
  emitAudit({
    kind: "document.restored",
    actorUserId: actorUserId ?? null,
    entityType: "document",
    entityId: input.id,
    source: "documents",
    metadata: {
      fileName: existing.fileName,
      parentType: existing.parentType,
      parentBidId: existing.parentId,
      bucket: existing.bucket,
    },
  });

  return ok(updated);
}

export interface RecordNDADocumentViewHandlerInput {
  documentId: string;
  /** Convenience — the bid id from which the view originated. */
  parentBidId: string;
}

/**
 * Slice 9 / Phase 6 — Record an NDA-protected document view (PRD §17.4A).
 *
 * Audit-only — does NOT mutate any store. The UI invokes this whenever
 * an NDA-flagged document is "viewed" (metadata dialog opened) so the
 * compliance audit log captures every reveal. Non-NDA document views
 * are NOT audited (intentional — log noise mitigation per PRD §11 Q7).
 */
export function recordNDADocumentView(
  input: RecordNDADocumentViewHandlerInput,
  actorUserId?: string | null,
): Promise<void> {
  const doc = documentStore.getById(input.documentId);
  // AUDIT: kind=document.nda_viewed | actor=<actorUserId> | documentId=<id> | parentBidId=<bidId>
  emitAudit({
    kind: "document.nda_viewed",
    actorUserId: actorUserId ?? null,
    entityType: "document",
    entityId: input.documentId,
    source: "documents",
    metadata: {
      documentId: input.documentId,
      parentBidId: input.parentBidId,
      fileName: doc?.fileName ?? null,
      bucket: doc?.bucket ?? null,
    },
  });
  return ok(undefined);
}
