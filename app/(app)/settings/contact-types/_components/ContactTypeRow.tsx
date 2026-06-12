// app/(app)/settings/contact-types/_components/ContactTypeRow.tsx
//
// Slice 7 / Phase 8 — single contact-type card in the registry list.
// Mirrors `OfficeTypeRow` (Slice 2 / Phase 6) 1:1 with contact-type
// substitutions:
//   - Usage count copy: "N contacts use this type" / "Not in use"
//     (computed by parent from `useContacts()` filtered on
//     `contactTypeIds.includes(typeId)`).
//   - Last-active guard hint: "This is the only active contact type.
//     Add another type first." (Phase 8 task brief tooltip wording).
//   - Restore mutation passes `actorUserId` from the session so the
//     `contact_type.restored` AUDIT marker carries the actor.
//
// Kebab menu items:
//   - Rename (always)
//   - Archive (active rows; DISABLED with tooltip when this is the only
//             active type; handler also throws as backstop)
//   - Restore (archived rows; direct mutation, no confirm)

"use client";

import { toast } from "sonner";
import { MoreVertical } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRestoreContactType } from "@/lib/hooks/useContactTypes";
import { useSession } from "@/components/app/session/SessionProvider";
import type { ContactType } from "@/lib/api/types";

interface ContactTypeRowProps {
  contactType: ContactType;
  /** Count of contacts whose `contactTypeIds` includes this type id. */
  usageCount: number;
  /** True when this type is the only active type in the registry —
   *  disables the Archive item with a hint per AC-20. */
  isOnlyActiveType: boolean;
  onRename: (type: ContactType) => void;
  onArchive: (type: ContactType) => void;
}

export function ContactTypeRow({
  contactType,
  usageCount,
  isOnlyActiveType,
  onRename,
  onArchive,
}: ContactTypeRowProps) {
  const isArchived = contactType.status === "archived";
  const restore = useRestoreContactType();
  const { currentUser } = useSession();

  async function handleRestore() {
    try {
      await restore.mutateAsync({
        id: contactType.id,
        actorUserId: currentUser?.id ?? null,
      });
      toast.success("Contact type restored.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not restore the contact type. Please try again.",
      );
    }
  }

  const archiveDisabled = isOnlyActiveType && !isArchived;
  const archiveHint = archiveDisabled
    ? "This is the only active contact type. Add another type first."
    : undefined;

  return (
    <Card className={isArchived ? "border-dashed bg-muted/20" : ""}>
      <CardContent className="space-y-3 px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className={
                  isArchived
                    ? "text-base font-medium text-muted-foreground"
                    : "text-base font-semibold tracking-tight"
                }
              >
                {contactType.name}
              </h3>
              <StatusBadge isArchived={isArchived} />
              {contactType.isSeeded ? <SeededBadge /> : null}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatUsageLabel(usageCount)}
            </p>
          </div>
          <div className="flex shrink-0 items-center">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Actions for ${contactType.name}`}
                className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[popup-open]:bg-accent data-[popup-open]:text-foreground"
              >
                <MoreVertical className="size-4" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[10rem]">
                <DropdownMenuItem
                  onClick={() => onRename(contactType)}
                  disabled={restore.isPending}
                >
                  Rename
                </DropdownMenuItem>
                {isArchived ? (
                  <DropdownMenuItem
                    onClick={handleRestore}
                    disabled={restore.isPending}
                  >
                    {restore.isPending ? "Restoring..." : "Restore"}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onClick={() => onArchive(contactType)}
                    disabled={archiveDisabled || restore.isPending}
                    title={archiveHint}
                    variant="destructive"
                  >
                    Archive
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function formatUsageLabel(count: number): string {
  if (count === 0) return "Not in use";
  if (count === 1) return "1 contact uses this type";
  return `${count} contacts use this type`;
}

function StatusBadge({ isArchived }: { isArchived: boolean }) {
  if (isArchived) {
    return (
      <Badge
        variant="outline"
        className="text-[10px] uppercase tracking-wide"
      >
        Archived
      </Badge>
    );
  }
  return (
    <Badge
      variant="secondary"
      className="text-[10px] uppercase tracking-wide"
    >
      Active
    </Badge>
  );
}

function SeededBadge() {
  return (
    <Badge
      variant="outline"
      className="text-[10px] uppercase tracking-wide text-muted-foreground"
      title="Shipped as part of the default contact-type vocabulary. Can still be renamed or archived."
    >
      Seeded
    </Badge>
  );
}
