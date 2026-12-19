import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Download,
  Lock,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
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

export const CaseDetailView: React.FC<Props> = ({
  detail,
  currentUser,
  users,
  onBack,
  onRefresh,
  onToast,
  actions,
}) => {
  const [tab, setTab] = useState<'workspace' | 'audit'>('workspace');
  const [busy, setBusy] = useState(false);

  // Triage form
  const [triageType, setTriageType] = useState<CorrespondenceType>(detail.type);
  const [triageVis, setTriageVis] = useState<VisibilityLevel>(detail.visibility);
  const [triageDue, setTriageDue] = useState(
    detail.externalDueDate?.slice(0, 10) ?? new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [triageTags, setTriageTags] = useState(detail.tags.join(', '));

  // For Information forms
  const [newRecipientId, setNewRecipientId] = useState(
    users.find((u) => u.id !== detail.ownerOfficerId && !detail.infoRecipients.some((r) => r.recipientUserId === u.id))
      ?.id ?? users[0]?.id ?? ''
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
      `Dear ${detail.originalSenderName.split(' ')[0] || 'Colleague'},\n\nThank you for your correspondence regarding ${detail.subject}.\n\n\n\nYours sincerely,\n\n${users.find((u) => u.id === detail.ownerOfficerId)?.emailSignature ?? detail.ownerOfficerName}`
  );

  useEffect(() => {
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
  }, [detail.id, detail.replyDraft?.updatedAtUtc, detail.allowedFromAddresses.join(',')]);

  const run = async (fn: () => Promise<CorrespondenceDetail>, msg: string) => {
    setBusy(true);
    try {
      const updated = await fn();
      onRefresh(updated);
      onToast(msg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action failed.');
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
    onToast(`Exported FOIA / Audit bundle for ${detail.reference}`);
  };

  const handleInsertIntoDraft = (assigneeName: string, text: string) => {
    const snippet = `\n\n--- Collated input (${assigneeName}) ---\n${text.trim()}\n`;
    setDraftBody((prev) =>
      prev.includes('[Draft ready —')
        ? prev.replace(/\[Draft ready[^\]]*\]/, `${assigneeName} reports:\n${text.trim()}`)
        : `${prev.trim()}${snippet}`
    );
    onToast(`Inserted ${assigneeName}'s contribution into draft reply.`);
  };

  const visBadgeClass =
    detail.visibility === 'Private'
      ? 'badge-private'
      : detail.visibility === 'Restricted'
      ? 'badge-restricted'
      : 'badge-office';

  const digestedCount = detail.infoRecipients.filter((r) => !!r.digestedAtUtc).length;
  const totalRecipients = detail.infoRecipients.length;
  const digestPct = totalRecipients > 0 ? Math.round((digestedCount / totalRecipients) * 100) : 0;

  const myRecipientRow = detail.infoRecipients.find((r) => r.recipientUserId === currentUser.id);

  return (
    <div>
      <button type="button" className="detail-back" onClick={onBack}>
        <ArrowLeft size={15} /> Back to Correspondence
      </button>

      <div className="detail-header">
        <div className="detail-header-top">
          <div style={{ flex: 1, minWidth: 260 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="case-ref">{detail.reference}</span>
              <span className={`badge ${visBadgeClass}`}>
                {detail.visibility === 'Private' && <Lock size={11} />}
                {detail.visibility === 'Private'
                  ? 'Private (Officer Only)'
                  : detail.visibility === 'Restricted'
                  ? 'Restricted'
                  : 'Office / Delegated'}
              </span>
              <span className="badge badge-slate">
                {detail.type === 'ForInformation' ? 'For Information' : 'For Action'}
              </span>
              <span
                className={`badge ${
                  detail.status === 'Closed'
                    ? 'badge-green'
                    : detail.status === 'AwaitingSignOff' || detail.status === 'Triage'
                    ? 'badge-amber'
                    : 'badge-slate'
                }`}
              >
                {detail.status === 'AwaitingSignOff'
                  ? 'Awaiting Sign-Off'
                  : detail.status === 'ApprovedToSend'
                  ? 'Approved to Send'
                  : detail.status}
              </span>
            </div>

            <h1 className="detail-title">{detail.subject}</h1>

            <div className="case-meta">
              <span>Owner: <strong>{detail.ownerOfficerName}</strong></span>
              {detail.externalDueDate && (
                <span>Due: <strong className="mono">{detail.externalDueDate.slice(0, 10)}</strong></span>
              )}
              <span>Source: {detail.ingestedVia}</span>
            </div>
          </div>

          <div className="detail-actions">
            {detail.canChangeVisibility && detail.status !== 'Closed' && (
              <select
                id="detail-visibility-select"
                aria-label="Change case visibility"
                className="form-select"
                style={{ width: 'auto', padding: '6px 10px', fontSize: 12.5, fontWeight: 600 }}
                value={detail.visibility}
                disabled={busy}
                onChange={(e) =>
                  run(
                    () => actions.changeVisibility(e.target.value as VisibilityLevel),
                    `Visibility updated to ${e.target.value}.`
                  )
                }
              >
                <option value="Office">Office / Delegated</option>
                <option value="Private">Private (Officer Only)</option>
                <option value="Restricted">Restricted (Allow-list)</option>
              </select>
            )}
            {detail.canManageCase && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportBundle}>
                <Download size={14} /> Export FOIA Bundle
              </button>
            )}
          </div>
        </div>
      </div>

      {detail.isRedactedParticipantView && detail.visibility === 'Private' && (
        <div className="private-notice-banner">
          <ShieldAlert size={16} />
          <span>
            This task belongs to <strong>Private</strong> executive correspondence. The parent email and other staff inputs are hidden to preserve confidentiality.
          </span>
        </div>
      )}

      {detail.canManageCase && (
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'workspace' ? 'active' : ''}`}
            onClick={() => setTab('workspace')}
          >
            Workspace &amp; Record
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'audit' ? 'active' : ''}`}
            onClick={() => setTab('audit')}
          >
            Immutable Audit Log ({detail.auditEntries.length})
          </button>
        </div>
      )}

      {tab === 'audit' && detail.canManageCase ? (
        <div className="panel">
          <h2 className="panel-title" style={{ marginBottom: 14 }}>Audit Trail</h2>
          <div className="audit-timeline">
            {detail.auditEntries.map((a) => (
              <div className="audit-item" key={a.id}>
                <div className="audit-time">
                  {new Date(a.occurredAtUtc).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}
                </div>
                <div>
                  <strong>{a.action}</strong> — <span style={{ color: '#4A5568' }}>{a.actorName}</span>
                  <div style={{ fontSize: 13, color: '#4A5568', marginTop: 2 }}>{a.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Triage Decision Card */}
          {detail.status === 'Triage' && detail.canManageCase && (
            <div className="panel" style={{ borderColor: '#d9b578', background: '#fffcf5' }}>
              <div className="panel-header">
                <h2 className="panel-title">Triage Required — Classify &amp; Open Case</h2>
                <span className="badge badge-amber">Nothing has been sent or shared yet</span>
              </div>
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="triage-type">Workflow Type</label>
                  <select
                    id="triage-type"
                    className="form-select"
                    value={triageType}
                    onChange={(e) => setTriageType(e.target.value as CorrespondenceType)}
                  >
                    <option value="ForAction">For Action (Sub-Actions, Collation &amp; Reply)</option>
                    <option value="ForInformation">For Information (Read &amp; Digest Tracking)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="triage-vis">Visibility Level</label>
                  <select
                    id="triage-vis"
                    className="form-select"
                    value={triageVis}
                    disabled={!detail.canChangeVisibility}
                    onChange={(e) => setTriageVis(e.target.value as VisibilityLevel)}
                  >
                    <option value="Office">Office / Delegated (Officer + PA)</option>
                    <option value="Private">Private (Officer Only — hidden from PA)</option>
                    <option value="Restricted">Restricted (Named Allow-list)</option>
                  </select>
                </div>
              </div>
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="triage-due">External / Digest Due Date</label>
                  <input
                    id="triage-due"
                    type="date"
                    className="form-input"
                    value={triageDue}
                    onChange={(e) => setTriageDue(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="triage-tags">Tags (comma separated)</label>
                  <input
                    id="triage-tags"
                    className="form-input"
                    value={triageTags}
                    onChange={(e) => setTriageTags(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="button"
                id="triage-open-btn"
                className="btn btn-primary"
                disabled={busy}
                onClick={() =>
                  run(
                    () =>
                      actions.triageCase({
                        type: triageType,
                        visibility: triageVis,
                        externalDueDate: triageDue || null,
                        tags: triageTags
                          .split(',')
                          .map((t) => t.trim())
                          .filter(Boolean),
                      }),
                    `Case ${detail.reference} opened as ${triageType}.`
                  )
                }
              >
                Open Case
              </button>
            </div>
          )}

          {/* Original Incoming Email */}
          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Original Incoming Correspondence</h2>
              {detail.tags.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {detail.tags.map((t) => (
                    <span className="badge badge-slate" key={t}>{t}</span>
                  ))}
                </div>
              )}
            </div>
            <div className="email-meta-grid">
              <div>
                <div className="email-meta-label">From</div>
                <div>
                  <strong>{detail.originalSenderName}</strong>
                  {detail.originalSenderEmail && (
                    <div className="mono" style={{ fontSize: 11.5, color: '#647082' }}>
                      {detail.originalSenderEmail}
                    </div>
                  )}
                </div>
              </div>
              {detail.originalTo && (
                <div>
                  <div className="email-meta-label">To</div>
                  <div className="mono" style={{ fontSize: 12 }}>{detail.originalTo}</div>
                </div>
              )}
              <div>
                <div className="email-meta-label">Received</div>
                <div>
                  {new Date(detail.receivedAtUtc).toLocaleString('en-GB', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </div>
              </div>
            </div>
            <div className="email-body">{detail.body}</div>
          </div>

          {/* Workflow 1: For Information (Digest Tracking) */}
          {detail.type === 'ForInformation' && (
            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">Digest &amp; Acknowledgement Tracking</h2>
                {detail.canManageCase && (
                  <span className={`badge ${digestedCount === totalRecipients && totalRecipients > 0 ? 'badge-green' : 'badge-amber'}`}>
                    {digestedCount} of {totalRecipients} Digested
                  </span>
                )}
              </div>

              {detail.canManageCase && totalRecipients > 0 && (
                <div className="progress-track" aria-label={`Digest progress ${digestPct}%`}>
                  <div className="progress-fill" style={{ width: `${digestPct}%` }} />
                </div>
              )}

              {myRecipientRow && !myRecipientRow.digestedAtUtc && (
                <div className="list-row" style={{ background: '#e6f0f1', borderColor: '#b7d4d8', marginBottom: 16 }}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="digest-note">
                      Your Acknowledgement (Optional Note)
                    </label>
                    <input
                      id="digest-note"
                      className="form-input"
                      placeholder="e.g. Noted — shared with team managers for action."
                      value={digestNote}
                      onChange={(e) => setDigestNote(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    id="confirm-digest-btn"
                    className="btn btn-success"
                    disabled={busy}
                    onClick={() =>
                      run(() => actions.confirmDigest(digestNote), 'Digest confirmed and logged.')
                    }
                  >
                    <CheckCircle2 size={15} /> Confirm Read &amp; Understood
                  </button>
                </div>
              )}

              {detail.infoRecipients.map((r) => (
                <div className="list-row" key={r.id}>
                  <div className="list-row-header">
                    <div>
                      <strong>{r.recipientName}</strong>{' '}
                      <span style={{ color: '#647082', fontSize: 12.5 }}>{r.recipientTitle}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {r.digestedAtUtc ? (
                        <span className="badge badge-green">
                          <CheckCircle2 size={11} /> Digested{' '}
                          {new Date(r.digestedAtUtc).toLocaleDateString('en-GB')}
                        </span>
                      ) : (
                        <>
                          <span className="badge badge-amber">Pending</span>
                          {detail.canManageCase && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={busy}
                              onClick={() =>
                                run(
                                  () => actions.remindRecipient(r.id),
                                  `Gentle reminder sent to ${r.recipientName}.`
                                )
                              }
                            >
                              <Bell size={12} /> Send Reminder
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  {r.note && (
                    <div className="sub-response-box" style={{ marginTop: 6 }}>
                      {r.note}
                    </div>
                  )}
                  {r.lastRemindedAtUtc && !r.digestedAtUtc && (
                    <div className="form-hint" style={{ marginTop: 4 }}>
                      Last chased {new Date(r.lastRemindedAtUtc).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}
                    </div>
                  )}
                </div>
              ))}

              {detail.canManageCase && (
                <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #e4e2dc', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                  <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: 220 }}>
                    <label className="form-label" htmlFor="add-recipient-select">Add Recipient to Cascade</label>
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
                    disabled={busy || !newRecipientId}
                    onClick={() =>
                      run(
                        () => actions.addRecipient(newRecipientId, detail.externalDueDate),
                        'Recipient added & notification sent.'
                      )
                    }
                  >
                    <Plus size={14} /> Add Recipient
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Workflow 2: For Action (Collation Pack + Reply & Send) */}
          {detail.type === 'ForAction' && (
            <div className={detail.canManageCase ? 'split-grid' : ''}>
              {/* Left: Sub-actions & Collation Pack */}
              <div className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">
                    {detail.isRedactedParticipantView ? 'Your Assigned Action' : 'Sub-Actions & Collation Pack'}
                  </h2>
                  <span className="badge badge-slate">
                    {detail.subActions.filter((s) => s.status === 'Submitted' || s.status === 'Accepted').length} / {detail.subActions.length} Returned
                  </span>
                </div>

                {detail.subActions.length === 0 && (
                  <p style={{ color: '#647082', fontSize: 13 }}>
                    No sub-actions commissioned yet. Assign specific questions to named staff below.
                  </p>
                )}

                {detail.subActions.map((sub) => {
                  const isMine = sub.assigneeUserId === currentUser.id;
                  return (
                    <div className="list-row" key={sub.id}>
                      <div className="list-row-header">
                        <div>
                          <strong>{sub.assigneeName}</strong>{' '}
                          <span style={{ fontSize: 12, color: '#647082' }}>{sub.assigneeTitle}</span>
                        </div>
                        <span
                          className={`badge ${
                            sub.status === 'Accepted'
                              ? 'badge-green'
                              : sub.status === 'Submitted'
                              ? 'badge-office'
                              : sub.status === 'ClarificationRequested'
                              ? 'badge-private'
                              : 'badge-amber'
                          }`}
                        >
                          {sub.status === 'ClarificationRequested' ? 'Clarification Needed' : sub.status}
                        </span>
                      </div>

                      <div style={{ fontSize: 13, color: '#334155', marginBottom: 6 }}>
                        <strong>Request:</strong> {sub.instruction}
                      </div>

                      {sub.internalDueDate && (
                        <div className="form-hint">
                          Internal due: <span className="mono">{sub.internalDueDate.slice(0, 10)}</span>
                        </div>
                      )}

                      {sub.clarificationNote && (
                        <div className="private-notice-banner" style={{ marginTop: 8, marginBottom: 6, padding: '8px 10px' }}>
                          <span><strong>Clarification requested:</strong> {sub.clarificationNote}</span>
                        </div>
                      )}

                      {sub.responseText && (
                        <div className="sub-response-box">
                          {sub.responseText}
                        </div>
                      )}

                      {/* Reviewer actions (Officer/PA) */}
                      {detail.canManageCase && sub.responseText && detail.status !== 'Closed' && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleInsertIntoDraft(sub.assigneeName, sub.responseText!)}
                          >
                            Insert into Draft
                          </button>
                          {sub.status !== 'Accepted' && (
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              disabled={busy}
                              onClick={() =>
                                run(
                                  () => actions.reviewSubAction(sub.id, 'Accepted'),
                                  `Accepted ${sub.assigneeName}'s contribution.`
                                )
                              }
                            >
                              Accept
                            </button>
                          )}
                          <input
                            className="form-input"
                            style={{ flex: 1, minWidth: 160, padding: '4px 8px', fontSize: 12 }}
                            placeholder="Optional clarification note…"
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
                              run(
                                () =>
                                  actions.reviewSubAction(
                                    sub.id,
                                    'ClarificationRequested',
                                    clarifyNote[sub.id] || 'Please provide additional detail.'
                                  ),
                                'Clarification requested.'
                              )
                            }
                          >
                            Request Clarification
                          </button>
                        </div>
                      )}

                      {/* Assignee submission box */}
                      {isMine && sub.status !== 'Accepted' && (
                        <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #e4e2dc' }}>
                          <label className="form-label" htmlFor={`resp-${sub.id}`}>
                            Submit Your Contribution
                          </label>
                          <textarea
                            id={`resp-${sub.id}`}
                            className="form-textarea"
                            rows={3}
                            placeholder="Enter factual input or evidence for collation…"
                            value={subResponses[sub.id] ?? sub.responseText ?? ''}
                            onChange={(e) =>
                              setSubResponses((prev) => ({ ...prev, [sub.id]: e.target.value }))
                            }
                          />
                          <button
                            type="button"
                            id={`submit-sub-${sub.id}`}
                            className="btn btn-primary btn-sm"
                            style={{ marginTop: 8 }}
                            disabled={busy || !(subResponses[sub.id] ?? sub.responseText ?? '').trim()}
                            onClick={() =>
                              run(
                                () =>
                                  actions.respondSubAction(
                                    sub.id,
                                    (subResponses[sub.id] ?? sub.responseText ?? '').trim()
                                  ),
                                'Contribution submitted for collation.'
                              )
                            }
                          >
                            Submit Contribution
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {detail.canManageCase && detail.status !== 'Closed' && (
                  <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #e4e2dc' }}>
                    <h3 style={{ margin: '0 0 10px', fontSize: 13.5, fontWeight: 700, color: '#132238' }}>
                      <Plus size={14} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
                      Commission New Sub-Action
                    </h3>
                    <div className="form-row-2">
                      <div className="form-group">
                        <label className="form-label" htmlFor="new-sub-user">Assign To</label>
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
                        <label className="form-label" htmlFor="new-sub-due">Internal Due Date</label>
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
                      <label className="form-label" htmlFor="new-sub-inst">Specific Instruction</label>
                      <textarea
                        id="new-sub-inst"
                        className="form-textarea"
                        rows={2}
                        placeholder={
                          detail.visibility === 'Private'
                            ? 'Write a standalone question — the parent Private email stays hidden from the assignee.'
                            : 'Ask for the specific figures or commentary needed…'
                        }
                        value={subInstruction}
                        onChange={(e) => setSubInstruction(e.target.value)}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy || !subInstruction.trim()}
                      onClick={() =>
                        run(async () => {
                          const res = await actions.createSubAction({
                            assigneeUserId: subAssigneeId,
                            instruction: subInstruction,
                            internalDueDate: subDue || null,
                          });
                          setSubInstruction('');
                          return res;
                        }, 'Sub-action assigned & notification sent.')
                      }
                    >
                      Assign Sub-Action
                    </button>
                  </div>
                )}
              </div>

              {/* Right: Compose, Approve & Send (Immutable Single Source of Truth) */}
              {detail.canManageCase && (
                <div className="panel">
                  <div className="panel-header">
                    <h2 className="panel-title">Final Response &amp; Record</h2>
                    {detail.sentRecord ? (
                      <span className="badge badge-green">
                        <Lock size={11} /> Sent &amp; Locked
                      </span>
                    ) : detail.replyDraft ? (
                      <span className="badge badge-amber">{detail.replyDraft.status}</span>
                    ) : null}
                  </div>

                  {detail.sentRecord ? (
                    <>
                      <div className="locked-record-banner">
                        <ShieldCheck size={20} style={{ flexShrink: 0, marginTop: 2 }} />
                        <div>
                          <strong>Immutable Sent Record</strong>
                          <div style={{ fontSize: 12.5, marginTop: 2 }}>
                            Dispatched on{' '}
                            {new Date(detail.sentRecord.sentAtUtc).toLocaleString('en-GB', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}{' '}
                            via <span className="mono">{detail.sentRecord.dispatchProvider}</span>. Sent by{' '}
                            <strong>{detail.sentRecord.sentByName}</strong>
                            {detail.sentRecord.approvedByName && (
                              <> (approved by <strong>{detail.sentRecord.approvedByName}</strong>)</>
                            )}
                            .
                          </div>
                        </div>
                      </div>

                      <div className="email-meta-grid">
                        <div>
                          <div className="email-meta-label">From</div>
                          <div className="mono">{detail.sentRecord.fromEmail}</div>
                        </div>
                        <div>
                          <div className="email-meta-label">To</div>
                          <div className="mono">{detail.sentRecord.toEmail}</div>
                        </div>
                        <div>
                          <div className="email-meta-label">Subject</div>
                          <div><strong>{detail.sentRecord.subject}</strong></div>
                        </div>
                        <div>
                          <div className="email-meta-label">Message ID</div>
                          <div className="mono" style={{ fontSize: 11 }}>{detail.sentRecord.messageId}</div>
                        </div>
                      </div>
                      <div className="sub-response-box">{detail.sentRecord.body}</div>
                    </>
                  ) : (
                    <>
                      <div className="form-group">
                        <label className="form-label" htmlFor="draft-from">
                          From (Strictly Enforced)
                        </label>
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
                            PAs can only send from the delegated shared mailbox — never from the Officer&apos;s personal address.
                          </span>
                        )}
                      </div>

                      <div className="form-row-2">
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
                          <label className="form-label" htmlFor="draft-cc">CC</label>
                          <input
                            id="draft-cc"
                            className="form-input"
                            placeholder="Optional"
                            value={draftCc}
                            onChange={(e) => setDraftCc(e.target.value)}
                          />
                        </div>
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
                        <label className="form-label" htmlFor="draft-body">Response Body</label>
                        <textarea
                          id="draft-body"
                          className="form-textarea"
                          rows={9}
                          value={draftBody}
                          onChange={(e) => setDraftBody(e.target.value)}
                        />
                        <span className="form-hint">
                          Drafting, approving, and sending inside ExecDesk guarantees the stored record matches the exact delivered email.
                        </span>
                      </div>

                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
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
                                  submitForSignOff: false,
                                  approve: false,
                                }),
                              'Draft saved.'
                            )
                          }
                        >
                          Save Draft
                        </button>

                        {!detail.canApproveReply && (
                          <button
                            type="button"
                            className="btn btn-primary"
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
                                'Submitted to Officer for sign-off.'
                              )
                            }
                          >
                            Submit for Officer Sign-Off
                          </button>
                        )}

                        {detail.canApproveReply && (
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
                                    submitForSignOff: false,
                                    approve: true,
                                  }),
                                'Draft approved for PA dispatch.'
                              )
                            }
                          >
                            Approve for PA to Send
                          </button>
                        )}

                        <button
                          type="button"
                          id="send-reply-btn"
                          className="btn btn-success"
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
                              `Reply dispatched from ${draftFrom} and locked immutably!`
                            )
                          }
                        >
                          <Send size={14} /> {detail.canApproveReply ? 'Approve & Send' : 'Send from Office'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
