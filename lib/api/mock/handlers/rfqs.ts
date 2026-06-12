// lib/api/mock/handlers/rfqs.ts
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

// ---------- RFQ mutation handlers (Slice 8 / Phase 4) ---------------------
//
// First Slice 8 mutation handler — manual sender match wiring. Follows
// the Slice 6 §1.1 going-forward emission convention: BOTH a
// `// AUDIT: kind=...` comment marker AND a real `emitAudit(...)` call.
//
// Marker baseline pre-Phase-4: 71 unique kinds + 40 emitAudit call sites.
// This handler adds 1 new kind (`rfq.matched`) + 1 new emitAudit call,
// landing at 72 unique kinds + 41 call sites post-Phase-4.
//
// The "Create new contact / company from RFQ" flows in Phase 4 do NOT
// introduce new kinds — they call `addContact` / `addCompany` (Slice 7
// handlers, which already emit `contact.created` / `company.created`)
// and then call this `matchRfqSender` handler to wire the match. The
// `metadata.createdFromRfqId` field on the Slice 7 events disambiguates
// the source per PRD §6.12 marker-baseline-minimal guidance.

export interface MatchRfqSenderHandlerInput {
  rfqId: string;
  contactId?: string | null;
  companyId?: string | null;
  /** Manual matches are admin-verified — default to 'exact'. */
  confidence?: MatchConfidence;
  /** Free-form source tag — defaults to 'manual'. */
  source?: "manual" | "auto" | "create_from_rfq";
}

export function matchRfqSender(
  input: MatchRfqSenderHandlerInput,
  actorUserId?: string | null,
): Promise<RFQ | undefined> {
  const existing = rfqStore.getById(input.rfqId);
  if (!existing) return ok(undefined);

  const confidence: MatchConfidence = input.confidence ?? "exact";
  const source = input.source ?? "manual";

  // Apply contact / company match changes. Either may be undefined
  // (caller is updating only one side). null clears the field.
  let updated: RFQ | undefined = existing;
  if (input.contactId !== undefined) {
    updated =
      rfqStore.setMatchedSenderContact(
        input.rfqId,
        input.contactId ?? undefined,
        confidence,
      ) ?? updated;
  }
  if (input.companyId !== undefined) {
    updated =
      rfqStore.setMatchedSenderCompany(
        input.rfqId,
        input.companyId ?? undefined,
        confidence,
      ) ?? updated;
  }

  // Status transition: lift 'new' / 'needs_review' to 'matched' when at
  // least one side now resolves. Preserve terminal / in-flight states.
  const post = rfqStore.getById(input.rfqId);
  if (post) {
    const hasMatch =
      !!post.matchedSenderContactId || !!post.matchedSenderCompanyId;
    const liftable = post.status === "new" || post.status === "needs_review";
    if (hasMatch && liftable) {
      updated = rfqStore.setStatus(input.rfqId, "matched") ?? updated;
    }
  }

  // AUDIT: kind=rfq.matched | actor=<actorUserId> | rfqId=<rfqId> | source=<source>
  emitAudit({
    kind: "rfq.matched",
    actorUserId: actorUserId ?? null,
    entityType: "rfq",
    entityId: input.rfqId,
    source: "rfqs",
    metadata: {
      contactId: input.contactId ?? null,
      companyId: input.companyId ?? null,
      confidence,
      source,
    },
  });

  return ok(updated);
}

// ---------- RFQ decision mutation handlers (Slice 8 / Phase 5) -----------
//
// Phase 5 wires the PM-review-gate decision workflow on RFQs:
//   - rejectRfq                      → AUDIT kind=rfq.rejected
//   - acceptRfqIntoOpportunity       → AUDIT kind=rfq.accepted
//                                    + AUDIT kind=rfq.added_to_opportunity
//   - addOpportunity                 → AUDIT kind=opportunity.created
//   - createBidFromRfq               → AUDIT kind=bid.created_direct
//   - addRfqNote                     → AUDIT kind=rfq.note_added
//
// Marker baseline pre-Phase-5: 72 unique kinds + 42 emitAudit call sites.
// Phase 5 introduces 6 new unique kinds + 6 new emitAudit call sites.
// Marker baseline post-Phase-5: 78 unique kinds + 48 emitAudit call sites.
//
// All five handlers honor the Slice 6 §1.1 going-forward emission
// convention: a `// AUDIT: kind=...` comment marker PLUS a real
// `emitAudit(...)` call paired right after each store write.

export interface RejectRfqHandlerInput {
  rfqId: string;
  reason: string;
  draftedEmailSubject?: string;
  draftedEmailBody?: string;
}

export function rejectRfq(
  input: RejectRfqHandlerInput,
  actorUserId?: string | null,
): Promise<RFQ | undefined> {
  const existing = rfqStore.getById(input.rfqId);
  if (!existing) return ok(undefined);

  const now = new Date().toISOString();
  const decision: RFQDecision = {
    kind: "rejected",
    decidedByUserId: actorUserId ?? "system",
    decidedAt: now,
    reason: input.reason,
  };
  rfqStore.setDecision(input.rfqId, decision);
  const updated = rfqStore.setStatus(input.rfqId, "rejected");

  // AUDIT: kind=rfq.rejected | actor=<actorUserId> | rfqId=<rfqId> | hasDraftedEmail=<bool>
  emitAudit({
    kind: "rfq.rejected",
    actorUserId: actorUserId ?? null,
    entityType: "rfq",
    entityId: input.rfqId,
    source: "rfqs",
    metadata: {
      reason: input.reason,
      hasDraftedEmail: !!input.draftedEmailBody,
    },
  });

  return ok(updated);
}

export interface AcceptRfqIntoOpportunityHandlerInput {
  rfqId: string;
  opportunityId: string;
  isNewOpportunity: boolean;
}

export function acceptRfqIntoOpportunity(
  input: AcceptRfqIntoOpportunityHandlerInput,
  actorUserId?: string | null,
): Promise<RFQ | undefined> {
  const existing = rfqStore.getById(input.rfqId);
  if (!existing) return ok(undefined);
  const opp = opportunityStore.getById(input.opportunityId);
  if (!opp) return ok(undefined);

  const now = new Date().toISOString();
  const decision: RFQDecision = {
    kind: "accepted",
    decidedByUserId: actorUserId ?? "system",
    decidedAt: now,
    opportunityId: input.opportunityId,
  };
  rfqStore.setDecision(input.rfqId, decision);
  rfqStore.setOpportunityId(input.rfqId, input.opportunityId);
  const updated = rfqStore.setStatus(input.rfqId, "in_opportunity");
  opportunityStore.addRfqIds(input.opportunityId, [input.rfqId]);

  // AUDIT: kind=rfq.accepted | actor=<actorUserId> | rfqId=<rfqId> | opportunityId=<opportunityId>
  emitAudit({
    kind: "rfq.accepted",
    actorUserId: actorUserId ?? null,
    entityType: "rfq",
    entityId: input.rfqId,
    source: "rfqs",
    metadata: {
      opportunityId: input.opportunityId,
      isNewOpportunity: input.isNewOpportunity,
    },
  });
  // AUDIT: kind=rfq.added_to_opportunity | actor=<actorUserId> | rfqId=<rfqId> | opportunityId=<opportunityId>
  emitAudit({
    kind: "rfq.added_to_opportunity",
    actorUserId: actorUserId ?? null,
    entityType: "rfq",
    entityId: input.rfqId,
    source: "rfqs",
    metadata: {
      opportunityId: input.opportunityId,
      isNewOpportunity: input.isNewOpportunity,
    },
  });

  return ok(updated);
}

export interface AddOpportunityHandlerInput {
  organizationId?: string;
  name: string;
  senderCompanyId?: string;
  senderContactIds?: string[];
  rfqIds?: string[];
  projectDescription?: string;
  scopeNotes?: string;
  deadline?: string;
  createdByUserId: string;
}

export function addOpportunity(
  input: AddOpportunityHandlerInput,
  actorUserId?: string | null,
): Promise<Opportunity> {
  // Phase 5 keeps rank computation simple: opportunity is created with a
  // base auto-rank of 50. The Phase 7 inline-rank-edit + auto-recompute
  // triggers (RFQ add/remove, deadline edit) will lift this to the full
  // `computeRank` formula. For Phase 5, the seed-time matcher already
  // pre-computed ranks for the 3 demo opportunities; new ones admin
  // creates via M4 land at the base.
  const opp = opportunityStore.add({
    organizationId: input.organizationId,
    name: input.name,
    senderCompanyId: input.senderCompanyId,
    senderContactIds: input.senderContactIds,
    rfqIds: input.rfqIds,
    projectDescription: input.projectDescription,
    scopeNotes: input.scopeNotes,
    deadline: input.deadline,
    status: "new",
    rank: 50,
    rankSource: "auto",
    createdByUserId: input.createdByUserId,
  });

  // AUDIT: kind=opportunity.created | actor=<actorUserId> | opportunityId=<opp.id>
  emitAudit({
    kind: "opportunity.created",
    actorUserId: actorUserId ?? null,
    entityType: "opportunity",
    entityId: opp.id,
    source: "rfqs",
    metadata: {
      name: opp.name,
      rfqCount: opp.rfqIds.length,
      autoRank: opp.rank,
    },
  });

  return ok(opp);
}
