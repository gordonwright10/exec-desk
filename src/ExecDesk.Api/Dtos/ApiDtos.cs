using ExecDesk.Api.Domain;

namespace ExecDesk.Api.Dtos;

public record UserProfileDto(
    string Id,
    string FullName,
    string JobTitle,
    string Directorate,
    UserRole Role,
    string PersonalEmail,
    string? SharedMailboxEmail,
    string EmailSignature);

public record DelegationDto(
    Guid Id,
    string OfficerUserId,
    string OfficerName,
    string PaUserId,
    string PaName,
    bool IsTemporaryCover,
    DateTime? StartsOn,
    DateTime? EndsOn,
    bool IsActive,
    bool IsEffectiveToday);

public record CreateDelegationRequest(
    string OfficerUserId,
    string PaUserId,
    bool IsTemporaryCover,
    DateTime? StartsOn,
    DateTime? EndsOn);

public record InfoRecipientDto(
    Guid Id,
    string RecipientUserId,
    string RecipientName,
    string RecipientTitle,
    DateTime? DueDate,
    DateTime? DigestedAtUtc,
    string? Note,
    DateTime? LastRemindedAtUtc);

public record SubActionDto(
    Guid Id,
    string AssigneeUserId,
    string AssigneeName,
    string AssigneeTitle,
    string Instruction,
    DateTime? InternalDueDate,
    SubActionStatus Status,
    string? ResponseText,
    string? ClarificationNote,
    DateTime? SubmittedAtUtc,
    DateTime? AcceptedAtUtc);

public record ReplyDraftDto(
    Guid Id,
    string FromEmail,
    string ToEmail,
    string? CcEmail,
    string Subject,
    string Body,
    DraftStatus Status,
    string DraftedByUserId,
    string DraftedByName,
    string? ApprovedByUserId,
    string? ApprovedByName,
    DateTime? ApprovedAtUtc,
    DateTime UpdatedAtUtc);

public record SentRecordDto(
    Guid Id,
    string FromEmail,
    string ToEmail,
    string? CcEmail,
    string Subject,
    string Body,
    string? InReplyToMessageId,
    string DraftedByUserId,
    string DraftedByName,
    string? ApprovedByUserId,
    string? ApprovedByName,
    string SentByUserId,
    string SentByName,
    DateTime SentAtUtc,
    string DispatchProvider,
    string MessageId);

public record AttachmentDto(
    Guid Id,
    Guid? SubActionId,
    string FileName,
    string ContentType,
    long SizeBytes,
    string UploadedByUserId,
    DateTime UploadedAtUtc);

public record AuditEntryDto(
    Guid Id,
    string ActorUserId,
    string ActorName,
    string Action,
    string Detail,
    DateTime OccurredAtUtc);

public record CorrespondenceSummaryDto(
    Guid Id,
    string Reference,
    string Subject,
    string OriginalSenderName,
    string OriginalSenderEmail,
    DateTime ReceivedAtUtc,
    string OwnerOfficerId,
    string OwnerOfficerName,
    CorrespondenceType Type,
    VisibilityLevel Visibility,
    CaseStatus Status,
    DateTime? ExternalDueDate,
    List<string> Tags,
    bool IsRedactedParticipantView,
    int InfoTotalCount,
    int InfoDigestedCount,
    int SubActionTotalCount,
    int SubActionSubmittedCount,
    int MyPendingTaskCount,
    bool HasSentRecord);

public record CorrespondenceDetailDto(
    Guid Id,
    string Reference,
    string Subject,
    string Body,
    string OriginalSenderName,
    string OriginalSenderEmail,
    string OriginalTo,
    string? OriginalMessageId,
    DateTime ReceivedAtUtc,
    string IngestedVia,
    string OwnerOfficerId,
    string OwnerOfficerName,
    string? OwnerSharedMailboxEmail,
    CorrespondenceType Type,
    VisibilityLevel Visibility,
    List<string> RestrictedUserIds,
    CaseStatus Status,
    DateTime? ExternalDueDate,
    List<string> Tags,
    bool IsRedactedParticipantView,
    bool CanChangeVisibility,
    bool CanManageCase,
    bool CanApproveReply,
    List<string> AllowedFromAddresses,
    List<InfoRecipientDto> InfoRecipients,
    List<SubActionDto> SubActions,
    ReplyDraftDto? ReplyDraft,
    SentRecordDto? SentRecord,
    List<AttachmentDto> Attachments,
    List<AuditEntryDto> AuditEntries);

public record SimulateForwardRequest(
    string SenderName,
    string SenderEmail,
    string FromMailboxEmail,
    string Subject,
    string Body,
    string? OwnerOfficerId);

public record TriageRequest(
    CorrespondenceType Type,
    VisibilityLevel Visibility,
    DateTime? ExternalDueDate,
    List<string>? Tags,
    List<string>? RestrictedUserIds);

public record ChangeVisibilityRequest(
    VisibilityLevel Visibility,
    List<string>? RestrictedUserIds);

public record AddRecipientRequest(
    string RecipientUserId,
    DateTime? DueDate);

public record DigestAckRequest(string? Note);

public record CreateSubActionRequest(
    string AssigneeUserId,
    string Instruction,
    DateTime? InternalDueDate);

public record SubActionRespondRequest(string ResponseText);

public record SubActionReviewRequest(
    SubActionStatus Decision,
    string? ClarificationNote);

public record SaveDraftRequest(
    string FromEmail,
    string ToEmail,
    string? CcEmail,
    string Subject,
    string Body,
    bool SubmitForSignOff,
    bool Approve);

public record SendReplyRequest(
    string FromEmail,
    string ToEmail,
    string? CcEmail,
    string Subject,
    string Body);

public record SimulatedMailMessageDto(
    Guid Id,
    MailFolder Folder,
    string MailboxOwnerEmail,
    string FromEmail,
    string ToEmail,
    string Subject,
    string Body,
    string? CaseReference,
    DateTime SentAtUtc);
