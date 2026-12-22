using ExecDesk.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace ExecDesk.Api.Data;

public static class DemoDataSeeder
{
    public static async Task SeedAsync(ExecDeskDbContext db, bool forceReset = false, CancellationToken ct = default)
    {
        if (forceReset)
        {
            await db.Database.EnsureDeletedAsync(ct);
        }

        await db.Database.EnsureCreatedAsync(ct);

        if (await db.Users.AnyAsync(ct))
            return;

        var now = DateTime.UtcNow;

        var users = new List<UserProfile>
        {
            new()
            {
                Id = "jane-sterling",
                FullName = "Jane Sterling",
                JobTitle = "Chief Executive",
                Directorate = "Executive Office",
                Role = UserRole.ChiefExecutive,
                PersonalEmail = "jane.sterling@northshire.gov.uk",
                SharedMailboxEmail = "ceo.office@northshire.gov.uk",
                EmailSignature = "Jane Sterling\nChief Executive\nNorthshire Council\nCivic Centre, Market Square, Northshire NS1 1AA"
            },
            new()
            {
                Id = "claire-bennett",
                FullName = "Claire Bennett",
                JobTitle = "PA to Chief Executive",
                Directorate = "Executive Office",
                Role = UserRole.PA,
                PersonalEmail = "claire.bennett@northshire.gov.uk",
                SharedMailboxEmail = null,
                EmailSignature = "Claire Bennett\nExecutive Assistant to the Chief Executive\nNorthshire Council\nOn behalf of ceo.office@northshire.gov.uk"
            },
            new()
            {
                Id = "david-patel",
                FullName = "David Patel",
                JobTitle = "Director of Place & Infrastructure",
                Directorate = "Place & Infrastructure",
                Role = UserRole.Director,
                PersonalEmail = "david.patel@northshire.gov.uk",
                SharedMailboxEmail = "place.director@northshire.gov.uk",
                EmailSignature = "David Patel\nDirector of Place & Infrastructure\nNorthshire Council"
            },
            new()
            {
                Id = "marcus-reid",
                FullName = "Marcus Reid",
                JobTitle = "PA to Director of Place",
                Directorate = "Place & Infrastructure",
                Role = UserRole.PA,
                PersonalEmail = "marcus.reid@northshire.gov.uk",
                SharedMailboxEmail = null,
                EmailSignature = "Marcus Reid\nPA to the Director of Place & Infrastructure\nNorthshire Council"
            },
            new()
            {
                Id = "sarah-jenkins",
                FullName = "Sarah Jenkins",
                JobTitle = "Head of Highways & Transport",
                Directorate = "Place & Infrastructure",
                Role = UserRole.Officer,
                PersonalEmail = "sarah.jenkins@northshire.gov.uk",
                EmailSignature = "Sarah Jenkins\nHead of Highways & Transport\nNorthshire Council"
            },
            new()
            {
                Id = "priya-nair",
                FullName = "Priya Nair",
                JobTitle = "Head of Finance",
                Directorate = "Corporate Resources",
                Role = UserRole.Officer,
                PersonalEmail = "priya.nair@northshire.gov.uk",
                EmailSignature = "Priya Nair\nHead of Finance\nNorthshire Council"
            }
        };

        db.Users.AddRange(users);

        db.Delegations.AddRange(
            new OfficeDelegation
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111111101"),
                OfficerUserId = "jane-sterling",
                PaUserId = "claire-bennett",
                IsTemporaryCover = false,
                IsActive = true
            },
            new OfficeDelegation
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111111102"),
                OfficerUserId = "david-patel",
                PaUserId = "marcus-reid",
                IsTemporaryCover = false,
                IsActive = true
            }
        );

        var c41Id = Guid.Parse("22222222-2222-2222-2222-222222220041");
        var c42Id = Guid.Parse("22222222-2222-2222-2222-222222220042");
        var c43Id = Guid.Parse("22222222-2222-2222-2222-222222220043");
        var c44Id = Guid.Parse("22222222-2222-2222-2222-222222220044");
        var c45Id = Guid.Parse("22222222-2222-2222-2222-222222220045");
        var c46Id = Guid.Parse("22222222-2222-2222-2222-222222220046");
        var c47Id = Guid.Parse("22222222-2222-2222-2222-222222220047");
        var c48Id = Guid.Parse("22222222-2222-2222-2222-222222220048");

        var items = new List<CorrespondenceItem>
        {
            new()
            {
                Id = c41Id,
                Reference = "ED-2026-0041",
                Subject = "MP Enquiry: Pothole Repair Backlog & A47 Junction Safety",
                Body = "Dear Chief Executive,\n\nI have been contacted by more than forty constituents regarding the condition of the A47 Mill Lane junction and the wider pothole backlog across Northshire North.\n\nCould your office please confirm:\n1. Current repair backlog figures and average completion times for Category 1 and Category 2 defects.\n2. Whether additional capital allocation from the 2026/27 highways settlement is earmarked for the A47 junction redesign.\n3. Expected timescale for interim resurfacing works.\n\nI would be grateful for a formal response ahead of my constituency surgery next Thursday.\n\nYours sincerely,\nRt Hon Eleanor Hughes MP",
                OriginalSenderName = "Rt Hon Eleanor Hughes MP",
                OriginalSenderEmail = "eleanor.hughes.mp@parliament.example",
                OriginalTo = "ceo.office@northshire.gov.uk",
                OriginalMessageId = "<mp-2026-041@parliament.example>",
                ReceivedAtUtc = now.AddDays(-3),
                IngestedVia = "Forwarded from ceo.office@northshire.gov.uk",
                OwnerOfficerId = "jane-sterling",
                Type = CorrespondenceType.ForAction,
                Visibility = VisibilityLevel.Office,
                Status = CaseStatus.Open,
                ExternalDueDate = now.AddDays(4).Date,
                TagsCsv = "MP Enquiry,Highways,A47,Safety",
                CreatedByUserId = "claire-bennett",
                CreatedAtUtc = now.AddDays(-3),
                SubActions = new List<SubAction>
                {
                    new()
                    {
                        Id = Guid.Parse("33333333-3333-3333-3333-333333330001"),
                        CorrespondenceItemId = c41Id,
                        AssigneeUserId = "sarah-jenkins",
                        Instruction = "Please provide current Cat 1/Cat 2 pothole backlog numbers, average SLA completion times, and planned interim works dates for the A47 Mill Lane junction.",
                        InternalDueDate = now.AddDays(1).Date,
                        Status = SubActionStatus.Submitted,
                        ResponseText = "Category 1 emergency defects are 100% completed within 24 hours (mean 14.2 hours). Category 2 backlog currently stands at 186 jobs (down 34% from Q2 following the third patching crew mobilisation). Interim plane-and-patch works at A47 Mill Lane are scheduled for 12–14 January 2027 (overnight closures 20:00–05:00), with full signalised junction design completing in March.",
                        SubmittedAtUtc = now.AddHours(-18)
                    },
                    new()
                    {
                        Id = Guid.Parse("33333333-3333-3333-3333-333333330002"),
                        CorrespondenceItemId = c41Id,
                        AssigneeUserId = "priya-nair",
                        Instruction = "Confirm exact capital budget allocation available in 2026/27 for A47 junction safety improvements from the highways maintenance settlement.",
                        InternalDueDate = now.AddDays(1).Date,
                        Status = SubActionStatus.Submitted,
                        ResponseText = "Total DfT/MHCLG Highways Maintenance capital grant confirmed for 2026/27 is £4.82m. Cabinet reserved £640,000 specifically within the Road Safety Capital Line for the A47 Mill Lane junction upgrade (subject to final s106 drawdown of £180,000 from the Millbrook housing parcel).",
                        SubmittedAtUtc = now.AddHours(-10)
                    }
                },
                ReplyDraft = new ReplyDraft
                {
                    Id = Guid.Parse("44444444-4444-4444-4444-444444440001"),
                    CorrespondenceItemId = c41Id,
                    FromEmail = "ceo.office@northshire.gov.uk",
                    ToEmail = "eleanor.hughes.mp@parliament.example",
                    Subject = "RE: MP Enquiry: Pothole Repair Backlog & A47 Junction Safety [ED-2026-0041]",
                    Body = "Dear Ms Hughes,\n\nThank you for your letter regarding the A47 Mill Lane junction and highway defect repairs across Northshire North.\n\n[Draft ready — click the Insert buttons above to add Sarah or Priya’s notes before sending.]\n\nYours sincerely,\n\nJane Sterling\nChief Executive\nNorthshire Council",
                    Status = DraftStatus.Editing,
                    DraftedByUserId = "claire-bennett",
                    UpdatedAtUtc = now.AddHours(-4)
                },
                AuditEntries = new List<AuditEntry>
                {
                    new()
                    {
                        Id = Guid.NewGuid(),
                        CorrespondenceItemId = c41Id,
                        ActorUserId = "claire-bennett",
                        ActorName = "Claire Bennett",
                        Action = "Logged & Triaged",
                        Detail = "Logged from ceo.office@northshire.gov.uk as Office (For Action).",
                        OccurredAtUtc = now.AddDays(-3)
                    },
                    new()
                    {
                        Id = Guid.NewGuid(),
                        CorrespondenceItemId = c41Id,
                        ActorUserId = "sarah-jenkins",
                        ActorName = "Sarah Jenkins",
                        Action = "Sub-Action Submitted",
                        Detail = "Submitted Highways figures and A47 works schedule.",
                        OccurredAtUtc = now.AddHours(-18)
                    },
                    new()
                    {
                        Id = Guid.NewGuid(),
                        CorrespondenceItemId = c41Id,
                        ActorUserId = "priya-nair",
                        ActorName = "Priya Nair",
                        Action = "Sub-Action Submitted",
                        Detail = "Submitted 2026/27 capital settlement allocation.",
                        OccurredAtUtc = now.AddHours(-10)
                    }
                }
            },
            new()
            {
                Id = c42Id,
                Reference = "ED-2026-0042",
                Subject = "Strictly Confidential: Whistleblowing Allegation — Depot Procurement",
                Body = "Dear Ms Sterling,\n\nI am writing to you directly under the Council's Whistleblowing Policy. I have concerns that two emergency fleet maintenance contracts awarded at Eastfield Depot in October were split to stay below the £50,000 waiver threshold.\n\nPlease keep this strictly between yourself and Internal Audit until the invoices are verified. I do not wish this circulated through the executive office inbox.\n\nRegards,\nAnonymous Officer (Ref WB-108)",
                OriginalSenderName = "Protected Disclosure (WB-108)",
                OriginalSenderEmail = "whistleblowing.intake@northshire.gov.uk",
                OriginalTo = "jane.sterling@northshire.gov.uk",
                OriginalMessageId = "<wb-108@northshire.gov.uk>",
                ReceivedAtUtc = now.AddDays(-2),
                IngestedVia = "Uploaded .eml (Direct by Chief Executive)",
                OwnerOfficerId = "jane-sterling",
                Type = CorrespondenceType.ForAction,
                Visibility = VisibilityLevel.Private,
                Status = CaseStatus.Open,
                ExternalDueDate = now.AddDays(7).Date,
                TagsCsv = "Confidential,Audit,Procurement",
                CreatedByUserId = "jane-sterling",
                CreatedAtUtc = now.AddDays(-2),
                SubActions = new List<SubAction>
                {
                    new()
                    {
                        Id = Guid.Parse("33333333-3333-3333-3333-333333330003"),
                        CorrespondenceItemId = c42Id,
                        AssigneeUserId = "priya-nair",
                        Instruction = "Please supply total invoiced spend and PO split summary for Eastfield Depot emergency fleet maintenance (Sep–Nov 2026). Do not circulate outside Finance.",
                        InternalDueDate = now.AddDays(2).Date,
                        Status = SubActionStatus.Pending
                    }
                },
                AuditEntries = new List<AuditEntry>
                {
                    new()
                    {
                        Id = Guid.NewGuid(),
                        CorrespondenceItemId = c42Id,
                        ActorUserId = "jane-sterling",
                        ActorName = "Jane Sterling",
                        Action = "Logged as Private",
                        Detail = "Uploaded directly via .eml. Visibility locked to Private (Officer Only).",
                        OccurredAtUtc = now.AddDays(-2)
                    },
                    new()
                    {
                        Id = Guid.NewGuid(),
                        CorrespondenceItemId = c42Id,
                        ActorUserId = "jane-sterling",
                        ActorName = "Jane Sterling",
                        Action = "Isolated Sub-Action Assigned",
                        Detail = "Assigned redacted spend request to Priya Nair (parent case hidden).",
                        OccurredAtUtc = now.AddDays(-1)
                    }
                }
            },
            new()
            {
                Id = c43Id,
                Reference = "ED-2026-0043",
                Subject = "MHCLG Local Government Finance Settlement 2026/27 — Briefing Note",
                Body = "Colleagues,\n\nPlease find the provisional 2026/27 settlement summary from MHCLG. Core Spending Power across unitary authorities rises by 3.1% before referendum-level council tax assumptions, with specific multi-year certainty around social care grants.\n\nAll Directors and Heads of Service are asked to confirm they have read and understood the implications for Directorate savings plans by Friday.",
                OriginalSenderName = "MHCLG Local Government Finance",
                OriginalSenderEmail = "settlement.briefing@gov.example",
                OriginalTo = "ceo.office@northshire.gov.uk",
                OriginalMessageId = "<mhclg-2026-043@gov.example>",
                ReceivedAtUtc = now.AddDays(-4),
                IngestedVia = "Forwarded from ceo.office@northshire.gov.uk",
                OwnerOfficerId = "jane-sterling",
                Type = CorrespondenceType.ForInformation,
                Visibility = VisibilityLevel.Office,
                Status = CaseStatus.Open,
                ExternalDueDate = now.AddDays(3).Date,
                TagsCsv = "Finance,Settlement,MHCLG,Briefing",
                CreatedByUserId = "claire-bennett",
                CreatedAtUtc = now.AddDays(-4),
                InfoRecipients = new List<InfoRecipient>
                {
                    new()
                    {
                        Id = Guid.Parse("55555555-5555-5555-5555-555555550001"),
                        CorrespondenceItemId = c43Id,
                        RecipientUserId = "david-patel",
                        DueDate = now.AddDays(3).Date,
                        DigestedAtUtc = now.AddDays(-2),
                        Note = "Noted — Place capital assumptions updated in MTFP draft."
                    },
                    new()
                    {
                        Id = Guid.Parse("55555555-5555-5555-5555-555555550002"),
                        CorrespondenceItemId = c43Id,
                        RecipientUserId = "sarah-jenkins",
                        DueDate = now.AddDays(3).Date
                    },
                    new()
                    {
                        Id = Guid.Parse("55555555-5555-5555-5555-555555550003"),
                        CorrespondenceItemId = c43Id,
                        RecipientUserId = "priya-nair",
                        DueDate = now.AddDays(3).Date
                    }
                },
                AuditEntries = new List<AuditEntry>
                {
                    new()
                    {
                        Id = Guid.NewGuid(),
                        CorrespondenceItemId = c43Id,
                        ActorUserId = "claire-bennett",
                        ActorName = "Claire Bennett",
                        Action = "Shared For Information",
                        Detail = "Cascaded to 3 senior officers for digest confirmation.",
                        OccurredAtUtc = now.AddDays(-4)
                    },
                    new()
                    {
                        Id = Guid.NewGuid(),
                        CorrespondenceItemId = c43Id,
                        ActorUserId = "david-patel",
                        ActorName = "David Patel",
                        Action = "Digest Confirmed",
                        Detail = "David Patel confirmed read & understood.",
                        OccurredAtUtc = now.AddDays(-2)
                    }
                }
            },
            new()
            {
                Id = c44Id,
                Reference = "ED-2026-0044",
                Subject = "Cllr Evans: Residents' Petition on Evening Bus Cuts (Route 14)",
                Body = "Hi David,\n\nI am forwarding a petition signed by 212 residents of Oakham asking why the 20:15 and 21:15 journeys on Route 14 are proposed for removal from February. Could I have a clear briefing before Full Council next week?\n\nThanks,\nCllr Gareth Evans",
                OriginalSenderName = "Cllr Gareth Evans",
                OriginalSenderEmail = "gareth.evans@northshire.gov.uk",
                OriginalTo = "place.director@northshire.gov.uk",
                OriginalMessageId = "<cllr-2026-044@northshire.gov.uk>",
                ReceivedAtUtc = now.AddDays(-2),
                IngestedVia = "Forwarded from place.director@northshire.gov.uk",
                OwnerOfficerId = "david-patel",
                Type = CorrespondenceType.ForAction,
                Visibility = VisibilityLevel.Office,
                Status = CaseStatus.Open,
                ExternalDueDate = now.AddDays(5).Date,
                TagsCsv = "Member Enquiry,Transport,Petition",
                CreatedByUserId = "marcus-reid",
                CreatedAtUtc = now.AddDays(-2),
                SubActions = new List<SubAction>
                {
                    new()
                    {
                        Id = Guid.Parse("33333333-3333-3333-3333-333333330004"),
                        CorrespondenceItemId = c44Id,
                        AssigneeUserId = "sarah-jenkins",
                        Instruction = "Provide Route 14 evening patronage figures (last 6 months) and confirm whether BSIP+ funding can retain the 20:15 service.",
                        InternalDueDate = now.AddDays(2).Date,
                        Status = SubActionStatus.Pending
                    }
                },
                AuditEntries = new List<AuditEntry>
                {
                    new()
                    {
                        Id = Guid.NewGuid(),
                        CorrespondenceItemId = c44Id,
                        ActorUserId = "marcus-reid",
                        ActorName = "Marcus Reid",
                        Action = "Logged & Triaged",
                        Detail = "Logged from place.director@northshire.gov.uk as Office (For Action).",
                        OccurredAtUtc = now.AddDays(-2)
                    }
                }
            },
            new()
            {
                Id = c45Id,
                Reference = "ED-2026-0045",
                Subject = "Confidential HR Advice: Senior Manager Restructure Proposal",
                Body = "David,\n\nAttached are the draft consultation timelines and redundancy costings for the proposed Place Directorate management tier restructure. Please do not share with administrative staff until Trade Union pre-briefing is complete.\n\nRegards,\nHR Advisory Lead",
                OriginalSenderName = "HR Advisory Lead",
                OriginalSenderEmail = "hr.strategic@northshire.gov.uk",
                OriginalTo = "david.patel@northshire.gov.uk",
                OriginalMessageId = "<hr-2026-045@northshire.gov.uk>",
                ReceivedAtUtc = now.AddDays(-5),
                IngestedVia = "Forwarded from david.patel@northshire.gov.uk",
                OwnerOfficerId = "david-patel",
                Type = CorrespondenceType.ForAction,
                Visibility = VisibilityLevel.Private,
                Status = CaseStatus.Open,
                ExternalDueDate = now.AddDays(10).Date,
                TagsCsv = "Confidential,HR,Restructure",
                CreatedByUserId = "david-patel",
                CreatedAtUtc = now.AddDays(-5),
                AuditEntries = new List<AuditEntry>
                {
                    new()
                    {
                        Id = Guid.NewGuid(),
                        CorrespondenceItemId = c45Id,
                        ActorUserId = "david-patel",
                        ActorName = "David Patel",
                        Action = "Logged as Private",
                        Detail = "Auto-classified Private because forwarded from personal address.",
                        OccurredAtUtc = now.AddDays(-5)
                    }
                }
            },
            new()
            {
                Id = c46Id,
                Reference = "ED-2026-0046",
                Subject = "Local Government Ombudsman: Stage 2 Response — Planning Enforcement",
                Body = "Dear Chief Executive,\n\nPlease provide the Council's formal response and enforcement inspection chronology for case reference LGSCO-26-009142.\n\nYours faithfully,\nCasework Investigator, LGSCO",
                OriginalSenderName = "LGSCO Casework Team",
                OriginalSenderEmail = "investigations@lgsco.example",
                OriginalTo = "ceo.office@northshire.gov.uk",
                OriginalMessageId = "<lgsco-2026-046@lgsco.example>",
                ReceivedAtUtc = now.AddDays(-12),
                IngestedVia = "Forwarded from ceo.office@northshire.gov.uk",
                OwnerOfficerId = "jane-sterling",
                Type = CorrespondenceType.ForAction,
                Visibility = VisibilityLevel.Office,
                Status = CaseStatus.Closed,
                ExternalDueDate = now.AddDays(-3).Date,
                TagsCsv = "Ombudsman,Planning,Closed",
                CreatedByUserId = "claire-bennett",
                CreatedAtUtc = now.AddDays(-12),
                SentRecord = new SentRecord
                {
                    Id = Guid.Parse("66666666-6666-6666-6666-666666660001"),
                    CorrespondenceItemId = c46Id,
                    FromEmail = "ceo.office@northshire.gov.uk",
                    ToEmail = "investigations@lgsco.example",
                    Subject = "RE: Local Government Ombudsman: Stage 2 Response — Planning Enforcement [ED-2026-0046]",
                    Body = "Dear Investigator,\n\nPlease find our complete chronology and evidence bundle regarding LGSCO-26-009142. Following review, we accept there was a four-week delay in issuing the breach update letter and have written to the resident with an apology and updated service standard.\n\nYours faithfully,\n\nJane Sterling\nChief Executive\nNorthshire Council",
                    InReplyToMessageId = "<lgsco-2026-046@lgsco.example>",
                    DraftedByUserId = "claire-bennett",
                    ApprovedByUserId = "jane-sterling",
                    SentByUserId = "jane-sterling",
                    SentAtUtc = now.AddDays(-4),
                    DispatchProvider = "SimulatedMailRelay",
                    MessageId = "<sent-ed-2026-0046@execdesk.northshire.gov.uk>"
                },
                AuditEntries = new List<AuditEntry>
                {
                    new()
                    {
                        Id = Guid.NewGuid(),
                        CorrespondenceItemId = c46Id,
                        ActorUserId = "jane-sterling",
                        ActorName = "Jane Sterling",
                        Action = "Approved & Sent",
                        Detail = "Final response dispatched from ceo.office@northshire.gov.uk and locked immutably.",
                        OccurredAtUtc = now.AddDays(-4)
                    }
                }
            },
            new()
            {
                Id = c47Id,
                Reference = "ED-2026-0047",
                Subject = "County Combined Authority — Draft Transport Strategy Consultation",
                Body = "Dear Chief Executive,\n\nWe invite Northshire Council's formal officer comments on the Draft Regional Transport Strategy 2027–2035 by 31 January 2027. A summary briefing deck is available via the Combined Authority portal.\n\nKind regards,\nTransport Strategy Secretariat",
                OriginalSenderName = "Transport Strategy Secretariat",
                OriginalSenderEmail = "strategy@combined-authority.example",
                OriginalTo = "ceo.office@northshire.gov.uk",
                OriginalMessageId = "<ca-2026-047@combined-authority.example>",
                ReceivedAtUtc = now.AddHours(-6),
                IngestedVia = "Forwarded from ceo.office@northshire.gov.uk",
                OwnerOfficerId = "jane-sterling",
                Type = CorrespondenceType.ForAction,
                Visibility = VisibilityLevel.Office,
                Status = CaseStatus.Triage,
                TagsCsv = "Consultation,Transport",
                CreatedByUserId = "claire-bennett",
                CreatedAtUtc = now.AddHours(-6),
                AuditEntries = new List<AuditEntry>
                {
                    new()
                    {
                        Id = Guid.NewGuid(),
                        CorrespondenceItemId = c47Id,
                        ActorUserId = "claire-bennett",
                        ActorName = "Claire Bennett",
                        Action = "Received in Triage",
                        Detail = "Forwarded from shared mailbox ceo.office@northshire.gov.uk — defaulted to Office.",
                        OccurredAtUtc = now.AddHours(-6)
                    }
                }
            },
            new()
            {
                Id = c48Id,
                Reference = "ED-2026-0048",
                Subject = "Personal & Confidential: Monitoring Officer — Code of Conduct Query",
                Body = "Jane,\n\nI need your confidential view on a potential declaration of interest query raised ahead of the Planning Committee meeting next month. Because this came from your personal inbox, it has defaulted to Private in your ExecDesk triage queue.\n\nRegards,\nMonitoring Officer",
                OriginalSenderName = "Monitoring Officer",
                OriginalSenderEmail = "monitoring.officer@northshire.gov.uk",
                OriginalTo = "jane.sterling@northshire.gov.uk",
                OriginalMessageId = "<mo-2026-048@northshire.gov.uk>",
                ReceivedAtUtc = now.AddHours(-3),
                IngestedVia = "Forwarded from jane.sterling@northshire.gov.uk",
                OwnerOfficerId = "jane-sterling",
                Type = CorrespondenceType.ForAction,
                Visibility = VisibilityLevel.Private,
                Status = CaseStatus.Triage,
                TagsCsv = "Governance,Confidential",
                CreatedByUserId = "jane-sterling",
                CreatedAtUtc = now.AddHours(-3),
                AuditEntries = new List<AuditEntry>
                {
                    new()
                    {
                        Id = Guid.NewGuid(),
                        CorrespondenceItemId = c48Id,
                        ActorUserId = "jane-sterling",
                        ActorName = "Jane Sterling",
                        Action = "Received in Triage (Private)",
                        Detail = "Forwarded from personal mailbox — fail-closed default set to Private (Officer Only).",
                        OccurredAtUtc = now.AddHours(-3)
                    }
                }
            }
        };

        db.CorrespondenceItems.AddRange(items);

        db.SimulatedMailMessages.AddRange(
            new SimulatedMailMessage
            {
                Id = Guid.NewGuid(),
                Folder = MailFolder.SentItems,
                MailboxOwnerEmail = "ceo.office@northshire.gov.uk",
                FromEmail = "ceo.office@northshire.gov.uk",
                ToEmail = "investigations@lgsco.example",
                Subject = "RE: Local Government Ombudsman: Stage 2 Response — Planning Enforcement [ED-2026-0046]",
                Body = "Dear Investigator,\n\nPlease find our complete chronology and evidence bundle regarding LGSCO-26-009142. Following review, we accept there was a four-week delay in issuing the breach update letter and have written to the resident with an apology and updated service standard.\n\nYours faithfully,\n\nJane Sterling\nChief Executive\nNorthshire Council",
                CaseReference = "ED-2026-0046",
                SentAtUtc = now.AddDays(-4)
            },
            new SimulatedMailMessage
            {
                Id = Guid.NewGuid(),
                Folder = MailFolder.Notifications,
                MailboxOwnerEmail = "priya.nair@northshire.gov.uk",
                FromEmail = "noreply-execdesk@northshire.gov.uk",
                ToEmail = "priya.nair@northshire.gov.uk",
                Subject = "ExecDesk: You have a confidential action awaiting your input",
                Body = "A confidential action (ref ED-2026-0042) has been assigned to you. No subject or email content is included in this notification. Please sign in to ExecDesk to view your request.",
                CaseReference = "ED-2026-0042",
                SentAtUtc = now.AddDays(-1)
            },
            new SimulatedMailMessage
            {
                Id = Guid.NewGuid(),
                Folder = MailFolder.Notifications,
                MailboxOwnerEmail = "sarah.jenkins@northshire.gov.uk",
                FromEmail = "noreply-execdesk@northshire.gov.uk",
                ToEmail = "sarah.jenkins@northshire.gov.uk",
                Subject = "ExecDesk: Briefing note awaiting your digest confirmation [ED-2026-0043]",
                Body = "Please sign in to ExecDesk to read 'MHCLG Local Government Finance Settlement 2026/27 — Briefing Note' and confirm you have digested it.",
                CaseReference = "ED-2026-0043",
                SentAtUtc = now.AddDays(-4)
            }
        );

        await db.SaveChangesAsync(ct);
    }
}
