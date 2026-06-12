// lib/roles.ts
//
// Permission-based capability predicates. Replaces role-string checks
// from Slices 1-4.
//
// Phase 1 of Slice 5 migration: signatures changed from
//   `(user: User) => boolean`
// to
//   `(perms: Map<PermissionId, EffectivePermission> | undefined) => boolean`
// (with `canEditUserPermissionsForUser` taking extra args because it's
// contextual on viewer + target).
//
// Phase 0's `useEffectivePermissions()` hook in
// `lib/hooks/usePermissions.ts` is the canonical way to get `perms` in
// components. Pass the resolved Map directly into the predicates.
//
// LOADING DEFAULT: every predicate returns `false` when `perms` is
// `undefined` (still loading) — safer default. Callers that want to
// distinguish "loading" from "denied" must check `isLoading` from the
// hook separately (the access guards do this so they can show a
// loading spinner rather than the "no permission" panel during a
// brief perms-resolve flash).
//
// PRESERVED AS ROLE-STRING CHECKS:
//   - `canImpersonate(user)` — dev-only Cmd+K user-switch gate. Not a
//     real product permission.
//   - `canOnboardOrganization(user)` — one-time org bootstrap gate,
//     orthogonal to the permission catalog (org doesn't exist yet at
//     onboarding time, so there's no template to resolve against).
//   - `roleLabels` + `roleLabelFor` — display helpers, not access
//     checks. Kept verbatim.
//
// See `product-planning/plans/Slice-5-permission-matrix-and-templates-plan.md`
// §Phase 1 + per-slice PRD §3.1 for the migration rationale.

import type { EffectivePermission, User, UserRole } from "@/lib/api/types";
import type { PermissionId } from "@/lib/api/permissions";

/**
 * Resolved-permissions map as returned by
 * `useEffectivePermissions()` / `useEffectivePermissionsForUser(id)`.
 * `undefined` means "still loading or no signed-in user" — every
 * predicate treats this as a deny.
 */
export type ResolvedPermissions =
  | Map<PermissionId, EffectivePermission>
  | undefined;

// --------------------------------------------------------------------
// Preserved role-string predicates (dev tooling + one-time bootstrap)
// --------------------------------------------------------------------

/** True for the seeded Org Admin, and for the internal Myte admin (who can
 * stand in for an Org Admin during support/walkthrough scenarios per
 * per-slice PRD §3). One-time org onboarding gate — NOT migrated to
 * permission resolution because the org doesn't exist yet at
 * onboarding time, so there's no template to resolve against. */
export function canOnboardOrganization(user: User | null | undefined): boolean {
  if (!user) return false;
  return user.role === "org_admin" || user.role === "internal_myte_admin";
}

/** Cmd+K user-switch is a dev-only impersonation tool, not a product
 * permission. Kept as a role-string check — not migrated to the
 * permission catalog. */
export function canImpersonate(user: User | null | undefined): boolean {
  if (!user) return false;
  return user.role === "internal_myte_admin" || user.role === "internal_test";
}

// --------------------------------------------------------------------
// Helper — convenience permission lookup with safe defaults
// --------------------------------------------------------------------

/**
 * Returns true iff `perms` is defined AND the permission is `allowed`.
 * Defaults to `false` when `perms` is undefined (still loading) — safer
 * default. Use this as the primitive for new capability predicates.
 */
export function hasPermission(
  perms: ResolvedPermissions,
  permissionId: PermissionId,
): boolean {
  if (!perms) return false;
  const entry = perms.get(permissionId);
  return entry?.state === "allowed";
}

// --------------------------------------------------------------------
// Permission-based capability predicates (Slice 5 Phase 1)
// --------------------------------------------------------------------

/**
 * Staff CRM (`/staff/*`) + staff-role registry (`/settings/staff-roles`)
 * gate. True if the user has ANY office-level staff-management
 * capability — `office.add_staff`, `office.edit_staff`, or
 * `office.invite_users`. Per Phase 1 brief: any of these implies staff
 * management; fine-grained per-action gating (e.g. archive-specific
 * gating on `office.archive_staff`) is deferred to Phase 7 of Slice 5.
 *
 * Returns false when `perms` is undefined (still loading).
 */
export function canManageStaff(perms: ResolvedPermissions): boolean {
  return (
    hasPermission(perms, "office.add_staff") ||
    hasPermission(perms, "office.edit_staff") ||
    hasPermission(perms, "office.invite_users")
  );
}

/**
 * Settings → Offices (`/settings/offices`) gate. True if the user has
 * `org.manage_offices` allowed.
 */
export function canManageOffices(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "org.manage_offices");
}

/**
 * Settings → Office Types (`/settings/office-types`) gate. True if the
 * user has `org.manage_office_types` allowed.
 */
export function canManageOfficeTypes(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "org.manage_office_types");
}

/**
 * Settings → Staff Roles (`/settings/staff-roles`) gate. True if the
 * user has `org.manage_staff_roles` allowed.
 */
export function canManageStaffRoles(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "org.manage_staff_roles");
}

/**
 * Settings → Permission Templates (`/settings/permission-templates`)
 * gate. True if the user has `org.manage_permission_templates` allowed.
 * (Phase 1 introduces the predicate; Phase 2 wires the surface.)
 */
export function canManagePermissionTemplates(
  perms: ResolvedPermissions,
): boolean {
  return hasPermission(perms, "org.manage_permission_templates");
}

/**
 * Per-user permission matrix edit gate
 * (`/staff/[id]/permissions` edit mode — Phase 6 of Slice 5).
 *
 * True when EITHER:
 *   - viewer has `org.manage_permissions_global` allowed (org-wide
 *     superuser), OR
 *   - viewer has `office.manage_office_users` allowed AND
 *     `viewer.officeId === target.officeId` (Office Admin within own
 *     office).
 *
 * The target / viewer arg pair is what makes this predicate
 * contextual — it can't be expressed as a pure perms-only check.
 * Returns false when `viewerPerms` is undefined or either user is
 * missing.
 */
export function canEditUserPermissionsForUser(
  viewerPerms: ResolvedPermissions,
  viewer: User | null | undefined,
  target: User | null | undefined,
): boolean {
  if (!viewer || !target) return false;
  if (hasPermission(viewerPerms, "org.manage_permissions_global")) return true;
  if (
    hasPermission(viewerPerms, "office.manage_office_users") &&
    viewer.officeId === target.officeId
  ) {
    return true;
  }
  return false;
}

/**
 * Audit log viewer gate (Slice 6 consumer). True if the user has
 * `org.view_audit_logs` allowed. No UI surface in Slice 5 — predicate
 * lands here so Slice 6 can consume without another round of
 * migration.
 */
export function canViewAuditLogs(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "org.view_audit_logs");
}

/**
 * Error log viewer gate (Slice 6 / `/settings/errors`).
 *
 * DELIBERATE ROLE-BASED CHECK — NOT PERMISSION-BASED.
 * (Slice 6 PRD §3.4 / §11 Q2.)
 *
 * Error logs are a Myte support / debug concern, NOT a delegatable
 * org capability. Org Admins must not be able to grant or revoke
 * error-log access via the permission matrix — the access bit rides
 * exclusively with the Internal Myte Admin role.
 *
 * Do NOT migrate this to a permission catalog entry, even for
 * consistency with the rest of `lib/roles.ts`. The deviation is
 * intentional and documented; consistency arguments do not override
 * the locked product decision.
 *
 * Returns `false` for null / undefined viewers.
 */
export function canViewErrorLogs(viewer: User | null | undefined): boolean {
  if (!viewer) return false;
  return viewer.role === "internal_myte_admin";
}

/**
 * Invite-user gate (`InviteStaffDialog` Send button + future org-level
 * invite affordances). True if the user has EITHER `org.invite_users`
 * (org-wide) OR `office.invite_users` (within their own office)
 * allowed.
 */
export function canInviteUsers(perms: ResolvedPermissions): boolean {
  return (
    hasPermission(perms, "org.invite_users") ||
    hasPermission(perms, "office.invite_users")
  );
}

// --------------------------------------------------------------------
// CRM capability predicates (Slice 7 Phase 1)
// --------------------------------------------------------------------
//
// PRD §3.2 — 5 new predicates that the `/crm/*` shell + the two new
// settings registries call. Broader gates compose finer ones: e.g.
// `canManageContacts` ⊂ `canViewCRM`, so the contact-detail Edit button
// checks `canManageContacts` while the route entry checks `canViewCRM`.

/**
 * `/crm/*` route gate. True if the user has EITHER `crm.view_contacts`
 * OR `crm.view_companies` allowed.
 */
export function canViewCRM(perms: ResolvedPermissions): boolean {
  return (
    hasPermission(perms, "crm.view_contacts") ||
    hasPermission(perms, "crm.view_companies")
  );
}

/**
 * Contact-management gate (M1 Add contact CTA + Edit toggle on contact
 * detail). True if the user has EITHER `crm.add_contacts` OR
 * `crm.edit_contacts` allowed.
 */
export function canManageContacts(perms: ResolvedPermissions): boolean {
  return (
    hasPermission(perms, "crm.add_contacts") ||
    hasPermission(perms, "crm.edit_contacts")
  );
}

/** Company-management gate (M3 Add company CTA + Edit on company detail). */
export function canManageCompanies(perms: ResolvedPermissions): boolean {
  return (
    hasPermission(perms, "crm.add_companies") ||
    hasPermission(perms, "crm.edit_companies")
  );
}

/** `/settings/contact-types` page-action gate. */
export function canManageContactTypes(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "org.manage_contact_types");
}

/** `/settings/company-types` page-action gate. */
export function canManageCompanyTypes(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "org.manage_company_types");
}

// --------------------------------------------------------------------
// RFQ capability predicates (Slice 8 Phase 0)
// --------------------------------------------------------------------
//
// PRD §3.2 — 5 new predicates that the `/rfqs/*` shell + matched-parties
// card + decision actions card + opportunity board call. `canViewRFQs` is
// the broad route gate; the four narrower predicates gate per-action
// affordances inside the route. Composition pattern mirrors the Slice 7
// `canViewCRM` ⊂ `canManageContacts` shape.

/** `/rfqs/*` route gate. True if the user has `rfq.view` allowed. */
export function canViewRFQs(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "rfq.view");
}

/** RFQ decision-actions card gate (Accept / Reject / Create Bid directly). */
export function canDecideRFQs(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "rfq.decide");
}

/** RFQ matched-parties CTA gate (Match to existing / Create from RFQ). */
export function canMatchRFQs(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "rfq.match");
}

/** Opportunity inline-edit + rank-edit + status-change gate. */
export function canManageOpportunities(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "opportunity.manage");
}

/** Create-Bid button gate (M5 + S5 Create Bid from this opportunity). */
export function canCreateBids(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "bid.create");
}

// --------------------------------------------------------------------
// Bid / Documents / Reminders / Notifications capability predicates
// (Slice 9 Phase 0)
// --------------------------------------------------------------------
//
// PRD §3.2 — 7+ new predicates that the `/bids/*` shell + bid detail +
// documents panel + reminders panel + notifications bell call. The
// broad route gate is `canViewBids`; narrower predicates gate
// per-action affordances inside the route. Composition pattern mirrors
// the Slice 7 `canViewCRM` + Slice 8 `canViewRFQs` shape.

/** `/bids/*` route gate. True if the user has `bid.view` allowed. */
export function canViewBids(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "bid.view");
}

/** Bid edit gate (header inline edit, P1 metadata edit, status change). */
export function canEditBids(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "bid.edit");
}

/** Archive / restore bid gate. */
export function canArchiveBids(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "bid.archive");
}

/** Estimator + assistant estimator assignment gate (M4 + M5). */
export function canManageBidTeam(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "bid.manage_team");
}

/** Proposal-recipient add/remove gate (M6). */
export function canManageBidRecipients(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "bid.manage_recipients");
}

/** Bid documents panel base view gate. */
export function canViewBidDocuments(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "documents.view");
}

/** Document upload gate (M2). */
export function canUploadDocuments(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "documents.upload");
}

/** Document archive/restore gate (M7 + M8). */
export function canArchiveDocuments(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "documents.archive");
}

/** NDA-protected document view gate (Slice 9 §5.7). Without this on an
 *  NDA-flagged bid, the documents panel renders the locked banner only. */
export function canViewNDADocuments(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "documents.view_nda_protected");
}

/** Bid notes / follow-up bubble add gate. */
export function canAddBidNotes(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "notes.add");
}

/** Bid notes / follow-up bubble archive gate. */
export function canArchiveBidNotes(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "notes.archive");
}

/** Reminder create gate (M9). */
export function canManageReminders(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "reminders.create");
}

/** Reminder complete / uncomplete gate. */
export function canCompleteReminders(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "reminders.complete");
}

/** Notification bell + dropdown visibility gate. Default Allowed for all
 *  5 seeded templates including Linked User. */
export function canViewNotifications(perms: ResolvedPermissions): boolean {
  return hasPermission(perms, "notifications.view");
}

// --------------------------------------------------------------------
// Display helpers (unchanged — not capability checks)
// --------------------------------------------------------------------

/** Convenience checks — used by the demo landing for human-readable labels.
 *
 * Slice 4 adds `linked_user` (label "Linked user") — the neutral
 * non-admin label for users created at invitation time. The permission
 * predicates above (`canManageStaff`, `canManageOffices`, etc.) drive
 * real capability gating; `roleLabels` is purely cosmetic. */
export const roleLabels: Record<UserRole, string> = {
  org_admin: "Client Org Admin",
  internal_myte_admin: "Internal Myte Admin",
  internal_test: "Internal Test User",
  linked_user: "Linked user",
};

export function roleLabelFor(role: UserRole): string {
  return roleLabels[role];
}
