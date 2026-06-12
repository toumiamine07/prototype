// lib/api/permissions.ts
//
// Slice 5 / Phase 0 — Permission catalog as CODE.
//
// This file is the source of truth for what permissions EXIST in the
// system. It is NOT a registry. Admins do NOT manage the catalog from
// the UI — they only manage PermissionTemplates that bundle these
// permission ids. To grow the catalog, append to PERMISSION_CATALOG
// (and, per Slice 5 PRD §6.3, backfill `{ state: 'denied', locked: false }`
// for the new permission(s) on every existing template via a one-time
// migration helper).
//
// Catalog shape: 21 permissions across 3 scopes (org / office / self)
// and 3 visual categories (Organization / Offices / Self). Verbatim
// from per-slice PRD §6.7.
//
// Naming convention: `<scope>.<verb_phrase>`. The scope prefix is the
// same string as the `scope` field on the definition (kept in both
// places so the id is human-grep-able).
//
// `delegatable: false` = org-only — Office Admin cannot grant.
// `delegatable: true` = Office Admin can grant within own office subject
// to the non-escalation + scope checks owned by capability predicates
// (Phase 1).

// ---------- Type surface ---------------------------------------------------

export type PermissionScope = "org" | "office" | "self";

export type PermissionCategory =
  | "Organization"
  | "Offices"
  | "CRM"
  | "RFQ"
  | "Bids"
  | "Documents"
  | "Self";

/**
 * Permission ids are a fixed const-asserted string union. Adding a
 * permission requires:
 *  1. add the id literal to the union (and the catalog entry below)
 *  2. backfill existing templates with `{ state: 'denied', locked: false }`
 */
export type PermissionId =
  // Organization (org-scope, non-delegatable)
  | "org.manage_settings"
  | "org.manage_offices"
  | "org.manage_office_types"
  | "org.manage_staff_roles"
  | "org.manage_permission_templates"
  | "org.view_audit_logs"
  | "org.view_margins"
  | "org.invite_users"
  | "org.manage_permissions_global"
  // Offices (office-scope, delegatable)
  | "office.view_staff"
  | "office.edit_staff"
  | "office.add_staff"
  | "office.archive_staff"
  | "office.invite_users"
  | "office.manage_users"
  | "office.manage_office_users"
  | "office.view_office_settings"
  | "office.edit_office_settings"
  // CRM (office-scope unless noted; Slice 7)
  | "crm.view_contacts"
  | "crm.add_contacts"
  | "crm.edit_contacts"
  | "crm.archive_contacts"
  | "crm.view_companies"
  | "crm.add_companies"
  | "crm.edit_companies"
  | "crm.archive_companies"
  | "crm.manage_relationships"
  // CRM registries (org-scope, non-delegatable — Slice 7)
  | "org.manage_contact_types"
  | "org.manage_company_types"
  // RFQ (office-scope unless noted; Slice 8)
  | "rfq.view"
  | "rfq.decide"
  | "rfq.match"
  | "opportunity.manage"
  | "bid.create"
  // Bids (Slice 9; office-scope for forward-compat, treated org-wide)
  | "bid.view"
  | "bid.edit"
  | "bid.archive"
  | "bid.manage_team"
  | "bid.manage_recipients"
  | "notes.add"
  | "notes.archive"
  | "reminders.create"
  | "reminders.complete"
  // Documents (Slice 9; office-scope for forward-compat)
  | "documents.view"
  | "documents.upload"
  | "documents.archive"
  | "documents.view_nda_protected"
  // Notifications (self-scope, non-delegatable — Slice 9)
  | "notifications.view"
  // Self (self-scope, non-delegatable)
  | "self.view_own_profile"
  | "self.edit_own_profile"
  | "self.complete_onboarding";

export interface PermissionDefinition {
  id: PermissionId;
  name: string;
  description: string;
  scope: PermissionScope;
  category: PermissionCategory;
  /** False = org-only. True = Office Admin may grant within own office. */
  delegatable: boolean;
}

export interface PermissionCategoryDefinition {
  key: PermissionCategory;
  name: string;
  description: string;
  /** Display order — lower renders first. */
  order: number;
}

// ---------- The catalog (21 entries) --------------------------------------

export const PERMISSION_CATALOG: readonly PermissionDefinition[] = [
  // ----- Organization (9) -------------------------------------------------
  {
    id: "org.manage_settings",
    name: "Manage organization settings",
    description: "Edit organization name, logo, address, timezone, defaults.",
    scope: "org",
    category: "Organization",
    delegatable: false,
  },
  {
    id: "org.manage_offices",
    name: "Manage office locations",
    description: "Add, edit, archive office locations.",
    scope: "org",
    category: "Organization",
    delegatable: false,
  },
  {
    id: "org.manage_office_types",
    name: "Manage office type vocabulary",
    description: "Add, rename, archive office types in the registry.",
    scope: "org",
    category: "Organization",
    delegatable: false,
  },
  {
    id: "org.manage_staff_roles",
    name: "Manage staff role vocabulary",
    description: "Add, rename, archive staff roles / job titles.",
    scope: "org",
    category: "Organization",
    delegatable: false,
  },
  {
    id: "org.manage_permission_templates",
    name: "Manage permission templates",
    description: "Create, edit, lock, archive permission templates.",
    scope: "org",
    category: "Organization",
    delegatable: false,
  },
  {
    id: "org.view_audit_logs",
    name: "View system audit logs",
    description: "Browse audit events across the system (Slice 6).",
    scope: "org",
    category: "Organization",
    delegatable: false,
  },
  {
    id: "org.view_margins",
    name: "View profit margins on bids",
    description: "Future-flagged; see margin gating on bid board (Slice 13).",
    scope: "org",
    category: "Organization",
    delegatable: false,
  },
  {
    id: "org.invite_users",
    name: "Invite users to the platform (org-level)",
    description: "Send invitations to any staff in any office.",
    scope: "org",
    category: "Organization",
    delegatable: false,
  },
  {
    id: "org.manage_permissions_global",
    name: "Edit any user's permissions",
    description: "Override permissions for users across all offices.",
    scope: "org",
    category: "Organization",
    delegatable: false,
  },
  // ----- Offices (9) ------------------------------------------------------
  {
    id: "office.view_staff",
    name: "View staff in this office",
    description: "List and view staff records assigned to the office.",
    scope: "office",
    category: "Offices",
    delegatable: true,
  },
  {
    id: "office.edit_staff",
    name: "Edit staff records in this office",
    description: "Update staff fields, role, profile picture, notes.",
    scope: "office",
    category: "Offices",
    delegatable: true,
  },
  {
    id: "office.add_staff",
    name: "Add new staff to this office",
    description: "Create new staff contacts in this office.",
    scope: "office",
    category: "Offices",
    delegatable: true,
  },
  {
    id: "office.archive_staff",
    name: "Archive staff in this office",
    description: "Archive / restore staff records in this office.",
    scope: "office",
    category: "Offices",
    delegatable: true,
  },
  {
    id: "office.invite_users",
    name: "Invite staff to the platform (from this office)",
    description: "Send invitations to staff in this office.",
    scope: "office",
    category: "Offices",
    delegatable: true,
  },
  {
    id: "office.manage_users",
    name: "Manage user accounts in this office",
    description: "Suspend / reactivate user accounts in this office.",
    scope: "office",
    category: "Offices",
    delegatable: true,
  },
  {
    id: "office.manage_office_users",
    name: "Edit other users' permissions in this office",
    description:
      "The 'Office Admin' delegation — required for Slice 5's per-user matrix edit mode on other users.",
    scope: "office",
    category: "Offices",
    delegatable: true,
  },
  {
    id: "office.view_office_settings",
    name: "View office settings",
    description: "Read-only access to own office's metadata.",
    scope: "office",
    category: "Offices",
    delegatable: true,
  },
  {
    id: "office.edit_office_settings",
    name: "Edit own office settings",
    description: "Update office name, type, address, phone for own office.",
    scope: "office",
    category: "Offices",
    delegatable: true,
  },
  // ----- CRM (9 office-scope) ---------------------------------------------
  // Slice 7 — `crm.*` are tagged office-scope for forward-compat with
  // later office-scoped CRM views, but Slice 7 treats them as org-wide.
  {
    id: "crm.view_contacts",
    name: "View CRM contacts",
    description: "List and view contact records.",
    scope: "office",
    category: "CRM",
    delegatable: true,
  },
  {
    id: "crm.add_contacts",
    name: "Add new contacts",
    description: "Create new contact records.",
    scope: "office",
    category: "CRM",
    delegatable: true,
  },
  {
    id: "crm.edit_contacts",
    name: "Edit contacts",
    description: "Update contact fields, types, methods.",
    scope: "office",
    category: "CRM",
    delegatable: true,
  },
  {
    id: "crm.archive_contacts",
    name: "Archive contacts",
    description: "Archive / restore contact records.",
    scope: "office",
    category: "CRM",
    delegatable: true,
  },
  {
    id: "crm.view_companies",
    name: "View CRM companies",
    description: "List and view company records.",
    scope: "office",
    category: "CRM",
    delegatable: true,
  },
  {
    id: "crm.add_companies",
    name: "Add new companies",
    description: "Create new company records.",
    scope: "office",
    category: "CRM",
    delegatable: true,
  },
  {
    id: "crm.edit_companies",
    name: "Edit companies",
    description: "Update company fields, offices, domains.",
    scope: "office",
    category: "CRM",
    delegatable: true,
  },
  {
    id: "crm.archive_companies",
    name: "Archive companies",
    description: "Archive / restore company records.",
    scope: "office",
    category: "CRM",
    delegatable: true,
  },
  {
    id: "crm.manage_relationships",
    name: "Manage contact relationships",
    description:
      "Move contacts between companies, edit relationship history.",
    scope: "office",
    category: "CRM",
    delegatable: true,
  },
  // ----- CRM registry management (2 org-scope, non-delegatable) -----------
  {
    id: "org.manage_contact_types",
    name: "Manage contact type vocabulary",
    description: "Add, rename, archive contact types in the registry.",
    scope: "org",
    category: "Organization",
    delegatable: false,
  },
  {
    id: "org.manage_company_types",
    name: "Manage company type vocabulary",
    description: "Add, rename, archive company types in the registry.",
    scope: "org",
    category: "Organization",
    delegatable: false,
  },
  // ----- RFQ (5 — Slice 8) ------------------------------------------------
  // Tagged office-scope for forward-compat with later office-scoped RFQ
  // views, but Slice 8 treats them as org-wide (mirrors Slice 7 CRM
  // doctrine). All delegatable.
  {
    id: "rfq.view",
    name: "View RFQ inbox and opportunities",
    description: "Browse mirrored RFQs and the opportunity board.",
    scope: "office",
    category: "RFQ",
    delegatable: true,
  },
  {
    id: "rfq.decide",
    name: "Decide on RFQs",
    description: "Accept or reject RFQs; change RFQ decision status.",
    scope: "office",
    category: "RFQ",
    delegatable: true,
  },
  {
    id: "rfq.match",
    name: "Match RFQs to CRM records",
    description:
      "Match RFQs to existing contacts or companies; create new CRM records from an RFQ.",
    scope: "office",
    category: "RFQ",
    delegatable: true,
  },
  {
    id: "opportunity.manage",
    name: "Manage opportunities",
    description:
      "Create, edit, rank, archive, hold opportunities; remove RFQs from opportunities.",
    scope: "office",
    category: "RFQ",
    delegatable: true,
  },
  {
    id: "bid.create",
    name: "Create bid records",
    description:
      "Create bids from opportunities or directly from RFQs (placeholder in Slice 8).",
    scope: "office",
    category: "RFQ",
    delegatable: true,
  },
  // ----- Bids (9 — Slice 9) -----------------------------------------------
  // Tagged office-scope for forward-compat with later office-scoped bid
  // views, but Slice 9 treats them as org-wide (mirrors Slice 7 CRM +
  // Slice 8 RFQ doctrine). All delegatable.
  {
    id: "bid.view",
    name: "View bids",
    description: "Browse the bid board and view bid detail pages.",
    scope: "office",
    category: "Bids",
    delegatable: true,
  },
  {
    id: "bid.edit",
    name: "Edit bids",
    description:
      "Edit bid title, metadata, project info, NDA flag, and change status.",
    scope: "office",
    category: "Bids",
    delegatable: true,
  },
  {
    id: "bid.archive",
    name: "Archive bids",
    description: "Archive and restore bid records.",
    scope: "office",
    category: "Bids",
    delegatable: true,
  },
  {
    id: "bid.manage_team",
    name: "Manage bid team",
    description: "Assign / change the estimator and assistant estimator on a bid.",
    scope: "office",
    category: "Bids",
    delegatable: true,
  },
  {
    id: "bid.manage_recipients",
    name: "Manage bid recipients",
    description: "Add / remove proposal recipient contacts on a bid.",
    scope: "office",
    category: "Bids",
    delegatable: true,
  },
  {
    id: "notes.add",
    name: "Add bid notes",
    description:
      "Add notes and categorized follow-up bubbles on bids. Polymorphic naming reserved for future entity types.",
    scope: "office",
    category: "Bids",
    delegatable: true,
  },
  {
    id: "notes.archive",
    name: "Archive bid notes",
    description: "Archive notes and follow-up bubbles on bids.",
    scope: "office",
    category: "Bids",
    delegatable: true,
  },
  {
    id: "reminders.create",
    name: "Create reminders",
    description: "Create personal or team reminders on bids.",
    scope: "office",
    category: "Bids",
    delegatable: true,
  },
  {
    id: "reminders.complete",
    name: "Complete reminders",
    description: "Mark reminders complete or reopen them.",
    scope: "office",
    category: "Bids",
    delegatable: true,
  },
  // ----- Documents (4 — Slice 9) ------------------------------------------
  {
    id: "documents.view",
    name: "View documents",
    description: "View documents attached to bids (and future entities).",
    scope: "office",
    category: "Documents",
    delegatable: true,
  },
  {
    id: "documents.upload",
    name: "Upload documents",
    description:
      "Upload new documents (metadata-only in prototype) and supersede existing ones.",
    scope: "office",
    category: "Documents",
    delegatable: true,
  },
  {
    id: "documents.archive",
    name: "Archive documents",
    description: "Archive and restore documents.",
    scope: "office",
    category: "Documents",
    delegatable: true,
  },
  {
    id: "documents.view_nda_protected",
    name: "View NDA-protected documents",
    description:
      "View documents on bids flagged as NDA-protected. View activity is audit-logged.",
    scope: "office",
    category: "Documents",
    delegatable: true,
  },
  // ----- Notifications (1 — Slice 9; self-scope) --------------------------
  {
    id: "notifications.view",
    name: "View own notifications",
    description:
      "View the in-app notification bell + dropdown. Default-on for every user.",
    scope: "self",
    category: "Self",
    delegatable: false,
  },
  // ----- Self (3) ---------------------------------------------------------
  {
    id: "self.view_own_profile",
    name: "View own profile",
    description: "View own user profile and staff record.",
    scope: "self",
    category: "Self",
    delegatable: false,
  },
  {
    id: "self.edit_own_profile",
    name: "Edit own profile",
    description: "Update own name, phone, profile picture.",
    scope: "self",
    category: "Self",
    delegatable: false,
  },
  {
    id: "self.complete_onboarding",
    name: "Complete profile onboarding",
    description: "Required to land on /onboard-profile post-invite.",
    scope: "self",
    category: "Self",
    delegatable: false,
  },
] as const;

// ---------- Categories ----------------------------------------------------

export const PERMISSION_CATEGORIES: readonly PermissionCategoryDefinition[] = [
  {
    key: "Organization",
    name: "Organization",
    description: "Org-wide capabilities. Org Admin only — not delegatable.",
    order: 1,
  },
  {
    key: "Offices",
    name: "Offices",
    description:
      "Office-scoped capabilities. Delegatable to Office Admins within their own office.",
    order: 2,
  },
  {
    key: "CRM",
    name: "CRM",
    description:
      "Contact and company CRM capabilities. Office-scoped for forward-compat; treated as org-wide in Slice 7.",
    order: 3,
  },
  {
    key: "RFQ",
    name: "RFQ",
    description:
      "RFQ inbox + opportunity + bid creation capabilities. Office-scoped for forward-compat; treated as org-wide in Slice 8.",
    order: 4,
  },
  {
    key: "Bids",
    name: "Bids",
    description:
      "Bid board, detail, notes, reminders, and team management. Office-scoped for forward-compat; treated as org-wide in Slice 9.",
    order: 5,
  },
  {
    key: "Documents",
    name: "Documents",
    description:
      "Document upload, archive, and NDA-protected view gating. Office-scoped for forward-compat; treated as org-wide in Slice 9.",
    order: 6,
  },
  {
    key: "Self",
    name: "Self",
    description:
      "Self-service capabilities. Every active user has these by default.",
    order: 7,
  },
] as const;

// ---------- Helpers -------------------------------------------------------

const CATALOG_BY_ID: Readonly<Record<string, PermissionDefinition>> =
  PERMISSION_CATALOG.reduce(
    (acc, def) => {
      acc[def.id] = def;
      return acc;
    },
    {} as Record<string, PermissionDefinition>,
  );

export function getPermissionById(
  id: PermissionId | string,
): PermissionDefinition | undefined {
  return CATALOG_BY_ID[id];
}

export function getPermissionsByScope(
  scope: PermissionScope,
): PermissionDefinition[] {
  return PERMISSION_CATALOG.filter((p) => p.scope === scope);
}

export function getPermissionsByCategory(
  category: PermissionCategory,
): PermissionDefinition[] {
  return PERMISSION_CATALOG.filter((p) => p.category === category);
}

// ---------- Stable template id constants ----------------------------------
//
// Exported here (not in the fixture file) so handlers + resolver + invite
// fallback can reference them without importing fixtures. Phase 0 fixtures
// reference these constants for the seeded 5 templates.

export const PERMISSION_TEMPLATE_ORG_ADMIN_ID = "tmpl-org-admin-default";
export const PERMISSION_TEMPLATE_ESTIMATING_MGR_ID =
  "tmpl-estimating-mgr-default";
export const PERMISSION_TEMPLATE_SALES_REP_ID = "tmpl-sales-rep-default";
export const PERMISSION_TEMPLATE_ESTIMATOR_ID = "tmpl-estimator-default";
export const PERMISSION_TEMPLATE_LINKED_USER_ID = "tmpl-linked-user-default";
