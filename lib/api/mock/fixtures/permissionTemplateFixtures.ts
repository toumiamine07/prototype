// lib/api/mock/fixtures/permissionTemplateFixtures.ts
//
// Slice 5 / Phase 0 — 5 seeded permission templates per PRD §7.2.
//
// Each template's `permissions` Record is enumerated VERBATIM so the
// catalog invariant (every catalog permission has an entry) is locally
// verifiable from the source. Verbose but explicit — exactly the
// Lite-mode discipline the prototype runs on.
//
// `defaultForRoleId` mapping per PRD §7.2:
//   - Org Admin default       → role-org-admin
//   - Estimating Manager      → role-estimating-manager
//   - Sales Rep default       → role-sales-rep
//   - Estimator default       → role-estimator
//   - Linked User default     → null  (fallback for invite flow)
//
// Locks: NONE on the seeded templates. All `locked: false` at boot.
// Demoing the lock mechanic requires an admin to toggle a lock in S2
// (Phase 5).

import type { PermissionTemplate, PermissionState } from "@/lib/api/types";
import {
  PERMISSION_TEMPLATE_ORG_ADMIN_ID,
  PERMISSION_TEMPLATE_ESTIMATING_MGR_ID,
  PERMISSION_TEMPLATE_SALES_REP_ID,
  PERMISSION_TEMPLATE_ESTIMATOR_ID,
  PERMISSION_TEMPLATE_LINKED_USER_ID,
  type PermissionId,
} from "@/lib/api/permissions";
import {
  STAFF_ROLE_ORG_ADMIN_ID,
  STAFF_ROLE_ESTIMATING_MANAGER_ID,
  STAFF_ROLE_SALES_REP_ID,
  STAFF_ROLE_ESTIMATOR_ID,
} from "@/lib/api/mock/fixtures/staffRoleFixtures";

const ORG_ID = "org-001";
const SEED_TS = "2026-05-28T00:00:00.000Z";

const A: PermissionState = { state: "allowed", locked: false };
const D: PermissionState = { state: "denied", locked: false };

// ---------- Org Admin default --------------------------------------------
// All 32 allowed (21 Slice 5 + 11 Slice 7). Locks: none.
const ORG_ADMIN_PERMISSIONS: Record<PermissionId, PermissionState> = {
  "org.manage_settings": A,
  "org.manage_offices": A,
  "org.manage_office_types": A,
  "org.manage_staff_roles": A,
  "org.manage_permission_templates": A,
  "org.view_audit_logs": A,
  "org.view_margins": A,
  "org.invite_users": A,
  "org.manage_permissions_global": A,
  "office.view_staff": A,
  "office.edit_staff": A,
  "office.add_staff": A,
  "office.archive_staff": A,
  "office.invite_users": A,
  "office.manage_users": A,
  "office.manage_office_users": A,
  "office.view_office_settings": A,
  "office.edit_office_settings": A,
  // Slice 7 — CRM
  "crm.view_contacts": A,
  "crm.add_contacts": A,
  "crm.edit_contacts": A,
  "crm.archive_contacts": A,
  "crm.view_companies": A,
  "crm.add_companies": A,
  "crm.edit_companies": A,
  "crm.archive_companies": A,
  "crm.manage_relationships": A,
  "org.manage_contact_types": A,
  "org.manage_company_types": A,
  // Slice 8 — RFQ (all allowed for Org Admin).
  "rfq.view": A,
  "rfq.decide": A,
  "rfq.match": A,
  "opportunity.manage": A,
  "bid.create": A,
  // Slice 9 — Bids + Documents + Notifications (all allowed for Org Admin per PRD §3.3).
  "bid.view": A,
  "bid.edit": A,
  "bid.archive": A,
  "bid.manage_team": A,
  "bid.manage_recipients": A,
  "notes.add": A,
  "notes.archive": A,
  "reminders.create": A,
  "reminders.complete": A,
  "documents.view": A,
  "documents.upload": A,
  "documents.archive": A,
  "documents.view_nda_protected": A,
  "notifications.view": A,
  "self.view_own_profile": A,
  "self.edit_own_profile": A,
  "self.complete_onboarding": A,
};

// ---------- Estimating Manager default -----------------------------------
// All 9 office.* allowed + org.invite_users + org.view_margins + all 3 self.*
// Slice 7: all 9 crm.* allowed; org.manage_contact_types + org.manage_company_types denied.
const ESTIMATING_MGR_PERMISSIONS: Record<PermissionId, PermissionState> = {
  "org.manage_settings": D,
  "org.manage_offices": D,
  "org.manage_office_types": D,
  "org.manage_staff_roles": D,
  "org.manage_permission_templates": D,
  "org.view_audit_logs": D,
  "org.view_margins": A,
  "org.invite_users": A,
  "org.manage_permissions_global": D,
  "office.view_staff": A,
  "office.edit_staff": A,
  "office.add_staff": A,
  "office.archive_staff": A,
  "office.invite_users": A,
  "office.manage_users": A,
  "office.manage_office_users": A,
  "office.view_office_settings": A,
  "office.edit_office_settings": A,
  // Slice 7 — CRM (all allowed; type-vocab denied)
  "crm.view_contacts": A,
  "crm.add_contacts": A,
  "crm.edit_contacts": A,
  "crm.archive_contacts": A,
  "crm.view_companies": A,
  "crm.add_companies": A,
  "crm.edit_companies": A,
  "crm.archive_companies": A,
  "crm.manage_relationships": A,
  "org.manage_contact_types": D,
  "org.manage_company_types": D,
  // Slice 8 — RFQ (all allowed for Estimating Manager per PRD §3.3).
  "rfq.view": A,
  "rfq.decide": A,
  "rfq.match": A,
  "opportunity.manage": A,
  "bid.create": A,
  // Slice 9 — Bids + Documents + Notifications (all allowed for Estimating Manager per PRD §3.3).
  "bid.view": A,
  "bid.edit": A,
  "bid.archive": A,
  "bid.manage_team": A,
  "bid.manage_recipients": A,
  "notes.add": A,
  "notes.archive": A,
  "reminders.create": A,
  "reminders.complete": A,
  "documents.view": A,
  "documents.upload": A,
  "documents.archive": A,
  "documents.view_nda_protected": A,
  "notifications.view": A,
  "self.view_own_profile": A,
  "self.edit_own_profile": A,
  "self.complete_onboarding": A,
};

// ---------- Sales Rep default --------------------------------------------
// office.view_staff + office.view_office_settings + all 3 self.* allowed.
// Slice 7: view + add contacts/companies + manage_relationships allowed;
// edit + archive + type registries denied.
const SALES_REP_PERMISSIONS: Record<PermissionId, PermissionState> = {
  "org.manage_settings": D,
  "org.manage_offices": D,
  "org.manage_office_types": D,
  "org.manage_staff_roles": D,
  "org.manage_permission_templates": D,
  "org.view_audit_logs": D,
  "org.view_margins": D,
  "org.invite_users": D,
  "org.manage_permissions_global": D,
  "office.view_staff": A,
  "office.edit_staff": D,
  "office.add_staff": D,
  "office.archive_staff": D,
  "office.invite_users": D,
  "office.manage_users": D,
  "office.manage_office_users": D,
  "office.view_office_settings": A,
  "office.edit_office_settings": D,
  // Slice 7 — CRM (Sales Rep tier per PRD §3.3: view + add + edit + manage
  // relationships allowed; archive denied; type registries denied).
  "crm.view_contacts": A,
  "crm.add_contacts": A,
  "crm.edit_contacts": A,
  "crm.archive_contacts": D,
  "crm.view_companies": A,
  "crm.add_companies": A,
  "crm.edit_companies": A,
  "crm.archive_companies": D,
  "crm.manage_relationships": A,
  "org.manage_contact_types": D,
  "org.manage_company_types": D,
  // Slice 8 — RFQ (Sales Rep: view + decide + match Allowed; manage +
  // create bids Denied per PRD §3.3).
  "rfq.view": A,
  "rfq.decide": A,
  "rfq.match": A,
  "opportunity.manage": D,
  "bid.create": D,
  // Slice 9 — Sales Rep tier per PRD §3.3: view + recipients +
  // notes/reminders Allowed; edit / archive / team / docs upload+archive +
  // NDA / notes.archive Denied. `documents.view` Allowed.
  "bid.view": A,
  "bid.edit": D,
  "bid.archive": D,
  "bid.manage_team": D,
  "bid.manage_recipients": A,
  "notes.add": A,
  "notes.archive": D,
  "reminders.create": A,
  "reminders.complete": A,
  "documents.view": A,
  "documents.upload": D,
  "documents.archive": D,
  "documents.view_nda_protected": D,
  "notifications.view": A,
  "self.view_own_profile": A,
  "self.edit_own_profile": A,
  "self.complete_onboarding": A,
};

// ---------- Estimator default --------------------------------------------
// Same shape as Sales Rep (view-only office access + self.*).
// Slice 7: view contacts + view companies allowed; everything else denied.
const ESTIMATOR_PERMISSIONS: Record<PermissionId, PermissionState> = {
  "org.manage_settings": D,
  "org.manage_offices": D,
  "org.manage_office_types": D,
  "org.manage_staff_roles": D,
  "org.manage_permission_templates": D,
  "org.view_audit_logs": D,
  "org.view_margins": D,
  "org.invite_users": D,
  "org.manage_permissions_global": D,
  "office.view_staff": A,
  "office.edit_staff": D,
  "office.add_staff": D,
  "office.archive_staff": D,
  "office.invite_users": D,
  "office.manage_users": D,
  "office.manage_office_users": D,
  "office.view_office_settings": A,
  "office.edit_office_settings": D,
  // Slice 7 — CRM (Estimator: view-only).
  "crm.view_contacts": A,
  "crm.add_contacts": D,
  "crm.edit_contacts": D,
  "crm.archive_contacts": D,
  "crm.view_companies": A,
  "crm.add_companies": D,
  "crm.edit_companies": D,
  "crm.archive_companies": D,
  "crm.manage_relationships": D,
  "org.manage_contact_types": D,
  "org.manage_company_types": D,
  // Slice 8 — RFQ (Estimator: view-only).
  "rfq.view": A,
  "rfq.decide": D,
  "rfq.match": D,
  "opportunity.manage": D,
  "bid.create": D,
  // Slice 9 — Estimator tier per PRD §3.3: view + edit + notes/reminders +
  // all docs (incl. NDA) Allowed; archive bids + team mgmt + recipient
  // mgmt Denied. Edit/upload on own bids is governed by team-membership
  // helper at the UI; the permission grant itself is broad.
  "bid.view": A,
  "bid.edit": A,
  "bid.archive": D,
  "bid.manage_team": D,
  "bid.manage_recipients": D,
  "notes.add": A,
  "notes.archive": A,
  "reminders.create": A,
  "reminders.complete": A,
  "documents.view": A,
  "documents.upload": A,
  "documents.archive": A,
  "documents.view_nda_protected": A,
  "notifications.view": A,
  "self.view_own_profile": A,
  "self.edit_own_profile": A,
  "self.complete_onboarding": A,
};

// ---------- Linked User default ------------------------------------------
// Self only. Used as the fallback template for users whose staff role
// has no template-default mapping (PRD §5.8 fallback). Also assigned to
// Toumi (Internal Test User) per the §7.3 migration.
// Slice 7: all CRM denied.
const LINKED_USER_PERMISSIONS: Record<PermissionId, PermissionState> = {
  "org.manage_settings": D,
  "org.manage_offices": D,
  "org.manage_office_types": D,
  "org.manage_staff_roles": D,
  "org.manage_permission_templates": D,
  "org.view_audit_logs": D,
  "org.view_margins": D,
  "org.invite_users": D,
  "org.manage_permissions_global": D,
  "office.view_staff": D,
  "office.edit_staff": D,
  "office.add_staff": D,
  "office.archive_staff": D,
  "office.invite_users": D,
  "office.manage_users": D,
  "office.manage_office_users": D,
  "office.view_office_settings": D,
  "office.edit_office_settings": D,
  // Slice 7 — CRM (all denied).
  "crm.view_contacts": D,
  "crm.add_contacts": D,
  "crm.edit_contacts": D,
  "crm.archive_contacts": D,
  "crm.view_companies": D,
  "crm.add_companies": D,
  "crm.edit_companies": D,
  "crm.archive_companies": D,
  "crm.manage_relationships": D,
  "org.manage_contact_types": D,
  "org.manage_company_types": D,
  // Slice 8 — RFQ (all denied for Linked User).
  "rfq.view": D,
  "rfq.decide": D,
  "rfq.match": D,
  "opportunity.manage": D,
  "bid.create": D,
  // Slice 9 — Linked User has NO bid/documents access. Only
  // `notifications.view` is Allowed (the panel renders empty for them
  // since they have no actionable bid entities).
  "bid.view": D,
  "bid.edit": D,
  "bid.archive": D,
  "bid.manage_team": D,
  "bid.manage_recipients": D,
  "notes.add": D,
  "notes.archive": D,
  "reminders.create": D,
  "reminders.complete": D,
  "documents.view": D,
  "documents.upload": D,
  "documents.archive": D,
  "documents.view_nda_protected": D,
  "notifications.view": A,
  "self.view_own_profile": A,
  "self.edit_own_profile": A,
  "self.complete_onboarding": A,
};

export const seedPermissionTemplates: PermissionTemplate[] = [
  {
    id: PERMISSION_TEMPLATE_ORG_ADMIN_ID,
    organizationId: ORG_ID,
    name: "Org Admin default",
    status: "active",
    isSeeded: true,
    defaultForRoleId: STAFF_ROLE_ORG_ADMIN_ID,
    permissions: ORG_ADMIN_PERMISSIONS,
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    id: PERMISSION_TEMPLATE_ESTIMATING_MGR_ID,
    organizationId: ORG_ID,
    name: "Estimating Manager default",
    status: "active",
    isSeeded: true,
    defaultForRoleId: STAFF_ROLE_ESTIMATING_MANAGER_ID,
    permissions: ESTIMATING_MGR_PERMISSIONS,
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    id: PERMISSION_TEMPLATE_SALES_REP_ID,
    organizationId: ORG_ID,
    name: "Sales Rep default",
    status: "active",
    isSeeded: true,
    defaultForRoleId: STAFF_ROLE_SALES_REP_ID,
    permissions: SALES_REP_PERMISSIONS,
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    id: PERMISSION_TEMPLATE_ESTIMATOR_ID,
    organizationId: ORG_ID,
    name: "Estimator default",
    status: "active",
    isSeeded: true,
    defaultForRoleId: STAFF_ROLE_ESTIMATOR_ID,
    permissions: ESTIMATOR_PERMISSIONS,
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    id: PERMISSION_TEMPLATE_LINKED_USER_ID,
    organizationId: ORG_ID,
    name: "Linked User default",
    status: "active",
    isSeeded: true,
    defaultForRoleId: null,
    permissions: LINKED_USER_PERMISSIONS,
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
];
