// lib/api/mock/stores/reminderStore.ts
//
// Slice 9 / Phase 0 — Polymorphic-ready reminder store. Slice 9 wires
// `parentType: 'bid'` only; the union is single-valued on the type for
// now, but the store API is shaped for forward-compat with future
// project / contact reminders (see PRD §6.5 + plan §2.3.5).
//
// Reminders are not append-only: they can be completed, uncompleted,
// updated, or archived. Slice 9 ships create + complete + uncomplete +
// archive helpers; update + reschedule wires in Phase 7.

import type { Reminder } from "@/lib/api/types";

let reminders: Reminder[] = [];
let nextSeq = 1;

function makeReminderId(): string {
  const id = `reminder-u-${String(nextSeq).padStart(3, "0")}`;
  nextSeq += 1;
  return id;
}

const ORG_ID = "org-001";

export interface AddReminderInput {
  id?: string;
  organizationId?: string;
  parentType: "bid";
  parentId: string;
  title: string;
  description?: string;
  dueAt: string;
  ownerType: "personal" | "team";
  /** Required when `ownerType === 'personal'`. */
  ownerUserId?: string;
  createdByUserId: string;
  createdAt?: string;
}

export type UpdateReminderPatch = Partial<
  Pick<Reminder, "title" | "description" | "dueAt" | "ownerType" | "ownerUserId">
>;

export const reminderStore = {
  getAll(): Reminder[] {
    return reminders;
  },
  list(): Reminder[] {
    return reminders;
  },
  getById(id: string): Reminder | undefined {
    return reminders.find((r) => r.id === id);
  },
  /** Sort: dueAt asc, with completed reminders at the bottom. */
  getByParent(args: {
    parentType: "bid";
    parentId: string;
    includeCompleted?: boolean;
    includeArchived?: boolean;
  }): Reminder[] {
    const filtered = reminders.filter((r) => {
      if (r.parentType !== args.parentType) return false;
      if (r.parentId !== args.parentId) return false;
      if (r.status === "archived" && !args.includeArchived) return false;
      if (r.completedAt && !args.includeCompleted) return false;
      return true;
    });
    return filtered.slice().sort((a, b) => {
      // Completed at bottom.
      const aDone = !!a.completedAt;
      const bDone = !!b.completedAt;
      if (aDone !== bDone) return aDone ? 1 : -1;
      // Then by dueAt asc.
      return a.dueAt < b.dueAt ? -1 : a.dueAt > b.dueAt ? 1 : 0;
    });
  },
  add(input: AddReminderInput): Reminder {
    const now = input.createdAt ?? new Date().toISOString();
    const reminder: Reminder = {
      id: input.id ?? makeReminderId(),
      organizationId: input.organizationId ?? ORG_ID,
      parentType: input.parentType,
      parentId: input.parentId,
      title: input.title,
      description: input.description,
      dueAt: input.dueAt,
      ownerType: input.ownerType,
      ownerUserId: input.ownerUserId,
      createdByUserId: input.createdByUserId,
      createdAt: now,
      updatedAt: now,
      status: "active",
    };
    reminders = [...reminders, reminder];
    return reminder;
  },
  update(id: string, patch: UpdateReminderPatch): Reminder | undefined {
    const idx = reminders.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const next: Reminder = {
      ...reminders[idx],
      ...patch,
      id: reminders[idx].id,
      updatedAt: new Date().toISOString(),
    };
    reminders = [...reminders.slice(0, idx), next, ...reminders.slice(idx + 1)];
    return next;
  },
  complete(id: string, completedByUserId: string): Reminder | undefined {
    const idx = reminders.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    const next: Reminder = {
      ...reminders[idx],
      completedAt: now,
      completedByUserId,
      updatedAt: now,
    };
    reminders = [...reminders.slice(0, idx), next, ...reminders.slice(idx + 1)];
    return next;
  },
  uncomplete(id: string): Reminder | undefined {
    const idx = reminders.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const next: Reminder = {
      ...reminders[idx],
      completedAt: undefined,
      completedByUserId: undefined,
      updatedAt: new Date().toISOString(),
    };
    reminders = [...reminders.slice(0, idx), next, ...reminders.slice(idx + 1)];
    return next;
  },
  setStatus(id: string, status: Reminder["status"]): Reminder | undefined {
    const idx = reminders.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const next: Reminder = {
      ...reminders[idx],
      status,
      archivedAt: status === "archived" ? new Date().toISOString() : undefined,
      updatedAt: new Date().toISOString(),
    };
    reminders = [...reminders.slice(0, idx), next, ...reminders.slice(idx + 1)];
    return next;
  },
  /**
   * Look up reminders currently past-due (or due-now) for a recipient
   * across all bids. Used by the lazy due-check on bid detail / panel
   * mount in Phase 8. Excludes completed + archived. Sort newest-due
   * first.
   */
  findDueForRecipient(args: {
    recipientUserId: string;
    asOf?: string;
  }): Reminder[] {
    const cutoff = args.asOf ?? new Date().toISOString();
    return reminders.filter((r) => {
      if (r.status !== "active") return false;
      if (r.completedAt) return false;
      if (r.ownerType === "personal" && r.ownerUserId !== args.recipientUserId)
        return false;
      // Team-owned reminders fire for any team member viewing; the caller
      // (Phase 8 dueCheck) joins to the bid team for scoping.
      return r.dueAt <= cutoff;
    });
  },
  __reset(): void {
    reminders = [];
    nextSeq = 1;
  },
};
