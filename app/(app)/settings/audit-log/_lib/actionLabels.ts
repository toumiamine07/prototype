// app/(app)/settings/audit-log/_lib/actionLabels.ts
//
// Slice 6 / Phase 1 — Action kind → human-readable label map.
//
// Centralizes the mapping so the list (Phase 1) and the detail page
// (Phase 2) speak the same language. The Slice 6 PRD does not specify
// every label verbatim; the mapping below covers the 44 known kinds
// from the `// AUDIT: kind=...` comment markers in
// `lib/api/mock/handlers.ts` (Slice 1-5 marker baseline) plus the
// `onboarding.completed` substitute and the `user.state_transition`
// substitute used by the seeded audit fixtures.
//
// Defensive fallback: any kind missing from this map returns the raw
// kind string (e.g., `unknown.future.kind` → `unknown.future.kind`).
// This protects against future Slice 7+ kinds shipping before the map
// is updated; the row stays readable rather than blank.

const ACTION_LABELS: Record<string, string> = {
  // ----- Organization / onboarding -----------------------------------
  "onboarding.completed": "Completed onboarding",
  "org.updated": "Updated organization",

  // ----- Office ------------------------------------------------------
  "office.created": "Created office",
  "office.updated": "Updated office",
  "office.archived": "Archived office",
  "office.restored": "Restored office",
  "office.note_added": "Added office note",

  // ----- Office types ------------------------------------------------
  "office_type.created": "Created office type",
  "office_type.renamed": "Renamed office type",
  "office_type.archived": "Archived office type",
  "office_type.restored": "Restored office type",

  // ----- Staff -------------------------------------------------------
  "staff.created": "Created staff contact",
  "staff.updated": "Updated staff contact",
  "staff.archived": "Archived staff contact",
  "staff.restored": "Restored staff contact",
  "staff.note_added": "Added staff note",
  "staff.office_changed": "Changed staff office",
  "staff.inactive_set": "Marked staff inactive",

  // ----- Staff roles -------------------------------------------------
  "staff_role.created": "Created staff role",
  "staff_role.renamed": "Renamed staff role",
  "staff_role.archived": "Archived staff role",
  "staff_role.restored": "Restored staff role",

  // ----- Users -------------------------------------------------------
  "user.created": "Created user",
  "user.profile_updated": "Updated user profile",
  "user.state_transition": "Changed user state",
  "user.suspended": "Suspended user",
  "user.reactivated": "Reactivated user",
  "user.template_changed": "Changed user permission template",
  "user.activated": "Activated user",
  "user.profile_completed": "Completed user profile",

  // ----- Invitations -------------------------------------------------
  "invitation.created": "Sent invitation",
  "invitation.cancelled": "Cancelled invitation",
  "invitation.resent": "Resent invitation",
  "invitation.accepted": "Accepted invitation",
  "invitation.activated": "Activated invitation",

  // ----- Permission templates ----------------------------------------
  "permission_template.created": "Created permission template",
  "permission_template.renamed": "Renamed permission template",
  "permission_template.archived": "Archived permission template",
  "permission_template.restored": "Restored permission template",
  "permission_template.updated": "Updated permission template",
  "permission_template.lock_changed": "Changed permission template lock",
  "permission_template.set_as_default": "Set permission template default role",

  // ----- User permission overrides -----------------------------------
  "user_permission.direct_override_set": "Set direct permission override",
  "user_permission.direct_override_cleared": "Cleared direct permission override",

  // ----- Slice 7 — Contact / Company CRM (Phase 0+1 adds the Contact
  //   kinds via the rewired staff handlers; Phase 2-9 ship the remainder).
  "contact.created": "Added contact",
  "contact.updated": "Updated contact",
  "contact.archived": "Archived contact",
  "contact.restored": "Restored contact",
  "contact.note_added": "Added contact note",
  "contact.relationship_changed": "Moved contact between companies",
  "company.created": "Added company",
  "company.updated": "Updated company",
  "company.archived": "Archived company",
  "company.restored": "Restored company",
  "company.note_added": "Added company note",
  "company_office.created": "Added company office",
  "company_office.updated": "Updated company office",
  "company_office.archived": "Archived company office",
  "company_office.restored": "Restored company office",
  "company_office.note_added": "Added company office note",
  "company_domain.added": "Added company email domain",
  "company_domain.removed": "Removed company email domain",
  "contact_type.created": "Created contact type",
  "contact_type.renamed": "Renamed contact type",
  "contact_type.archived": "Archived contact type",
  "contact_type.restored": "Restored contact type",
  "company_type.created": "Created company type",
  "company_type.renamed": "Renamed company type",
  "company_type.archived": "Archived company type",
  "company_type.restored": "Restored company type",

  // ----- Slice 8 — RFQ / Opportunity / Bid -----------------------------
  // Phase 0 pre-stages the labels so Phases 2-7 mutation handlers + the
  // viewer detail page render correctly the moment a marker fires. The
  // emissions themselves land alongside the dialog wiring in later
  // phases; Phase 0 ships 0 new emitAudit call sites (marker baseline
  // unchanged at the existing 70/40 counts).
  "rfq.mirrored": "Mirrored RFQ",
  "rfq.matched": "Matched RFQ",
  "rfq.unmatched": "RFQ unmatched",
  "rfq.note_added": "Added RFQ note",
  "rfq.added_to_opportunity": "Added RFQ to opportunity",
  "rfq.removed_from_opportunity": "Removed RFQ from opportunity",
  "rfq.rejected": "Rejected RFQ",
  "rfq.accepted": "Accepted RFQ (created bid directly)",
  "opportunity.created": "Created opportunity",
  "opportunity.updated": "Updated opportunity",
  "opportunity.ranked": "Re-ranked opportunity",
  "opportunity.note_added": "Added opportunity note",
  "opportunity.status_changed": "Changed opportunity status",
  "opportunity.converted_to_bid": "Converted opportunity to bid",
  "opportunity.archived": "Archived opportunity",
  "opportunity.restored": "Restored opportunity",
  "bid.created_from_opportunity": "Created bid from opportunity",
  "bid.created_direct": "Created bid directly from RFQ",
  "contact.created_from_rfq": "Created contact from RFQ",
  "company.created_from_rfq": "Created company from RFQ",

  // ----- Slice 9 — Bids / Documents / Notes / Reminders / Notifications -
  // Phase 0 pre-stages the labels so the viewer renders cleanly the
  // moment a Phase 5-8 mutation handler fires the marker. Phase 0+1
  // ships ZERO new emit call sites in handlers.ts — kinds become "live"
  // as the later phases wire dialogs. Marker baseline stays at 88
  // unique kinds in handlers.ts after Phase 0+1 (labels here are
  // forward-staging only).
  "bid.created": "Created bid",
  "bid.updated": "Updated bid",
  "bid.status_changed": "Changed bid status",
  "bid.archived": "Archived bid",
  "bid.restored": "Restored bid",
  "bid.estimator_changed": "Changed bid estimator",
  "bid.recipient_added": "Added bid recipient",
  "bid.recipient_removed": "Removed bid recipient",
  "bid.team_member_added": "Added bid team member",
  "bid.team_member_removed": "Removed bid team member",
  "document.uploaded": "Uploaded document",
  "document.archived": "Archived document",
  "document.restored": "Restored document",
  "document.superseded": "Superseded document",
  "document.nda_viewed": "Viewed NDA-protected document",
  "bid_note.added": "Added bid note",
  "bid_note.archived": "Archived bid note",
  "bid_followup.added": "Added bid follow-up",
  "bid_followup.archived": "Archived bid follow-up",
  "reminder.created": "Created reminder",
  "reminder.completed": "Completed reminder",
  "reminder.uncompleted": "Reopened reminder",
  "reminder.updated": "Updated reminder",
  "reminder.archived": "Archived reminder",
  "notification.created": "Created notification",
  "notification.read": "Read notification",
};

/**
 * Resolve a human-readable label for an audit event kind. Defensive
 * fallback returns the raw kind verbatim when the map has no entry —
 * keeps the row scannable when Slice 7+ ships a new kind before this
 * map is updated.
 */
export function labelForKind(kind: string): string {
  return ACTION_LABELS[kind] ?? kind;
}

/**
 * Source modules expected by the Phase 1 viewer filter bar. Hardcoded
 * per the Phase 1 task spec — sourced from the marker baseline +
 * `system` for seeded events that don't have an originating user actor.
 *
 * If a future slice introduces a new source string, the viewer will
 * still render rows that carry it, but the filter bar will not list it
 * until this constant is extended.
 */
export const KNOWN_SOURCES = [
  "onboarding",
  "offices",
  "permissions",
  "invitations",
  "staff",
  "system",
  // Slice 6 / Phase 6 — "Fire test audit event" button on /debug emits
  // events with source 'debug'. Surfacing it as a filter option lets
  // PMs slice the demo events out of the historical stream.
  "debug",
  // Slice 8 — RFQ + Bid module owners. Emissions begin in Phases 2-7.
  "rfqs",
  "bids",
  // Slice 9 — Documents + Notifications module owners. Emissions begin
  // in Phases 6 + 8 alongside their respective UI surfaces. Pre-staged
  // here so the filter Select offers the option from Phase 0 onward.
  "documents",
  "notifications",
] as const;

export type KnownSource = (typeof KNOWN_SOURCES)[number];

/**
 * Entity types expected by the Phase 1 viewer filter bar. Hardcoded per
 * the Phase 1 task spec. Aligned with the `entityType` strings the
 * seeded fixtures + going-forward handlers emit.
 */
export const KNOWN_ENTITY_TYPES = [
  { value: "office", label: "Office" },
  { value: "office_type", label: "Office Type" },
  { value: "staff", label: "Staff" },
  { value: "staff_role", label: "Staff Role" },
  { value: "user", label: "User" },
  { value: "invitation", label: "Invitation" },
  { value: "permission_template", label: "Permission Template" },
  { value: "user_permission", label: "User Permission" },
  { value: "organization", label: "Organization" },
  // Slice 7 — Contact / Company CRM entity types (Phase 0+1 emits
  // `contact` via rewired staff handlers; the other three start emitting
  // in Phases 2-9, but listing them in the filter now preempts the work).
  { value: "contact", label: "Contact" },
  { value: "company", label: "Company" },
  { value: "company_office", label: "Company Office" },
  { value: "contact_type", label: "Contact Type" },
  { value: "company_type", label: "Company Type" },
  // Slice 8 — RFQ / Opportunity / Bid entity types. Pre-staged in
  // Phase 0; emissions begin in Phases 2-7 alongside the dialog wiring.
  { value: "rfq", label: "RFQ" },
  { value: "opportunity", label: "Opportunity" },
  { value: "bid", label: "Bid" },
  // Slice 9 — Bid documents / notes / follow-ups / reminders /
  // notifications / status transitions. Pre-staged in Phase 0; emissions
  // begin in Phases 5-8 alongside the dialog wiring.
  { value: "document", label: "Document" },
  { value: "bid_note", label: "Bid Note" },
  { value: "bid_followup", label: "Bid Follow-Up" },
  { value: "reminder", label: "Reminder" },
  { value: "notification", label: "Notification" },
  { value: "bid_status_transition", label: "Bid Status Transition" },
] as const;

/** Human-readable label for an entity type. Falls back to the raw value. */
export function labelForEntityType(entityType: string): string {
  return (
    KNOWN_ENTITY_TYPES.find((e) => e.value === entityType)?.label ?? entityType
  );
}
