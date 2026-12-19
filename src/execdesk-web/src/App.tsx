import { useCallback, useEffect, useState } from 'react';
import {
  CheckSquare,
  FileText,
  Forward,
  Inbox,
  Lock,
  Mail,
  RotateCcw,
  Search,
  Shield,
  UploadCloud,
  Users,
} from 'lucide-react';
import { api, isDemoMode } from './services/api';
import type {
  CorrespondenceDetail,
  CorrespondenceSummary,
  Delegation,
  SimulatedMailMessage,
  UserProfile,
} from './services/types';
import { CaseDetailView } from './components/CaseDetailView';
import { IngestModal } from './components/IngestModal';
import { MailLogView } from './components/MailLogView';
import { DelegationView } from './components/DelegationView';

type NavView = 'triage' | 'correspondence' | 'tasks' | 'mail' | 'delegations';
type CaseFilter = 'all' | 'action' | 'info' | 'signoff' | 'private' | 'closed';

export function App() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>('jane-sterling');
  const [delegations, setDelegations] = useState<Delegation[]>([]);
  const [cases, setCases] = useState<CorrespondenceSummary[]>([]);
  const [mailLog, setMailLog] = useState<SimulatedMailMessage[]>([]);

  const [nav, setNav] = useState<NavView>('correspondence');
  const [filter, setFilter] = useState<CaseFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedDetail, setSelectedDetail] = useState<CorrespondenceDetail | null>(null);
  const [ingestModal, setIngestModal] = useState<'forward' | 'eml' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const loadAll = useCallback(async (userId: string) => {
    setLoading(true);
    try {
      const [uList, dList, cList, mList] = await Promise.all([
        api.getUsers(),
        api.getDelegations(),
        api.getCorrespondence(userId),
        api.getMailLog(userId),
      ]);
      setUsers(uList);
      setDelegations(dList);
      setCases(cList);
      setMailLog(mList);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load ExecDesk data.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll(currentUserId);
  }, [currentUserId, loadAll]);

  const currentUser = users.find((u) => u.id === currentUserId) ?? users[0];

  const handlePersonaChange = (newId: string) => {
    setCurrentUserId(newId);
    setSelectedDetail(null);
    const nextUser = users.find((u) => u.id === newId);
    if (nextUser) {
      showToast(`Switched view to ${nextUser.fullName} (${nextUser.jobTitle}).`);
    }
  };

  const handleOpenCase = async (id: string) => {
    try {
      const detail = await api.getCorrespondenceDetail(currentUserId, id);
      setSelectedDetail(detail);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Access denied.');
    }
  };

  const handleRefreshCase = async (updated: CorrespondenceDetail) => {
    setSelectedDetail(updated);
    const [cList, mList] = await Promise.all([
      api.getCorrespondence(currentUserId),
      api.getMailLog(currentUserId),
    ]);
    setCases(cList);
    setMailLog(mList);
  };

  const handleResetDemo = async () => {
    await api.resetDemo();
    setSelectedDetail(null);
    setFilter('all');
    setSearch('');
    await loadAll(currentUserId);
    showToast('Northshire Council demo data reset to initial state.');
  };

  const triageCases = cases.filter((c) => !c.isRedactedParticipantView && c.status === 'Triage');
  const myTaskCases = cases.filter((c) => c.myPendingTaskCount > 0 || c.isRedactedParticipantView);

  const visibleList = (() => {
    let base = cases;
    if (nav === 'triage') base = triageCases;
    if (nav === 'tasks') base = myTaskCases;
    if (nav === 'correspondence') {
      base = cases.filter((c) => c.status !== 'Triage');
      if (filter === 'action') base = base.filter((c) => c.type === 'ForAction');
      if (filter === 'info') base = base.filter((c) => c.type === 'ForInformation');
      if (filter === 'signoff') base = base.filter((c) => c.status === 'AwaitingSignOff');
      if (filter === 'private') base = base.filter((c) => c.visibility === 'Private');
      if (filter === 'closed') base = base.filter((c) => c.status === 'Closed');
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      base = base.filter(
        (c) =>
          c.reference.toLowerCase().includes(q) ||
          c.subject.toLowerCase().includes(q) ||
          c.originalSenderName.toLowerCase().includes(q) ||
          c.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return base;
  })();

  const privateCount = cases.filter((c) => c.visibility === 'Private' && !c.isRedactedParticipantView).length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Shield size={19} />
          </div>
          <div className="brand-text">
            <span className="brand-title">ExecDesk</span>
            <span className="brand-subtitle">Executive Correspondence Hub · Northshire Council</span>
          </div>
        </div>

        <div className="topbar-controls">
          <span className="mode-badge" id="mode-indicator">
            {isDemoMode ? 'Browser Demo Mode' : 'Live .NET 10 API'}
          </span>

          <div className="persona-switcher">
            <span className="persona-label">Acting as</span>
            <select
              id="persona-switcher-select"
              aria-label="Switch demo persona"
              className="persona-select"
              value={currentUserId}
              onChange={(e) => handlePersonaChange(e.target.value)}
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
            id="reset-demo-btn"
            className="topbar-reset-btn"
            onClick={handleResetDemo}
            title="Reset demo data"
          >
            <RotateCcw size={13} /> Reset
          </button>
        </div>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <div className="sidebar-cta-group">
            <button
              type="button"
              id="btn-simulate-forward"
              className="btn btn-primary"
              onClick={() => setIngestModal('forward')}
            >
              <Forward size={15} /> Simulate Forward
            </button>
            <button
              type="button"
              id="btn-upload-eml"
              className="btn btn-secondary"
              onClick={() => setIngestModal('eml')}
            >
              <UploadCloud size={15} /> Upload .eml File
            </button>
          </div>

          <nav aria-label="Primary navigation">
            <div className="nav-section-title">Workspace</div>
            <div className="nav-list">
              <button
                type="button"
                id="nav-triage"
                className={`nav-item ${nav === 'triage' && !selectedDetail ? 'active' : ''}`}
                onClick={() => {
                  setNav('triage');
                  setSelectedDetail(null);
                }}
              >
                <span className="nav-item-left"><Inbox size={16} /> Triage Queue</span>
                <span className={`nav-count ${triageCases.length > 0 ? 'alert' : ''}`}>
                  {triageCases.length}
                </span>
              </button>

              <button
                type="button"
                id="nav-correspondence"
                className={`nav-item ${nav === 'correspondence' && !selectedDetail ? 'active' : ''}`}
                onClick={() => {
                  setNav('correspondence');
                  setSelectedDetail(null);
                }}
              >
                <span className="nav-item-left"><FileText size={16} /> Correspondence</span>
                <span className="nav-count">
                  {cases.filter((c) => c.status !== 'Triage').length}
                </span>
              </button>

              <button
                type="button"
                id="nav-tasks"
                className={`nav-item ${nav === 'tasks' && !selectedDetail ? 'active' : ''}`}
                onClick={() => {
                  setNav('tasks');
                  setSelectedDetail(null);
                }}
              >
                <span className="nav-item-left"><CheckSquare size={16} /> My Tasks &amp; Digests</span>
                <span className={`nav-count ${myTaskCases.some((c) => c.myPendingTaskCount > 0) ? 'alert' : ''}`}>
                  {myTaskCases.reduce((sum, c) => sum + c.myPendingTaskCount, 0)}
                </span>
              </button>

              <button
                type="button"
                id="nav-mail"
                className={`nav-item ${nav === 'mail' && !selectedDetail ? 'active' : ''}`}
                onClick={() => {
                  setNav('mail');
                  setSelectedDetail(null);
                }}
              >
                <span className="nav-item-left"><Mail size={16} /> Sent &amp; Notifications</span>
                <span className="nav-count">{mailLog.length}</span>
              </button>

              <button
                type="button"
                id="nav-delegations"
                className={`nav-item ${nav === 'delegations' && !selectedDetail ? 'active' : ''}`}
                onClick={() => {
                  setNav('delegations');
                  setSelectedDetail(null);
                }}
              >
                <span className="nav-item-left"><Users size={16} /> Delegation &amp; Privacy</span>
              </button>
            </div>
          </nav>

          {currentUser && (
            <div className="sidebar-profile-card">
              <div className="sidebar-profile-name">{currentUser.fullName}</div>
              <div className="sidebar-profile-role">{currentUser.jobTitle}</div>
              <div className="sidebar-profile-mail">{currentUser.personalEmail}</div>
              {currentUser.sharedMailboxEmail && (
                <div className="sidebar-profile-mail">Shared: {currentUser.sharedMailboxEmail}</div>
              )}
              <div className="sidebar-privacy-note">
                <Lock size={13} style={{ flexShrink: 0, marginTop: 1, color: '#1A565E' }} />
                <span>
                  {currentUser.role === 'PA'
                    ? 'Private executive items are completely hidden from this PA account.'
                    : `You currently see ${privateCount} Private item(s) locked solely to you.`}
                </span>
              </div>
            </div>
          )}
        </aside>

        <main className="main-content">
          {selectedDetail && currentUser ? (
            <CaseDetailView
              detail={selectedDetail}
              currentUser={currentUser}
              users={users}
              onBack={() => setSelectedDetail(null)}
              onRefresh={handleRefreshCase}
              onToast={showToast}
              actions={{
                triageCase: (p) => api.triageCase(currentUserId, selectedDetail.id, p),
                changeVisibility: (v) => api.changeVisibility(currentUserId, selectedDetail.id, { visibility: v }),
                addRecipient: (rid, due) =>
                  api.addRecipient(currentUserId, selectedDetail.id, { recipientUserId: rid, dueDate: due }),
                confirmDigest: (note) => api.confirmDigest(currentUserId, selectedDetail.id, note),
                remindRecipient: (rid) => api.remindRecipient(currentUserId, selectedDetail.id, rid),
                createSubAction: (p) => api.createSubAction(currentUserId, selectedDetail.id, p),
                respondSubAction: (subId, text) =>
                  api.respondSubAction(currentUserId, selectedDetail.id, subId, text),
                reviewSubAction: (subId, decision, note) =>
                  api.reviewSubAction(currentUserId, selectedDetail.id, subId, decision, note),
                saveDraft: (p) => api.saveDraft(currentUserId, selectedDetail.id, p),
                sendReply: (p) => api.sendReply(currentUserId, selectedDetail.id, p),
              }}
            />
          ) : nav === 'mail' && currentUser ? (
            <MailLogView messages={mailLog} currentUser={currentUser} />
          ) : nav === 'delegations' && currentUser ? (
            <DelegationView
              currentUser={currentUser}
              users={users}
              delegations={delegations}
              onCreateDelegation={async (p) => {
                await api.createDelegation(currentUserId, p);
                await loadAll(currentUserId);
                showToast('Delegation granted.');
              }}
              onDeleteDelegation={async (id) => {
                await api.deleteDelegation(currentUserId, id);
                await loadAll(currentUserId);
                showToast('Delegation revoked.');
              }}
            />
          ) : (
            <div>
              <div className="page-header">
                <div>
                  <h1 className="page-title">
                    {nav === 'triage'
                      ? 'Triage Queue'
                      : nav === 'tasks'
                      ? 'My Tasks & Digests'
                      : 'Executive Correspondence'}
                  </h1>
                  <p className="page-subtitle">
                    {nav === 'triage'
                      ? 'Emails forwarded or uploaded by staff land here first. Nothing is assigned or sent automatically.'
                      : nav === 'tasks'
                      ? 'Digest confirmations and sub-actions assigned to you. Parent Private correspondence stays redacted.'
                      : 'Single source of truth for briefings, commissioned sub-actions, approvals, and final sent replies.'}
                  </p>
                </div>
              </div>

              {currentUser && (
                <div className="context-banner">
                  <div className="context-banner-left">
                    <Shield size={16} color="#1A565E" />
                    <span>
                      <strong>Tip for live demo:</strong> Switch <em>Acting as</em> above between{' '}
                      <strong>Jane Sterling (CEO)</strong> and <strong>Claire Bennett (PA)</strong> to watch{' '}
                      <span className="mono">ED-2026-0042</span> &amp; <span className="mono">ED-2026-0048</span> (Private) vanish completely.
                    </span>
                  </div>
                </div>
              )}

              <div className="toolbar">
                <div className="search-box">
                  <Search size={15} className="search-icon" />
                  <input
                    id="search-correspondence"
                    className="search-input"
                    placeholder="Search reference, subject, sender, or tags…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                {nav === 'correspondence' && (
                  <div className="filter-chips" role="tablist" aria-label="Correspondence filters">
                    {(
                      [
                        ['all', 'All'],
                        ['action', 'For Action'],
                        ['info', 'For Information'],
                        ['signoff', 'Awaiting Sign-Off'],
                        ['private', 'Private'],
                        ['closed', 'Closed / Sent'],
                      ] as Array<[CaseFilter, string]>
                    ).map(([key, label]) => (
                      <button
                        type="button"
                        key={key}
                        className={`chip ${filter === key ? 'active' : ''}`}
                        onClick={() => setFilter(key)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {loading ? (
                <div className="empty-state">
                  <p>Loading ExecDesk correspondence…</p>
                </div>
              ) : visibleList.length === 0 ? (
                <div className="empty-state">
                  <h3>No correspondence matches this view</h3>
                  <p>Try clearing filters, switching personas, or forwarding a new item into ExecDesk.</p>
                </div>
              ) : (
                <div className="case-list">
                  {visibleList.map((c) => {
                    const visClass =
                      c.visibility === 'Private'
                        ? 'badge-private'
                        : c.visibility === 'Restricted'
                        ? 'badge-restricted'
                        : 'badge-office';
                    return (
                      <button
                        type="button"
                        key={c.id}
                        id={`case-card-${c.reference}`}
                        className="case-card"
                        onClick={() => handleOpenCase(c.id)}
                      >
                        <div className="case-card-main">
                          <div className="case-card-top">
                            <span className="case-ref">{c.reference}</span>
                            <span className={`badge ${visClass}`}>
                              {c.visibility === 'Private' && <Lock size={10} />}
                              {c.visibility}
                            </span>
                            <span className="badge badge-slate">
                              {c.type === 'ForInformation' ? 'For Information' : 'For Action'}
                            </span>
                            {c.isRedactedParticipantView && (
                              <span className="badge badge-amber">Task-Only View</span>
                            )}
                            {c.hasSentRecord && (
                              <span className="badge badge-green">Sent &amp; Locked</span>
                            )}
                          </div>

                          <div className="case-subject">{c.subject}</div>

                          <div className="case-meta">
                            <span>{c.originalSenderName}</span>
                            <span>Owner: <strong>{c.ownerOfficerName}</strong></span>
                            {c.type === 'ForInformation' && !c.isRedactedParticipantView && (
                              <span>{c.infoDigestedCount}/{c.infoTotalCount} digested</span>
                            )}
                            {c.type === 'ForAction' && c.subActionTotalCount > 0 && (
                              <span>{c.subActionSubmittedCount}/{c.subActionTotalCount} sub-actions returned</span>
                            )}
                          </div>
                        </div>

                        <div className="case-card-right">
                          <span
                            className={`badge ${
                              c.status === 'Closed'
                                ? 'badge-green'
                                : c.status === 'Triage' || c.status === 'AwaitingSignOff'
                                ? 'badge-amber'
                                : 'badge-slate'
                            }`}
                          >
                            {c.status === 'AwaitingSignOff'
                              ? 'Awaiting Sign-Off'
                              : c.status === 'ApprovedToSend'
                              ? 'Approved'
                              : c.status}
                          </span>
                          {c.externalDueDate && (
                            <span className="due-text">
                              Due <span className="mono">{c.externalDueDate.slice(0, 10)}</span>
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {ingestModal && currentUser && (
        <IngestModal
          initialTab={ingestModal}
          currentUser={currentUser}
          users={users}
          onClose={() => setIngestModal(null)}
          onSimulateForward={async (payload) => {
            const created = await api.simulateForward(currentUserId, payload);
            await loadAll(currentUserId);
            setNav('triage');
            setSelectedDetail(created);
            showToast(`Logged ${created.reference} into Triage as ${created.visibility}.`);
          }}
          onUploadEml={async (file, vis) => {
            const created = await api.uploadEml(currentUserId, file, vis);
            await loadAll(currentUserId);
            setNav('triage');
            setSelectedDetail(created);
            showToast(`Parsed .eml into ${created.reference} (${created.visibility}).`);
          }}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
