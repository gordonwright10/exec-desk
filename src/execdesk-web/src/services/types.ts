export type UserRole = 'ChiefExecutive' | 'Director' | 'PA' | 'Officer';
export type CorrespondenceType = 'ForInformation' | 'ForAction';
export type VisibilityLevel = 'Office' | 'Private' | 'Restricted';
export type CaseStatus = 'Triage' | 'Open' | 'AwaitingSignOff' | 'ApprovedToSend' | 'Closed';
export type SubActionStatus = 'Pending' | 'Submitted' | 'ClarificationRequested' | 'Accepted';
export type DraftStatus = 'Editing' | 'PendingSignOff' | 'Approved' | 'Sent';
export type MailFolder = 'SentItems' | 'Notifications' | 'Intake';

export interface UserProfile {
  id: string;
  fullName: string;
  jobTitle: string;
  directorate: string;
  role: UserRole;
  personalEmail: string;
  sharedMailboxEmail?: string | null;
  emailSignature: string;
}

export interface Delegation {
  id: string;
  officerUserId: string;
  officerName: string;
  paUserId: string;
  paName: string;
  isTemporaryCover: boolean;
  startsOn?: string | null;
  endsOn?: string | null;
  isActive: boolean;
  isEffectiveToday: boolean;
}

export interface InfoRecipient {
  id: string;
  recipientUserId: string;
  recipientName: string;
  recipientTitle: string;
  dueDate?: string | null;
  digestedAtUtc?: string | null;
  note?: string | null;
  lastRemindedAtUtc?: string | null;
}

export interface SubAction {
  id: string;
  assigneeUserId: string;
  assigneeName: string;
  assigneeTitle: string;
  instruction: string;
  internalDueDate?: string | null;
  status: SubActionStatus;
  responseText?: string | null;
  clarificationNote?: string | null;
  submittedAtUtc?: string | null;
  acceptedAtUtc?: string | null;
}

export interface ReplyDraft {
  id: string;
  fromEmail: string;
  toEmail: string;
  ccEmail?: string | null;
  subject: string;
  body: string;
  status: DraftStatus;
  draftedByUserId: string;
  draftedByName: string;
  approvedByUserId?: string | null;
  approvedByName?: string | null;
  approvedAtUtc?: string | null;
  updatedAtUtc: string;
}

export interface SentRecord {
  id: string;
  fromEmail: string;
  toEmail: string;
  ccEmail?: string | null;
  subject: string;
  body: string;
  inReplyToMessageId?: string | null;
  draftedByUserId: string;
  draftedByName: string;
  approvedByUserId?: string | null;
  approvedByName?: string | null;
  sentByUserId: string;
  sentByName: string;
  sentAtUtc: string;
  dispatchProvider: string;
  messageId: string;
}

export interface AttachmentRecord {
  id: string;
  subActionId?: string | null;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedByUserId: string;
  uploadedAtUtc: string;
}

export interface AuditEntry {
  id: string;
  actorUserId: string;
  actorName: string;
  action: string;
  detail: string;
  occurredAtUtc: string;
}

export interface CorrespondenceSummary {
  id: string;
  reference: string;
  subject: string;
  originalSenderName: string;
  originalSenderEmail: string;
  receivedAtUtc: string;
  ownerOfficerId: string;
  ownerOfficerName: string;
  type: CorrespondenceType;
  visibility: VisibilityLevel;
  status: CaseStatus;
  externalDueDate?: string | null;
  tags: string[];
  isRedactedParticipantView: boolean;
  infoTotalCount: number;
  infoDigestedCount: number;
  subActionTotalCount: number;
  subActionSubmittedCount: number;
  myPendingTaskCount: number;
  hasSentRecord: boolean;
}

export interface CorrespondenceDetail {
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
  ownerOfficerName: string;
  ownerSharedMailboxEmail?: string | null;
  type: CorrespondenceType;
  visibility: VisibilityLevel;
  restrictedUserIds: string[];
  status: CaseStatus;
  externalDueDate?: string | null;
  tags: string[];
  isRedactedParticipantView: boolean;
  canChangeVisibility: boolean;
  canManageCase: boolean;
  canApproveReply: boolean;
  allowedFromAddresses: string[];
  infoRecipients: InfoRecipient[];
  subActions: SubAction[];
  replyDraft?: ReplyDraft | null;
  sentRecord?: SentRecord | null;
  attachments: AttachmentRecord[];
  auditEntries: AuditEntry[];
}

export interface SimulatedMailMessage {
  id: string;
  folder: MailFolder;
  mailboxOwnerEmail: string;
  fromEmail: string;
  toEmail: string;
  subject: string;
  body: string;
  caseReference?: string | null;
  sentAtUtc: string;
}

export interface SimulateForwardPayload {
  senderName: string;
  senderEmail: string;
  fromMailboxEmail: string;
  subject: string;
  body: string;
  ownerOfficerId?: string;
}
