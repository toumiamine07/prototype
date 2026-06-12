// lib/hooks/useContacts.ts
//
// Slice 7 — Contact read + mutation hooks.
//   - Phase 0 shipped the read hooks (`useContacts`, `useContact`).
//   - Phase 4 adds the CRUD mutation hooks (`useAddContact`,
//     `useUpdateContact`, `useArchiveContact`, `useRestoreContact`).
//
// Cache invalidation discipline: every mutation invalidates BOTH
// `contactKeys.all` AND `contactRelationshipKeys.all` because Add /
// Archive can touch the relationship store atomically (initial current
// company assignment), and Archive preserves but soft-hides rows that
// other surfaces read (per PRD §5.5). Staff projection (`staffKeys`) is
// invalidated defensively when a staff-typed contact may be touched —
// the editor doesn't gate on contact type so we invalidate
// unconditionally.

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mockClient,
  type AddContactInput,
  type UpdateContactPatch,
} from "@/lib/api/mock/handlers";
import { contactRelationshipKeys } from "@/lib/hooks/useContactRelationships";
import { staffKeys } from "@/lib/hooks/useStaff";

export interface ContactListFilters {
  includeArchived?: boolean;
  contactTypeId?: string;
  currentCompanyId?: string;
}

export const contactKeys = {
  all: ["contacts"] as const,
  list: (filters: ContactListFilters = {}) =>
    [...contactKeys.all, "list", filters] as const,
  detail: (id: string) => [...contactKeys.all, "detail", id] as const,
};

export function useContacts(filters: ContactListFilters = {}) {
  return useQuery({
    queryKey: contactKeys.list(filters),
    queryFn: () => mockClient.listContacts(filters),
  });
}

export function useContact(id: string | undefined) {
  return useQuery({
    queryKey: id
      ? contactKeys.detail(id)
      : [...contactKeys.all, "detail", "none"],
    queryFn: () => mockClient.getContact(id as string),
    enabled: !!id,
  });
}

/** Cross-namespace invalidation helper — mutations touch contacts (always)
 *  + relationships (when current-company is set on add) + staff projection
 *  (when a staff-typed contact is touched). Invalidating all three keeps
 *  every surface coherent. */
function invalidateContactCaches(
  qc: ReturnType<typeof useQueryClient>,
  contactId?: string,
) {
  qc.invalidateQueries({ queryKey: contactKeys.all });
  if (contactId) {
    qc.invalidateQueries({ queryKey: contactKeys.detail(contactId) });
  }
  qc.invalidateQueries({ queryKey: contactRelationshipKeys.all });
  qc.invalidateQueries({ queryKey: staffKeys.all });
}

export function useAddContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: AddContactInput & { actorUserId?: string | null },
    ) => {
      const { actorUserId, ...rest } = input;
      return mockClient.addContact(rest, actorUserId ?? null);
    },
    onSuccess: (data) => {
      invalidateContactCaches(qc, data?.id);
    },
  });
}

export function useUpdateContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      patch: UpdateContactPatch;
      actorUserId?: string | null;
    }) =>
      mockClient.updateContact(args.id, args.patch, args.actorUserId ?? null),
    onSuccess: (_data, vars) => {
      invalidateContactCaches(qc, vars.id);
    },
  });
}

export function useArchiveContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      arg: string | { id: string; actorUserId?: string | null },
    ) => {
      if (typeof arg === "string") return mockClient.archiveContact(arg);
      return mockClient.archiveContact(arg.id, arg.actorUserId ?? null);
    },
    onSuccess: (_data, arg) => {
      const id = typeof arg === "string" ? arg : arg.id;
      invalidateContactCaches(qc, id);
    },
  });
}

export function useRestoreContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      arg: string | { id: string; actorUserId?: string | null },
    ) => {
      if (typeof arg === "string") return mockClient.restoreContact(arg);
      return mockClient.restoreContact(arg.id, arg.actorUserId ?? null);
    },
    onSuccess: (_data, arg) => {
      const id = typeof arg === "string" ? arg : arg.id;
      invalidateContactCaches(qc, id);
    },
  });
}
