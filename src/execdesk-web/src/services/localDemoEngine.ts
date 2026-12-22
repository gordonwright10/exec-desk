import type { ExecDeskApiClient } from './clientInterface';
import type {
  AttachmentRecord,
  AuditEntry,
  CaseStatus,
  CorrespondenceDetail,
  CorrespondenceSummary,
  CorrespondenceType,
  DraftStatus,
  InfoRecipient,
  ReplyDraft,
  SentRecord,
  SimulatedMailMessage,
  SubAction,
  SubActionStatus,
  UserProfile,
  VisibilityLevel,
} from './types';

interface StoredCase {
  id: string;
  reference: string;
  subject: string;
  body: string;
  originalSenderName: string;
  originalSenderEmail: string;
  originalTo: string;
  originalMessageId?: string | null;
  receivedAtUtc: string;
  ingestedVia: string;
  ownerOfficerId: string;
  type: CorrespondenceType;
  visibility: VisibilityLevel;
  restrictedUserIds: string[];
  status: CaseStatus;
  externalDueDate?: string | null;
  tags: string[];
  createdByUserId: string;
  createdAtUtc: string;
  infoRecipients: Array<{
    id: string;
    recipientUserId: string;
    dueDate?: string | null;
    digestedAtUtc?: string | null;
    note?: string | null;
    lastRemindedAtUtc?: string | null;
  }>;
  subActions: Array<{
    id: string;
    assigneeUserId: string;
    instruction: string;
    internalDueDate?: string | null;
    status: SubActionStatus;
    responseText?: string | null;
    clarificationNote?: string | null;
    submittedAtUtc?: string | null;
    acceptedAtUtc?: string | null;
  }>;
  replyDraft?: {
    id: string;
    fromEmail: string;
    toEmail: string;
    ccEmail?: string | null;
    subject: string;
    body: string;
    status: DraftStatus;
    draftedByUserId: string;
    approvedByUserId?: string | null;
    approvedAtUtc?: string | null;
    updatedAtUtc: string;
  } | null;
  sentRecord?: {
    id: string;
    fromEmail: string;
    toEmail: string;
    ccEmail?: string | null;
    subject: string;
    body: string;
    inReplyToMessageId?: string | null;
    draftedByUserId: string;
    approvedByUserId?: string | null;
    sentByUserId: string;
    sentAtUtc: string;
    dispatchProvider: string;
    messageId: string;
  } | null;
  attachments: AttachmentRecord[];
  auditEntries: AuditEntry[];
}

interface StoredDelegation {
  id: string;
  officerUserId: string;
  paUserId: string;
  isTemporaryCover: boolean;
  startsOn?: string | null;
  endsOn?: string | null;
  isActive: boolean;
}

interface DemoStore {
  users: UserProfile[];
  delegations: StoredDelegation[];
  cases: StoredCase[];
  mailMessages: SimulatedMailMessage[];
}

const STORAGE_KEY = 'execdesk_demo_store_v1';

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString();
}

function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600000).toISOString();
}

function isoDateFromNow(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().slice(0, 10);
}

function uid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);
}

function createSeedStore(): DemoStore {
  const users: UserProfile[] = [
    {
      id: 'jane-sterling',
      fullName: 'Jane Sterling',
      jobTitle: 'Chief Executive',
      directorate: 'Executive Office',
      role: 'ChiefExecutive',
      personalEmail: 'jane.sterling@northshire.gov.uk',
      sharedMailboxEmail: 'ceo.office@northshire.gov.uk',
      emailSignature:
        'Jane Sterling\nChief Executive\nNorthshire Council\nCivic Centre, Market Square, Northshire NS1 1AA',
    },
    {
      id: 'claire-bennett',
      fullName: 'Claire Bennett',
      jobTitle: 'PA to Chief Executive',
      directorate: 'Executive Office',
      role: 'PA',
      personalEmail: 'claire.bennett@northshire.gov.uk',
      sharedMailboxEmail: null,
      emailSignature:
        'Claire Bennett\nExecutive Assistant to the Chief Executive\nNorthshire Council\nOn behalf of ceo.office@northshire.gov.uk',
    },
    {
      id: 'david-patel',
      fullName: 'David Patel',
      jobTitle: 'Director of Place & Infrastructure',
      directorate: 'Place & Infrastructure',
      role: 'Director',
      personalEmail: 'david.patel@northshire.gov.uk',
      sharedMailboxEmail: 'place.director@northshire.gov.uk',
      emailSignature:
        'David Patel\nDirector of Place & Infrastructure\nNorthshire Council',
    },
    {
      id: 'marcus-reid',
      fullName: 'Marcus Reid',
      jobTitle: 'PA to Director of Place',
      directorate: 'Place & Infrastructure',
      role: 'PA',
      personalEmail: 'marcus.reid@northshire.gov.uk',
      sharedMailboxEmail: null,
      emailSignature:
        'Marcus Reid\nPA to the Director of Place & Infrastructure\nNorthshire Council',
    },
    {
      id: 'sarah-jenkins',
      fullName: 'Sarah Jenkins',
      jobTitle: 'Head of Highways & Transport',
      directorate: 'Place & Infrastructure',
      role: 'Officer',
      personalEmail: 'sarah.jenkins@northshire.gov.uk',
      sharedMailboxEmail: null,
      emailSignature: 'Sarah Jenkins\nHead of Highways & Transport\nNorthshire Council',
    },
    {
      id: 'priya-nair',
      fullName: 'Priya Nair',
      jobTitle: 'Head of Finance',
      directorate: 'Corporate Resources',
      role: 'Officer',
      personalEmail: 'priya.nair@northshire.gov.uk',
      sharedMailboxEmail: null,
      emailSignature: 'Priya Nair\nHead of Finance\nNorthshire Council',
    },
  ];

  const delegations: StoredDelegation[] = [
    {
      id: '11111111-1111-1111-1111-111111111101',
      officerUserId: 'jane-sterling',
      paUserId: 'claire-bennett',
      isTemporaryCover: false,
      startsOn: null,
      endsOn: null,
      isActive: true,
    },
    {
      id: '11111111-1111-1111-1111-111111111102',
      officerUserId: 'david-patel',
      paUserId: 'marcus-reid',
      isTemporaryCover: false,
      startsOn: null,
      endsOn: null,
      isActive: true,
    },
  ];

  const cases: StoredCase[] = [
    {
      id: '22222222-2222-2222-2222-222222220041',
      reference: 'ED-2026-0041',
      subject: 'MP Enquiry: Pothole Repair Backlog & A47 Junction Safety',
      body: 'Dear Chief Executive,\n\nI have been contacted by more than forty constituents regarding the condition of the A47 Mill Lane junction and the wider pothole backlog across Northshire North.\n\nCould your office please confirm:\n1. Current repair backlog figures and average completion times for Category 1 and Category 2 defects.\n2. Whether additional capital allocation from the 2026/27 highways settlement is earmarked for the A47 junction redesign.\n3. Expected timescale for interim resurfacing works.\n\nI would be grateful for a formal response ahead of my constituency surgery next Thursday.\n\nYours sincerely,\nRt Hon Eleanor Hughes MP',
      originalSenderName: 'Rt Hon Eleanor Hughes MP',
      originalSenderEmail: 'eleanor.hughes.mp@parliament.example',
      originalTo: 'ceo.office@northshire.gov.uk',
      originalMessageId: '<mp-2026-041@parliament.example>',
      receivedAtUtc: isoDaysAgo(3),
      ingestedVia: 'Forwarded from ceo.office@northshire.gov.uk',
      ownerOfficerId: 'jane-sterling',
      type: 'ForAction',
      visibility: 'Office',
      restrictedUserIds: [],
      status: 'Open',
      externalDueDate: isoDateFromNow(4),
      tags: ['MP Enquiry', 'Highways', 'A47', 'Safety'],
      createdByUserId: 'claire-bennett',
      createdAtUtc: isoDaysAgo(3),
      infoRecipients: [],
      subActions: [
        {
          id: '33333333-3333-3333-3333-333333330001',
          assigneeUserId: 'sarah-jenkins',
          instruction:
            'Please provide current Cat 1/Cat 2 pothole backlog numbers, average SLA completion times, and planned interim works dates for the A47 Mill Lane junction.',
          internalDueDate: isoDateFromNow(1),
          status: 'Submitted',
          responseText:
            'Category 1 emergency defects are 100% completed within 24 hours (mean 14.2 hours). Category 2 backlog currently stands at 186 jobs (down 34% from Q2 following the third patching crew mobilisation). Interim plane-and-patch works at A47 Mill Lane are scheduled for 12–14 January 2027 (overnight closures 20:00–05:00), with full signalised junction design completing in March.',
          submittedAtUtc: isoHoursAgo(18),
        },
        {
          id: '33333333-3333-3333-3333-333333330002',
          assigneeUserId: 'priya-nair',
          instruction:
            'Confirm exact capital budget allocation available in 2026/27 for A47 junction safety improvements from the highways maintenance settlement.',
          internalDueDate: isoDateFromNow(1),
          status: 'Submitted',
          responseText:
            'Total DfT/MHCLG Highways Maintenance capital grant confirmed for 2026/27 is £4.82m. Cabinet reserved £640,000 specifically within the Road Safety Capital Line for the A47 Mill Lane junction upgrade (subject to final s106 drawdown of £180,000 from the Millbrook housing parcel).',
          submittedAtUtc: isoHoursAgo(10),
        },
      ],
      replyDraft: {
        id: '44444444-4444-4444-4444-444444440001',
        fromEmail: 'ceo.office@northshire.gov.uk',
        toEmail: 'eleanor.hughes.mp@parliament.example',
        subject: 'RE: MP Enquiry: Pothole Repair Backlog & A47 Junction Safety [ED-2026-0041]',
        body: 'Dear Ms Hughes,\n\nThank you for your letter regarding the A47 Mill Lane junction and highway defect repairs across Northshire North.\n\n[Draft ready — click the Insert buttons above to add Sarah or Priya’s notes before sending.]\n\nYours sincerely,\n\nJane Sterling\nChief Executive\nNorthshire Council',
        status: 'Editing',
        draftedByUserId: 'claire-bennett',
        updatedAtUtc: isoHoursAgo(4),
      },
      sentRecord: null,
      attachments: [],
      auditEntries: [
        {
          id: uid(),
          actorUserId: 'claire-bennett',
          actorName: 'Claire Bennett',
          action: 'Logged & Triaged',
          detail: 'Logged from ceo.office@northshire.gov.uk as Office (For Action).',
          occurredAtUtc: isoDaysAgo(3),
        },
        {
          id: uid(),
          actorUserId: 'sarah-jenkins',
          actorName: 'Sarah Jenkins',
          action: 'Sub-Action Submitted',
          detail: 'Submitted Highways figures and A47 works schedule.',
          occurredAtUtc: isoHoursAgo(18),
        },
        {
          id: uid(),
          actorUserId: 'priya-nair',
          actorName: 'Priya Nair',
          action: 'Sub-Action Submitted',
          detail: 'Submitted 2026/27 capital settlement allocation.',
          occurredAtUtc: isoHoursAgo(10),
        },
      ],
    },
    {
      id: '22222222-2222-2222-2222-222222220042',
      reference: 'ED-2026-0042',
      subject: 'Strictly Confidential: Whistleblowing Allegation — Depot Procurement',
      body: "Dear Ms Sterling,\n\nI am writing to you directly under the Council's Whistleblowing Policy. I have concerns that two emergency fleet maintenance contracts awarded at Eastfield Depot in October were split to stay below the £50,000 waiver threshold.\n\nPlease keep this strictly between yourself and Internal Audit until the invoices are verified. I do not wish this circulated through the executive office inbox.\n\nRegards,\nAnonymous Officer (Ref WB-108)",
      originalSenderName: 'Protected Disclosure (WB-108)',
      originalSenderEmail: 'whistleblowing.intake@northshire.gov.uk',
      originalTo: 'jane.sterling@northshire.gov.uk',
      originalMessageId: '<wb-108@northshire.gov.uk>',
      receivedAtUtc: isoDaysAgo(2),
      ingestedVia: 'Uploaded .eml (Direct by Chief Executive)',
      ownerOfficerId: 'jane-sterling',
      type: 'ForAction',
      visibility: 'Private',
      restrictedUserIds: [],
      status: 'Open',
      externalDueDate: isoDateFromNow(7),
      tags: ['Confidential', 'Audit', 'Procurement'],
      createdByUserId: 'jane-sterling',
      createdAtUtc: isoDaysAgo(2),
      infoRecipients: [],
      subActions: [
        {
          id: '33333333-3333-3333-3333-333333330003',
          assigneeUserId: 'priya-nair',
          instruction:
            'Please supply total invoiced spend and PO split summary for Eastfield Depot emergency fleet maintenance (Sep–Nov 2026). Do not circulate outside Finance.',
          internalDueDate: isoDateFromNow(2),
          status: 'Pending',
        },
      ],
      replyDraft: null,
      sentRecord: null,
      attachments: [],
      auditEntries: [
        {
          id: uid(),
          actorUserId: 'jane-sterling',
          actorName: 'Jane Sterling',
          action: 'Logged as Private',
          detail: 'Uploaded directly via .eml. Visibility locked to Private (Officer Only).',
          occurredAtUtc: isoDaysAgo(2),
        },
        {
          id: uid(),
          actorUserId: 'jane-sterling',
          actorName: 'Jane Sterling',
          action: 'Isolated Sub-Action Assigned',
          detail: 'Assigned redacted spend request to Priya Nair (parent case hidden).',
          occurredAtUtc: isoDaysAgo(1),
        },
      ],
    },
    {
      id: '22222222-2222-2222-2222-222222220043',
      reference: 'ED-2026-0043',
      subject: 'MHCLG Local Government Finance Settlement 2026/27 — Briefing Note',
      body: 'Colleagues,\n\nPlease find the provisional 2026/27 settlement summary from MHCLG. Core Spending Power across unitary authorities rises by 3.1% before referendum-level council tax assumptions, with specific multi-year certainty around social care grants.\n\nAll Directors and Heads of Service are asked to confirm they have read and understood the implications for Directorate savings plans by Friday.',
      originalSenderName: 'MHCLG Local Government Finance',
      originalSenderEmail: 'settlement.briefing@gov.example',
      originalTo: 'ceo.office@northshire.gov.uk',
      originalMessageId: '<mhclg-2026-043@gov.example>',
      receivedAtUtc: isoDaysAgo(4),
      ingestedVia: 'Forwarded from ceo.office@northshire.gov.uk',
      ownerOfficerId: 'jane-sterling',
      type: 'ForInformation',
      visibility: 'Office',
      restrictedUserIds: [],
      status: 'Open',
      externalDueDate: isoDateFromNow(3),
      tags: ['Finance', 'Settlement', 'MHCLG', 'Briefing'],
      createdByUserId: 'claire-bennett',
      createdAtUtc: isoDaysAgo(4),
      infoRecipients: [
        {
          id: '55555555-5555-5555-5555-555555550001',
          recipientUserId: 'david-patel',
          dueDate: isoDateFromNow(3),
          digestedAtUtc: isoDaysAgo(2),
          note: 'Noted — Place capital assumptions updated in MTFP draft.',
        },
        {
          id: '55555555-5555-5555-5555-555555550002',
          recipientUserId: 'sarah-jenkins',
          dueDate: isoDateFromNow(3),
        },
        {
          id: '55555555-5555-5555-5555-555555550003',
          recipientUserId: 'priya-nair',
          dueDate: isoDateFromNow(3),
        },
      ],
      subActions: [],
      replyDraft: null,
      sentRecord: null,
      attachments: [],
      auditEntries: [
        {
          id: uid(),
          actorUserId: 'claire-bennett',
          actorName: 'Claire Bennett',
          action: 'Shared For Information',
          detail: 'Cascaded to 3 senior officers for digest confirmation.',
          occurredAtUtc: isoDaysAgo(4),
        },
        {
          id: uid(),
          actorUserId: 'david-patel',
          actorName: 'David Patel',
          action: 'Digest Confirmed',
          detail: 'David Patel confirmed read & understood.',
          occurredAtUtc: isoDaysAgo(2),
        },
      ],
    },
    {
      id: '22222222-2222-2222-2222-222222220044',
      reference: 'ED-2026-0044',
      subject: "Cllr Evans: Residents' Petition on Evening Bus Cuts (Route 14)",
      body: 'Hi David,\n\nI am forwarding a petition signed by 212 residents of Oakham asking why the 20:15 and 21:15 journeys on Route 14 are proposed for removal from February. Could I have a clear briefing before Full Council next week?\n\nThanks,\nCllr Gareth Evans',
      originalSenderName: 'Cllr Gareth Evans',
      originalSenderEmail: 'gareth.evans@northshire.gov.uk',
      originalTo: 'place.director@northshire.gov.uk',
      originalMessageId: '<cllr-2026-044@northshire.gov.uk>',
      receivedAtUtc: isoDaysAgo(2),
      ingestedVia: 'Forwarded from place.director@northshire.gov.uk',
      ownerOfficerId: 'david-patel',
      type: 'ForAction',
      visibility: 'Office',
      restrictedUserIds: [],
      status: 'Open',
      externalDueDate: isoDateFromNow(5),
      tags: ['Member Enquiry', 'Transport', 'Petition'],
      createdByUserId: 'marcus-reid',
      createdAtUtc: isoDaysAgo(2),
      infoRecipients: [],
      subActions: [
        {
          id: '33333333-3333-3333-3333-333333330004',
          assigneeUserId: 'sarah-jenkins',
          instruction:
            'Provide Route 14 evening patronage figures (last 6 months) and confirm whether BSIP+ funding can retain the 20:15 service.',
          internalDueDate: isoDateFromNow(2),
          status: 'Pending',
        },
      ],
      replyDraft: null,
      sentRecord: null,
      attachments: [],
      auditEntries: [
        {
          id: uid(),
          actorUserId: 'marcus-reid',
          actorName: 'Marcus Reid',
          action: 'Logged & Triaged',
          detail: 'Logged from place.director@northshire.gov.uk as Office (For Action).',
          occurredAtUtc: isoDaysAgo(2),
        },
      ],
    },
    {
      id: '22222222-2222-2222-2222-222222220045',
      reference: 'ED-2026-0045',
      subject: 'Confidential HR Advice: Senior Manager Restructure Proposal',
      body: 'David,\n\nAttached are the draft consultation timelines and redundancy costings for the proposed Place Directorate management tier restructure. Please do not share with administrative staff until Trade Union pre-briefing is complete.\n\nRegards,\nHR Advisory Lead',
      originalSenderName: 'HR Advisory Lead',
      originalSenderEmail: 'hr.strategic@northshire.gov.uk',
      originalTo: 'david.patel@northshire.gov.uk',
      originalMessageId: '<hr-2026-045@northshire.gov.uk>',
      receivedAtUtc: isoDaysAgo(5),
      ingestedVia: 'Forwarded from david.patel@northshire.gov.uk',
      ownerOfficerId: 'david-patel',
      type: 'ForAction',
      visibility: 'Private',
      restrictedUserIds: [],
      status: 'Open',
      externalDueDate: isoDateFromNow(10),
      tags: ['Confidential', 'HR', 'Restructure'],
      createdByUserId: 'david-patel',
      createdAtUtc: isoDaysAgo(5),
      infoRecipients: [],
      subActions: [],
      replyDraft: null,
      sentRecord: null,
      attachments: [],
      auditEntries: [
        {
          id: uid(),
          actorUserId: 'david-patel',
          actorName: 'David Patel',
          action: 'Logged as Private',
          detail: 'Auto-classified Private because forwarded from personal address.',
          occurredAtUtc: isoDaysAgo(5),
        },
      ],
    },
    {
      id: '22222222-2222-2222-2222-222222220046',
      reference: 'ED-2026-0046',
      subject: 'Local Government Ombudsman: Stage 2 Response — Planning Enforcement',
      body: "Dear Chief Executive,\n\nPlease provide the Council's formal response and enforcement inspection chronology for case reference LGSCO-26-009142.\n\nYours faithfully,\nCasework Investigator, LGSCO",
      originalSenderName: 'LGSCO Casework Team',
      originalSenderEmail: 'investigations@lgsco.example',
      originalTo: 'ceo.office@northshire.gov.uk',
      originalMessageId: '<lgsco-2026-046@lgsco.example>',
      receivedAtUtc: isoDaysAgo(12),
      ingestedVia: 'Forwarded from ceo.office@northshire.gov.uk',
      ownerOfficerId: 'jane-sterling',
      type: 'ForAction',
      visibility: 'Office',
      restrictedUserIds: [],
      status: 'Closed',
      externalDueDate: isoDateFromNow(-3),
      tags: ['Ombudsman', 'Planning', 'Closed'],
      createdByUserId: 'claire-bennett',
      createdAtUtc: isoDaysAgo(12),
      infoRecipients: [],
      subActions: [],
      replyDraft: null,
      sentRecord: {
        id: '66666666-6666-6666-6666-666666660001',
        fromEmail: 'ceo.office@northshire.gov.uk',
        toEmail: 'investigations@lgsco.example',
        subject: 'RE: Local Government Ombudsman: Stage 2 Response — Planning Enforcement [ED-2026-0046]',
        body: 'Dear Investigator,\n\nPlease find our complete chronology and evidence bundle regarding LGSCO-26-009142. Following review, we accept there was a four-week delay in issuing the breach update letter and have written to the resident with an apology and updated service standard.\n\nYours faithfully,\n\nJane Sterling\nChief Executive\nNorthshire Council',
        inReplyToMessageId: '<lgsco-2026-046@lgsco.example>',
        draftedByUserId: 'claire-bennett',
        approvedByUserId: 'jane-sterling',
        sentByUserId: 'jane-sterling',
        sentAtUtc: isoDaysAgo(4),
        dispatchProvider: 'SimulatedMailRelay',
        messageId: '<sent-ed-2026-0046@execdesk.northshire.gov.uk>',
      },
      attachments: [],
      auditEntries: [
        {
          id: uid(),
          actorUserId: 'jane-sterling',
          actorName: 'Jane Sterling',
          action: 'Approved & Sent',
          detail: 'Final response dispatched from ceo.office@northshire.gov.uk and locked immutably.',
          occurredAtUtc: isoDaysAgo(4),
        },
      ],
    },
    {
      id: '22222222-2222-2222-2222-222222220047',
      reference: 'ED-2026-0047',
      subject: 'County Combined Authority — Draft Transport Strategy Consultation',
      body: "Dear Chief Executive,\n\nWe invite Northshire Council's formal officer comments on the Draft Regional Transport Strategy 2027–2035 by 31 January 2027. A summary briefing deck is available via the Combined Authority portal.\n\nKind regards,\nTransport Strategy Secretariat",
      originalSenderName: 'Transport Strategy Secretariat',
      originalSenderEmail: 'strategy@combined-authority.example',
      originalTo: 'ceo.office@northshire.gov.uk',
      originalMessageId: '<ca-2026-047@combined-authority.example>',
      receivedAtUtc: isoHoursAgo(6),
      ingestedVia: 'Forwarded from ceo.office@northshire.gov.uk',
      ownerOfficerId: 'jane-sterling',
      type: 'ForAction',
      visibility: 'Office',
      restrictedUserIds: [],
      status: 'Triage',
      tags: ['Consultation', 'Transport'],
      createdByUserId: 'claire-bennett',
      createdAtUtc: isoHoursAgo(6),
      infoRecipients: [],
      subActions: [],
      replyDraft: null,
      sentRecord: null,
      attachments: [],
      auditEntries: [
        {
          id: uid(),
          actorUserId: 'claire-bennett',
          actorName: 'Claire Bennett',
          action: 'Received in Triage',
          detail: 'Forwarded from shared mailbox ceo.office@northshire.gov.uk — defaulted to Office.',
          occurredAtUtc: isoHoursAgo(6),
        },
      ],
    },
    {
      id: '22222222-2222-2222-2222-222222220048',
      reference: 'ED-2026-0048',
      subject: 'Personal & Confidential: Monitoring Officer — Code of Conduct Query',
      body: 'Jane,\n\nI need your confidential view on a potential declaration of interest query raised ahead of the Planning Committee meeting next month. Because this came from your personal inbox, it has defaulted to Private in your ExecDesk triage queue.\n\nRegards,\nMonitoring Officer',
      originalSenderName: 'Monitoring Officer',
      originalSenderEmail: 'monitoring.officer@northshire.gov.uk',
      originalTo: 'jane.sterling@northshire.gov.uk',
      originalMessageId: '<mo-2026-048@northshire.gov.uk>',
      receivedAtUtc: isoHoursAgo(3),
      ingestedVia: 'Forwarded from jane.sterling@northshire.gov.uk',
      ownerOfficerId: 'jane-sterling',
      type: 'ForAction',
      visibility: 'Private',
      restrictedUserIds: [],
      status: 'Triage',
      tags: ['Governance', 'Confidential'],
      createdByUserId: 'jane-sterling',
      createdAtUtc: isoHoursAgo(3),
      infoRecipients: [],
      subActions: [],
      replyDraft: null,
      sentRecord: null,
      attachments: [],
      auditEntries: [
        {
          id: uid(),
          actorUserId: 'jane-sterling',
          actorName: 'Jane Sterling',
          action: 'Received in Triage (Private)',
          detail: 'Forwarded from personal mailbox — fail-closed default set to Private (Officer Only).',
          occurredAtUtc: isoHoursAgo(3),
        },
      ],
    },
  ];

  const mailMessages: SimulatedMailMessage[] = [
    {
      id: uid(),
      folder: 'SentItems',
      mailboxOwnerEmail: 'ceo.office@northshire.gov.uk',
      fromEmail: 'ceo.office@northshire.gov.uk',
      toEmail: 'investigations@lgsco.example',
      subject: 'RE: Local Government Ombudsman: Stage 2 Response — Planning Enforcement [ED-2026-0046]',
      body: 'Dear Investigator,\n\nPlease find our complete chronology and evidence bundle regarding LGSCO-26-009142. Following review, we accept there was a four-week delay in issuing the breach update letter and have written to the resident with an apology and updated service standard.\n\nYours faithfully,\n\nJane Sterling\nChief Executive\nNorthshire Council',
      caseReference: 'ED-2026-0046',
      sentAtUtc: isoDaysAgo(4),
    },
    {
      id: uid(),
      folder: 'Notifications',
      mailboxOwnerEmail: 'priya.nair@northshire.gov.uk',
      fromEmail: 'noreply-execdesk@northshire.gov.uk',
      toEmail: 'priya.nair@northshire.gov.uk',
      subject: 'ExecDesk: You have a confidential action awaiting your input',
      body: 'A confidential action (ref ED-2026-0042) has been assigned to you. No subject or email content is included in this notification. Please sign in to ExecDesk to view your request.',
      caseReference: 'ED-2026-0042',
      sentAtUtc: isoDaysAgo(1),
    },
    {
      id: uid(),
      folder: 'Notifications',
      mailboxOwnerEmail: 'sarah.jenkins@northshire.gov.uk',
      fromEmail: 'noreply-execdesk@northshire.gov.uk',
      toEmail: 'sarah.jenkins@northshire.gov.uk',
      subject: 'ExecDesk: Briefing note awaiting your digest confirmation [ED-2026-0043]',
      body: "Please sign in to ExecDesk to read 'MHCLG Local Government Finance Settlement 2026/27 — Briefing Note' and confirm you have digested it.",
      caseReference: 'ED-2026-0043',
      sentAtUtc: isoDaysAgo(4),
    },
  ];

  return { users, delegations, cases, mailMessages };
}

function loadStore(): DemoStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DemoStore;
  } catch {
    // ignore storage errors
  }
  const seeded = createSeedStore();
  saveStore(seeded);
  return seeded;
}

function saveStore(store: DemoStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

function isEffectiveToday(d: StoredDelegation): boolean {
  if (!d.isActive) return false;
  const today = new Date().toISOString().slice(0, 10);
  if (d.startsOn && d.startsOn.slice(0, 10) > today) return false;
  if (d.endsOn && d.endsOn.slice(0, 10) < today) return false;
  return true;
}

function isActivePaFor(store: DemoStore, userId: string, officerId: string): boolean {
  return store.delegations.some(
    (d) =>
      isEffectiveToday(d) &&
      d.paUserId.toLowerCase() === userId.toLowerCase() &&
      d.officerUserId.toLowerCase() === officerId.toLowerCase()
  );
}

function canViewFullCase(store: DemoStore, user: UserProfile, item: StoredCase): boolean {
  if (item.ownerOfficerId === user.id) return true;
  if (item.visibility === 'Private') return false;
  if (item.visibility === 'Office') return isActivePaFor(store, user.id, item.ownerOfficerId);
  if (item.visibility === 'Restricted') return item.restrictedUserIds.includes(user.id);
  return false;
}

function canViewAsTaskParticipant(user: UserProfile, item: StoredCase): boolean {
  return (
    item.infoRecipients.some((r) => r.recipientUserId === user.id) ||
    item.subActions.some((s) => s.assigneeUserId === user.id)
  );
}

function canSendFromAddress(
  store: DemoStore,
  user: UserProfile,
  item: StoredCase,
  owner: UserProfile,
  fromEmail: string
): boolean {
  const norm = fromEmail.trim().toLowerCase();
  if (norm === owner.personalEmail.toLowerCase()) {
    return user.id === owner.id;
  }
  if (owner.sharedMailboxEmail && norm === owner.sharedMailboxEmail.toLowerCase()) {
    if (user.id === owner.id) return true;
    return item.visibility === 'Office' && isActivePaFor(store, user.id, owner.id);
  }
  return false;
}

function getAllowedFromAddresses(store: DemoStore, user: UserProfile, item: StoredCase): string[] {
  const owner = store.users.find((u) => u.id === item.ownerOfficerId);
  if (!owner) return [];
  const allowed: string[] = [];
  if (canSendFromAddress(store, user, item, owner, owner.personalEmail)) {
    allowed.push(owner.personalEmail);
  }
  if (owner.sharedMailboxEmail && canSendFromAddress(store, user, item, owner, owner.sharedMailboxEmail)) {
    allowed.push(owner.sharedMailboxEmail);
  }
  return allowed;
}

function toSummary(store: DemoStore, item: StoredCase, user: UserProfile, redacted: boolean): CorrespondenceSummary {
  const owner = store.users.find((u) => u.id === item.ownerOfficerId);
  const privateRedacted = redacted && item.visibility === 'Private';
  const myPendingInfo = item.infoRecipients.filter((r) => r.recipientUserId === user.id && !r.digestedAtUtc).length;
  const myPendingSubs = item.subActions.filter(
    (s) => s.assigneeUserId === user.id && (s.status === 'Pending' || s.status === 'ClarificationRequested')
  ).length;

  return {
    id: item.id,
    reference: item.reference,
    subject: privateRedacted ? `[Confidential Task Request — ${item.reference}]` : item.subject,
    originalSenderName: privateRedacted ? 'Redacted (Private Correspondence)' : item.originalSenderName,
    originalSenderEmail: privateRedacted ? '' : item.originalSenderEmail,
    receivedAtUtc: item.receivedAtUtc,
    ownerOfficerId: item.ownerOfficerId,
    ownerOfficerName: owner?.fullName ?? item.ownerOfficerId,
    type: item.type,
    visibility: item.visibility,
    status: item.status,
    externalDueDate: item.externalDueDate,
    tags: privateRedacted ? ['Confidential Task'] : item.tags,
    isRedactedParticipantView: redacted,
    infoTotalCount: redacted ? 0 : item.infoRecipients.length,
    infoDigestedCount: redacted ? 0 : item.infoRecipients.filter((r) => !!r.digestedAtUtc).length,
    subActionTotalCount: redacted ? item.subActions.filter((s) => s.assigneeUserId === user.id).length : item.subActions.length,
    subActionSubmittedCount: redacted
      ? item.subActions.filter(
          (s) => s.assigneeUserId === user.id && (s.status === 'Submitted' || s.status === 'Accepted')
        ).length
      : item.subActions.filter((s) => s.status === 'Submitted' || s.status === 'Accepted').length,
    myPendingTaskCount: myPendingInfo + myPendingSubs,
    hasSentRecord: !redacted && !!item.sentRecord,
  };
}

function toDetail(store: DemoStore, item: StoredCase, user: UserProfile, redacted: boolean): CorrespondenceDetail {
  const owner = store.users.find((u) => u.id === item.ownerOfficerId)!;
  const userName = (id: string) => store.users.find((u) => u.id === id)?.fullName ?? id;
  const userTitle = (id: string) => store.users.find((u) => u.id === id)?.jobTitle ?? '';
  const privateRedacted = redacted && item.visibility === 'Private';

  const infoRecipients: InfoRecipient[] = (
    redacted ? item.infoRecipients.filter((r) => r.recipientUserId === user.id) : item.infoRecipients
  ).map((r) => ({
    ...r,
    recipientName: userName(r.recipientUserId),
    recipientTitle: userTitle(r.recipientUserId),
  }));

  const subActions: SubAction[] = (
    redacted ? item.subActions.filter((s) => s.assigneeUserId === user.id) : item.subActions
  ).map((s) => ({
    ...s,
    assigneeName: userName(s.assigneeUserId),
    assigneeTitle: userTitle(s.assigneeUserId),
  }));

  const replyDraft: ReplyDraft | null =
    !redacted && item.replyDraft
      ? {
          ...item.replyDraft,
          draftedByName: userName(item.replyDraft.draftedByUserId),
          approvedByName: item.replyDraft.approvedByUserId ? userName(item.replyDraft.approvedByUserId) : null,
        }
      : null;

  const sentRecord: SentRecord | null =
    !redacted && item.sentRecord
      ? {
          ...item.sentRecord,
          draftedByName: userName(item.sentRecord.draftedByUserId),
          approvedByName: item.sentRecord.approvedByUserId ? userName(item.sentRecord.approvedByUserId) : null,
          sentByName: userName(item.sentRecord.sentByUserId),
        }
      : null;

  return {
    id: item.id,
    reference: item.reference,
    subject: privateRedacted ? `[Confidential Task Request — ${item.reference}]` : item.subject,
    body: privateRedacted
      ? 'This task originates from Private correspondence. The parent email content is hidden to preserve confidentiality. Please review and respond to your assigned instruction below.'
      : item.body,
    originalSenderName: privateRedacted ? 'Redacted (Private Correspondence)' : item.originalSenderName,
    originalSenderEmail: privateRedacted ? '' : item.originalSenderEmail,
    originalTo: privateRedacted ? '' : item.originalTo,
    originalMessageId: privateRedacted ? null : item.originalMessageId,
    receivedAtUtc: item.receivedAtUtc,
    ingestedVia: privateRedacted ? 'Direct Task Assignment' : item.ingestedVia,
    ownerOfficerId: item.ownerOfficerId,
    ownerOfficerName: owner.fullName,
    ownerSharedMailboxEmail: owner.sharedMailboxEmail,
    type: item.type,
    visibility: item.visibility,
    restrictedUserIds: redacted ? [] : item.restrictedUserIds,
    status: item.status,
    externalDueDate: item.externalDueDate,
    tags: privateRedacted ? ['Confidential Task'] : item.tags,
    isRedactedParticipantView: redacted,
    canChangeVisibility: user.id === item.ownerOfficerId,
    canManageCase: !redacted,
    canApproveReply: user.id === item.ownerOfficerId,
    allowedFromAddresses: redacted ? [] : getAllowedFromAddresses(store, user, item),
    infoRecipients,
    subActions,
    replyDraft,
    sentRecord,
    attachments: privateRedacted ? [] : item.attachments,
    auditEntries: redacted
      ? []
      : [...item.auditEntries].sort((a, b) => b.occurredAtUtc.localeCompare(a.occurredAtUtc)),
  };
}

function nextReference(store: DemoStore): string {
  let max = 48;
  for (const c of store.cases) {
    const parts = c.reference.split('-');
    const n = Number(parts[2]);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  return `ED-2026-${String(max + 1).padStart(4, '0')}`;
}

function parseSimpleEml(raw: string, fileName: string) {
  const splitIdx = raw.search(/\r?\n\r?\n/);
  const headerBlock = splitIdx >= 0 ? raw.slice(0, splitIdx) : raw;
  const bodyBlock = splitIdx >= 0 ? raw.slice(splitIdx).replace(/^\r?\n\r?\n/, '') : '';

  const unfolded = headerBlock.replace(/\r?\n[ \t]+/g, ' ');
  const getHeader = (name: string): string => {
    const rx = new RegExp(`^${name}:\\s*(.*)$`, 'im');
    return rx.exec(unfolded)?.[1]?.trim() ?? '';
  };

  const rawFrom = getHeader('From');
  const fromMatch = /^(?:"?([^"<]+)"?\s*)?<([^>]+)>$/.exec(rawFrom);
  const senderName = fromMatch ? (fromMatch[1]?.trim() || fromMatch[2]) : (rawFrom || 'Unknown Sender');
  const senderEmail = fromMatch ? fromMatch[2].trim() : (rawFrom || 'unknown@external.example');

  return {
    senderName,
    senderEmail,
    to: getHeader('To') || 'correspondence-hub@northshire.gov.uk',
    subject: getHeader('Subject') || fileName.replace(/\.eml$/i, ''),
    messageId: getHeader('Message-ID') || `<eml-${uid()}@external.example>`,
    body: bodyBlock.trim() || '(No plain-text body detected in uploaded .eml file.)',
  };
}

function requireUser(store: DemoStore, userId: string): UserProfile {
  const u = store.users.find((x) => x.id === userId);
  if (!u) throw new Error('Unknown persona');
  return u;
}

function pushAudit(item: StoredCase, actor: UserProfile, action: string, detail: string) {
  item.auditEntries.push({
    id: uid(),
    actorUserId: actor.id,
    actorName: actor.fullName,
    action,
    detail,
    occurredAtUtc: new Date().toISOString(),
  });
}

export const localDemoEngine: ExecDeskApiClient = {
  isDemoMode: true,

  async getUsers() {
    return loadStore().users;
  },

  async getDelegations() {
    const store = loadStore();
    const userName = (id: string) => store.users.find((u) => u.id === id)?.fullName ?? id;
    return store.delegations.map((d) => ({
      ...d,
      officerName: userName(d.officerUserId),
      paName: userName(d.paUserId),
      isEffectiveToday: isEffectiveToday(d),
    }));
  },

  async createDelegation(userId, payload) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    if (payload.officerUserId !== actor.id && actor.role !== 'ChiefExecutive') {
      throw new Error('Only the Officer or Chief Executive can grant delegation.');
    }
    store.delegations.push({
      id: uid(),
      officerUserId: payload.officerUserId,
      paUserId: payload.paUserId,
      isTemporaryCover: payload.isTemporaryCover,
      startsOn: payload.startsOn || null,
      endsOn: payload.endsOn || null,
      isActive: true,
    });
    saveStore(store);
  },

  async deleteDelegation(userId, id) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const target = store.delegations.find((d) => d.id === id);
    if (!target) return;
    if (target.officerUserId !== actor.id && actor.role !== 'ChiefExecutive') {
      throw new Error('Forbidden');
    }
    store.delegations = store.delegations.filter((d) => d.id !== id);
    saveStore(store);
  },

  async getCorrespondence(userId, params) {
    const store = loadStore();
    const user = requireUser(store, userId);
    const sorted = [...store.cases].sort((a, b) => b.receivedAtUtc.localeCompare(a.receivedAtUtc));
    const list: CorrespondenceSummary[] = [];

    for (const item of sorted) {
      const full = canViewFullCase(store, user, item);
      const part = !full && canViewAsTaskParticipant(user, item);
      if (!full && !part) continue;

      if (params?.scope === 'triage' && (!full || item.status !== 'Triage')) continue;
      if (params?.scope === 'mine' && !full) continue;
      if (params?.scope === 'tasks') {
        const hasTask =
          item.infoRecipients.some((r) => r.recipientUserId === user.id) ||
          item.subActions.some((s) => s.assigneeUserId === user.id);
        if (!hasTask) continue;
      }
      if (params?.status && item.status !== params.status) continue;
      if (params?.type && item.type !== params.type) continue;
      if (params?.visibility && item.visibility !== params.visibility) continue;

      if (params?.search?.trim()) {
        const term = params.search.trim().toLowerCase();
        const privateRedacted = part && item.visibility === 'Private';
        const haystack = privateRedacted
          ? `${item.reference} ${item.subActions
              .filter((s) => s.assigneeUserId === user.id)
              .map((s) => s.instruction)
              .join(' ')}`.toLowerCase()
          : `${item.reference} ${item.subject} ${item.body} ${item.originalSenderName} ${item.originalSenderEmail} ${item.tags.join(
              ' '
            )} ${item.subActions.map((s) => s.responseText ?? '').join(' ')}`.toLowerCase();
        if (!haystack.includes(term)) continue;
      }

      list.push(toSummary(store, item, user, part));
    }

    return list;
  },

  async getCorrespondenceDetail(userId, id) {
    const store = loadStore();
    const user = requireUser(store, userId);
    const item = store.cases.find((c) => c.id === id);
    if (!item) throw new Error('Case not found');
    const full = canViewFullCase(store, user, item);
    const part = !full && canViewAsTaskParticipant(user, item);
    if (!full && !part) throw new Error('Access denied by ExecDesk confidentiality policy.');
    return toDetail(store, item, user, part);
  },

  async simulateForward(userId, payload) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const fromLower = payload.fromMailboxEmail.trim().toLowerCase();

    let owner = store.users.find(
      (u) =>
        u.personalEmail.toLowerCase() === fromLower ||
        (u.sharedMailboxEmail && u.sharedMailboxEmail.toLowerCase() === fromLower)
    );
    if (!owner && payload.ownerOfficerId) {
      owner = store.users.find((u) => u.id === payload.ownerOfficerId);
    }
    if (!owner) {
      owner =
        actor.role === 'PA'
          ? store.users.find((u) => isActivePaFor(store, actor.id, u.id)) ?? actor
          : actor;
    }

    let vis: VisibilityLevel =
      fromLower === owner.personalEmail.toLowerCase() ? 'Private' : 'Office';
    if (vis === 'Private' && owner.id !== actor.id) vis = 'Office';

    const now = new Date().toISOString();
    const item: StoredCase = {
      id: uid(),
      reference: nextReference(store),
      subject: payload.subject.trim(),
      body: payload.body.trim(),
      originalSenderName: payload.senderName.trim() || payload.senderEmail.trim(),
      originalSenderEmail: payload.senderEmail.trim(),
      originalTo: payload.fromMailboxEmail.trim(),
      originalMessageId: `<fwd-${uid()}@external.example>`,
      receivedAtUtc: now,
      ingestedVia: `Forwarded from ${payload.fromMailboxEmail.trim()}`,
      ownerOfficerId: owner.id,
      type: 'ForAction',
      visibility: vis,
      restrictedUserIds: [],
      status: 'Triage',
      externalDueDate: null,
      tags: vis === 'Private' ? ['Confidential'] : ['Incoming'],
      createdByUserId: actor.id,
      createdAtUtc: now,
      infoRecipients: [],
      subActions: [],
      replyDraft: null,
      sentRecord: null,
      attachments: [],
      auditEntries: [],
    };
    pushAudit(
      item,
      actor,
      'Received in Triage',
      `Forwarded from ${payload.fromMailboxEmail.trim()} → auto-defaulted to ${vis}.`
    );
    store.cases.push(item);
    saveStore(store);
    return toDetail(store, item, actor, false);
  },

  async uploadEml(userId, file, requestedVisibility) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const text = await file.text();
    const parsed = parseSimpleEml(text, file.name);
    const owner =
      actor.role === 'PA'
        ? store.users.find((u) => isActivePaFor(store, actor.id, u.id)) ?? actor
        : actor;
    const vis: VisibilityLevel = actor.role === 'PA' ? 'Office' : requestedVisibility ?? 'Private';
    const now = new Date().toISOString();

    const item: StoredCase = {
      id: uid(),
      reference: nextReference(store),
      subject: parsed.subject,
      body: parsed.body,
      originalSenderName: parsed.senderName,
      originalSenderEmail: parsed.senderEmail,
      originalTo: parsed.to,
      originalMessageId: parsed.messageId,
      receivedAtUtc: now,
      ingestedVia: `Uploaded .eml (${file.name})`,
      ownerOfficerId: owner.id,
      type: 'ForAction',
      visibility: vis,
      restrictedUserIds: [],
      status: 'Triage',
      externalDueDate: null,
      tags: vis === 'Private' ? ['EML Upload', 'Confidential'] : ['EML Upload'],
      createdByUserId: actor.id,
      createdAtUtc: now,
      infoRecipients: [],
      subActions: [],
      replyDraft: null,
      sentRecord: null,
      attachments: [],
      auditEntries: [],
    };
    pushAudit(item, actor, 'Uploaded .eml', `Parsed ${file.name} locally in browser as ${vis}.`);
    store.cases.push(item);
    saveStore(store);
    return toDetail(store, item, actor, false);
  },

  async triageCase(userId, id, payload) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const item = store.cases.find((c) => c.id === id);
    if (!item || !canViewFullCase(store, actor, item)) throw new Error('Forbidden');
    item.type = payload.type;
    if (actor.id === item.ownerOfficerId) {
      item.visibility = payload.visibility;
      item.restrictedUserIds = payload.restrictedUserIds ?? [];
    }
    item.externalDueDate = payload.externalDueDate ?? null;
    if (payload.tags) item.tags = payload.tags;
    item.status = 'Open';
    pushAudit(item, actor, 'Triaged & Opened', `Classified as ${item.type} (${item.visibility}).`);
    saveStore(store);
    return toDetail(store, item, actor, false);
  },

  async changeVisibility(userId, id, payload) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const item = store.cases.find((c) => c.id === id);
    if (!item || actor.id !== item.ownerOfficerId) {
      throw new Error('Only the owning Officer can change visibility.');
    }
    const prev = item.visibility;
    item.visibility = payload.visibility;
    item.restrictedUserIds = payload.restrictedUserIds ?? [];
    pushAudit(item, actor, 'Visibility Changed', `Changed from ${prev} to ${payload.visibility}.`);
    saveStore(store);
    return toDetail(store, item, actor, false);
  },

  async addRecipient(userId, id, payload) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const item = store.cases.find((c) => c.id === id);
    if (!item || !canViewFullCase(store, actor, item)) throw new Error('Forbidden');
    const target = store.users.find((u) => u.id === payload.recipientUserId);
    if (!target) throw new Error('Unknown user');
    if (!item.infoRecipients.some((r) => r.recipientUserId === target.id)) {
      item.infoRecipients.push({
        id: uid(),
        recipientUserId: target.id,
        dueDate: payload.dueDate ?? null,
      });
      const isPrivate = item.visibility === 'Private';
      store.mailMessages.push({
        id: uid(),
        folder: 'Notifications',
        mailboxOwnerEmail: target.personalEmail,
        fromEmail: 'noreply-execdesk@northshire.gov.uk',
        toEmail: target.personalEmail,
        subject: isPrivate
          ? 'ExecDesk: You have a confidential briefing awaiting confirmation'
          : `ExecDesk: Briefing note awaiting your digest confirmation [${item.reference}]`,
        body: isPrivate
          ? `A confidential item (${item.reference}) has been shared with you. Please sign in to ExecDesk to review.`
          : `Please sign in to ExecDesk to read '${item.subject}' and confirm you have digested it.`,
        caseReference: item.reference,
        sentAtUtc: new Date().toISOString(),
      });
      pushAudit(item, actor, 'Recipient Added', `Shared with ${target.fullName} for digest tracking.`);
      saveStore(store);
    }
    return toDetail(store, item, actor, false);
  },

  async confirmDigest(userId, id, note) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const item = store.cases.find((c) => c.id === id);
    if (!item) throw new Error('Not found');
    const rec = item.infoRecipients.find((r) => r.recipientUserId === actor.id);
    if (!rec) throw new Error('Forbidden');
    rec.digestedAtUtc = new Date().toISOString();
    rec.note = note?.trim() || null;
    pushAudit(item, actor, 'Digest Confirmed', `${actor.fullName} confirmed read & understood.`);
    saveStore(store);
    return toDetail(store, item, actor, !canViewFullCase(store, actor, item));
  },

  async remindRecipient(userId, id, recipientId) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const item = store.cases.find((c) => c.id === id);
    if (!item || !canViewFullCase(store, actor, item)) throw new Error('Forbidden');
    const rec = item.infoRecipients.find((r) => r.id === recipientId);
    if (!rec) throw new Error('Recipient not found');
    const target = store.users.find((u) => u.id === rec.recipientUserId)!;
    rec.lastRemindedAtUtc = new Date().toISOString();
    const isPrivate = item.visibility === 'Private';
    store.mailMessages.push({
      id: uid(),
      folder: 'Notifications',
      mailboxOwnerEmail: target.personalEmail,
      fromEmail: 'noreply-execdesk@northshire.gov.uk',
      toEmail: target.personalEmail,
      subject: isPrivate
        ? 'ExecDesk Reminder: Confidential item awaiting confirmation'
        : `ExecDesk Reminder: Digest confirmation requested [${item.reference}]`,
      body: isPrivate
        ? `Reminder: Please sign in to ExecDesk to review item ${item.reference}.`
        : `Reminder: Please sign in to ExecDesk to confirm you have read '${item.subject}'.`,
      caseReference: item.reference,
      sentAtUtc: new Date().toISOString(),
    });
    pushAudit(item, actor, 'Reminder Sent', `Chased ${target.fullName} for digest confirmation.`);
    saveStore(store);
    return toDetail(store, item, actor, false);
  },

  async createSubAction(userId, id, payload) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const item = store.cases.find((c) => c.id === id);
    if (!item || !canViewFullCase(store, actor, item)) throw new Error('Forbidden');
    const assignee = store.users.find((u) => u.id === payload.assigneeUserId);
    if (!assignee) throw new Error('Unknown user');
    item.subActions.push({
      id: uid(),
      assigneeUserId: assignee.id,
      instruction: payload.instruction.trim(),
      internalDueDate: payload.internalDueDate ?? null,
      status: 'Pending',
    });
    const isPrivate = item.visibility === 'Private';
    store.mailMessages.push({
      id: uid(),
      folder: 'Notifications',
      mailboxOwnerEmail: assignee.personalEmail,
      fromEmail: 'noreply-execdesk@northshire.gov.uk',
      toEmail: assignee.personalEmail,
      subject: isPrivate
        ? 'ExecDesk: You have a confidential action awaiting your input'
        : `ExecDesk: Action requested [${item.reference}]`,
      body: isPrivate
        ? `A confidential action (${item.reference}) has been assigned to you. No subject or email content is included in this email. Please sign in to ExecDesk.`
        : `You have been assigned an action on '${item.subject}'. Please sign in to ExecDesk to submit your contribution.`,
      caseReference: item.reference,
      sentAtUtc: new Date().toISOString(),
    });
    pushAudit(item, actor, 'Sub-Action Assigned', `Commissioned input from ${assignee.fullName}.`);
    saveStore(store);
    return toDetail(store, item, actor, false);
  },

  async respondSubAction(userId, id, subId, responseText) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const item = store.cases.find((c) => c.id === id);
    if (!item) throw new Error('Not found');
    const sub = item.subActions.find((s) => s.id === subId);
    if (!sub || sub.assigneeUserId !== actor.id) throw new Error('Forbidden');
    sub.responseText = responseText.trim();
    sub.status = 'Submitted';
    sub.submittedAtUtc = new Date().toISOString();
    sub.clarificationNote = null;
    pushAudit(item, actor, 'Sub-Action Submitted', `${actor.fullName} submitted contribution.`);
    saveStore(store);
    return toDetail(store, item, actor, !canViewFullCase(store, actor, item));
  },

  async reviewSubAction(userId, id, subId, decision, clarificationNote) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const item = store.cases.find((c) => c.id === id);
    if (!item || !canViewFullCase(store, actor, item)) throw new Error('Forbidden');
    const sub = item.subActions.find((s) => s.id === subId);
    if (!sub) throw new Error('Sub-action not found');
    sub.status = decision;
    if (decision === 'Accepted') {
      sub.acceptedAtUtc = new Date().toISOString();
      sub.clarificationNote = null;
      pushAudit(item, actor, 'Sub-Action Accepted', 'Contribution accepted into collation pack.');
    } else if (decision === 'ClarificationRequested') {
      sub.clarificationNote = clarificationNote?.trim() || null;
      pushAudit(item, actor, 'Clarification Requested', `Requested update: ${sub.clarificationNote ?? ''}`);
    }
    saveStore(store);
    return toDetail(store, item, actor, false);
  },

  async saveDraft(userId, id, payload) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const item = store.cases.find((c) => c.id === id);
    if (!item || !canViewFullCase(store, actor, item)) throw new Error('Forbidden');
    if (item.sentRecord) throw new Error('This correspondence has already been sent and is permanently locked.');
    const owner = store.users.find((u) => u.id === item.ownerOfficerId)!;
    if (!canSendFromAddress(store, actor, item, owner, payload.fromEmail)) {
      throw new Error('You are not authorised to send from that email address.');
    }
    const now = new Date().toISOString();
    item.replyDraft = {
      id: item.replyDraft?.id ?? uid(),
      fromEmail: payload.fromEmail.trim(),
      toEmail: payload.toEmail.trim(),
      ccEmail: payload.ccEmail?.trim() || null,
      subject: payload.subject.trim(),
      body: payload.body,
      status: payload.approve ? 'Approved' : payload.submitForSignOff ? 'PendingSignOff' : 'Editing',
      draftedByUserId: item.replyDraft?.draftedByUserId ?? actor.id,
      approvedByUserId: payload.approve ? actor.id : item.replyDraft?.approvedByUserId ?? null,
      approvedAtUtc: payload.approve ? now : item.replyDraft?.approvedAtUtc ?? null,
      updatedAtUtc: now,
    };
    if (payload.approve) {
      if (actor.id !== owner.id) throw new Error('Only the owning Officer can approve a reply.');
      item.status = 'ApprovedToSend';
      pushAudit(item, actor, 'Draft Approved', `Officer approved draft reply for sending from ${payload.fromEmail}.`);
    } else if (payload.submitForSignOff) {
      item.status = 'AwaitingSignOff';
      pushAudit(item, actor, 'Submitted for Sign-Off', `${actor.fullName} submitted draft reply for Officer approval.`);
    } else {
      pushAudit(item, actor, 'Draft Saved', `${actor.fullName} updated reply draft.`);
    }
    saveStore(store);
    return toDetail(store, item, actor, false);
  },

  async sendReply(userId, id, payload) {
    const store = loadStore();
    const actor = requireUser(store, userId);
    const item = store.cases.find((c) => c.id === id);
    if (!item || !canViewFullCase(store, actor, item)) throw new Error('Forbidden');
    if (item.sentRecord) throw new Error('This correspondence has already been sent and is permanently locked.');
    const owner = store.users.find((u) => u.id === item.ownerOfficerId)!;
    if (!canSendFromAddress(store, actor, item, owner, payload.fromEmail)) {
      throw new Error('You are not authorised to send from that email address.');
    }
    const now = new Date().toISOString();
    const messageId = `<${uid()}@execdesk.northshire.gov.uk>`;

    item.sentRecord = {
      id: uid(),
      fromEmail: payload.fromEmail.trim(),
      toEmail: payload.toEmail.trim(),
      ccEmail: payload.ccEmail?.trim() || null,
      subject: payload.subject.trim(),
      body: payload.body,
      inReplyToMessageId: item.originalMessageId,
      draftedByUserId: item.replyDraft?.draftedByUserId ?? actor.id,
      approvedByUserId: item.replyDraft?.approvedByUserId ?? (actor.id === owner.id ? actor.id : null),
      sentByUserId: actor.id,
      sentAtUtc: now,
      dispatchProvider: 'BrowserDemoRelay',
      messageId,
    };
    if (item.replyDraft) item.replyDraft.status = 'Sent';
    item.status = 'Closed';

    store.mailMessages.push({
      id: uid(),
      folder: 'SentItems',
      mailboxOwnerEmail: payload.fromEmail.trim(),
      fromEmail: payload.fromEmail.trim(),
      toEmail: payload.toEmail.trim(),
      subject: payload.subject.trim(),
      body: payload.body,
      caseReference: item.reference,
      sentAtUtc: now,
    });

    pushAudit(item, actor, 'Sent & Locked', `Dispatched from ${payload.fromEmail} via BrowserDemoRelay. Record is now immutable.`);
    saveStore(store);
    return toDetail(store, item, actor, false);
  },

  async getMailLog(userId) {
    const store = loadStore();
    const user = requireUser(store, userId);
    return [...store.mailMessages]
      .sort((a, b) => b.sentAtUtc.localeCompare(a.sentAtUtc))
      .filter((m) => {
        if (m.mailboxOwnerEmail.toLowerCase() === user.personalEmail.toLowerCase()) return true;
        if (m.caseReference) {
          const item = store.cases.find((c) => c.reference === m.caseReference);
          if (item) {
            if (m.folder === 'SentItems') return canViewFullCase(store, user, item);
            if (m.folder === 'Notifications') {
              return (
                m.toEmail.toLowerCase() === user.personalEmail.toLowerCase() ||
                canViewFullCase(store, user, item)
              );
            }
          }
        }
        const owner = store.users.find(
          (u) => u.sharedMailboxEmail && u.sharedMailboxEmail.toLowerCase() === m.mailboxOwnerEmail.toLowerCase()
        );
        if (owner) {
          return owner.id === user.id || isActivePaFor(store, user.id, owner.id);
        }
        return false;
      });
  },

  async resetDemo() {
    saveStore(createSeedStore());
  },
};
