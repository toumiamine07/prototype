// lib/api/mock/handlers.ts
//
// FACADE BARREL.
//
// `mockClient` — the single import surface for all mock reads/writes.
// Lite mode: hooks call this directly, no ApiClient interface, no envelope.
// Every mutation handler carries an `// AUDIT: kind=<event>` comment marker
// per per-slice PRD §9.4. Lite mode does NOT emit audit events; the markers
// pin down where a real-build audit emission would land.
//
// The 5293-line monolith was split into per-domain modules under
// `./handlers/` to speed up TypeScript + Turbopack incremental compile
// times. Importers that say `import { mockClient } from "@/lib/api/mock/handlers"`
// don't need to change — this file rebuilds `mockClient` by spreading every
// domain namespace, and re-exports every named symbol (error constants,
// helper input/patch types, etc.) so non-mockClient named imports keep
// resolving from the same path.

import * as users from "./handlers/users";
import * as invitations from "./handlers/invitations";
import * as organization from "./handlers/organization";
import * as offices from "./handlers/offices";
import * as officeTypes from "./handlers/officeTypes";
import * as staff from "./handlers/staff";
import * as staffRoles from "./handlers/staffRoles";
import * as permissions from "./handlers/permissions";
import * as auditAndErrors from "./handlers/auditAndErrors";
import * as dev from "./handlers/dev";
import * as crmReads from "./handlers/crmReads";
import * as contacts from "./handlers/contacts";
import * as companies from "./handlers/companies";
import * as contactTypes from "./handlers/contactTypes";
import * as companyTypes from "./handlers/companyTypes";
import * as rfqsReads from "./handlers/rfqsReads";
import * as documents from "./handlers/documents";
import * as bidPanelsReads from "./handlers/bidPanelsReads";
import * as notifications from "./handlers/notifications";
import * as rfqs from "./handlers/rfqs";
import * as bids from "./handlers/bids";
import * as opportunities from "./handlers/opportunities";
import * as addenda from "./handlers/addenda";

// Re-export every named symbol from each domain module so importers
// that pull constants / helper types directly off this path (rather than
// off `mockClient`) keep resolving unchanged.
export * from "./handlers/users";
export type * from "./handlers/users";
export * from "./handlers/invitations";
export type * from "./handlers/invitations";
export * from "./handlers/organization";
export type * from "./handlers/organization";
export * from "./handlers/offices";
export type * from "./handlers/offices";
export * from "./handlers/officeTypes";
export type * from "./handlers/officeTypes";
export * from "./handlers/staff";
export type * from "./handlers/staff";
export * from "./handlers/staffRoles";
export type * from "./handlers/staffRoles";
export * from "./handlers/permissions";
export type * from "./handlers/permissions";
export * from "./handlers/auditAndErrors";
export type * from "./handlers/auditAndErrors";
export * from "./handlers/dev";
export type * from "./handlers/dev";
export * from "./handlers/crmReads";
export type * from "./handlers/crmReads";
export * from "./handlers/contacts";
export type * from "./handlers/contacts";
export * from "./handlers/companies";
export type * from "./handlers/companies";
export * from "./handlers/contactTypes";
export type * from "./handlers/contactTypes";
export * from "./handlers/companyTypes";
export type * from "./handlers/companyTypes";
export * from "./handlers/rfqsReads";
export type * from "./handlers/rfqsReads";
export * from "./handlers/documents";
export type * from "./handlers/documents";
export * from "./handlers/bidPanelsReads";
export type * from "./handlers/bidPanelsReads";
export * from "./handlers/notifications";
export type * from "./handlers/notifications";
export * from "./handlers/rfqs";
export type * from "./handlers/rfqs";
export * from "./handlers/bids";
export type * from "./handlers/bids";
export * from "./handlers/opportunities";
export type * from "./handlers/opportunities";
export * from "./handlers/addenda";
export type * from "./handlers/addenda";

export const mockClient = {
  ...users,
  ...invitations,
  ...organization,
  ...offices,
  ...officeTypes,
  ...staff,
  ...staffRoles,
  ...permissions,
  ...auditAndErrors,
  ...dev,
  ...crmReads,
  ...contacts,
  ...companies,
  ...contactTypes,
  ...companyTypes,
  ...rfqsReads,
  ...documents,
  ...bidPanelsReads,
  ...notifications,
  ...rfqs,
  ...bids,
  ...opportunities,
  ...addenda,
};

export type MockClient = typeof mockClient;

// Re-export step type for convenience (preserved from the original).
export type { OnboardingStep } from "@/lib/api/types";
