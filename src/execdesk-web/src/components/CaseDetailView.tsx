import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  Download,
  History,
  Lock,
  MessageSquarePlus,
  Plus,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {
  CorrespondenceDetail,
  CorrespondenceType,
  SubActionStatus,
  UserProfile,
  VisibilityLevel,
} from '../services/types';

interface Props {
  detail: CorrespondenceDetail;
  currentUser: UserProfile;
  users: UserProfile[];
  onBack: () => void;
  onRefresh: (updated: CorrespondenceDetail) => void;
  onToast: (msg: string) => void;
  actions: {
    triageCase: (payload: {
      type: CorrespondenceType;
      visibility: VisibilityLevel;
      externalDueDate?: string | null;
      tags?: string[];
    }) => Promise<CorrespondenceDetail>;
    changeVisibility: (visibility: VisibilityLevel) => Promise<CorrespondenceDetail>;
    addRecipient: (recipientUserId: string, dueDate?: string | null) => Promise<CorrespondenceDetail>;
    confirmDigest: (note?: string) => Promise<CorrespondenceDetail>;
    remindRecipient: (recipientId: string) => Promise<CorrespondenceDetail>;
    createSubAction: (payload: {
      assigneeUserId: string;
      instruction: string;
      internalDueDate?: string | null;
    }) => Promise<CorrespondenceDetail>;
    respondSubAction: (subId: string, text: string) => Promise<CorrespondenceDetail>;
    reviewSubAction: (
      subId: string,
      decision: SubActionStatus,
      clarificationNote?: string
    ) => Promise<CorrespondenceDetail>;
    saveDraft: (payload: {
      fromEmail: string;
      toEmail: string;
      ccEmail?: string | null;
      subject: string;
      body: string;
      submitForSignOff: boolean;
      approve: boolean;
    }) => Promise<CorrespondenceDetail>;
    sendReply: (payload: {
      fromEmail: string;
      toEmail: string;
      ccEmail?: string | null;
      subject: string;
      body: string;
    }) => Promise<CorrespondenceDetail>;
  };
}

function formatDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const CaseDetailView: React.FC<Props> = ({
  detail,
  currentUser,
  users,
  onBack,
  onRefresh,
  onToast,
  actions,
}) => {
  const returnedSubs = detail.subActions.filter(
    (s) => s.status === 'Submitted' || s.status === 'Accepted'
  );
  const allSubsBack = detail.subActions.length > 0 && returnedSubs.length === detail.subActions.length;

  const initialStep = (): 'inputs' | 'reply' => {
    if (detail.isRedactedParticipantView) return 'inputs';
    if (detail.status === 'Closed' || detail.status === 'AwaitingSignOff' || detail.status === 'ApprovedToSend') {
      return 'reply';
    }
    if (allSubsBack) return 'reply';
    return 'inputs';
  };

  const [step, setStep] = useState<'inputs' | 'reply'>(initialStep);
  const [showAudit, setShowAudit] = useState(false);
  const [busy, setBusy] = useState(false);

  // Triage form
  const [triageType, setTriageType] = useState<CorrespondenceType>(detail.type);
  const [triageVis, setTriageVis] = useState<VisibilityLevel>(detail.visibility);
  const [triageDue, setTriageDue] = useState(
    detail.externalDueDate?.slice(0, 10) ?? new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );

  // Progressive reveal controls
  const [showAddColleague, setShowAddColleague] = useState(detail.subActions.length === 0);
  const [showAddReader, setShowAddReader] = useState(false);
  const [openClarifyId, setOpenClarifyId] = useState<string | null>(null);

  // For Information forms
  const [newRecipientId, setNewRecipientId] = useState(
    users.find(
      (u) =>
        u.id !== detail.ownerOfficerId &&
        !detail.infoRecipients.some((r) => r.recipientUserId === u.id)
    )?.id ?? users[0]?.id ?? ''
  );
  const [digestNote, setDigestNote] = useState('');

  // Sub-action forms
  const [subAssigneeId, setSubAssigneeId] = useState('sarah-jenkins');
  const [subInstruction, setSubInstruction] = useState('');
  const [subDue, setSubDue] = useState(new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10));
  const [subResponses, setSubResponses] = useState<Record<string, string>>({});
  const [clarifyNote, setClarifyNote] = useState<Record<string, string>>({});

  // Reply Draft form
  const defaultFrom =
    detail.replyDraft?.fromEmail && detail.allowedFromAddresses.includes(detail.replyDraft.fromEmail)
      ? detail.replyDraft.fromEmail
      : detail.allowedFromAddresses[0] ?? '';

  const [draftFrom, setDraftFrom] = useState(defaultFrom);
  const [draftTo, setDraftTo] = useState(detail.replyDraft?.toEmail ?? detail.originalSenderEmail);
  const [draftCc, setDraftCc] = useState(detail.replyDraft?.ccEmail ?? '');
  const [draftSubject, setDraftSubject] = useState(
    detail.replyDraft?.subject ?? `RE: ${detail.subject} [${detail.reference}]`
  );
  const [draftBody, setDraftBody] = useState(
    detail.replyDraft?.body ??
      `Dear ${detail.originalSenderName.split(' ')[0] || 'Colleague'},\n\nThank you for your letter regarding ${detail.subject}.\n\n\n\nYours sincerely,\n\n${
        users.find((u) => u.id === detail.ownerOfficerId)?.emailSignature ?? detail.ownerOfficerName
      }`
  );

  useEffect(() => {
    setStep(initialStep());
    setShowAudit(false);
    setShowAddColleague(detail.subActions.length === 0);
    setOpenClarifyId(null);
    setTriageType(detail.type);
    setTriageVis(detail.visibility);
    setDraftFrom(
      detail.replyDraft?.fromEmail && detail.allowedFromAddresses.includes(detail.replyDraft.fromEmail)
        ? detail.replyDraft.fromEmail
        : detail.allowedFromAddresses[0] ?? ''
    );
    if (detail.replyDraft) {
      setDraftTo(detail.replyDraft.toEmail);
      setDraftCc(detail.replyDraft.ccEmail ?? '');
      setDraftSubject(detail.replyDraft.subject);
      setDraftBody(detail.replyDraft.body);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.id]);

  const run = async (fn: () => Promise<CorrespondenceDetail>, msg: string) => {
    setBusy(true);
    try {
      const updated = await fn();
      onRefresh(updated);
      onToast(msg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportBundle = () => {
    const bundle = {
      exportedAtUtc: new Date().toISOString(),
      exportedBy: currentUser.fullName,
      case: detail,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${detail.reference}-foia-bundle.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Downloaded FOIA record pack (${detail.reference}).`);
  };

  const handleInsertIntoDraft = (assigneeName: string, text: string, switchToReply = false) => {
    setDraftBody((prev) => {
      if (prev.includes('[Draft ready —')) {
        return prev.replace(/\[Draft ready[^\]]*\]/, `${text.trim()}`);
      }
      return `${prev.trim()}\n\n${assigneeName} confirms:\n${text.trim()}`;
    });
    if (switchToReply) {
      setStep('reply');
    }
    onToast(`Added ${assigneeName}'s note to your reply.`);
  };

  const isPrivate = detail.visibility === 'Private';
  const digestedCount = detail.infoRecipients.filter((r) => !!r.digestedAtUtc).length;
  const totalRecipients = detail.infoRecipients.length;
  const digestPct = totalRecipients > 0 ? Math.round((digestedCount / totalRecipients) * 100) : 0;
  const myRecipientRow = detail.infoRecipients.find((r) => r.recipientUserId === currentUser.id);

  return (
    <div>
      {/* Top Action Line */}
      <div className="folio-top-bar">
        <button type="button" className="back-link" onClick={onBack}>
          <ArrowLeft size={15} /> Back to My Desk
        </button>

        <div className="folio-top-actions">
          {detail.canChangeVisibility && detail.status !== 'Closed' && (
            <select
              id="detail-visibility-select"
              aria-label="Visibility"
              className="form-select"
              style={{ width: 'auto', padding: '5px 10px', fontSize: 12.5, fontWeight: 500 }}
              value={detail.visibility}
              disabled={busy}
              onChange={(e) =>
                run(
                  () => actions.changeVisibility(e.target.value as VisibilityLevel),
                  `Changed visibility to ${e.target.value === 'Private' ? 'Private (Only You)' : e.target.value}.`
                )
              }
            >
              <option value="Office">Shared with PA (Office)</option>
              <option value="Private">Private (Only Me)</option>
              <option value="Restricted">Restricted Allow-List</option>
            </select>
          )}
          {detail.canManageCase && (
            <>
              <button
                type="button"
                className="btn btn-text btn-sm"
                onClick={() => setShowAudit((v) => !v)}
              >
                <History size={14} /> {showAudit ? 'Back to Letter' : `History (${detail.auditEntries.length})`}
              </button>
              <button type="button" className="btn btn-text btn-sm" onClick={handleExportBundle}>
                <Download size={14} /> Export FOIA Pack
              </button>
            </>
          )}
        </div>
      </div>

      {/* Folio Heading */}
      <header className="folio-header">
        <div className="folio-eyebrow">
          <span className="mono">{detail.reference}</span>
          <span className={`tag ${isPrivate ? 'tag-private' : 'tag-office'}`}>
            {isPrivate && <Lock size={10} />}
            {isPrivate ? 'Private — Only You' : detail.visibility === 'Restricted' ? 'Restricted' : 'Shared Office'}
          </span>
          {detail.status === 'Closed' && <span className="tag tag-sage">Dispatched &amp; Locked</span>}
          {detail.status === 'AwaitingSignOff' && <span className="tag tag-ochre">Awaiting Sign-Off</span>}
          {detail.status === 'Triage' && <span className="tag tag-ochre">Needs Sorting</span>}
        </div>
        <h1 className="folio-title">{detail.subject}</h1>
        <div className="folio-meta">
          <span>{detail.ownerOfficerName}</span>
          {detail.externalDueDate && (
            <>
              <span className="meta-sep">·</span>
              <span>Due {formatDate(detail.externalDueDate)}</span>
            </>
          )}
          <span className="meta-sep">·</span>
          <span>{detail.ingestedVia}</span>
        </div>
      </header>

      {/* Redacted Confidential Banner for Subordinates */}
      {detail.isRedactedParticipantView && isPrivate && (
        <div className="notice-burgundy">
          <Lock size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            <strong>Confidential request.</strong> The parent email is hidden to protect privacy. Please answer the specific question assigned to you below.
          </span>
        </div>
      )}

      {/* Optional Audit History View */}
      {showAudit && detail.canManageCase ? (
        <div className="work-sheet">
          <div className="work-sheet-header">
            <h2 className="work-sheet-title">Immutable Audit History</h2>
            <span className="shelf-caption">Every view, edit, approval, and dispatch is recorded</span>
          </div>
          <div className="audit-list">
            {detail.auditEntries.map((a) => (
              <div className="audit-row" key={a.id}>
                <div className="audit-time">
                  {new Date(a.occurredAtUtc).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
                <div>
                  <strong>{a.action}</strong>{' '}
                  <span style={{ color: '#524e48' }}>by {a.actorName}</span>
                  <div style={{ fontSize: 13, color: '#524e48', marginTop: 2 }}>{a.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Progress Step Rail (for open/closed For Action items) */}
          {detail.status !== 'Triage' && detail.type === 'ForAction' && detail.canManageCase && (
            <nav className="step-rail" aria-label="Correspondence steps">
              <button
                type="button"
                className={`step-pill ${step === 'inputs' ? 'active' : allSubsBack ? 'done' : ''}`}
                onClick={() => setStep('inputs')}
              >
                <span className="step-num">
                  {allSubsBack && step !== 'inputs' ? <Check size={12} /> : '1'}
                </span>
                Staff Inputs ({returnedSubs.length}/{detail.subActions.length})
              </button>
              <span className="step-connector" aria-hidden="true" />
              <button
                type="button"
                className={`step-pill ${step === 'reply' ? 'active' : detail.sentRecord ? 'done' : ''}`}
                onClick={() => setStep('reply')}
              >
                <span className="step-num">
                  {detail.sentRecord && step !== 'reply' ? <Check size={12} /> : '2'}
                </span>
                {detail.sentRecord ? 'Sent Record' : 'Write & Send Reply'}
              </button>
            </nav>
          )}

          {/* Balanced 2-Column Stationery Split */}
          <div className="folio-grid">
            {/* LEFT: The Incoming Correspondence Sheet */}
            <article className="letter-sheet">
              <div className="letter-label">
                {detail.isRedactedParticipantView && isPrivate
                  ? 'Context Hidden for Privacy'
                  : 'Original Correspondence'}
              </div>
              <div className="letter-meta">
                <div className="letter-meta-row">
                  <span className="letter-meta-key">From</span>
                  <span>
                    <strong>{detail.originalSenderName}</strong>
                    {detail.originalSenderEmail && (
                      <div className="mono" style={{ color: '#7a746a', fontSize: 11.5 }}>
                        {detail.originalSenderEmail}
                      </div>
                    )}
                  </span>
                </div>
                {detail.originalTo && (
                  <div className="letter-meta-row">
                    <span className="letter-meta-key">To</span>
                    <span className="mono" style={{ fontSize: 12 }}>{detail.originalTo}</span>
                  </div>
                )}
                <div className="letter-meta-row">
                  <span className="letter-meta-key">Received</span>
                  <span>{formatDate(detail.receivedAtUtc)}</span>
                </div>
              </div>
              <div className="letter-body">{detail.body}</div>
            </article>

            {/* RIGHT: One Clear Action Pane */}
            <section className="work-sheet">
              {/* CASE A: Needs Sorting (Triage) */}
              {detail.status === 'Triage' && detail.canManageCase ? (
                <>
                  <div className="work-sheet-header">
                    <h2 className="work-sheet-title">How should this be handled?</h2>
                  </div>
                  <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#524e48' }}>
                    Nothing has been shared or assigned yet. Choose a workflow to begin tracking.
                  </p>

                  <div className="choice-grid">
                    <button
                      type="button"
                      className={`choice-card ${triageType === 'ForAction' ? 'selected' : ''}`}
                      onClick={() => setTriageType('ForAction')}
                    >
                      <Users size={18} color="#1b4332" />
                      <div className="choice-card-title">Action &amp; Reply</div>
                      <div className="choice-card-desc">
                        Ask colleagues for input, draft the response, approve, and send from here.
                      </div>
                    </button>

                    <button
                      type="button"
                      className={`choice-card ${triageType === 'ForInformation' ? 'selected' : ''}`}
                      onClick={() => setTriageType('ForInformation')}
                    >
                      <BookOpen size={18} color="#1b4332" />
                      <div className="choice-card-title">Share for Awareness</div>
                      <div className="choice-card-desc">
                        Send to named officers and confirm everyone has read and understood it.
                      </div>
                    </button>
                  </div>

                  {detail.canChangeVisibility && (
                    <div className="form-group">
                      <span className="form-label">Who can see this case?</span>
                      <div className="segmented">
                        <button
                          type="button"
                          className={triageVis === 'Office' ? 'active' : ''}
                          onClick={() => setTriageVis('Office')}
                        >
                          Shared with PA (Office)
                        </button>
                        <button
                          type="button"
                          className={triageVis === 'Private' ? 'active burgundy' : ''}
                          onClick={() => setTriageVis('Private')}
                        >
                          <Lock size={12} /> Private (Only Me)
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="form-group">
                    <label className="form-label" htmlFor="triage-due">Target Response / Read-By Date</label>
                    <input
                      id="triage-due"
                      type="date"
                      className="form-input"
                      value={triageDue}
                      onChange={(e) => setTriageDue(e.target.value)}
                    />
                  </div>

                  <button
                    type="button"
                    id="triage-open-btn"
                    className="btn btn-primary"
                    style={{ width: '100%', marginTop: 4 }}
                    disabled={busy}
                    onClick={() =>
                      run(
                        () =>
                          actions.triageCase({
                            type: triageType,
                            visibility: triageVis,
                            externalDueDate: triageDue || null,
                          }),
                        'Correspondence opened and ready to track.'
                      )
                    }
                  >
                    Start Tracking <ArrowRight size={15} />
                  </button>
                </>
              ) : detail.type === 'ForInformation' ? (
                /* CASE B: Share for Awareness (Read Confirmations) */
                <>
                  <div className="work-sheet-header">
                    <h2 className="work-sheet-title">Read Confirmations</h2>
                    {detail.canManageCase && (
                      <span className={`tag ${digestedCount === totalRecipients && totalRecipients > 0 ? 'tag-sage' : 'tag-ochre'}`}>
                        {digestedCount} of {totalRecipients} confirmed
                      </span>
                    )}
                  </div>

                  {detail.canManageCase && totalRecipients > 0 && (
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${digestPct}%` }} />
                    </div>
                  )}

                  {myRecipientRow && !myRecipientRow.digestedAtUtc && (
                    <div style={{ background: '#e9f1ec', border: '1px solid #bdd2c5', borderRadius: 8, padding: 16, marginBottom: 18 }}>
                      <div style={{ fontWeight: 600, marginBottom: 8, color: '#1b4332' }}>
                        Please confirm you have read this briefing
                      </div>
                      <input
                        id="digest-note"
                        className="form-input"
                        style={{ marginBottom: 10 }}
                        placeholder="Optional comment (e.g. Noted, actioned with team)"
                        value={digestNote}
                        onChange={(e) => setDigestNote(e.target.value)}
                      />
                      <button
                        type="button"
                        id="confirm-digest-btn"
                        className="btn btn-primary"
                        disabled={busy}
                        onClick={() =>
                          run(() => actions.confirmDigest(digestNote), 'Confirmed as read and logged.')
                        }
                      >
                        <CheckCircle2 size={15} /> I Have Read &amp; Understood This
                      </button>
                    </div>
                  )}

                  <div className="entry-list">
                    {detail.infoRecipients.map((r) => (
                      <div className="entry-item" key={r.id}>
                        <div className="entry-head">
                          <div>
                            <span className="entry-person">{r.recipientName}</span>
                            <span className="entry-role">{r.recipientTitle}</span>
                          </div>
                          {r.digestedAtUtc ? (
                            <span className="tag tag-sage">
                              <CheckCircle2 size={11} /> Read {formatDate(r.digestedAtUtc)}
                            </span>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span className="tag tag-ochre">Waiting</span>
                              {detail.canManageCase && (
                                <button
                                  type="button"
                                  className="btn btn-text btn-sm"
                                  disabled={busy}
                                  onClick={() =>
                                    run(
                                      () => actions.remindRecipient(r.id),
                                      `Gentle reminder sent to ${r.recipientName}.`
                                    )
                                  }
                                >
                                  <Bell size={13} /> Remind
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        {r.note && <div className="entry-response">{r.note}</div>}
                      </div>
                    ))}
                  </div>

                  {detail.canManageCase && (
                    <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #e3ddd0' }}>
                      {!showAddReader ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setShowAddReader(true)}
                        >
                          <Plus size={14} /> Add another colleague
                        </button>
                      ) : (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                          <div style={{ flex: 1, minWidth: 200 }}>
                            <label className="form-label" htmlFor="add-recipient-select" style={{ display: 'block', marginBottom: 4 }}>
                              Colleague
                            </label>
                            <select
                              id="add-recipient-select"
                              className="form-select"
                              value={newRecipientId}
                              onChange={(e) => setNewRecipientId(e.target.value)}
                            >
                              {users.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.fullName} — {u.jobTitle}
                                </option>
                              ))}
                            </select>
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={busy}
                            onClick={() =>
                              run(async () => {
                                const res = await actions.addRecipient(newRecipientId, detail.externalDueDate);
                                setShowAddReader(false);
                                return res;
                              }, 'Colleague added and notified.')
                            }
                          >
                            Send
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : step === 'inputs' || detail.isRedactedParticipantView ? (
                /* CASE C1: Step 1 — Staff Inputs & Collation */
                <>
                  <div className="work-sheet-header">
                    <h2 className="work-sheet-title">
                      {detail.isRedactedParticipantView ? 'Your Assigned Question' : 'Staff Inputs'}
                    </h2>
                    {detail.canManageCase && returnedSubs.length > 0 && detail.status !== 'Closed' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setStep('reply')}
                      >
                        Write Reply <ArrowRight size={14} />
                      </button>
                    )}
                  </div>

                  {detail.subActions.length === 0 ? (
                    <p style={{ color: '#7a746a', fontSize: 13.5, margin: '0 0 16px' }}>
                      No colleagues have been asked for input yet. Assign a question below, or jump straight to writing a reply.
                    </p>
                  ) : (
                    <div className="entry-list">
                      {detail.subActions.map((sub) => {
                        const isMine = sub.assigneeUserId === currentUser.id;
                        return (
                          <div className="entry-item" key={sub.id}>
                            <div className="entry-head">
                              <div>
                                <span className="entry-person">{sub.assigneeName}</span>
                                <span className="entry-role">{sub.assigneeTitle}</span>
                              </div>
                              <span
                                className={`tag ${
                                  sub.status === 'Accepted'
                                    ? 'tag-sage'
                                    : sub.status === 'Submitted'
                                    ? 'tag-office'
                                    : sub.status === 'ClarificationRequested'
                                    ? 'tag-private'
                                    : 'tag-ochre'
                                }`}
                              >
                                {sub.status === 'ClarificationRequested'
                                  ? 'Follow-up requested'
                                  : sub.status === 'Pending'
                                  ? 'Waiting'
                                  : sub.status}
                              </span>
                            </div>

                            <div className="entry-prompt">{sub.instruction}</div>

                            {sub.clarificationNote && (
                              <div className="notice-burgundy" style={{ marginTop: 10, marginBottom: 0 }}>
                                <span><strong>Follow-up requested:</strong> {sub.clarificationNote}</span>
                              </div>
                            )}

                            {sub.responseText && (
                              <div className="entry-response">{sub.responseText}</div>
                            )}

                            {detail.canManageCase && sub.responseText && detail.status !== 'Closed' && (
                              <>
                                <div className="entry-actions">
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() => handleInsertIntoDraft(sub.assigneeName, sub.responseText!, true)}
                                  >
                                    Use in Reply <ArrowRight size={13} />
                                  </button>
                                  {sub.status !== 'Accepted' && (
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      disabled={busy}
                                      onClick={() =>
                                        run(
                                          () => actions.reviewSubAction(sub.id, 'Accepted'),
                                          `Accepted ${sub.assigneeName}'s note.`
                                        )
                                      }
                                    >
                                      Accept
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="btn btn-text btn-sm"
                                    onClick={() =>
                                      setOpenClarifyId((cur) => (cur === sub.id ? null : sub.id))
                                    }
                                  >
                                    <MessageSquarePlus size={13} /> Ask follow-up
                                  </button>
                                </div>

                                {openClarifyId === sub.id && (
                                  <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                                    <input
                                      className="form-input"
                                      placeholder="What needs clarifying?"
                                      value={clarifyNote[sub.id] ?? ''}
                                      onChange={(e) =>
                                        setClarifyNote((prev) => ({ ...prev, [sub.id]: e.target.value }))
                                      }
                                    />
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      disabled={busy}
                                      onClick={() =>
                                        run(async () => {
                                          const res = await actions.reviewSubAction(
                                            sub.id,
                                            'ClarificationRequested',
                                            clarifyNote[sub.id] || 'Please provide additional detail.'
                                          );
                                          setOpenClarifyId(null);
                                          return res;
                                        }, 'Follow-up sent.')
                                      }
                                    >
                                      Send
                                    </button>
                                  </div>
                                )}
                              </>
                            )}

                            {isMine && sub.status !== 'Accepted' && (
                              <div style={{ marginTop: 12 }}>
                                <label className="form-label" htmlFor={`resp-${sub.id}`} style={{ display: 'block', marginBottom: 5 }}>
                                  Your Response
                                </label>
                                <textarea
                                  id={`resp-${sub.id}`}
                                  className="form-textarea"
                                  rows={4}
                                  placeholder="Type your response here…"
                                  value={subResponses[sub.id] ?? sub.responseText ?? ''}
                                  onChange={(e) =>
                                    setSubResponses((prev) => ({ ...prev, [sub.id]: e.target.value }))
                                  }
                                />
                                <button
                                  type="button"
                                  id={`submit-sub-${sub.id}`}
                                  className="btn btn-primary"
                                  style={{ marginTop: 10 }}
                                  disabled={busy || !(subResponses[sub.id] ?? sub.responseText ?? '').trim()}
                                  onClick={() =>
                                    run(
                                      () =>
                                        actions.respondSubAction(
                                          sub.id,
                                          (subResponses[sub.id] ?? sub.responseText ?? '').trim()
                                        ),
                                      'Response sent back to the office.'
                                    )
                                  }
                                >
                                  Submit Response
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {detail.canManageCase && detail.status !== 'Closed' && (
                    <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #e3ddd0' }}>
                      {!showAddColleague ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setShowAddColleague(true)}
                        >
                          <Plus size={14} /> Ask a colleague for input
                        </button>
                      ) : (
                        <div>
                          <div className="form-label" style={{ marginBottom: 10 }}>
                            Ask a colleague for input
                          </div>
                          <div className="form-row-2">
                            <div className="form-group">
                              <label className="form-label" htmlFor="new-sub-user">Colleague</label>
                              <select
                                id="new-sub-user"
                                className="form-select"
                                value={subAssigneeId}
                                onChange={(e) => setSubAssigneeId(e.target.value)}
                              >
                                {users.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {u.fullName} ({u.jobTitle})
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="form-group">
                              <label className="form-label" htmlFor="new-sub-due">Needed By</label>
                              <input
                                id="new-sub-due"
                                type="date"
                                className="form-input"
                                value={subDue}
                                onChange={(e) => setSubDue(e.target.value)}
                              />
                            </div>
                          </div>
                          <div className="form-group">
                            <label className="form-label" htmlFor="new-sub-inst">Question or Instruction</label>
                            <textarea
                              id="new-sub-inst"
                              className="form-textarea"
                              rows={2}
                              placeholder={
                                isPrivate
                                  ? 'Standalone question only — the parent Private email stays hidden.'
                                  : 'What figures or update do you need?'
                              }
                              value={subInstruction}
                              onChange={(e) => setSubInstruction(e.target.value)}
                            />
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busy || !subInstruction.trim()}
                              onClick={() =>
                                run(async () => {
                                  const res = await actions.createSubAction({
                                    assigneeUserId: subAssigneeId,
                                    instruction: subInstruction,
                                    internalDueDate: subDue || null,
                                  });
                                  setSubInstruction('');
                                  setShowAddColleague(false);
                                  return res;
                                }, 'Request sent to colleague.')
                              }
                            >
                              Send Request
                            </button>
                            {detail.subActions.length > 0 && (
                              <button
                                type="button"
                                className="btn btn-text btn-sm"
                                onClick={() => setShowAddColleague(false)}
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                /* CASE C2: Step 2 — Write, Approve & Send Reply (Immutable Record) */
                <>
                  <div className="work-sheet-header">
                    <h2 className="work-sheet-title">
                      {detail.sentRecord ? 'Dispatched Reply' : 'Write & Send Reply'}
                    </h2>
                    {detail.sentRecord ? (
                      <span className="tag tag-sage">
                        <Lock size={11} /> Locked Record
                      </span>
                    ) : detail.replyDraft?.status === 'PendingSignOff' ? (
                      <span className="tag tag-ochre">Waiting for sign-off</span>
                    ) : null}
                  </div>

                  {detail.sentRecord ? (
                    <>
                      <div className="dispatch-stamp">
                        <ShieldCheck size={22} style={{ flexShrink: 0, marginTop: 2 }} />
                        <div>
                          <strong>Dispatched &amp; permanently locked</strong>
                          <div style={{ fontSize: 13, marginTop: 3 }}>
                            Sent on {formatDate(detail.sentRecord.sentAtUtc)} by{' '}
                            <b>{detail.sentRecord.sentByName}</b>
                            {detail.sentRecord.approvedByName &&
                              ` · approved by ${detail.sentRecord.approvedByName}`}
                            .
                          </div>
                        </div>
                      </div>

                      <div className="letter-meta">
                        <div className="letter-meta-row">
                          <span className="letter-meta-key">From</span>
                          <span className="mono">{detail.sentRecord.fromEmail}</span>
                        </div>
                        <div className="letter-meta-row">
                          <span className="letter-meta-key">To</span>
                          <span className="mono">{detail.sentRecord.toEmail}</span>
                        </div>
                        <div className="letter-meta-row">
                          <span className="letter-meta-key">Subject</span>
                          <span><strong>{detail.sentRecord.subject}</strong></span>
                        </div>
                      </div>

                      <div className="letter-body">{detail.sentRecord.body}</div>
                    </>
                  ) : (
                    <>
                      <div className="form-group">
                        <label className="form-label" htmlFor="draft-from">From</label>
                        <select
                          id="draft-from"
                          className="form-select"
                          value={draftFrom}
                          onChange={(e) => setDraftFrom(e.target.value)}
                        >
                          {detail.allowedFromAddresses.map((addr) => (
                            <option key={addr} value={addr}>{addr}</option>
                          ))}
                        </select>
                        {currentUser.role === 'PA' && (
                          <span className="form-hint">
                            PAs send only from the delegated office mailbox — never from the Officer&apos;s personal address.
                          </span>
                        )}
                      </div>

                      <div className="form-group">
                        <label className="form-label" htmlFor="draft-to">To</label>
                        <input
                          id="draft-to"
                          className="form-input"
                          value={draftTo}
                          onChange={(e) => setDraftTo(e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label" htmlFor="draft-cc">CC (optional)</label>
                        <input
                          id="draft-cc"
                          className="form-input"
                          value={draftCc}
                          onChange={(e) => setDraftCc(e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label" htmlFor="draft-subject">Subject</label>
                        <input
                          id="draft-subject"
                          className="form-input"
                          value={draftSubject}
                          onChange={(e) => setDraftSubject(e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label" htmlFor="draft-body">Reply</label>
                        {returnedSubs.length > 0 && (
                          <div className="insert-chips">
                            <span className="form-hint" style={{ marginRight: 2 }}>Insert:</span>
                            {returnedSubs.map((s) => (
                              <button
                                type="button"
                                key={s.id}
                                className="insert-chip"
                                onClick={() =>
                                  handleInsertIntoDraft(s.assigneeName, s.responseText ?? '', false)
                                }
                              >
                                <Plus size={11} /> {s.assigneeName.split(' ')[0]}&apos;s input
                              </button>
                            ))}
                          </div>
                        )}
                        <textarea
                          id="draft-body"
                          className="form-textarea"
                          rows={10}
                          value={draftBody}
                          onChange={(e) => setDraftBody(e.target.value)}
                        />
                        <span className="form-hint">
                          Sending from ExecDesk guarantees the stored record matches the exact delivered email.
                        </span>
                      </div>

                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
                        <button
                          type="button"
                          id="send-reply-btn"
                          className="btn btn-primary"
                          disabled={busy || !draftFrom || !draftTo.trim()}
                          onClick={() =>
                            run(
                              () =>
                                actions.sendReply({
                                  fromEmail: draftFrom,
                                  toEmail: draftTo,
                                  ccEmail: draftCc || null,
                                  subject: draftSubject,
                                  body: draftBody,
                                }),
                              `Dispatched from ${draftFrom} and locked permanently.`
                            )
                          }
                        >
                          <Send size={14} /> {detail.canApproveReply ? 'Approve & Send' : 'Send from Office'}
                        </button>

                        {!detail.canApproveReply && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={busy || !draftFrom}
                            onClick={() =>
                              run(
                                () =>
                                  actions.saveDraft({
                                    fromEmail: draftFrom,
                                    toEmail: draftTo,
                                    ccEmail: draftCc || null,
                                    subject: draftSubject,
                                    body: draftBody,
                                    submitForSignOff: true,
                                    approve: false,
                                  }),
                                'Sent to Officer for sign-off.'
                              )
                            }
                          >
                            Request Sign-Off
                          </button>
                        )}

                        <button
                          type="button"
                          className="btn btn-text"
                          disabled={busy || !draftFrom}
                          onClick={() =>
                            run(
                              () =>
                                actions.saveDraft({
                                  fromEmail: draftFrom,
                                  toEmail: draftTo,
                                  ccEmail: draftCc || null,
                                  subject: draftSubject,
                                  body: draftBody,
                                  submitForSignOff: false,
                                  approve: false,
                                }),
                              'Draft saved.'
                            )
                          }
                        >
                          Save Draft
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
