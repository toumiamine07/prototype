// app/(app)/bids/[id]/_components/BidRemindersPanel.tsx
//
// Slice 9 / Phase 7 — Reminders panel (P7).
//
// Per-bid personal + team reminders with checkbox completion + edit +
// "Show completed" toggle. Reminders sorted by dueAt asc (upcoming
// first); overdue + uncompleted rows render with a red tint.
//
// Permission gating (Phase 0+1 matrix):
//   - canManageReminders (`reminders.create`) → Add + Edit affordances
//   - canCompleteReminders (`reminders.complete`) → checkbox toggle
// Org Admin, Estimating Manager, Estimator, Sales Rep all have both.
// Linked User has neither.

"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { MoreVertical, Plus, Users } from "lucide-react";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSession } from "@/components/app/session/SessionProvider";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useUsers } from "@/lib/hooks/useUsers";
import {
  useCompleteReminder,
  useReminders,
  useUncompleteReminder,
} from "@/lib/hooks/useReminders";
import { canCompleteReminders, canManageReminders } from "@/lib/roles";
import {
  formatAbsoluteTime,
  formatRelativeTime,
} from "@/lib/format/relativeTime";
import type { Bid, Reminder, User } from "@/lib/api/types";
import { ReminderDialog } from "./ReminderDialog";

interface BidRemindersPanelProps {
  bid: Bid;
}

export function BidRemindersPanel({ bid }: BidRemindersPanelProps) {
  const { permissions } = useEffectivePermissions();
  const [showCompleted, setShowCompleted] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);

  const remindersQuery = useReminders({
    parentType: "bid",
    parentId: bid.id,
    includeCompleted: showCompleted,
  });
  const usersQuery = useUsers();

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of usersQuery.data ?? []) map.set(u.id, u);
    return map;
  }, [usersQuery.data]);

  const canManage = !!permissions && canManageReminders(permissions);
  const canToggle = !!permissions && canCompleteReminders(permissions);

  const reminders = remindersQuery.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Reminders</CardTitle>
        <CardDescription>
          Personal or team reminders for this bid. Due dates surface as
          notifications when their time comes.
        </CardDescription>
        {canManage ? (
          <CardAction>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setAddOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Add reminder
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={showCompleted}
              onChange={(e) => setShowCompleted(e.target.checked)}
            />
            Show completed
          </label>
          {reminders.length > 0 ? (
            <span className="text-[11px] text-muted-foreground">
              {reminders.length} reminder{reminders.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>

        {remindersQuery.isPending ? (
          <RemindersSkeleton />
        ) : reminders.length === 0 ? (
          <p className="text-xs italic text-muted-foreground">
            No reminders yet.{" "}
            {canManage
              ? "Use 'Add reminder' to track follow-ups, deadlines, or actions."
              : ""}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {reminders.map((r) => (
              <ReminderRow
                key={r.id}
                reminder={r}
                owner={r.ownerUserId ? usersById.get(r.ownerUserId) : undefined}
                canToggle={canToggle}
                canManage={canManage}
                onEdit={() => setEditing(r)}
              />
            ))}
          </ul>
        )}
      </CardContent>

      {canManage ? (
        <ReminderDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          bid={bid}
          mode={{ kind: "add" }}
        />
      ) : null}
      {canManage && editing ? (
        <ReminderDialog
          open={!!editing}
          onOpenChange={(next) => {
            if (!next) setEditing(null);
          }}
          bid={bid}
          mode={{ kind: "edit", reminder: editing }}
        />
      ) : null}
    </Card>
  );
}

function ReminderRow({
  reminder,
  owner,
  canToggle,
  canManage,
  onEdit,
}: {
  reminder: Reminder;
  owner: User | undefined;
  canToggle: boolean;
  canManage: boolean;
  onEdit: () => void;
}) {
  const { currentUser } = useSession();
  const complete = useCompleteReminder();
  const uncomplete = useUncompleteReminder();

  // Pin "now" per mount — React purity rules forbid Date.now() in
  // render bodies. The overdue tint may go stale until the next refetch
  // or re-mount; acceptable for a prototype.
  const [now] = useState<number>(() => Date.now());

  const isCompleted = !!reminder.completedAt;
  const dueDate = new Date(reminder.dueAt);
  const isOverdue = !isCompleted && dueDate.getTime() <= now;

  const ownerName =
    reminder.ownerType === "team"
      ? "Team"
      : owner
        ? `${owner.firstName} ${owner.lastName}`.trim()
        : "Personal";

  async function handleToggle(next: boolean) {
    if (!currentUser) return;
    try {
      if (next) {
        await complete.mutateAsync({
          id: reminder.id,
          actingUserId: currentUser.id,
          actorUserId: currentUser.id,
        });
        toast.success("Reminder completed.");
      } else {
        await uncomplete.mutateAsync({
          id: reminder.id,
          actorUserId: currentUser.id,
        });
        toast.success("Reminder reopened.");
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not update the reminder. Please try again.",
      );
    }
  }

  const pending = complete.isPending || uncomplete.isPending;

  return (
    <li
      className={[
        "flex items-start gap-3 rounded-md border px-3 py-2",
        isOverdue ? "border-red-300 bg-red-50/60" : "bg-muted/30",
      ].join(" ")}
    >
      <input
        type="checkbox"
        checked={isCompleted}
        disabled={!canToggle || pending}
        onChange={(e) => void handleToggle(e.target.checked)}
        className="mt-1"
        aria-label={
          isCompleted ? "Mark reminder incomplete" : "Mark reminder complete"
        }
      />
      <div className="min-w-0 flex-1">
        <p
          className={[
            "text-sm font-medium",
            isCompleted ? "text-muted-foreground line-through" : "",
          ].join(" ")}
        >
          {reminder.title}
        </p>
        {reminder.description ? (
          <p className="mt-0.5 whitespace-pre-wrap break-words text-xs text-muted-foreground">
            {reminder.description}
          </p>
        ) : null}
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
          <time
            dateTime={reminder.dueAt}
            title={formatAbsoluteTime(reminder.dueAt)}
            className={
              isOverdue
                ? "font-medium text-red-700"
                : "text-muted-foreground"
            }
          >
            {isOverdue ? "Overdue · " : "Due "}
            {formatRelativeTime(reminder.dueAt)}
          </time>
          <Badge variant="secondary" className="gap-1">
            {reminder.ownerType === "team" ? (
              <Users className="h-3 w-3" />
            ) : null}
            {ownerName}
          </Badge>
        </div>
      </div>
      {canManage ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Reminder actions"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[popup-open]:bg-accent data-[popup-open]:text-foreground"
          >
            <MoreVertical className="size-4" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[8rem]">
            <DropdownMenuItem onClick={() => onEdit()}>
              Edit
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </li>
  );
}

function RemindersSkeleton() {
  return (
    <div className="space-y-2">
      <div className="h-12 animate-pulse rounded-md border bg-muted/30" />
      <div className="h-12 animate-pulse rounded-md border bg-muted/30" />
    </div>
  );
}
