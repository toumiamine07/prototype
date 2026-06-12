// lib/rfq/rejectDraft.ts
//
// Slice 8 / Phase 0 — Pure reject-email draft composer.
//
// Per Slice 8 PRD §5.7. Tokens resolved at compose time; UI surfaces the
// result in editable subject + body inputs. The system NEVER sends this
// email automatically (doctrine reminder on M3).
//
// PURE FUNCTION. No side effects.

import type { Organization, RFQ, User } from "@/lib/api/types";

export interface ComposeRejectEmailInput {
  rfq: RFQ;
  currentUser?: Pick<User, "firstName" | "lastName"> | null;
  organization?: Pick<Organization, "name" | "legalName"> | null;
}

export interface RejectDraft {
  subject: string;
  body: string;
}

function stripReplyPrefixes(s: string): string {
  let out = (s ?? "").trim();
  for (;;) {
    const next = out.replace(/^\s*(re|fwd?|fw)\s*:\s*/i, "");
    if (next === out) break;
    out = next;
  }
  return out;
}

function extractBracketedKeyword(subject: string): string | null {
  const m = /\[([^\]]+)\]/.exec(subject ?? "");
  if (!m) return null;
  const inner = m[1].trim();
  return inner.length > 0 ? inner : null;
}

export function composeRejectEmail(input: ComposeRejectEmailInput): RejectDraft {
  const { rfq, currentUser, organization } = input;

  const cleanSubject = stripReplyPrefixes(rfq.subject ?? "") || "your bid request";
  const subject = `Re: ${cleanSubject}`;

  const senderName = (rfq.senderName ?? "").trim() || "there";

  // Project topic: bracketed keyword → cleaned subject → fallback.
  const bracket = extractBracketedKeyword(rfq.subject ?? "");
  const projectTopic =
    bracket || cleanSubject || "this project";

  const userFirst = currentUser?.firstName?.trim() ?? "";
  const userLast = currentUser?.lastName?.trim() ?? "";
  const userName =
    userFirst || userLast
      ? `${userFirst}${userFirst && userLast ? " " : ""}${userLast}`
      : "Red Cedar team";

  const orgName =
    (organization?.name && organization.name.trim()) ||
    (organization?.legalName && organization.legalName.trim()) ||
    "Red Cedar Steel";

  const body =
    `Hi ${senderName},\n\n` +
    `Thank you for reaching out about ${projectTopic}. After review, we won't be able to participate in this bid at this time.\n\n` +
    `We appreciate the opportunity and look forward to future projects.\n\n` +
    `Best regards,\n${userName}\n${orgName}`;

  return { subject, body };
}
