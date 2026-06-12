// app/(app)/rfqs/inbox/_components/RFQMatchBadge.tsx
//
// Slice 8 / Phase 2 — Match confidence badge for the RFQ Inbox.
//
// Reusable: Phase 3 RFQ detail page will mount the same component on
// the RFQ header card + matched-parties card. Lives under the inbox
// `_components/` folder for now (only consumer) — moves to a shared
// location if Phase 3 needs it from a non-sibling route.
//
// Variant map (per PRD §4.1, adjusted to available shadcn Badge
// variants — no hex codes):
//   - exact     → solid (Badge variant="default"; primary/green-positive)
//                 + `BadgeCheck` icon. "Exact match" tooltip via native
//                 `title` so the badge stays accessible without a
//                 Tooltip wrapper.
//   - likely    → secondary muted positive + `Check` icon. "Likely match"
//   - possible  → outline + `HelpCircle` icon. "Possible match — review"
//   - unmatched → outline destructive-toned + `XCircle` icon.
//                 "Unmatched"
//
// We pass `confidence={undefined}` as "unmatched" defensively (the type
// allows undefined; some seeded rows in early prototypes lacked the
// field).

"use client";

import { Badge } from "@/components/ui/badge";
import { BadgeCheck, Check, HelpCircle, XCircle } from "lucide-react";
import type { MatchConfidence } from "@/lib/api/types";

interface RFQMatchBadgeProps {
  confidence: MatchConfidence | undefined;
  className?: string;
}

export function RFQMatchBadge({ confidence, className }: RFQMatchBadgeProps) {
  const effective: MatchConfidence = confidence ?? "unmatched";

  switch (effective) {
    case "exact":
      return (
        <Badge
          variant="default"
          className={className}
          title="Exact match — sender email matches a known contact."
        >
          <BadgeCheck aria-hidden="true" />
          Exact
        </Badge>
      );
    case "likely":
      return (
        <Badge
          variant="secondary"
          className={className}
          title="Likely match — sender domain matches a known company."
        >
          <Check aria-hidden="true" />
          Likely
        </Badge>
      );
    case "possible":
      return (
        <Badge
          variant="outline"
          className={className}
          title="Possible match — partial signal. Review and confirm."
        >
          <HelpCircle aria-hidden="true" />
          Possible
        </Badge>
      );
    case "unmatched":
    default:
      return (
        <Badge
          variant="outline"
          className={
            "text-muted-foreground" + (className ? ` ${className}` : "")
          }
          title="Unmatched — no known contact or company. Match or create a new record."
        >
          <XCircle aria-hidden="true" />
          Unmatched
        </Badge>
      );
  }
}
