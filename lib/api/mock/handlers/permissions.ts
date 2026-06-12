// lib/api/mock/handlers/permissions.ts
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

// ---------- Permission templates (Slice 5) -------------------------------
//
// Phase 0 lands the data-layer handlers + 10 new AUDIT markers. The UI
// surfaces (S1 list, S2 editor, S3 per-user matrix, M1-M5 dialogs) ship
// in Phases 2-7. Markers comply with PRD §6.9 (one marker per Save with
// `changedPermissionIds` array; lock changes emit separate markers per
// row; default-for-role conflict-clear emits two markers in one
// handler).

/**
 * Discriminated error message for the last-active-template guard. The
 * UI can `error.message === LAST_ACTIVE_PERMISSION_TEMPLATE_ERROR` to
 * render parity copy. Belt-and-braces with the UI-side disabled kebab
 * item. Mirrors `LAST_ACTIVE_TYPE_ERROR` / `LAST_ACTIVE_STAFF_ROLE_ERROR`.
 */
export const LAST_ACTIVE_PERMISSION_TEMPLATE_ERROR =
  "permission_template.last_active";

/**
 * Duplicate-name error for permission templates. Case-insensitive
 * against active + archived per PRD §5.2 / AC-14.
 */
export const DUPLICATE_PERMISSION_TEMPLATE_ERROR =
  "permission_template.duplicate";

export function listPermissionTemplates(options?: {
  includeArchived?: boolean;
}): Promise<PermissionTemplate[]> {
  return ok(permissionTemplateStore.getAll(options));
}

export function getPermissionTemplate(
  id: string,
): Promise<PermissionTemplate | undefined> {
  return ok(permissionTemplateStore.getById(id));
}

export interface CreatePermissionTemplateArgs {
  name: string;
  /** Optional source template id to deep-clone permissions from. */
  copyFromTemplateId?: string;
}

/**
 * Slice 5 — M1 Add template handler. Validates name + creates the
 * template with either a deep-copied permissions map or a fresh
 * all-denied map.
 */
export function createPermissionTemplate(
  args: CreatePermissionTemplateArgs,
): Promise<{ template: PermissionTemplate }> {
  const trimmed = args.name.trim();
  if (!trimmed) {
    return Promise.reject(new Error(DUPLICATE_PERMISSION_TEMPLATE_ERROR));
  }
  const existing = permissionTemplateStore.getByName(trimmed);
  if (existing) {
    return Promise.reject(new Error(DUPLICATE_PERMISSION_TEMPLATE_ERROR));
  }
  // AUDIT: kind=permission_template.created | actor=<currentUserId> | organizationId=<orgId> | templateId=<template.id> | name=<name> | copiedFromTemplateId=<id?>
  const template = permissionTemplateStore.add({
    name: trimmed,
    copyFromTemplateId: args.copyFromTemplateId,
  });
  return ok({ template });
}

/**
 * Slice 5 — M2 / S2-inline Rename handler. Case-insensitive uniqueness
 * check against active + archived; renaming to the same name is a no-op
 * (mirrors `renameStaffRole`).
 */
export function renamePermissionTemplate(
  id: string,
  name: string,
): Promise<PermissionTemplate | undefined> {
  const trimmed = name.trim();
  const current = permissionTemplateStore.getById(id);
  if (!current) return ok(undefined);
  const conflict = permissionTemplateStore.getByName(trimmed);
  if (conflict && conflict.id !== id) {
    return Promise.reject(new Error(DUPLICATE_PERMISSION_TEMPLATE_ERROR));
  }
  // AUDIT: kind=permission_template.renamed | actor=<currentUserId> | templateId=<id> | fromName=<current.name> | toName=<name>
  const updated = permissionTemplateStore.update(id, { name: trimmed });
  return ok(updated);
}

export function archivePermissionTemplate(
  id: string,
): Promise<PermissionTemplate | undefined> {
  const target = permissionTemplateStore.getById(id);
  if (target && target.status === "active") {
    if (permissionTemplateStore.countActive() <= 1) {
      return Promise.reject(
        new Error(LAST_ACTIVE_PERMISSION_TEMPLATE_ERROR),
      );
    }
  }
  // AUDIT: kind=permission_template.archived | actor=<currentUserId> | templateId=<id>
  const updated = permissionTemplateStore.setStatus(id, "archived");
  return ok(updated);
}

export function restorePermissionTemplate(
  id: string,
): Promise<PermissionTemplate | undefined> {
  // AUDIT: kind=permission_template.restored | actor=<currentUserId> | templateId=<id>
  // Per PRD §11 Q2: does NOT auto-restore `defaultForRoleId` link. The
  // field is preserved on the record for restore continuity, but no
  // special re-linking happens here.
  const updated = permissionTemplateStore.setStatus(id, "active");
  return ok(updated);
}

export interface UpdatePermissionTemplateArgs {
  id: string;
  /**
   * Partial map of CHANGED permissions only. Each entry may set state,
   * locked, or both. Handler diffs against current and collects the
   * changed permission ids for the marker payload.
   */
  permissions?: Partial<Record<PermissionId, Partial<PermissionState>>>;
}

/**
 * Slice 5 — S2 Save batch handler for permission STATE and/or LOCK
 * changes (NOT name, NOT defaultForRoleId — those have their own
 * handlers above + below to keep the marker stream clean per PRD §6.9
 * + §11 Q11).
 *
 * Phase 0 originally handled state-only here, routing lock flips
 * through `setPermissionTemplateLock`. Phase 4 unifies the S2 Save
 * pipeline: a single `useUpdateTemplate.mutateAsync` carries the full
 * row-level diff (state + lock), and this handler emits the right
 * marker mix per Save:
 *   - ONE `permission_template.updated` marker if any STATE changed
 *     (with the `changedPermissionIds` array).
 *   - ONE `permission_template.lock_changed` marker per row whose
 *     LOCK flipped (multiple markers if multiple rows changed locks).
 *   - Both markers fire from the SAME Save when applicable.
 *
 * The standalone `setPermissionTemplateLock` handler below stays in
 * place for surfaces that flip a single lock independently (e.g. dev
 * console verification path used in Phase 3 walkthrough).
 */
export function updatePermissionTemplate(
  args: UpdatePermissionTemplateArgs,
): Promise<PermissionTemplate | undefined> {
  const current = permissionTemplateStore.getById(args.id);
  if (!current) return ok(undefined);

  const changedPermissionIds: PermissionId[] = [];
  const changedLockIds: PermissionId[] = [];

  if (args.permissions) {
    for (const [permId, patch] of Object.entries(args.permissions) as Array<
      [PermissionId, Partial<PermissionState> | undefined]
    >) {
      if (!patch) continue;
      const row = current.permissions[permId] ?? {
        state: "denied" as const,
        locked: false,
      };

      // State diff.
      const nextState =
        patch.state !== undefined && patch.state !== row.state
          ? patch.state
          : undefined;
      if (nextState !== undefined) {
        permissionTemplateStore.setPermissionState(
          args.id,
          permId,
          nextState,
        );
        changedPermissionIds.push(permId);
      }

      // Lock diff.
      const nextLocked =
        patch.locked !== undefined && patch.locked !== row.locked
          ? patch.locked
          : undefined;
      if (nextLocked !== undefined) {
        permissionTemplateStore.setPermissionLock(
          args.id,
          permId,
          nextLocked,
        );
        changedLockIds.push(permId);
      }
    }
  }

  if (changedPermissionIds.length > 0) {
    // AUDIT: kind=permission_template.updated | actor=<currentUserId> | templateId=<id> | changedPermissionIds=<ids>
    void changedPermissionIds; // grep anchor
  }

  if (changedLockIds.length > 0) {
    // AUDIT: kind=permission_template.lock_changed | actor=<currentUserId> | templateId=<id> | changedLockPermissionIds=<ids>
    void changedLockIds; // grep anchor (batch emission from S2 Save)
  }

  return ok(permissionTemplateStore.getById(args.id));
}

export interface SetPermissionTemplateLockArgs {
  id: string;
  permissionId: PermissionId;
  locked: boolean;
}

/**
 * Slice 5 — Lock toggle handler. Separate from `updatePermissionTemplate`
 * so each lock change produces a distinct `lock_changed` AUDIT marker
 * (PRD §5.9 + §6.9). Callers fan out per row when batching from S2 Save.
 */
export function setPermissionTemplateLock(
  args: SetPermissionTemplateLockArgs,
): Promise<PermissionTemplate | undefined> {
  const current = permissionTemplateStore.getById(args.id);
  if (!current) return ok(undefined);
  const row = current.permissions[args.permissionId];
  const fromLocked = row?.locked ?? false;
  if (fromLocked === args.locked) {
    // No-op — same value. Don't emit a marker for a no-op flip.
    return ok(current);
  }
  // AUDIT: kind=permission_template.lock_changed | actor=<currentUserId> | templateId=<id> | permissionId=<permissionId> | fromLocked=<bool> | toLocked=<bool>
  const updated = permissionTemplateStore.setPermissionLock(
    args.id,
    args.permissionId,
    args.locked,
  );
  return ok(updated);
}

export interface SetTemplateDefaultForRoleArgs {
  templateId: string;
  /** `null` = clear the role default from this template. */
  roleId: string | null;
}

/**
 * Slice 5 — M4 / S2-header Set-as-default-for-role handler.
 *
 * Per PRD §5.5 + AC-32: one template per role at most. If another
 * template currently has `defaultForRoleId === roleId`, silently clear
 * it AND emit TWO `permission_template.set_as_default` markers from the
 * same handler call (one for the new link, one for the cleared link
 * with `roleId=null`).
 */
export function setTemplateDefaultForRole(
  args: SetTemplateDefaultForRoleArgs,
): Promise<PermissionTemplate | undefined> {
  const target = permissionTemplateStore.getById(args.templateId);
  if (!target) return ok(undefined);

  // Conflict-clear path: if assigning a non-null role to one template
  // while another template currently holds the same role default, clear
  // the prior link silently.
  if (args.roleId) {
    const prior = permissionTemplateStore.getByDefaultRoleId(args.roleId);
    if (prior && prior.id !== args.templateId) {
      // AUDIT: kind=permission_template.set_as_default | actor=<currentUserId> | templateId=<prior.id> | roleId=null
      permissionTemplateStore.setDefaultRole(prior.id, null);
    }
  }

  // AUDIT: kind=permission_template.set_as_default | actor=<currentUserId> | templateId=<templateId> | roleId=<roleId>
  const updated = permissionTemplateStore.setDefaultRole(
    args.templateId,
    args.roleId,
  );
  return ok(updated);
}

// ---------- User permission overrides (Slice 5) --------------------------

export function listUserPermissionOverrides(
  userId: string,
): Promise<UserPermissionOverride[]> {
  return ok(userPermissionOverrideStore.listByUserId(userId));
}

export interface SetUserPermissionOverrideArgs {
  userId: string;
  permissionId: PermissionId;
  state: "allowed" | "denied";
  setByUserId: string;
}

/**
 * Slice 5 — S3 Edit Save handler (per-row upsert). Each row delta in
 * the per-user matrix that became "Set direct allow" or "Set direct
 * deny" fires one of these. "Clear override" fires
 * `clearUserPermissionOverride`.
 */
export function setUserPermissionOverride(
  args: SetUserPermissionOverrideArgs,
): Promise<UserPermissionOverride> {
  // AUDIT: kind=user_permission.direct_override_set | actor=<setByUserId> | targetUserId=<userId> | permissionId=<permissionId> | state=<state>
  const record = userPermissionOverrideStore.set(args);
  return ok(record);
}

export interface ClearUserPermissionOverrideArgs {
  userId: string;
  permissionId: PermissionId;
}

export function clearUserPermissionOverride(
  args: ClearUserPermissionOverrideArgs,
): Promise<{ cleared: boolean }> {
  // AUDIT: kind=user_permission.direct_override_cleared | actor=<currentUserId> | targetUserId=<userId> | permissionId=<permissionId>
  const cleared = userPermissionOverrideStore.clear(
    args.userId,
    args.permissionId,
  );
  return ok({ cleared });
}

// ---------- User × template binding (Slice 5) ----------------------------

export interface SetUserPermissionTemplateArgs {
  userId: string;
  templateId: string | null;
}

/**
 * Slice 5 — M5 Change template handler.
 *
 * Per PRD §5.7: direct overrides are PRESERVED on template switch (the
 * resolver re-runs against the new template + the same overrides on
 * next render). This handler ONLY updates `User.permissionTemplateId`.
 *
 * Per PRD §6.9 folded-marker decision: this marker fires ONLY for
 * post-invite changes. Invite-time template binding is captured by the
 * existing Slice 4 `user.created` + `invitation.created` markers (which
 * will start carrying `permissionTemplateId` payload in Phase 8).
 */
export function setUserPermissionTemplate(
  args: SetUserPermissionTemplateArgs,
): Promise<User | undefined> {
  // AUDIT: kind=user.template_changed | actor=<currentUserId> | userId=<userId> | fromTemplateId=<prev?> | toTemplateId=<next>
  const updated = userStore.setPermissionTemplate(args.userId, args.templateId);
  return ok(updated);
}

/**
 * Slice 5 — Effective permissions for a user. Reads the user's
 * template + overrides and runs the pure resolver.
 *
 * Returns an array of `[PermissionId, EffectivePermission]` tuples for
 * JSON-serializability across the mock boundary (Maps don't serialize
 * to plain JSON). The hook layer wraps into a Map.
 *
 * Returns undefined if the user is not found. If the user has no
 * template assigned, every permission resolves to default-deny per the
 * resolver contract.
 */
export function getEffectivePermissionsForUser(
  userId: string,
): Promise<Array<[PermissionId, EffectivePermission]> | undefined> {
  const user = userStore.getById(userId);
  if (!user) return ok(undefined);
  const template = user.permissionTemplateId
    ? permissionTemplateStore.getById(user.permissionTemplateId)
    : undefined;
  const overrides = userPermissionOverrideStore.listByUserId(userId);
  const map = getEffectivePermissions({ user, template, overrides });
  return ok(Array.from(map.entries()));
}
