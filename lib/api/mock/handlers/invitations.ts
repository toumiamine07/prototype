// lib/api/mock/handlers/invitations.ts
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

// ---------- Invitations (Slice 4) ----------------------------------------
//
// The Slice 4 invitation lifecycle handlers. Five new handlers that
// mutate User.state extend the R2 single-write doctrine from Slice 3:
// every state-mutating call goes through a `userStore` helper that
// denormalizes `staff.userAccountState` to the linked staff in the
// same write. Reactivate, suspend, invite, activate, and the cancel
// path's revert all rely on this.
//
// AUDIT marker conventions (Lite mode — comment markers only):
//  - `invitation.created`, `invitation.cancelled`, `invitation.resent`,
//    `invitation.accepted` for the four Invitation-row transitions.
//  - `user.profile_completed` for the S3 Save handler. (Decision
//    documented: we deliberately do NOT emit a separate `user.activated`
//    marker — the profile completion implies the activation, and the
//    state transition is observable via the existing `user.state` field
//    and the dual-store sync into `staff.userAccountState`. If a future
//    slice surfaces a need to query activation events independently of
//    profile completion, add the marker then.)
//  - `user.reactivated` for the suspended → activated path.
//  - `user.suspended` (existing Slice 3 marker) for the standalone
//    suspend C2 path — wired via the R7-fixed `suspendUser` handler.

/**
 * Build a deterministic invitation token: `invite-{userIdOrSlug}-{ms}`.
 * Not cryptographic — Lite mode. Real build will use a signed JWT or
 * hashed random token.
 */
export function makeInvitationToken(userId: string): string {
  return `invite-${userId}-${Date.now()}`;
}

/**
 * Slugify a name fragment for stable user id generation when a fresh
 * User is created at invitation time. Falls back to a short random
 * suffix if the slug is empty.
 */
export function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || Math.random().toString(36).slice(2, 8);
}
export interface CreateInvitationArgs {
  staffContactId: string;
  invitedToEmail: string;
  invitedByUserId: string;
  // Slice 5 / Phase 8 — invite-time permission template selection.
  // Optional for backward-compatibility with any legacy call sites; the
  // InviteStaffDialog always populates this from the active picker.
  // When provided, persisted on BOTH the new User record AND the
  // Invitation row so the resolver returns the correct effective
  // permissions for the user from the moment they're created (preview
  // mode + post-activation render). No separate AUDIT marker —
  // Slice 4's `invitation.created` + `user.created` markers carry the
  // payload per PRD §6.9 folded-marker decision.
  permissionTemplateId?: string;
}

/**
 * Slice 4 — M1 Send handler. Dual-store mutation (Invitation +
 * User + Staff).
 *
 * Behavior:
 *  - If the staff has no linked user, create one (`role: 'linked_user'`,
 *    `state: 'invited'`) and link `staff.linkedUserId`.
 *  - If the staff has a linked user in `'seeded'` state, transition
 *    them to `'invited'` (re-invite-after-cancel path).
 *  - Create an Invitation row with a deterministic token.
 *  - The state transition runs through `userStore.invite`, which is
 *    the R2 single-write site — it denormalizes `staff.userAccountState`
 *    to `'invited'` for the linked staff.
 *
 * Note: race-condition guards (e.g. staff already has an active
 * invitation) live in the UI / Phase 2 wiring; the handler's job in
 * Phase 0 is the happy-path write.
 */
export function createInvitation(
  args: CreateInvitationArgs,
): Promise<{ invitation: Invitation; user: User }> {
  // Slice 7 — read from contactStore + staffProfileStore via projection.
  const staff = getStaffProjection(args.staffContactId);
  if (!staff) return Promise.reject(new Error("staff.not_found"));

  // Resolve / create the User record.
  let user: User | undefined;
  if (staff.linkedUserId) {
    user = userStore.getById(staff.linkedUserId);
  }
  if (!user) {
    // New User. Stable id derived from the staff slug to keep
    // /debug dumps grep-able.
    const slug = slugify(`${staff.firstName}-${staff.lastName}`);
    user = userStore.add({
      id: `user-${slug}`,
      firstName: staff.firstName,
      lastName: staff.lastName,
      email: args.invitedToEmail,
      role: "linked_user",
      state: "invited",
      // Slice 5 / Phase 8 — picked template flows in at user creation
      // time so the resolver returns the chosen template's permissions
      // for this user from the very next render.
      permissionTemplateId: args.permissionTemplateId ?? null,
    });
    // Slice 7 — link the StaffProfile to the new user.
    // `userStore.invite` (below) will then denormalize the
    // userAccountState in the same write site.
    staffProfileStore.__linkUser(args.staffContactId, user.id);
  } else if (user.state === "seeded") {
    // Re-invite path: existing user record persists; just transition.
    // Email may have been overridden — sync it.
    if (user.email !== args.invitedToEmail) {
      userStore.update(user.id, { email: args.invitedToEmail });
    }
    // Slice 5 / Phase 8 — re-invite path also (re)writes the template
    // so the admin's current pick propagates even when the User row
    // persists across cancel/reinvite. Reuses the `setPermissionTemplate`
    // wrapper so the User row updates in one write site.
    if (args.permissionTemplateId !== undefined) {
      userStore.setPermissionTemplate(user.id, args.permissionTemplateId);
    }
  }
  // else: user exists and is in some other state (invited / activated /
  // suspended / archived). Phase 2 wiring handles race-conditions;
  // Phase 0 still proceeds and lets the UI surface the conflict.

  // AUDIT: kind=invitation.created | actor=<invitedByUserId> | userId=<user.id> | staffContactId=<staffContactId>
  // R1 + R2: dual-store mutation. Writes Invitation + transitions
  // User.state via userStore.invite (which denormalizes staff.userAccountState).
  const invitation = invitationStore.add({
    token: makeInvitationToken(user.id),
    userId: user.id,
    staffContactId: args.staffContactId,
    invitedByUserId: args.invitedByUserId,
    invitedToEmail: args.invitedToEmail,
    // Slice 5 / Phase 8 — invitation carries the picked template so
    // /debug dumps + the audit-marker payload (Slice 6) can reconstruct
    // who was invited under which permission set.
    permissionTemplateId: args.permissionTemplateId,
  });

  // R2 single-write site for User.state → invited + staff.userAccountState.
  const invitedUser = userStore.invite(user.id) ?? user;

  return ok({ invitation, user: invitedUser });
}

/**
 * Slice 4 — C1 Cancel handler. Dual-store mutation.
 *
 * Marks the Invitation cancelled, reverts the User to `'seeded'` (the
 * User record persists, allowing re-invite without a duplicate row),
 * and denormalizes `staff.userAccountState` back to `'no_user'`.
 *
 * Defensive note: if the User was previously activated and somehow ended
 * up cancelled (shouldn't happen in normal flow — Cancel is only
 * surfaced while invited), the revert still goes to `'seeded'`. The
 * staff denormalization to `'no_user'` reflects "back to fresh start".
 */
export function cancelInvitation(
  invitationId: string,
): Promise<{ invitation: Invitation; user: User | undefined }> {
  const invitation = invitationStore.getById(invitationId);
  if (!invitation) return Promise.reject(new Error("invitation.not_found"));

  // AUDIT: kind=invitation.cancelled | actor=<currentUserId> | invitationId=<id> | userId=<userId>
  // R1 + R2: dual-store mutation. Updates Invitation + reverts User.state
  // (via userStore.update — explicit transition to 'seeded') + denormalizes
  // staff.userAccountState back to 'no_user'.
  const cancelled = invitationStore.setCancelled(invitationId);

  const user = userStore.update(invitation.userId, { state: "seeded" });
  // R2: staff denormalization to 'no_user' — direct call here because
  // 'no_user' is not a User.state value, so userStore can't host the
  // helper. Single-write contract is honored at this call site.
  // Slice 7: now writes to staffProfileStore.
  const linkedProfile = staffProfileStore.getByLinkedUserId(invitation.userId);
  if (linkedProfile) {
    staffProfileStore.__setUserAccountState(linkedProfile.id, "no_user");
  }

  return ok({ invitation: cancelled ?? invitation, user });
}

/**
 * Slice 4 — Resend handler.
 *
 * Per plan Q3 LOCKED: token + record are REUSED. No state change to
 * the User or Staff records. Only `Invitation.resentAt` is bumped for
 * audit display.
 *
 * Returns the invitation so the UI can `router.push` to its preview URL.
 */
export function resendInvitation(
  invitationId: string,
): Promise<{ invitation: Invitation }> {
  const invitation = invitationStore.getById(invitationId);
  if (!invitation) return Promise.reject(new Error("invitation.not_found"));

  // AUDIT: kind=invitation.resent | actor=<currentUserId> | invitationId=<id> | userId=<invitation.userId>
  // R2: no state change. Documented no-op on the denormalization contract.
  const updated = invitationStore.setResent(invitationId);
  return ok({ invitation: updated ?? invitation });
}

/**
 * Slice 4 — S2 Accept handler.
 *
 * Sets `Invitation.acceptedAt`. Does NOT yet transition `User.state` —
 * the user stays in `'invited'` (conceptually crossing from
 * "pending-acceptance" to "accepted, profile-pending"). Activation
 * happens at S3 Save (`completeUserProfile`).
 *
 * Returns the invitation + user so the caller can switch session +
 * `router.push('/onboard-profile')`.
 */
export function acceptInvitation(
  token: string,
): Promise<{ invitation: Invitation; user: User | undefined }> {
  const invitation = invitationStore.getByToken(token);
  if (!invitation) return Promise.reject(new Error("invitation.not_found"));

  // AUDIT: kind=invitation.accepted | actor=<invitation.userId> | invitationId=<id> | userId=<invitation.userId>
  // R2: no state change yet. Activation marker fires at completeUserProfile.
  const accepted = invitationStore.setAccepted(invitation.id);
  const user = userStore.getById(invitation.userId);
  return ok({ invitation: accepted ?? invitation, user });
}

export interface CompleteUserProfileArgs {
  userId: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  profilePictureUrl?: string;
  notificationPreferences: UserNotificationPreferences;
}

/**
 * Slice 4 — S3 Save handler. Dual-store mutation (User + Staff).
 *
 * Persists profile fields onto the User row, sets `User.acceptedAt`,
 * transitions `User.state` to `'activated'` via `userStore.activate`
 * (which is the R2 single-write site — it denormalizes
 * `staff.userAccountState` to `'active'`), and one-way mirrors the
 * profile fields (name / phone / profile picture) to the linked
 * StaffContact (PRD §5.7).
 *
 * Decision (documented): we emit `user.profile_completed` only —
 * `user.activated` is NOT a separate marker. The profile completion
 * implies the activation, and the state transition is observable via
 * the existing `user.state` field + the dual-store sync into
 * `staff.userAccountState`. If a future slice surfaces a need to
 * query activation events independently, add the marker then.
 */
export function completeUserProfile(
  args: CompleteUserProfileArgs,
): Promise<{ user: User | undefined; staff: StaffContact | undefined }> {
  const existing = userStore.getById(args.userId);
  if (!existing) return Promise.reject(new Error("user.not_found"));

  const now = new Date().toISOString();

  // AUDIT: kind=user.profile_completed | actor=<userId> | userId=<userId> | fields=<keys of patch>
  // R1 + R2: dual-store mutation. Updates User profile + state + mirrors
  // to linked StaffContact + denormalizes staff.userAccountState via
  // userStore.activate.
  const patched: Partial<User> = {
    notificationPreferences: args.notificationPreferences,
    acceptedAt: existing.acceptedAt ?? now,
  };
  if (args.firstName !== undefined) patched.firstName = args.firstName;
  if (args.lastName !== undefined) patched.lastName = args.lastName;
  if (args.phone !== undefined) patched.phone = args.phone;
  if (args.profilePictureUrl !== undefined) {
    patched.profilePictureUrl = args.profilePictureUrl;
  }
  userStore.update(args.userId, patched);

  // State transition + R2 sync.
  const activated = userStore.activate(args.userId);

  // One-way mirror to staff (PRD §5.7).
  // Slice 7: split the mirror across Contact (name/phone) +
  // StaffProfile (profilePictureUrl).
  const linkedProfile = staffProfileStore.getByLinkedUserId(args.userId);
  let staff: StaffContact | undefined;
  if (linkedProfile) {
    // Contact-side fields.
    const contactPatch: Partial<
      Pick<Contact, "firstName" | "lastName" | "phone">
    > = {};
    if (args.firstName !== undefined) contactPatch.firstName = args.firstName;
    if (args.lastName !== undefined) contactPatch.lastName = args.lastName;
    if (args.phone !== undefined) contactPatch.phone = args.phone;
    if (Object.keys(contactPatch).length > 0) {
      contactStore.update(linkedProfile.id, contactPatch);
    }
    // StaffProfile-side fields.
    if (args.profilePictureUrl !== undefined) {
      staffProfileStore.update(linkedProfile.id, {
        profilePictureUrl: args.profilePictureUrl,
      });
    }
    staff = getStaffProjection(linkedProfile.id);
  }

  return ok({ user: activated, staff });
}

/**
 * Slice 4 — Reactivate handler. Dual-store mutation.
 *
 * Transitions `User.state` from `'suspended'` to `'activated'` via
 * `userStore.reactivate` (R2 single-write — denormalizes
 * `staff.userAccountState` to `'active'`).
 *
 * Per AC-19: does NOT auto-restore an archived staff contact. If the
 * linked staff was archived, `staff.status` remains `'archived'` —
 * only the `userAccountState` field flips. Admin must restore the
 * staff separately (Slice 3 M4 doctrine).
 */
export function reactivateUser(userId: string): Promise<User | undefined> {
  // AUDIT: kind=user.reactivated | actor=<currentUserId> | userId=<userId>
  // R2: userStore.reactivate denormalizes staff.userAccountState (Slice 3 doctrine).
  const updated = userStore.reactivate(userId);
  return ok(updated);
}
// ---------- Invitation reads (Slice 4) ----------------------------------

export function listInvitations(): Promise<Invitation[]> {
  return ok(invitationStore.getAll());
}

export function getInvitationByToken(token: string): Promise<Invitation | null> {
  // Slice 12 followup — same `null` coercion as getInvitationByUserId.
  return ok(invitationStore.getByToken(token) ?? null);
}

export function getInvitationByUserId(
  userId: string,
): Promise<Invitation | null> {
  // Slice 12 followup — TanStack v5 rejects `undefined` from queryFn.
  // Coerce the store's missing-row sentinel to `null` so the hook caller
  // (`useInvitationByUserId`) returns `null` cleanly when the seeded
  // Org Admin has no pending invitation (which is the common case).
  return ok(invitationStore.getByUserId(userId) ?? null);
}
