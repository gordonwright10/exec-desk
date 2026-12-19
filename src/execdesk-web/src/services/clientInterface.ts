import type {
  CaseStatus,
  CorrespondenceDetail,
  CorrespondenceSummary,
  CorrespondenceType,
  Delegation,
  SimulatedMailMessage,
  SimulateForwardPayload,
  SubActionStatus,
  UserProfile,
  VisibilityLevel,
} from './types';

export interface ExecDeskApiClient {
  isDemoMode: boolean;
  getUsers(): Promise<UserProfile[]>;
  getDelegations(): Promise<Delegation[]>;
  createDelegation(
    userId: string,
    payload: {
      officerUserId: string;
      paUserId: string;
      isTemporaryCover: boolean;
      startsOn?: string | null;
      endsOn?: string | null;
    }
  ): Promise<void>;
  deleteDelegation(userId: string, id: string): Promise<void>;
  getCorrespondence(
    userId: string,
    params?: {
      search?: string;
      status?: string;
      type?: string;
      visibility?: string;
      scope?: 'mine' | 'triage' | 'tasks';
    }
  ): Promise<CorrespondenceSummary[]>;
  getCorrespondenceDetail(userId: string, id: string): Promise<CorrespondenceDetail>;
  simulateForward(userId: string, payload: SimulateForwardPayload): Promise<CorrespondenceDetail>;
  uploadEml(userId: string, file: File, visibility?: VisibilityLevel): Promise<CorrespondenceDetail>;
  triageCase(
    userId: string,
    id: string,
    payload: {
      type: CorrespondenceType;
      visibility: VisibilityLevel;
      externalDueDate?: string | null;
      tags?: string[];
      restrictedUserIds?: string[];
    }
  ): Promise<CorrespondenceDetail>;
  changeVisibility(
    userId: string,
    id: string,
    payload: { visibility: VisibilityLevel; restrictedUserIds?: string[] }
  ): Promise<CorrespondenceDetail>;
  addRecipient(
    userId: string,
    id: string,
    payload: { recipientUserId: string; dueDate?: string | null }
  ): Promise<CorrespondenceDetail>;
  confirmDigest(userId: string, id: string, note?: string): Promise<CorrespondenceDetail>;
  remindRecipient(userId: string, id: string, recipientId: string): Promise<CorrespondenceDetail>;
  createSubAction(
    userId: string,
    id: string,
    payload: { assigneeUserId: string; instruction: string; internalDueDate?: string | null }
  ): Promise<CorrespondenceDetail>;
  respondSubAction(
    userId: string,
    id: string,
    subId: string,
    responseText: string
  ): Promise<CorrespondenceDetail>;
  reviewSubAction(
    userId: string,
    id: string,
    subId: string,
    decision: SubActionStatus,
    clarificationNote?: string
  ): Promise<CorrespondenceDetail>;
  saveDraft(
    userId: string,
    id: string,
    payload: {
      fromEmail: string;
      toEmail: string;
      ccEmail?: string | null;
      subject: string;
      body: string;
      submitForSignOff: boolean;
      approve: boolean;
    }
  ): Promise<CorrespondenceDetail>;
  sendReply(
    userId: string,
    id: string,
    payload: {
      fromEmail: string;
      toEmail: string;
      ccEmail?: string | null;
      subject: string;
      body: string;
    }
  ): Promise<CorrespondenceDetail>;
  getMailLog(userId: string): Promise<SimulatedMailMessage[]>;
  resetDemo(): Promise<void>;
}

export type { CaseStatus };
