using System.Text.Json.Serialization;

namespace ExecDesk.Api.Domain;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum UserRole
{
    ChiefExecutive,
    Director,
    PA,
    Officer
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum CorrespondenceType
{
    ForInformation,
    ForAction
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum VisibilityLevel
{
    Office,
    Private,
    Restricted
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum CaseStatus
{
    Triage,
    Open,
    AwaitingSignOff,
    ApprovedToSend,
    Closed
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum SubActionStatus
{
    Pending,
    Submitted,
    ClarificationRequested,
    Accepted
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum DraftStatus
{
    Editing,
    PendingSignOff,
    Approved,
    Sent
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum MailFolder
{
    SentItems,
    Notifications,
    Intake
}

public class UserProfile
{
    public string Id { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string JobTitle { get; set; } = string.Empty;
    public string Directorate { get; set; } = string.Empty;
    public UserRole Role { get; set; }
    public string PersonalEmail { get; set; } = string.Empty;
    public string? SharedMailboxEmail { get; set; }
    public string EmailSignature { get; set; } = string.Empty;
}

public class OfficeDelegation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string OfficerUserId { get; set; } = string.Empty;
    public string PaUserId { get; set; } = string.Empty;
    public bool IsTemporaryCover { get; set; }
    public DateTime? StartsOn { get; set; }
    public DateTime? EndsOn { get; set; }
    public bool IsActive { get; set; } = true;
}

public class CorrespondenceItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Reference { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public string OriginalSenderName { get; set; } = string.Empty;
    public string OriginalSenderEmail { get; set; } = string.Empty;
    public string OriginalTo { get; set; } = string.Empty;
    public string? OriginalMessageId { get; set; }
    public DateTime ReceivedAtUtc { get; set; }
    public string IngestedVia { get; set; } = string.Empty;
    public string OwnerOfficerId { get; set; } = string.Empty;
    public CorrespondenceType Type { get; set; }
    public VisibilityLevel Visibility { get; set; }
    public string RestrictedUserIdsJson { get; set; } = "[]";
    public CaseStatus Status { get; set; }
    public DateTime? ExternalDueDate { get; set; }
    public string TagsCsv { get; set; } = string.Empty;
    public string CreatedByUserId { get; set; } = string.Empty;
    public DateTime CreatedAtUtc { get; set; }

    public List<InfoRecipient> InfoRecipients { get; set; } = new();
    public List<SubAction> SubActions { get; set; } = new();
    public ReplyDraft? ReplyDraft { get; set; }
    public SentRecord? SentRecord { get; set; }
    public List<AttachmentRecord> Attachments { get; set; } = new();
    public List<AuditEntry> AuditEntries { get; set; } = new();
}

public class InfoRecipient
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CorrespondenceItemId { get; set; }
    public string RecipientUserId { get; set; } = string.Empty;
    public DateTime? DueDate { get; set; }
    public DateTime? DigestedAtUtc { get; set; }
    public string? Note { get; set; }
    public DateTime? LastRemindedAtUtc { get; set; }
}

public class SubAction
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CorrespondenceItemId { get; set; }
    public string AssigneeUserId { get; set; } = string.Empty;
    public string Instruction { get; set; } = string.Empty;
    public DateTime? InternalDueDate { get; set; }
    public SubActionStatus Status { get; set; } = SubActionStatus.Pending;
    public string? ResponseText { get; set; }
    public string? ClarificationNote { get; set; }
    public DateTime? SubmittedAtUtc { get; set; }
    public DateTime? AcceptedAtUtc { get; set; }
}

public class ReplyDraft
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CorrespondenceItemId { get; set; }
    public string FromEmail { get; set; } = string.Empty;
    public string ToEmail { get; set; } = string.Empty;
    public string? CcEmail { get; set; }
    public string Subject { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public DraftStatus Status { get; set; } = DraftStatus.Editing;
    public string DraftedByUserId { get; set; } = string.Empty;
    public string? ApprovedByUserId { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
}

public class SentRecord
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CorrespondenceItemId { get; set; }
    public string FromEmail { get; set; } = string.Empty;
    public string ToEmail { get; set; } = string.Empty;
    public string? CcEmail { get; set; }
    public string Subject { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public string? InReplyToMessageId { get; set; }
    public string DraftedByUserId { get; set; } = string.Empty;
    public string? ApprovedByUserId { get; set; }
    public string SentByUserId { get; set; } = string.Empty;
    public DateTime SentAtUtc { get; set; }
    public string DispatchProvider { get; set; } = string.Empty;
    public string MessageId { get; set; } = string.Empty;
}

public class AttachmentRecord
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CorrespondenceItemId { get; set; }
    public Guid? SubActionId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public string StorageKey { get; set; } = string.Empty;
    public string UploadedByUserId { get; set; } = string.Empty;
    public DateTime UploadedAtUtc { get; set; }
}

public class AuditEntry
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CorrespondenceItemId { get; set; }
    public string ActorUserId { get; set; } = string.Empty;
    public string ActorName { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string Detail { get; set; } = string.Empty;
    public DateTime OccurredAtUtc { get; set; }
}

public class SimulatedMailMessage
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public MailFolder Folder { get; set; }
    public string MailboxOwnerEmail { get; set; } = string.Empty;
    public string FromEmail { get; set; } = string.Empty;
    public string ToEmail { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public string? CaseReference { get; set; }
    public DateTime SentAtUtc { get; set; }
}
