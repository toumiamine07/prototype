// lib/api/types.ts
//
// Shared TypeScript types for the prototype's mock API surface.
// Slice 1 / Phase 1 — types-first per DEV-SOP-001 Lite mode.
//
// Shapes mirror per-slice PRD §6 (Slice-1-org-onboarding.md). These are mock
// fixture shapes, not API contracts — Lite mode is a throwaway visual layer.
// When/if a real backend is built, these are the starting point for the
// canonical schema, not the final word.

// ---------- Users ---------------------------------------------------------

/**
 * Seeded-user lifecycle. Slice 1 exercises only `seeded → activated`.
 * Other transitions are designed for here but driven by Slices 4+.
 */
export type UserState =
  | "seeded"
  | "invited"
  | "activated"
  | "suspended"
  | "archived";

/**
 * Business-label roles. Original three from Slice 1 (per PRD §4.1):
 * Client Org Admin, Internal Myte Admin, Internal Test User.
 *
 * Slice 4 adds `'linked_user'` — the neutral, non-admin label assigned
 * to new users created at invitation time (per Slice 4 PRD assumption #5
 * + plan Q7 / Q12). Display label "Linked user". The `canManageStaff`
 * predicate does NOT grant access to `linked_user`; Slice 5's permission
 * templates will refine.
 */
export type UserRole =
  | "org_admin"
  | "internal_myte_admin"
  | "internal_test"
  | "linked_user";

/**
 * User notification preference toggles (Slice 4 — PRD §7.2 / §5.7).
 *
 * Captured on the profile-onboarding form (S3 Save). Defaults mirror
 * the Slice 1 registry defaults Phase-4f review locked: Email ON,
 * In-app ON, SMS OFF.
 */
export interface UserNotificationPreferences {
  email: boolean;
  inApp: boolean;
  sms: boolean;
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  profilePictureUrl?: string;
  organizationId?: string;
  officeId?: string;
  role: UserRole;
  state: UserState;
  /** True for the seeded Myte admin and the internal test user. */
  isInternalMyte: boolean;
  /**
   * Set when profile onboarding completes (Slice 4 S3 Save). Distinct
   * from `Invitation.acceptedAt`: the invitation may be marked accepted
   * at S2 click without the user having completed S3 yet — see
   * `routeForUser` for the routing branches.
   */
  acceptedAt?: string;
  /** Slice 4 — captured on S3 Save. Defaults: email/inApp ON, sms OFF. */
  notificationPreferences?: UserNotificationPreferences;
  /**
   * Slice 5 — source of truth for capability resolution. Points to a
   * `PermissionTemplate.id`. The `role` field is retained as a Lite-mode
   * shortcut for seeded users + routing decisions; consumers must NOT
   * branch on `role` for capability checks — call `useEffectivePermissions()`
   * instead (Phase 1 migrates every consumer). `null` / undefined falls
   * through the resolver to `default-deny` for every catalog permission.
   */
  permissionTemplateId?: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---------- Organization --------------------------------------------------

export type DefaultUnits = "imperial" | "metric";

export interface Organization {
  id: string;
  name?: string;
  legalName?: string;
  /** Mock: data URL or object URL. Real build = S3 reference. */
  logoUrl?: string;
  mainAddress?: string;
  mainPhone?: string;
  mainEmail?: string;
  website?: string;
  defaultTimezone?: string;
  defaultCountry?: string;
  defaultState?: string;
  /** Defaults to "imperial" per PRD §4.3. */
  defaultUnits?: DefaultUnits;
  defaultCurrency?: string;
  /** True once the wizard's S7 Finish runs. */
  onboardingComplete: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------- Office (Slice 2 — first-class) -------------------------------

/**
 * Slice 1 shipped Office as a stub with a string-union `type` field.
 * Slice 2 refactors `type` into a relation:
 *   - `typeId` references an OfficeType.id in the type registry store.
 *   - `typeName` is denormalized for cheap display + the
 *     "rename reflects everywhere" doctrine (PRD v0.1 §1 + §5.1):
 *     when an OfficeType is renamed, every linked office's `typeName`
 *     is updated by the `renameOfficeType` handler.
 *
 * The legacy string-union `OfficeType` type is GONE — `OfficeType`
 * is now an entity interface (see below).
 *
 * `typeName` should only ever be written from inside `officeStore` —
 * patches to `update()` set it derived from `typeId`, never directly.
 * `renameOfficeType` (in handlers) updates it across all linked
 * offices when the registry name changes. (R2 mitigation.)
 */
export type OfficeStatus = "active" | "archived";

export interface Office {
  id: string;
  organizationId: string;
  name: string;
  address: string;
  /** References OfficeType.id in the office-type registry. */
  typeId: string;
  /** Denormalized OfficeType.name; kept in sync by the rename handler. */
  typeName: string;
  phone?: string;
  email?: string;
  status: OfficeStatus;
  createdAt: string;
  updatedAt: string;
}

/**
 * OfficeType — the configurable office-type registry.
 *
 * Seeded with 6 records at boot (Main Office, Branch Office, Satellite
 * Office, Site Office, Off-site Yard, Remote) — see
 * `lib/api/mock/fixtures/officeTypeFixtures.ts`. Per PRD §10 Q8/Q9:
 * `isSeeded` is provenance only, NOT a write-protection — orgs may
 * rename or archive seeded types freely.
 */
export interface OfficeType {
  id: string;
  name: string;
  status: "active" | "archived";
  isSeeded: boolean;
  createdAt: string;
}

/**
 * OfficeNote — append-only memory log per office.
 *
 * Stored in its own collection (`officeNoteStore`), not inline on
 * Office, to match Slice 1's "one store per domain" pattern. Past
 * entries are immutable (no edit, no delete) per PRD §1 doctrine.
 */
export interface OfficeNote {
  id: string;
  officeId: string;
  authorUserId: string;
  createdAt: string;
  body: string;
}

// ---------- Staff (Slice 3) ----------------------------------------------

/**
 * Staff status — 3-state per per-slice PRD §6.2.
 *
 * Distinct from `OfficeStatus` (2-state). `inactive` is a soft state set
 * manually by an Org Admin via the detail-page edit dropdown — staff stay
 * visible in the active directory with an Inactive badge but are not
 * selectable in future bid-team / project-assignment dropdowns
 * (post-Slice 12 concern). `archived` is the formal removal — hidden from
 * S1's default view, visible via the "Show archived" toggle, set via the
 * archive action (M2 / M3), restorable via M4.
 */
export type StaffStatus = "active" | "inactive" | "archived";

/**
 * User-account-state snapshot carried on `StaffContact` for display.
 *
 * `'no_user'` is a staff-only sentinel — no corresponding `User` row.
 * The other four values mirror `UserState` minus `'seeded'`
 * (seeded users only exist for the three Slice 1 bootstrap accounts;
 * staff records created via M1 start at `'no_user'` and graduate via
 * Slice 4 invitations).
 */
export type UserAccountState =
  | "no_user"
  | "invited"
  | "active"
  | "suspended"
  | "archived";

/**
 * StaffContact — the org's CRM directory entry for a person.
 *
 * SLICE 7+ — PROJECTION SHAPE (not a stored entity).
 * Slice 3 stored StaffContact as a single record in `staffStore`. Slice 7
 * retires `staffStore` and re-models a staff record as a `Contact` carrying
 * the seeded "Staff" contact type (`contact-type-staff`) plus a 1:1
 * `StaffProfile` extension. The Slice 3 `useStaff*` hooks now PROJECT this
 * shape by joining the two records — the external API of those hooks is
 * preserved verbatim so every Slice 3 / 4 / 5 consumer keeps working.
 *
 * KEY INVARIANT (R6): `StaffProfile.id === Contact.id` for the staff
 * Contact. The `/staff/[id]` and `/crm/contacts/[id]` routes resolve the
 * same record from different projections.
 *
 * DENORMALIZATION CONTRACTS (read carefully — R2/R3 mitigations):
 *
 *  - `roleName` is denormalized from the linked `StaffRole.name` for
 *    cheap display + cheap rename propagation. Slice 7+: the value lives
 *    on `StaffProfile.roleName`; the projection layer surfaces it under
 *    the same `StaffContact.roleName` key. Single write site for the
 *    propagation: `staffProfileStore.__renameRoleAcrossProfiles` (called
 *    only from the `renameStaffRole` handler) replaces the Slice 3
 *    `staffStore.__renameRoleAcrossStaff`.
 *
 *  - `userAccountState` is denormalized from `User.state` for the same
 *    cheap-render reason. Slice 7+: the value lives on
 *    `StaffProfile.userAccountState`; single write site for the sync is
 *    `staffProfileStore.__setUserAccountState`, which `userStore`'s state
 *    mutators call (replaces the Slice 3 `staffStore.__setUserAccountState`).
 */
export interface StaffContact {
  id: string;
  organizationId: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  /** References `Office.id`. Optional in storage; M1 makes it required in UI. */
  officeId?: string;
  /** References `StaffRole.id`. Required at create. */
  roleId: string;
  /** Denormalized `StaffRole.name`. See contract above. */
  roleName: string;
  status: StaffStatus;
  /** Mock: data URL. Real build: S3 reference. */
  profilePictureUrl?: string;
  /** References `User.id`. Null when the staff has no linked user account. */
  linkedUserId?: string;
  /** Denormalized snapshot of `User.state`. See contract above. */
  userAccountState: UserAccountState;
  /** Set when status flips to `archived` (M2 / M3). */
  archivedAt?: string;
  archivedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * StaffRole — the configurable staff role / job title registry.
 *
 * Second instance of the configurable registry pattern from PRD v0.1
 * §3.1 (after Slice 2's `OfficeType`). Seeded with 13 active records
 * at boot per PRD §6.3, plus 1 archived demo ("Foreman") for the
 * Show-archived toggle on `/settings/staff-roles`.
 *
 * Doctrine reminders (mirrors `OfficeType`):
 *  - Archive-only; no hard delete.
 *  - Rename-reflects-everywhere: a rename propagates `name` into every
 *    linked staff's `roleName` via the single-write-site handler
 *    `renameStaffRole`.
 *  - `isSeeded` is provenance only — orgs may rename / archive seeded
 *    roles freely. Not a write-protection bit.
 */
export interface StaffRole {
  id: string;
  name: string;
  status: "active" | "archived";
  isSeeded: boolean;
  createdAt: string;
}

/**
 * StaffNote — append-only memory log per staff contact.
 *
 * Same shape as `OfficeNote`. Past entries are immutable (no edit, no
 * delete) per PRD v0.1 §1 doctrine.
 */
export interface StaffNote {
  id: string;
  staffContactId: string;
  authorUserId: string;
  createdAt: string;
  body: string;
}

// ---------- CRM — Contact / Company / Relationship (Slice 7) -------------
//
// Slice 7 stands up the CRM foundation. Every record below ships in
// Phase 0 stores; the Slice 3 staff CRM is rewired internally to
// project from `contactStore` + `staffProfileStore` (the `StaffContact`
// interface above becomes the projection shape).
//
// KEY INVARIANTS (mirror the per-slice PRD §6 contracts):
//
//   1. `StaffProfile.id === Contact.id` (1:1 id-sharing). Enforced at
//      `staffProfileStore.add` and documented inline.
//   2. `ContactCompanyRelationship` is HISTORICAL. At most one row per
//      `contactId` has `endedAt === null` (= current). Enforced by the
//      atomic `move()` helper on the store.
//   3. `StaffProfile.userAccountState` mirrors the linked `User.state`
//      (Slice 3 R2 contract preserved post-migration; single write site
//      moves from `staffStore.__setUserAccountState` to
//      `staffProfileStore.__setUserAccountState`).
//   4. Notes (Contact / Company / CompanyOffice) are append-only per
//      PRD v0.1 §1 doctrine — third / fourth / fifth instance of the
//      "memory log" pattern. Polymorphic store keyed by
//      `(entityType, entityId)` per plan §2.3 recommendation.

/** Polymorphic note entity-type discriminator for `crmNoteStore`.
 *
 * Slice 8 widens this union from the Slice 7 triple
 * (`contact | company | company_office`) to also accept
 * `rfq | opportunity`. The polymorphic store gains two new entity types
 * with no per-method changes — the same `(entityType, entityId)` key
 * space serves the RFQ + Opportunity notes logs (the 6th + 7th
 * instance of the append-only memory-log pattern). Reuses
 * `<EntityNotesLog>` from Slice 7. */
export type CrmNoteEntityType =
  | "contact"
  | "company"
  | "company_office"
  | "rfq"
  | "opportunity"
  // Slice 9 — bid notes are the 8th instance of the polymorphic
  // append-only memory-log pattern. Shares `crmNoteStore` with the
  // 7 prior entity types; no parallel `bidNoteStore` per PRD §6.3.
  | "bid";

/** Contact lifecycle status.
 *
 * Slice 7 PRD §6.1 specifies a 2-state model (`active | archived`) for
 * non-staff Contacts. The Slice 3 `StaffStatus` is 3-state
 * (`active | inactive | archived`) and the Slice 3 "Mark inactive"
 * handler still runs post-migration (regression preserved).
 *
 * Implementation choice: `ContactStatus` is the 3-state union so the
 * same `Contact` row can carry the Slice 3 `inactive` value for staff
 * records. Non-staff CRM UI surfaces in later Slice 7 phases ignore
 * `inactive` (treat it as `active`); the directory filters reduce to
 * the 2-state semantic from the PRD. This keeps the projection layer
 * lossless and avoids a second status field. */
export type ContactStatus = "active" | "inactive" | "archived";

/**
 * Contact — base CRM entity. Multi-typed via `contactTypeIds` (min 1
 * enforced at handler layer). Staff contacts carry the seeded
 * `contact-type-staff` id and are paired with a `StaffProfile` row.
 * Non-staff contacts (clients, ironworkers, subcontractors, etc.) carry
 * one or more non-staff `contactTypeIds` and have no StaffProfile.
 */
export interface Contact {
  id: string;
  organizationId: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  /** Min length 1 enforced at handler layer. */
  contactTypeIds: string[];
  status: ContactStatus;
  archivedAt?: string;
  archivedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * ContactType — configurable picklist registry. Mirrors the Slice 2
 * `OfficeType` / Slice 3 `StaffRole` shape. 12 seeds at boot per
 * PRD §7.1. `isSeeded` is provenance, not write-protection.
 */
export interface ContactType {
  id: string;
  organizationId: string;
  name: string;
  status: "active" | "archived";
  isSeeded: boolean;
  archivedAt?: string;
  archivedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Company — CRM company entity. Multi-typed via `companyTypeIds`. Name
 * uniqueness is case-insensitive across active + archived (handler-side).
 */
export interface Company {
  id: string;
  organizationId: string;
  name: string;
  companyTypeIds: string[];
  mainAddress?: string;
  mainPhone?: string;
  mainEmail?: string;
  website?: string;
  status: "active" | "archived";
  archivedAt?: string;
  archivedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

/** Same shape as ContactType. 10 seeds at boot per PRD §7.2. */
export interface CompanyType {
  id: string;
  organizationId: string;
  name: string;
  status: "active" | "archived";
  isSeeded: boolean;
  archivedAt?: string;
  archivedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * CompanyOffice — child office of a Company (e.g., "Apex HQ"). Distinct
 * from the org's own `Office` entity (Slice 2). Carries a notes log
 * (third instance, via the polymorphic `crmNoteStore`).
 */
export interface CompanyOffice {
  id: string;
  companyId: string;
  name: string;
  address?: string;
  status: "active" | "archived";
  archivedAt?: string;
  archivedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * CompanyDomain — email domain belonging to a Company. Slice 8 owns the
 * matching logic; Slice 7 stores only. `domain` is lowercased, no `@`.
 */
export interface CompanyDomain {
  id: string;
  companyId: string;
  domain: string;
  createdAt: string;
}

/**
 * ContactCompanyRelationship — historical contact ↔ company ↔ office
 * link. `endedAt === undefined/null` = current. INVARIANT: at most one
 * current relationship per `contactId` at any time.
 *
 * "Move to new company" is a single atomic handler call that ends the
 * prior current AND optionally inserts a new one. Fires exactly one
 * `contact.relationship_changed` AUDIT marker per move.
 */
export interface ContactCompanyRelationship {
  id: string;
  contactId: string;
  companyId: string;
  companyOfficeId?: string;
  roleAtCompany?: string;
  /** ISO; defaults to creation moment, editable via M2's effectiveDate. */
  startedAt: string;
  /** Undefined/null = current. */
  endedAt?: string;
  createdAt: string;
}

/**
 * StaffProfile — 1:1 extension of a staff `Contact`. Carries the
 * staff-specific fields that the Slice 3 surface depends on (office,
 * role, linked-user pointer, profile picture). Slice 3's `useStaff*`
 * hooks project `StaffContact` shape by joining Contact + StaffProfile
 * on the shared id.
 *
 * INVARIANT (R6): `id === Contact.id`. Enforced at
 * `staffProfileStore.add()` — passing a mismatched id throws.
 */
export interface StaffProfile {
  /** Same as the staff Contact.id. 1:1 id-sharing. */
  id: string;
  /** Redundant but explicit for grep-readability. Always equals `id`. */
  contactId: string;
  organizationId: string;
  officeId?: string;
  /** References `StaffRole.id` (Slice 3 registry). */
  roleId: string;
  /** Denormalized `StaffRole.name`. Single write site:
   * `staffProfileStore.__renameRoleAcrossProfiles` (called only from
   * `renameStaffRole`). */
  roleName: string;
  /** References `User.id`. Null when staff has no linked user. */
  linkedUserId?: string;
  /** Denormalized `User.state` for cheap render. Single write site:
   * `staffProfileStore.__setUserAccountState` (called only from
   * `userStore` state mutators). */
  userAccountState: UserAccountState;
  profilePictureUrl?: string;
  createdAt: string;
  updatedAt: string;
}

/** Append-only note records — polymorphic via `entityType`. Stored in the
 *  `crmNoteStore`. Shape mirrors `OfficeNote` / `StaffNote`. */
export interface ContactNote {
  id: string;
  contactId: string;
  authorUserId: string;
  body: string;
  createdAt: string;
}

export interface CompanyNote {
  id: string;
  companyId: string;
  authorUserId: string;
  body: string;
  createdAt: string;
}

export interface CompanyOfficeNote {
  id: string;
  companyOfficeId: string;
  authorUserId: string;
  body: string;
  createdAt: string;
}

/** Polymorphic note row stored in `crmNoteStore` — the discriminated
 *  union sits behind a single store with an `(entityType, entityId)`
 *  composite key. Consumers receive the entity-specific shapes above
 *  via the projection helpers on the store. */
export interface CrmNote {
  id: string;
  entityType: CrmNoteEntityType;
  entityId: string;
  authorUserId: string;
  body: string;
  createdAt: string;
}

// ---------- Onboarding draft ---------------------------------------------

/**
 * Wizard-step tracking. The seven post-login steps from per-slice PRD §4.
 * Step 1 = profile confirm, ..., Step 7 = review & finish.
 */
export type OnboardingStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/**
 * In-memory draft for the org onboarding wizard. Holds a partial
 * Organization patch + which user is driving the draft + last step touched.
 * On S7 Finish, the patch is committed to the Organization record and the
 * draft is cleared.
 */
export interface OrgOnboardingDraft {
  /** Which seeded user is currently filling the wizard. */
  ownerUserId: string;
  /** 1..7; null when the wizard has not been opened yet. */
  currentStep: OnboardingStep;
  /** Set of steps the user has completed (clicked Next on). */
  completedSteps: OnboardingStep[];
  /** Accumulated org fields entered during the wizard. */
  organizationPatch: Partial<Organization>;
  /** Office captured at step 4, before commit (Slice 1 = one office). */
  pendingOffice?: { name: string; address: string };
  createdAt: string;
  updatedAt: string;
}

// ---------- Invitation (Slice 4) -----------------------------------------

/**
 * Invitation — Slice 4 entity (per-slice PRD §6.1).
 *
 * Represents a single attempt by an admin (`invitedByUserId`) to bring
 * a `StaffContact` into the system as a `User`. The lifecycle is:
 *
 *   created (M1 Send)
 *     → cancelledAt set (C1 Cancel)         — terminal
 *     → acceptedAt set (S2 Accept)
 *         → User.state activated (S3 Save)  — terminal
 *
 * A single invitation row persists across these transitions; cancel
 * marks the row dead but never deletes. Resend REUSES the existing
 * record + token (Slice 4 PRD assumption #2, plan Q3 locked); the
 * `resentAt` field is purely audit-display.
 *
 * Token format: deterministic `invite-{userIdOrSlug}-{timestamp}` — not
 * cryptographic. Real build will use a signed JWT or hashed random
 * token. No expiry surface in Slice 4 (plan Q2 deferred).
 *
 * R2 DENORMALIZATION CONTRACT (carries over from Slice 3): every handler
 * that mutates `User.state` MUST also call
 * `staffStore.__setUserAccountState(staffId, state)` for the linked staff
 * in the same write site. Slice 4 extends this contract from 1 handler
 * (Slice 3's `archiveStaffWithUserSuspension`) to 6 — see
 * `lib/api/mock/handlers.ts` Invitation handler block.
 */
export interface Invitation {
  id: string;
  /**
   * Deterministic mock token `invite-{userIdOrSlug}-{timestamp}`. Used
   * as the URL segment on `/accept-invite/{token}`. Reused on resend.
   */
  token: string;
  /** The User being invited (created at M1 Send if not pre-existing). */
  userId: string;
  /** The StaffContact this invitation links to. */
  staffContactId: string;
  /** The admin who clicked Send. */
  invitedByUserId: string;
  /**
   * The email the invitation was sent to. May differ from
   * `staff.email` if the admin overrode it in M1 (PRD AC-22).
   */
  invitedToEmail: string;
  createdAt: string;
  /** Set at S2 Accept click. Null until accepted. */
  acceptedAt?: string;
  /** Set at C1 Cancel confirm. Null unless cancelled. */
  cancelledAt?: string;
  /**
   * Set when the admin clicks Resend. Useful for the invitation card's
   * "Resent {relative}" audit display. Resend does NOT create a new
   * Invitation row — the token is reused.
   */
  resentAt?: string;
  /**
   * Slice 5 — permission template snapshot at invite time. The Slice 4
   * carrier slot was reserved here; Slice 5 begins writing meaningful
   * values from `InviteStaffDialog` (Phase 8). Phase 0 of Slice 5 leaves
   * the field shape unchanged but mirrors it onto the created User as
   * `User.permissionTemplateId`.
   */
  permissionTemplateId?: string;
}

// ---------- Permissions (Slice 5) ----------------------------------------
//
// Phase 0 introduces the data layer for the permission matrix + templates.
// The permission CATALOG is fixed code in `lib/api/permissions.ts`. Types
// here describe the per-template + per-user override shapes.
//
// INVARIANT: `PermissionTemplate.permissions` MUST carry an entry for
// every permission in `PERMISSION_CATALOG`. The seeder, the M1 "Add
// template" handler, and the S2 Save handler all enforce this; the
// resolver tolerates missing keys via default-deny for forward-compat
// when the catalog grows ahead of an existing template's permissions
// map (per PRD §6.3 forward-compat note).
//
// NO DENORMALIZATION in Slice 5 (PRD §6.10): there is no
// `User.effectivePermissions` field, no `StaffContact.permissionSummary`
// field. `EffectivePermission` is computed fresh by the pure resolver
// (`lib/permissions/resolve.ts`) on every consumer call. Lite mode +
// fast in-memory math + simple memoization on the hook layer makes
// caching not worth the invalidation cost.

import type { PermissionId } from "./permissions";

/**
 * Per-permission state on a template. `locked` is only meaningful on
 * templates — `UserPermissionOverride` has no lock concept (a direct
 * grant is either set or cleared, never locked).
 */
export interface PermissionState {
  state: "allowed" | "denied";
  /** Template-only: locks this permission against direct user overrides. */
  locked: boolean;
}

/**
 * Where the resolver's verdict for a permission came from. Used by the
 * S3 per-user matrix tooltip + by debugging surfaces. Resolution order
 * is `locked → direct → template → default-deny` (PRD §6.8).
 */
export type PermissionSource =
  | "template"
  | "direct-allow"
  | "direct-deny"
  | "locked"
  | "default-deny";

/**
 * One resolved permission row for a user. Computed by
 * `getEffectivePermissions(...)` in `lib/permissions/resolve.ts`.
 * Never stored — always fresh.
 */
export interface EffectivePermission {
  state: "allowed" | "denied";
  source: PermissionSource;
}

/**
 * PermissionTemplate — the org's reusable bundle of permission allow /
 * deny + lock settings. Slice 5 ships 5 seeds (PRD §7.2). Org-configurable
 * picklist mirroring the Slice 2 / Slice 3 registry pattern.
 *
 * `defaultForRoleId` links a template to a `StaffRole.id` for invite-time
 * auto-suggest. One template per role at most (last-write-wins on
 * conflict — see PRD §5.5 / AC-32). `null` = unlinked (e.g. the
 * "Linked User default" fallback template).
 */
export interface PermissionTemplate {
  id: string;
  organizationId: string;
  name: string;
  status: "active" | "archived";
  /** True for the 5 default seeds. Provenance only — not write-protection. */
  isSeeded: boolean;
  /** References `StaffRole.id` or `null` for no default. */
  defaultForRoleId?: string | null;
  /**
   * Per-permission state map. Every catalog permission MUST have an
   * entry at write time. On READ, handlers tolerate missing keys via
   * `{ state: 'denied', locked: false }` defaults so a template that
   * predates a future catalog growth still resolves.
   */
  permissions: Record<PermissionId, PermissionState>;
  archivedAt?: string;
  archivedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * UserPermissionOverride — a per-user direct allow / deny on top of the
 * user's template. Compound key `(userId, permissionId)` is logically
 * unique; the store upserts on that pair.
 *
 * Overrides are PRESERVED on template switch (PRD §5.7 locked decision).
 * Stale overrides (where `permissionId` is not in the current catalog)
 * are silently ignored by the resolver (PRD §11 Q10).
 */
export interface UserPermissionOverride {
  id: string;
  userId: string;
  permissionId: PermissionId;
  state: "allowed" | "denied";
  /** Admin who set this override. */
  setByUserId: string;
  /** ISO timestamp. */
  setAt: string;
}

// ---------- Audit + Errors (Slice 6) -------------------------------------
//
// Slice 6 / Phase 0 introduces the data layer for the governance surface:
// the global audit event viewer (`/settings/audit-log`), the telemetry
// counter dashboard (`/settings/telemetry`), and the Internal-Myte-Admin-
// only error log viewer (`/settings/errors`).
//
// SCOPED CHARTER OVERRIDE (per Slice 6 PRD §1.1):
//   Charter Lite mode "drops audit event emission from mock handlers"
//   was a Slice 1-5 accelerator. Slice 6 PARTIALLY reverses that drop:
//   the `emitAudit(...)` helper in `lib/audit/emit.ts` is a REAL function
//   that writes to `auditStore`. Slice 6 itself does NOT retroactively
//   activate the 44 existing `// AUDIT: kind=...` comment markers in
//   `handlers.ts` — those stay as comments. Slice 6 ships the emission
//   infrastructure + ~12 seeded historical events + the going-forward
//   convention. Slice 7+ mutation handlers pair their comment marker
//   with a real `emitAudit(...)` call.
//
// APPEND-ONLY (PRD §13 #12):
//   AuditEvent is append-only. No edit, no delete handlers. The store
//   exposes `add()` only. `/debug` reset wipes + re-seeds the fixture
//   set; there is no per-event delete affordance anywhere.
//
// METADATA SHAPE:
//   `metadata` is free-form `Record<string, unknown>`. Two conventions:
//     1. Permission-change events carry `metadata.changedPermissions:
//        { permissionId, before, after }[]` per PRD §3.6. Slice 6 ships
//        ONE seeded event with this shape (Jeff's `office.archive_staff`
//        direct deny); future Slice 7+ permission handlers will add more.
//     2. Seeded fixture events carry `metadata.seeded: true` per PRD §11
//        Q7. The viewer does NOT visually badge them in Slice 6 (no
//        "Seeded" chip); the detail page raw-metadata block shows the
//        flag. A future "Seeded" filter chip is optional.
//
// DEFENSIVE FIELDS (sessionId / ipAddress / deviceInfo):
//   Null in the prototype. Slots exist on the type so the real-build
//   schema lands without a migration when auth + session capture come
//   online. PRD §11 Q6.
//
// SOURCE STRING:
//   Module name owning the mutation: 'onboarding', 'users', 'offices',
//   'permissions', 'invitations', 'staff', 'system' (for seeded events
//   that don't have an originating user actor). Matches the kind
//   prefix's domain by convention; no validator enforces.

/**
 * AuditEvent — append-only governance record of a mutation that touched
 * the system. Written by `emitAudit(...)` from going-forward Slice 7+
 * handlers; seeded with ~12 historical events for the cold-start demo.
 *
 * `kind` must match one of the existing 44 marker kinds in
 * `lib/api/mock/handlers.ts` OR be added in tandem with a new comment
 * marker per the Slice 6 PRD §7 going-forward convention. Slice 6 itself
 * adds zero new kinds.
 */
export interface AuditEvent {
  id: string;
  /** ISO timestamp at emission time. */
  timestamp: string;
  /** e.g., 'office.archived', 'permission_template.updated', 'invitation.created'. */
  kind: string;
  /** Null for system events (seeded fixtures, server-side cron, etc.). */
  actorUserId?: string | null;
  /** Resolved from the actor's linked staff record where available. */
  actorStaffContactId?: string | null;
  /** e.g., 'office', 'permission_template', 'user', 'organization', 'invitation', 'staff'. */
  entityType: string;
  entityId: string;
  organizationId: string;
  /** Set when the action was office-scoped (resolved from the actor's staff). */
  officeContextId?: string | null;
  /** Module owner — 'onboarding' / 'users' / 'offices' / 'permissions' / 'invitations' / 'staff' / 'system'. */
  source: string;
  /**
   * Free-form. Conventions:
   *   - Permission events: `changedPermissions: { permissionId, before, after }[]` (PRD §3.6).
   *   - Seeded events: `seeded: true` (PRD §11 Q7).
   *   - Display names / titles / supporting context as helpful.
   */
  metadata?: Record<string, unknown>;
  /** Defensive — null in the prototype. Real build will populate. */
  sessionId?: string | null;
  /** Defensive — null in the prototype. */
  ipAddress?: string | null;
  /** Defensive — null in the prototype. */
  deviceInfo?: string | null;
}

/**
 * ErrorLog — client-side error capture surfaced on `/settings/errors`.
 * Written by `captureError(...)` from `lib/errors/capture.ts`. Slice 6
 * wires the helper into `ImageDropzone` (file-too-large + wrong-MIME
 * validation failures) in Phase 5. Manual capture only — no HOF
 * auto-wrapper per PRD §11 Q6.
 */
export interface ErrorLog {
  id: string;
  /** ISO timestamp at capture time. */
  timestamp: string;
  severity: "info" | "warning" | "error";
  /** Component or handler name (e.g., 'ImageDropzone', 'archiveOffice'). */
  source: string;
  message: string;
  /** Free-form. Typically { fileName, fileSize, fileType, stack, etc. }. */
  metadata?: Record<string, unknown>;
  /** Resolved from the current session at capture time, if any. */
  actorUserId?: string | null;
}

/** Filter shape for `auditStore.getFiltered` + `useAuditEvents`. */
export interface AuditEventFilters {
  entityType?: string;
  actorUserId?: string;
  source?: string;
  /** ISO. Events at or after this timestamp pass. */
  since?: string;
  /** ISO. Events at or before this timestamp pass. */
  until?: string;
}

/** Filter shape for `errorStore.getFiltered` + `useErrorLogs`. */
export interface ErrorLogFilters {
  severity?: "info" | "warning" | "error";
  source?: string;
  since?: string;
  until?: string;
}

// ---------- RFQ / Opportunity / Bid (Slice 8) ----------------------------
//
// Slice 8 / Phase 0 — Inbound RFQ workflow domain.
//
// Three new entities + four supporting unions. Slice 8 PRD §6.1-§6.5.
//
// KEY DECISIONS (read once, ride forever):
//
//  1. RFQDecision is FOLDED INTO RFQ.decision (an inline object), NOT a
//     separate entity. Rationale: a single RFQ has at most one terminal
//     decision in Slice 8 (accept / reject / bid_created); the audit log
//     captures the timestamped history. Documented in PRD §6.5 Q12.
//
//  2. Opportunity.rankSource is the R8 mitigation flag for manual
//     overrides. When `'manual'`, callers MUST NOT auto-recompute the
//     rank on RFQ add/remove/deadline-edit. The plan/PRD §6.2 wording
//     used `manualRankOverride: boolean`; we use the more expressive
//     `rankSource: 'auto' | 'manual'` discriminator — semantically
//     identical, easier to grep for in handlers.
//
//  3. `Bid` is a PLACEHOLDER shape only in Slice 8. Bundled Slice 9
//     expands the shape (estimator, office, recipients, due date, NDA
//     flag, documents, etc.). The Slice 9 type may extend or refine —
//     DO NOT treat this as a frozen contract.

export type RFQStatus =
  | "new"
  | "needs_review"
  | "matched"
  | "in_opportunity"
  | "decided"
  | "rejected"
  | "archived";

export type OpportunityStatus =
  | "new"
  | "under_review"
  | "partially_accepted"
  | "accepted"
  | "rejected"
  | "converted_to_bid"
  | "archived"
  | "on_hold";

export type BidStatus =
  | "in_progress"
  | "submitted"
  | "in_negotiations"
  | "won"
  | "lost"
  | "on_hold"
  // Slice 9 — adds the 7th terminal state per PRD §15.2. Slice 8
  // placeholder shape only knew the first 6; the Phase 0+1 backward-
  // compat shim on `bidStore` preserves status verbatim — `cancelled`
  // simply becomes legal on the union.
  | "cancelled";

export type MatchConfidence = "exact" | "likely" | "possible" | "unmatched";

export type RFQDecisionKind = "accepted" | "rejected" | "bid_created";

export interface RFQAttachment {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface RFQDecision {
  kind: RFQDecisionKind;
  decidedByUserId: string;
  decidedAt: string;
  /** Required for 'rejected' per PRD §M3. */
  reason?: string;
  /** Set when `kind === 'accepted'`. */
  opportunityId?: string;
  /** Set when `kind === 'bid_created'`. */
  bidId?: string;
}

/**
 * RFQ — inbound bid-request email mirrored into the prototype from the
 * (mocked) central inbox. Slice 8 PRD §6.1.
 *
 * `senderEmail` is stored lowercased. `to[]` is informational (no
 * routing logic). `attachments[]` carries metadata only — no parsing.
 *
 * `matchedSender*` fields are populated at fixture seed time by the
 * matcher (`lib/rfq/matching.ts`) and re-applied by the M1/M2 handlers
 * when admin manually matches or creates from RFQ.
 */
export interface RFQ {
  id: string;
  organizationId: string;
  /** Unique message identifier from the (mocked) email source. */
  messageId?: string;
  subject: string;
  /** Multi-line plain text; HTML normalization is out of scope (Lite). */
  body: string;
  senderEmail: string;
  senderName?: string;
  to: string[];
  cc?: string[];
  receivedAt: string;
  mirroredAt: string;
  status: RFQStatus;
  /** Folded inline per PRD §6.5 — no separate `RFQDecision` entity. */
  decision?: RFQDecision;
  matchedSenderContactId?: string;
  matchedSenderCompanyId?: string;
  matchedSenderConfidence?: MatchConfidence;
  opportunityId?: string;
  attachments?: RFQAttachment[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Opportunity — grouping wrapper around one or more related RFQs.
 * Slice 8 PRD §6.2.
 *
 * `rank` is computed via `lib/rfq/rank.ts` and persisted. `rankSource`
 * preserves the R8 contract: when `'manual'`, callers MUST skip the
 * auto-recompute path so admin overrides survive RFQ adds/removes.
 */
export interface Opportunity {
  id: string;
  organizationId: string;
  name: string;
  senderCompanyId?: string;
  /** All distinct contacts referenced across linked RFQs. */
  senderContactIds: string[];
  rfqIds: string[];
  projectDescription?: string;
  scopeNotes?: string;
  deadline?: string;
  status: OpportunityStatus;
  /** 0..100, integer. */
  rank: number;
  /** R8 mitigation — preserves manual overrides on auto-recompute. */
  rankSource: "auto" | "manual";
  /** Set when converted to a bid (S5 "Create Bid from this opportunity"). */
  bidId?: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Bid — Slice 9 EXTENSION of the Slice 8 placeholder.
 *
 * NAME → TITLE RENAME DECISION (Slice 9 Phase 0 — load-bearing):
 *   PRD §15.1 names the field "Bid title". Slice 8 placeholder used
 *   `name`. Slice 9 makes `title` the canonical field and removes
 *   `name` entirely. The Phase 0 backward-compat shim in `bidStore`
 *   migrates any pre-existing Slice 8 records by copying `name` →
 *   `title` on first access. The two Slice 8 handoff handlers
 *   (`createBidFromOpportunity`, `createBidFromRfq`) are updated in
 *   Phase 1 to write `title` directly.
 *
 * REQUIRED-AT-UI vs OPTIONAL-IN-STORAGE:
 *   PRD M1 requires `officeId`, `estimatorContactId`, `bidDueDate`.
 *   At the type level these stay optional so the Slice 8 backward-
 *   compat path (handoff with no admin-supplied office/estimator)
 *   produces a valid record; S2 then surfaces a "needs setup" banner
 *   per PRD §6.1. M1 dialog (Phase 4) enforces required-at-UI.
 *
 * STATUS:
 *   7-state union per PRD §15.2. Slice 8 shipped 6 states; Slice 9
 *   adds `'cancelled'`.
 *
 * ARCHIVE:
 *   `archivedAt` + `archivedByUserId` are set on archive. Per plan
 *   recommendation, `status` is NOT mutated on archive — the bid
 *   retains its terminal/in-flight status and is filtered out of
 *   default board views via `archivedAt != null`.
 */
export interface Bid {
  id: string;
  organizationId: string;
  /** Canonical title field. Replaces Slice 8's `name` (renamed). */
  title: string;
  /** Required at UI (M1 dialog); optional in storage for Slice 8 handoff compat. */
  officeId?: string;
  /** Required at UI (M1 dialog); optional in storage for Slice 8 handoff compat. */
  estimatorContactId?: string;
  /** Optional always. */
  assistantEstimatorContactId?: string;
  /** Defaults to []. PRD §15.1 — Contact ids of proposal recipients. */
  proposalRecipientContactIds: string[];
  projectCity?: string;
  projectState?: string;
  /** ISO. Required at UI; optional in storage for Slice 8 handoff compat. */
  bidDueDate?: string;
  /** ISO. */
  estimatedStartDate?: string;
  /** PRD §15.1 — defaults to false. Gates document panel in P4. */
  ndaProtected: boolean;
  status: BidStatus;
  /** Set when created via S5 (Opportunity → Bid). */
  createdFromOpportunityId?: string;
  /** Set when created via M5 (RFQ → Bid directly). */
  createdFromRfqId?: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  /** Set on archive. Filters default board views. Per plan recommendation,
   *  `status` is NOT mutated on archive. */
  archivedAt?: string;
  archivedByUserId?: string;
}

// ---------- Slice 9 — Bid Documents / Notes / Bubbles / Reminders / Notifications

/**
 * Polymorphic document parent type. Slice 9 wires `'bid'` only at the
 * UI layer; the union covers 9 future parent surfaces (project, company,
 * contact, ironworker, equipment, safety, contract, handoff) so the
 * polymorphic store + handler shape ships once. Per plan R2 + PRD §11
 * Q3: do NOT surface "Coming soon" placeholders on other entities.
 */
export type DocumentParentType =
  | "bid"
  | "project"
  | "company"
  | "contact"
  | "ironworker"
  | "equipment"
  | "safety"
  | "contract"
  | "handoff";

/**
 * Bucket taxonomy per PRD §17.1 — 10 buckets covering structural,
 * architectural, civil, mechanical, electrical drawings + specs + scope
 * + contractual + addenda + other. UI groups documents by bucket.
 */
export type BucketType =
  | "specifications"
  | "scope_of_work"
  | "contractual"
  | "structural_drawings"
  | "architectural_drawings"
  | "civil_drawings"
  | "mechanical_drawings"
  | "electrical_drawings"
  | "addenda"
  | "other";

/**
 * Document — polymorphic, metadata-only per PRD §6.2 + §17.4B.
 *
 * Storage notes (Lite-mode boundary R11):
 *   - File CONTENT is NOT stored. Only metadata is persisted: fileName
 *     / mimeType / sizeBytes / uploadedByUserId / uploadedAt.
 *   - Archive-only + supersede-on-replace per PRD §17.4B.
 *
 * Polymorphism: only `'bid'` parentType is wired in Slice 9 UI; the
 * union covers 9 future parent surfaces. See `DocumentParentType`.
 */
export interface Document {
  id: string;
  organizationId: string;
  parentType: DocumentParentType;
  parentId: string;
  bucket: BucketType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedByUserId: string;
  uploadedAt: string;
  status: "active" | "archived" | "superseded";
  archivedAt?: string;
  archivedByUserId?: string;
  archiveReason?: string;
  /** Set when this document supersedes another (replace flow). */
  supersedesDocumentId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * BidFollowUpBubble — categorized status-update memory record per PRD
 * §18.2 + §6.4. Append-only, per-bid only (no polymorphism). Separate
 * from `crmNoteStore`-backed bid notes — bubbles carry a category +
 * optional category-specific metadata (see §5.9 composer spec).
 */
export type BidFollowUpCategory =
  | "sent_proposal"
  | "got_feedback"
  | "on_hold_reason"
  | "lost_reason"
  | "won_notes"
  | "cancelled_reason"
  | "general_update";

export interface BidFollowUpBubble {
  id: string;
  bidId: string;
  authorUserId: string;
  category: BidFollowUpCategory;
  body: string;
  /** Free-form category-conditional fields per PRD §5.9. */
  metadata?: Record<string, unknown>;
  createdAt: string;
  status: "active" | "archived";
  archivedAt?: string;
  archivedByUserId?: string;
}

/**
 * Reminder — per-parent reminder with personal/team ownership per PRD
 * §6.5. Polymorphic `parentType` for forward-compat with project /
 * contact reminders; Slice 9 wires `'bid'` only.
 *
 * INVARIANT: when `ownerType === 'personal'`, `ownerUserId` MUST be set.
 * Team-owned reminders leave `ownerUserId` undefined.
 */
export interface Reminder {
  id: string;
  organizationId: string;
  parentType: "bid";
  parentId: string;
  title: string;
  description?: string;
  /** ISO. */
  dueAt: string;
  ownerType: "personal" | "team";
  /** Required when `ownerType === 'personal'`. */
  ownerUserId?: string;
  completedAt?: string;
  completedByUserId?: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  status: "active" | "archived";
  archivedAt?: string;
}

/**
 * Notification kinds — closed union of the in-app notification triggers
 * shipped in Slice 9 per PRD §6.7. Adding a new trigger requires
 * extending this union AND wiring a row formatter in `NotificationRow`.
 *
 * - `bid.assigned_estimator`: bid created with non-creator estimator OR
 *   estimator changed via M5 → notify the new estimator.
 * - `bid.mentioned_in_note`: @-mention in a bid note body → notify the
 *   mentioned user.
 * - `reminder.due`: lazy due-check on bid detail or notification panel
 *   mount → notify the reminder's owner.
 * - `bid.status_changed`: status transition → notify all bid team
 *   members (estimator + assistant).
 * - `bid.recipient_added`: forward-compat reservation; firing wires in
 *   later polish.
 */
export type NotificationKind =
  | "bid.assigned_estimator"
  | "bid.mentioned_in_note"
  | "reminder.due"
  | "bid.status_changed"
  | "bid.recipient_added";

/**
 * Notification — first-class in-app notification per PRD §6.7.
 *
 * CHANNEL FORWARD-COMPAT (PRD §2.1 + plan R4):
 *   `channel` is a union of `'in-app' | 'email' | 'sms'` for future-
 *   proofing. Only `'in-app'` records are created in Slice 9. The
 *   `fireNotification` helper hard-filters non-in-app channels.
 */
export interface Notification {
  id: string;
  organizationId: string;
  kind: NotificationKind;
  relatedEntityType: string;
  relatedEntityId: string;
  recipientUserId: string;
  /** Forward-compat; only `'in-app'` creates records in Slice 9. */
  channel: "in-app" | "email" | "sms";
  /** Forward-compat lifecycle; Slice 9 sets `'delivered'` on create. */
  deliveryStatus: "pending" | "delivered" | "failed";
  /** Actor who triggered the notification (optional for system events). */
  actorUserId?: string;
  /** Free-form payload for row formatter — e.g., bidTitle, fromStatus, etc. */
  payload?: Record<string, unknown>;
  readAt?: string;
  createdAt: string;
  sentAt?: string;
  failureReason?: string;
}

/**
 * BidStatusTransition — append-only history of bid status changes per
 * PRD §6.6. The atomic `bidStore.transitionStatus` call updates the
 * Bid AND inserts one row here. `fromStatus === null` for the initial
 * creation transition (`null → 'in_progress'`).
 */
export interface BidStatusTransition {
  id: string;
  bidId: string;
  fromStatus: BidStatus | null;
  toStatus: BidStatus;
  actorUserId: string;
  transitionedAt: string;
  contextNote?: string;
}

// ---------- Slice 10 — Addenda (Phase C) ---------------------------------
//
// Slice 10 — addendum tracking.
// Inbound communication (typically from plan room) representing new
// documents or revisions for an existing bid. Mirrors the RFQ inbox
// mental model but for post-bid-conversion artifacts.
//
// STATUS LIFECYCLE:
//   unmatched (default on intake) →
//     matched (admin confirmed a bid)
//     dismissed (admin marked irrelevant)
//
// MATCH SIGNAL: fuzzy tokenization of sourceEmail.subject + body
// against bid.title and bid.proposalRecipientContactIds → companies.
// See `suggestMatchingBidsForAddendum` in handlers/addenda.ts.
//
// NO AUTO-DOWNLOAD doctrine: the system never fetches files
// automatically from plan rooms. AddendumFile carries only metadata
// (filename, planRoomUrl pointer, uploader, timestamp). Admins
// manually download from plan room and upload metadata here. Same
// doctrine as Slice 9 Documents (`R11 metadata-only`).
export type AddendumStatus = "unmatched" | "matched" | "dismissed";

export interface AddendumSourceEmail {
  subject: string;
  body: string;
  fromEmail: string;
  fromName?: string;
  receivedAt: string; // ISO
}

export interface Addendum {
  id: string;
  organizationId: string;
  sourceEmail: AddendumSourceEmail;
  status: AddendumStatus;
  /** Set when status transitions to 'matched'. */
  matchedBidId?: string;
  /** UserId of admin who confirmed the match or dismiss. */
  confirmedByUserId?: string;
  /** ISO; mirrors confirmedByUserId. */
  confirmedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Slice 10 — file uploaded against a matched addendum. Metadata only
 * (no blob storage). Versioning: each upload increments `version`.
 * version=1 is the first upload; latest version is the "current" file.
 */
export interface AddendumFile {
  id: string;
  addendumId: string;
  bidId: string; // denormalized for query convenience
  version: number; // 1-indexed
  filename: string;
  fileSizeBytes?: number;
  uploadedByUserId: string;
  uploadedAt: string; // ISO
  planRoomUrl?: string;
  notes?: string;
}
