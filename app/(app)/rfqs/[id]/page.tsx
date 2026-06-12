// app/(app)/rfqs/[id]/page.tsx
//
// Fifth real entity detail route in the prototype (after Slice 3
// /staff/[id], Slice 5 /settings/permission-templates/[id], Slice 7
// /crm/contacts/[id], Slice 7 /crm/companies/[id]).
//
// Conventions inherited: back link, header card with title + status
// badges + action slot, sectioned cards, read-only by default,
// notFound() for unknown ids.
//
// Phase 3 shipped read-only.
// Phase 4 wired Match parties + Create-from-RFQ dialogs.
// Phase 5 wires Decide (Accept / Create Bid / Reject) + the notes
// composer (6th instance of the notes-log pattern).
//
// Sections (top → bottom):
//   1. Back link → /rfqs/inbox
//   2. Header card (subject, status, match badge, received, mirrored,
//      Match parties / Decide / Add note actions)
//   3. Email content card (envelope + body + attachments metadata)
//   4. Matched parties card (sender contact / company / office +
//      Match parties / Create-from-RFQ actions)
//   5. Opportunity card (link or unlinked placeholder)
//   6. Decision card (Accept / Create Bid / Reject + decision summary)
//   7. Notes card (composer + append-only log)
//   8. Bottom back link
//
// Route gate: `/rfqs/layout.tsx` already wraps every /rfqs/* route in
// `<RFQsAccessGuard>` (`canViewRFQs`). This page inherits — no
// per-page gate needed.

"use client";

import { useMemo, useRef, useState } from "react";
import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useRFQ } from "@/lib/hooks/useRFQs";
import { useContact } from "@/lib/hooks/useContacts";
import { useCompany } from "@/lib/hooks/useCompanies";
import { useOpportunity } from "@/lib/hooks/useOpportunities";
import { useCurrentRelationship } from "@/lib/hooks/useContactRelationships";
import { useAllCompanyOffices } from "@/lib/hooks/useCompanyOffices";
import { useUsers } from "@/lib/hooks/useUsers";
import { useEffectivePermissions } from "@/lib/hooks/usePermissions";
import { useSession } from "@/components/app/session/SessionProvider";
import { canDecideRFQs, canMatchRFQs } from "@/lib/roles";
import type { CompanyOffice, User } from "@/lib/api/types";
import { RFQHeaderCard } from "./_components/RFQHeaderCard";
import { RFQEmailContentCard } from "./_components/RFQEmailContentCard";
import { RFQMatchedPartiesCard } from "./_components/RFQMatchedPartiesCard";
import { RFQOpportunityLinkCard } from "./_components/RFQOpportunityLinkCard";
import { RFQDecisionCard } from "./_components/RFQDecisionCard";
import { RFQNotesLog } from "./_components/RFQNotesLog";
import { MatchRfqSenderDialog } from "./_components/MatchRfqSenderDialog";
import { CreateContactFromRfqDialog } from "./_components/CreateContactFromRfqDialog";
import { CreateCompanyFromRfqDialog } from "./_components/CreateCompanyFromRfqDialog";
import { RejectRfqDialog } from "./_components/RejectRfqDialog";
import { AcceptRfqIntoOpportunityDialog } from "./_components/AcceptRfqIntoOpportunityDialog";
import { CreateBidFromRfqDialog } from "./_components/CreateBidFromRfqDialog";

export default function RFQDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const { currentUser } = useSession();
  const { permissions } = useEffectivePermissions();
  const canMatch = !!permissions && canMatchRFQs(permissions);
  const canDecide = !!permissions && canDecideRFQs(permissions);

  const rfqQuery = useRFQ(id);
  const rfq = rfqQuery.data;

  // Defensive: pass undefined when no match id, so the hooks stay
  // disabled rather than firing a getById('undefined') call.
  const matchedContactId = rfq?.matchedSenderContactId;
  const matchedCompanyId = rfq?.matchedSenderCompanyId;
  const opportunityId = rfq?.opportunityId;
  const decidedByUserId = rfq?.decision?.decidedByUserId;

  const contactQuery = useContact(matchedContactId);
  const companyQuery = useCompany(matchedCompanyId);
  const opportunityQuery = useOpportunity(opportunityId);
  const currentRelationshipQuery = useCurrentRelationship(matchedContactId);
  const companyOfficesQuery = useAllCompanyOffices();
  const usersQuery = useUsers();

  const companyOfficeById = useMemo(() => {
    const map = new Map<string, CompanyOffice>();
    for (const o of companyOfficesQuery.data ?? []) map.set(o.id, o);
    return map;
  }, [companyOfficesQuery.data]);

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of usersQuery.data ?? []) map.set(u.id, u);
    return map;
  }, [usersQuery.data]);

  // Phase 4 dialog state.
  const [isMatchDialogOpen, setMatchDialogOpen] = useState(false);
  const [isCreateContactDialogOpen, setCreateContactDialogOpen] =
    useState(false);
  const [isCreateCompanyDialogOpen, setCreateCompanyDialogOpen] =
    useState(false);

  // Phase 5 dialog state.
  const [isRejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [isAcceptDialogOpen, setAcceptDialogOpen] = useState(false);
  const [isCreateBidDialogOpen, setCreateBidDialogOpen] = useState(false);

  // Notes-card anchor — header "Add note" scrolls here.
  const notesCardRef = useRef<HTMLDivElement | null>(null);

  function jumpToNotes() {
    notesCardRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    // Focus the composer textarea after the scroll settles.
    setTimeout(() => {
      const ta = document.getElementById(
        "rfq-note-body",
      ) as HTMLTextAreaElement | null;
      ta?.focus();
    }, 300);
  }

  if (rfqQuery.isPending) {
    return <DetailSkeleton />;
  }

  if (!rfq) {
    notFound();
  }

  const matchedContact = contactQuery.data ?? null;
  const matchedCompany = companyQuery.data ?? null;
  const linkedOpportunity = opportunityQuery.data ?? null;
  const opportunityMissing =
    !!opportunityId && !opportunityQuery.isPending && !linkedOpportunity;

  const currentRelationship = currentRelationshipQuery.data ?? null;
  const currentOffice =
    currentRelationship?.companyOfficeId
      ? companyOfficeById.get(currentRelationship.companyOfficeId) ?? null
      : null;

  const decidedByUser = decidedByUserId
    ? usersById.get(decidedByUserId) ?? null
    : null;

  const organizationId = currentUser?.organizationId ?? "org-001";
  const alreadyDecided = !!rfq.decision;

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      {/* (1) Back link */}
      <Link
        href="/rfqs/inbox"
        className="inline-block text-xs text-muted-foreground hover:text-foreground"
      >
        {"←"} Back to inbox
      </Link>

      {/* (2) Header card */}
      <RFQHeaderCard
        rfq={rfq}
        canMatch={canMatch}
        canDecide={canDecide}
        alreadyDecided={alreadyDecided}
        onOpenMatchDialog={() => setMatchDialogOpen(true)}
        onOpenDecideDialog={() => setAcceptDialogOpen(true)}
        onJumpToNotes={jumpToNotes}
      />

      {/* (3) Email content card */}
      <RFQEmailContentCard rfq={rfq} />

      {/* (4) Matched parties card */}
      <RFQMatchedPartiesCard
        rfq={rfq}
        matchedContact={matchedContact}
        matchedCompany={matchedCompany}
        currentRelationship={currentRelationship}
        currentOffice={currentOffice}
        canMatch={canMatch}
        onOpenMatchDialog={() => setMatchDialogOpen(true)}
        onOpenCreateContactDialog={() => setCreateContactDialogOpen(true)}
        onOpenCreateCompanyDialog={() => setCreateCompanyDialogOpen(true)}
      />

      {/* (5) Opportunity link card */}
      <RFQOpportunityLinkCard
        opportunity={linkedOpportunity}
        opportunityMissing={opportunityMissing}
      />

      {/* (6) Decision card */}
      <RFQDecisionCard
        decision={rfq.decision}
        decidedByUser={decidedByUser}
        canDecide={canDecide}
        onOpenAcceptDialog={() => setAcceptDialogOpen(true)}
        onOpenCreateBidDialog={() => setCreateBidDialogOpen(true)}
        onOpenRejectDialog={() => setRejectDialogOpen(true)}
      />

      {/* (7) Notes log — Phase 5 ships the composer + append-only log.
          Wrapper div carries the scroll-target ref since shadcn Card
          does not forward refs. */}
      <div ref={notesCardRef}>
        <Card>
          <CardHeader>
            <CardTitle>Notes</CardTitle>
            <CardDescription>
              A running log for this RFQ. Past notes cannot be edited.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RFQNotesLog rfqId={rfq.id} />
          </CardContent>
        </Card>
      </div>

      {/* (8) Bottom back link */}
      <div className="pt-2">
        <Link
          href="/rfqs/inbox"
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          {"←"} Back to inbox
        </Link>
      </div>

      {/* Phase 4 dialogs. */}
      {canMatch ? (
        <>
          <MatchRfqSenderDialog
            open={isMatchDialogOpen}
            onOpenChange={setMatchDialogOpen}
            rfq={rfq}
            onSwitchToCreateContact={() => setCreateContactDialogOpen(true)}
            onSwitchToCreateCompany={() => setCreateCompanyDialogOpen(true)}
          />
          <CreateContactFromRfqDialog
            open={isCreateContactDialogOpen}
            onOpenChange={setCreateContactDialogOpen}
            rfq={rfq}
            organizationId={organizationId}
          />
          <CreateCompanyFromRfqDialog
            open={isCreateCompanyDialogOpen}
            onOpenChange={setCreateCompanyDialogOpen}
            rfq={rfq}
            organizationId={organizationId}
          />
        </>
      ) : null}

      {/* Phase 5 dialogs — gated on canDecide AND not-already-decided.
          Mounting the dialogs conditionally means a session-switch via
          Cmd+K mid-decision cleanly tears down any open dialog without
          leaving stale state behind. */}
      {canDecide && !alreadyDecided ? (
        <>
          <RejectRfqDialog
            open={isRejectDialogOpen}
            onOpenChange={setRejectDialogOpen}
            rfq={rfq}
          />
          <AcceptRfqIntoOpportunityDialog
            open={isAcceptDialogOpen}
            onOpenChange={setAcceptDialogOpen}
            rfq={rfq}
            organizationId={organizationId}
          />
          <CreateBidFromRfqDialog
            open={isCreateBidDialogOpen}
            onOpenChange={setCreateBidDialogOpen}
            rfq={rfq}
          />
        </>
      ) : null}
    </main>
  );
}

function DetailSkeleton() {
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div className="h-3 w-40 animate-pulse rounded bg-muted" />
      <Card>
        <CardContent className="px-6 py-6">
          <div className="space-y-3">
            <div className="h-5 w-72 animate-pulse rounded bg-muted" />
            <div className="h-3 w-40 animate-pulse rounded bg-muted/70" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="px-6 py-6">
          <div className="h-24 animate-pulse rounded bg-muted/40" />
        </CardContent>
      </Card>
    </main>
  );
}
