import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Lock,
  Mail,
  Plus,
  RotateCcw,
  Search,
  X,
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

type TopNav = 'desk' | 'archive' | 'setup';
type ActiveSubFilter = 'all' | 'action' | 'info';
type ArchiveSubTab = 'cases' | 'mail';

const SHORT_ROLE_LABELS: Record<string, string> = {
  'jane-sterling': 'Jane · CEO',
  'claire-bennett': "Claire · CEO's PA",
  'david-patel': 'David · Director',
  'marcus-reid': 'Marcus · Dir. PA',
  'sarah-jenkins': 'Sarah · Highways',
  'priya-nair': 'Priya · Finance',
};

function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function getRowCue(c: CorrespondenceSummary, isSubordinateView: boolean): {
  text: string;
  tone: 'ochre' | 'forest' | 'burgundy' | 'sage' | 'muted';
  dot: 'ochre' | 'forest' | 'burgundy' | 'sage';
  showArrow: boolean;
} {
  if (isSubordinateView) {
    if (c.myPendingTaskCount > 0) {
      return {
        text: c.type === 'ForInformation' ? 'Please confirm read' : 'Your input needed',
        tone: 'ochre',
        dot: 'ochre',
        showArrow: true,
      };
    }
    return { text: 'Completed', tone: 'sage', dot: 'sage', showArrow: false };
  }

  if (c.status === 'Triage') {
    return { text: 'Needs sorting', tone: 'ochre', dot: 'ochre', showArrow: true };
  }
  if (c.status === 'AwaitingSignOff') {
    return { text: 'Ready for sign-off', tone: 'ochre', dot: 'ochre', showArrow: true };
  }
  if (c.status === 'ApprovedToSend') {
    return { text: 'Approved to send', tone: 'forest', dot: 'forest', showArrow: true };
  }
  if (c.status === 'Closed') {
    return { text: 'Dispatched & locked', tone: 'sage', dot: 'sage', showArrow: false };
  }

  if (c.type === 'ForInformation') {
    const done = c.infoTotalCount > 0 && c.infoDigestedCount === c.infoTotalCount;
    return {
      text: `${c.infoDigestedCount} of ${c.infoTotalCount} confirmed read`,
      tone: done ? 'sage' : 'muted',
      dot: done ? 'sage' : 'forest',
      showArrow: false,
    };
  }

  if (c.subActionTotalCount > 0) {
    const allBack = c.subActionSubmittedCount === c.subActionTotalCount;
    return {
      text: allBack
        ? `${c.subActionSubmittedCount} of ${c.subActionTotalCount} inputs ready`
        : `${c.subActionSubmittedCount} of ${c.subActionTotalCount} inputs back`,
      tone: allBack ? 'forest' : 'muted',
      dot: c.visibility === 'Private' ? 'burgundy' : 'forest',
      showArrow: allBack,
    };
  }

  return {
    text: c.visibility === 'Private' ? 'Private draft' : 'Open',
    tone: c.visibility === 'Private' ? 'burgundy' : 'muted',
    dot: c.visibility === 'Private' ? 'burgundy' : 'forest',
    showArrow: false,
  };
}

export function App() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>('jane-sterling');
  const [delegations, setDelegations] = useState<Delegation[]>([]);
  const [cases, setCases] = useState<CorrespondenceSummary[]>([]);
  const [mailLog, setMailLog] = useState<SimulatedMailMessage[]>([]);

  const [nav, setNav] = useState<TopNav>('desk');
  const [activeFilter, setActiveFilter] = useState<ActiveSubFilter>('all');
  const [archiveTab, setArchiveTab] = useState<ArchiveSubTab>('cases');
  const [search, setSearch] = useState('');
  const [selectedDetail, setSelectedDetail] = useState<CorrespondenceDetail | null>(null);
  const [ingestOpen, setIngestOpen] = useState(false);
  const [showWalkthrough, setShowWalkthrough] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const loadAll = useCallback(
    async (userId: string) => {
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
    },
    [showToast]
  );

  useEffect(() => {
    loadAll(currentUserId);
  }, [currentUserId, loadAll]);

  const currentUser = users.find((u) => u.id === currentUserId) ?? users[0];
  const isSubordinateOnly = currentUser?.role === 'Officer';

  const handlePersonaChange = (newId: string) => {
    setCurrentUserId(newId);
    setSelectedDetail(null);
    setSearch('');
    setActiveFilter('all');
    const nextUser = users.find((u) => u.id === newId);
    if (nextUser?.role === 'Officer' && nav === 'setup') {
      setNav('desk');
    }
    if (nextUser) {
      showToast(`Now viewing as ${nextUser.fullName}`);
    }
  };

  const handleOpenCase = async (id: string) => {
    try {
      const detail = await api.getCorrespondenceDetail(currentUserId, id);
      setSelectedDetail(detail);
      window.scrollTo({ top: 0, behavior: 'smooth' });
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
    setNav('desk');
    setActiveFilter('all');
    setSearch('');
    await loadAll(currentUserId);
    showToast('Demo data restored to starting state.');
  };

  const matchesSearch = (c: CorrespondenceSummary) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      c.reference.toLowerCase().includes(q) ||
      c.subject.toLowerCase().includes(q) ||
      c.originalSenderName.toLowerCase().includes(q) ||
      c.tags.some((t) => t.toLowerCase().includes(q))
    );
  };

  // Partition items into calm, self-evident shelves
  const fullAccessCases = cases.filter((c) => !c.isRedactedParticipantView);
  const participantCases = cases.filter((c) => c.isRedactedParticipantView);

  const privateCases = fullAccessCases.filter(
    (c) => c.visibility === 'Private' && c.status !== 'Closed'
  );
  const officeNeedsDecision = fullAccessCases.filter(
    (c) =>
      c.visibility !== 'Private' &&
      (c.status === 'Triage' || c.status === 'AwaitingSignOff')
  );
  const officeActive = fullAccessCases
    .filter(
      (c) =>
        c.visibility !== 'Private' &&
        c.status !== 'Triage' &&
        c.status !== 'AwaitingSignOff' &&
        c.status !== 'Closed'
    )
    .filter((c) => {
      if (activeFilter === 'action') return c.type === 'ForAction';
      if (activeFilter === 'info') return c.type === 'ForInformation';
      return true;
    })
    .filter(matchesSearch);

  const closedCases = fullAccessCases
    .filter((c) => c.status === 'Closed')
    .filter(matchesSearch);

  const subWaiting = participantCases.filter((c) => c.myPendingTaskCount > 0);
  const subDone = participantCases.filter((c) => c.myPendingTaskCount === 0);

  const deskAttentionCount = isSubordinateOnly
    ? subWaiting.length
    : officeNeedsDecision.length + privateCases.filter((c) => c.status === 'Triage' || c.status === 'AwaitingSignOff').length;

  const summaryLine = (() => {
    if (!currentUser) return '';
    if (isSubordinateOnly) {
      if (subWaiting.length === 0) return 'You are all caught up — nothing waiting on you right now.';
      return `${subWaiting.length} item${subWaiting.length === 1 ? '' : 's'} awaiting your input or confirmation.`;
    }
    const parts: string[] = [];
    const triageCount = fullAccessCases.filter((c) => c.status === 'Triage').length;
    const signOffCount = fullAccessCases.filter((c) => c.status === 'AwaitingSignOff').length;
    const activeCount = fullAccessCases.filter(
      (c) => c.status === 'Open' || c.status === 'ApprovedToSend'
    ).length;

    if (triageCount > 0) parts.push(`${triageCount} incoming to sort`);
    if (signOffCount > 0) parts.push(`${signOffCount} awaiting sign-off`);
    parts.push(`${activeCount} active`);
    if (currentUser.role !== 'PA' && privateCases.length > 0) {
      parts.push(`${privateCases.length} private`);
    }
    return parts.join(' · ');
  })();

  const renderRow = (c: CorrespondenceSummary, isSubView = false) => {
    const cue = getRowCue(c, isSubView);
    const isPrivate = c.visibility === 'Private';
    return (
      <button
        type="button"
        key={c.id}
        id={`case-card-${c.reference}`}
        className="correspondence-row"
        onClick={() => handleOpenCase(c.id)}
      >
        <div className="row-left">
          <span
            className={`status-dot ${isPrivate && !isSubView ? 'burgundy' : cue.dot}`}
            aria-hidden="true"
          />
          <div className="row-content">
            <div className="row-subject">{c.subject}</div>
            <div className="row-meta">
              <span>{c.originalSenderName}</span>
              {c.externalDueDate && (
                <>
                  <span className="meta-sep">·</span>
                  <span>Due {formatShortDate(c.externalDueDate)}</span>
                </>
              )}
              <span className="meta-sep">·</span>
              <span className="mono">{c.reference}</span>
              {c.isRedactedParticipantView && isPrivate && (
                <>
                  <span className="meta-sep">·</span>
                  <span className="tag tag-private">
                    <Lock size={10} /> Confidential Request
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="row-right">
          <span className={`row-cue ${cue.tone}`}>
            {cue.text}
            {cue.showArrow && <ArrowRight size={14} />}
          </span>
        </div>
      </button>
    );
  };

  return (
    <div className="app-shell">
      {/* Slim Top Demo Bar — intentionally distinct from the product itself */}
      <div className="demo-bar" role="region" aria-label="Demo persona switcher">
        <div className="demo-bar-left">
          <span className="demo-bar-label">
            {isDemoMode ? 'Interactive Demo · View as:' : 'Live .NET 10 API · View as:'}
          </span>
          <div className="persona-strip" id="persona-switcher-bar">
            {users.map((u) => (
              <button
                type="button"
                key={u.id}
                id={`persona-btn-${u.id}`}
                className={`persona-pill ${currentUserId === u.id ? 'active' : ''}`}
                onClick={() => handlePersonaChange(u.id)}
              >
                {SHORT_ROLE_LABELS[u.id] ?? u.fullName}
              </button>
            ))}
          </div>
        </div>

        <div className="demo-bar-right">
          <button
            type="button"
            className={`demo-bar-link ${showWalkthrough ? 'active' : ''}`}
            onClick={() => setShowWalkthrough((v) => !v)}
          >
            <Compass size={13} /> Walkthrough
          </button>
          <button
            type="button"
            id="reset-demo-btn"
            className="demo-bar-link"
            onClick={handleResetDemo}
            title="Reset demo data"
          >
            <RotateCcw size={12} /> Reset
          </button>
        </div>
      </div>

      {/* Optional On-Demand Walkthrough Drawer (closed by default for a clean Day-1 view) */}
      {showWalkthrough && (
        <div className="walkthrough-bar">
          <div className="walkthrough-inner">
            <div className="walkthrough-steps">
              <div className="walkthrough-step">
                <strong>1. Officer vs. PA privacy</strong>
                Look at Jane&apos;s <em>Private Desk</em> below, then click{' '}
                <button type="button" onClick={() => handlePersonaChange('claire-bennett')}>
                  Claire · CEO&apos;s PA
                </button>{' '}
                — it vanishes completely.
              </div>
              <div className="walkthrough-step">
                <strong>2. Isolated confidential tasks</strong>
                Click{' '}
                <button type="button" onClick={() => handlePersonaChange('priya-nair')}>
                  Priya · Finance
                </button>{' '}
                to see how she answers a request from a private case without seeing the parent email.
              </div>
              <div className="walkthrough-step">
                <strong>3. Collate, approve &amp; send</strong>
                Open <em>ED-2026-0041</em> to gather inputs, draft a reply inside ExecDesk, and lock an immutable sent record.
              </div>
              <div className="walkthrough-step">
                <strong>4. Zero-plugin intake</strong>
                Click <em>+ Log Email</em> to forward a message or drop in a real <span className="mono">.eml</span> file.
              </div>
            </div>
            <button
              type="button"
              className="demo-bar-link"
              onClick={() => setShowWalkthrough(false)}
              aria-label="Close walkthrough"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Clean, Light Executive Header */}
      <header className="site-header">
        <div className="site-header-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => {
              setNav('desk');
              setSelectedDetail(null);
            }}
          >
            <span className="brand-emblem" aria-hidden="true">
              <Mail size={17} strokeWidth={1.9} />
            </span>
            <span className="brand-name-wrap">
              <span className="brand-name">ExecDesk</span>
              <span className="brand-authority">Northshire Council</span>
            </span>
          </button>

          <nav className="top-nav" aria-label="Main navigation">
            <button
              type="button"
              id="nav-desk"
              className={`top-nav-link ${nav === 'desk' && !selectedDetail ? 'active' : ''}`}
              onClick={() => {
                setNav('desk');
                setSelectedDetail(null);
              }}
            >
              My Desk
              {deskAttentionCount > 0 && (
                <span className="nav-dot-count">{deskAttentionCount}</span>
              )}
            </button>

            <button
              type="button"
              id="nav-archive"
              className={`top-nav-link ${nav === 'archive' && !selectedDetail ? 'active' : ''}`}
              onClick={() => {
                setNav('archive');
                setSelectedDetail(null);
              }}
            >
              Archive
            </button>

            {!isSubordinateOnly && (
              <button
                type="button"
                id="nav-setup"
                className={`top-nav-link ${nav === 'setup' && !selectedDetail ? 'active' : ''}`}
                onClick={() => {
                  setNav('setup');
                  setSelectedDetail(null);
                }}
              >
                Office Setup
              </button>
            )}
          </nav>

          <div className="header-actions">
            {!isSubordinateOnly ? (
              <button
                type="button"
                id="btn-log-email"
                className="btn btn-primary"
                onClick={() => setIngestOpen(true)}
              >
                <Plus size={15} strokeWidth={2.2} /> Log Email
              </button>
            ) : (
              <span className="tag tag-neutral">{currentUser?.jobTitle}</span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="page-container">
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
              changeVisibility: (v) =>
                api.changeVisibility(currentUserId, selectedDetail.id, { visibility: v }),
              addRecipient: (rid, due) =>
                api.addRecipient(currentUserId, selectedDetail.id, {
                  recipientUserId: rid,
                  dueDate: due,
                }),
              confirmDigest: (note) => api.confirmDigest(currentUserId, selectedDetail.id, note),
              remindRecipient: (rid) =>
                api.remindRecipient(currentUserId, selectedDetail.id, rid),
              createSubAction: (p) => api.createSubAction(currentUserId, selectedDetail.id, p),
              respondSubAction: (subId, text) =>
                api.respondSubAction(currentUserId, selectedDetail.id, subId, text),
              reviewSubAction: (subId, decision, note) =>
                api.reviewSubAction(currentUserId, selectedDetail.id, subId, decision, note),
              saveDraft: (p) => api.saveDraft(currentUserId, selectedDetail.id, p),
              sendReply: (p) => api.sendReply(currentUserId, selectedDetail.id, p),
            }}
          />
        ) : nav === 'setup' && currentUser ? (
          <DelegationView
            currentUser={currentUser}
            users={users}
            delegations={delegations}
            onCreateDelegation={async (p) => {
              await api.createDelegation(currentUserId, p);
              await loadAll(currentUserId);
              showToast('Office cover granted.');
            }}
            onDeleteDelegation={async (id) => {
              await api.deleteDelegation(currentUserId, id);
              await loadAll(currentUserId);
              showToast('Office cover revoked.');
            }}
          />
        ) : nav === 'archive' && currentUser ? (
          <div>
            <div className="desk-greeting">
              <div>
                <h1 className="desk-title">Archive &amp; Sent Record</h1>
                <p className="desk-summary">
                  Every reply sent from ExecDesk is preserved permanently with its complete approval trail.
                </p>
              </div>
              <div className="inline-tabs">
                <button
                  type="button"
                  id="archive-tab-cases"
                  className={`inline-tab ${archiveTab === 'cases' ? 'active' : ''}`}
                  onClick={() => setArchiveTab('cases')}
                >
                  Closed Correspondence ({closedCases.length})
                </button>
                <button
                  type="button"
                  id="archive-tab-mail"
                  className={`inline-tab ${archiveTab === 'mail' ? 'active' : ''}`}
                  onClick={() => setArchiveTab('mail')}
                >
                  Sent Mail &amp; Notifications ({mailLog.length})
                </button>
              </div>
            </div>

            {archiveTab === 'mail' ? (
              <MailLogView messages={mailLog} currentUser={currentUser} />
            ) : closedCases.length === 0 ? (
              <div className="empty-sheet">
                <h3>No closed correspondence yet</h3>
                <p>Once a reply is dispatched from ExecDesk, its locked record will appear here.</p>
              </div>
            ) : (
              <div className="sheet">
                {closedCases.map((c) => renderRow(c, false))}
              </div>
            )}
          </div>
        ) : (
          /* Default: Role-Aware "My Desk" */
          <div>
            <div className="desk-greeting">
              <div>
                <h1 className="desk-title">
                  {currentUser ? `${currentUser.fullName.split(' ')[0]}'s Desk` : 'My Desk'}
                </h1>
                <p className="desk-summary">{summaryLine}</p>
              </div>
              {currentUser && !isSubordinateOnly && (
                <div className="shelf-caption">
                  {currentUser.role === 'PA'
                    ? `${currentUser.jobTitle} · Shared office view`
                    : `${currentUser.jobTitle}`}
                </div>
              )}
            </div>

            {loading ? (
              <div className="empty-sheet">
                <p>Opening desk…</p>
              </div>
            ) : isSubordinateOnly ? (
              /* Calm, zero-noise subordinate inbox */
              <>
                <section className="desk-shelf">
                  <div className="shelf-header">
                    <div className="shelf-title-group">
                      <h2 className="shelf-heading ochre">Waiting on You</h2>
                      <span className="shelf-caption">{subWaiting.length}</span>
                    </div>
                  </div>
                  {subWaiting.length === 0 ? (
                    <div className="empty-sheet">
                      <h3>Nothing waiting on you</h3>
                      <p>New briefings to read or requests for your input will appear here.</p>
                    </div>
                  ) : (
                    <div className="sheet attention">
                      {subWaiting.map((c) => renderRow(c, true))}
                    </div>
                  )}
                </section>

                {subDone.length > 0 && (
                  <section className="desk-shelf">
                    <div className="shelf-header">
                      <div className="shelf-title-group">
                        <h2 className="shelf-heading">Completed by You</h2>
                      </div>
                    </div>
                    <div className="sheet">
                      {subDone.map((c) => renderRow(c, true))}
                    </div>
                  </section>
                )}
              </>
            ) : (
              /* Officer & PA Desk */
              <>
                {/* Shelf 1: Needs Your Decision */}
                {officeNeedsDecision.length > 0 && (
                  <section className="desk-shelf" id="shelf-needs-decision">
                    <div className="shelf-header">
                      <div className="shelf-title-group">
                        <h2 className="shelf-heading ochre">Needs Your Decision</h2>
                        <span className="shelf-caption">
                          {officeNeedsDecision.length} item{officeNeedsDecision.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <span className="shelf-caption">Incoming emails to sort or replies ready to sign off</span>
                    </div>
                    <div className="sheet attention">
                      {officeNeedsDecision.map((c) => renderRow(c, false))}
                    </div>
                  </section>
                )}

                {/* Shelf 2: Active Office Correspondence */}
                <section className="desk-shelf" id="shelf-active-office">
                  <div className="shelf-header">
                    <div className="shelf-title-group">
                      <h2 className="shelf-heading">Active Office Correspondence</h2>
                    </div>

                    <div className="shelf-controls">
                      <div className="inline-tabs">
                        {(
                          [
                            ['all', 'All Active'],
                            ['action', 'Action Required'],
                            ['info', 'For Awareness'],
                          ] as Array<[ActiveSubFilter, string]>
                        ).map(([key, label]) => (
                          <button
                            type="button"
                            key={key}
                            className={`inline-tab ${activeFilter === key ? 'active' : ''}`}
                            onClick={() => setActiveFilter(key)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="search-wrap">
                        <Search size={13} className="search-icon" />
                        <input
                          id="search-correspondence"
                          className="search-input"
                          placeholder="Search desk…"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  {officeActive.length === 0 ? (
                    <div className="empty-sheet">
                      <h3>No active office items match</h3>
                      <p>Clear your search or click <strong>+ Log Email</strong> to add incoming correspondence.</p>
                    </div>
                  ) : (
                    <div className="sheet">
                      {officeActive.map((c) => renderRow(c, false))}
                    </div>
                  )}
                </section>

                {/* Shelf 3: Private Desk — ONLY rendered for Officers with Private cases */}
                {currentUser?.role !== 'PA' && privateCases.length > 0 && (
                  <section className="desk-shelf" id="shelf-private-desk">
                    <div className="shelf-header">
                      <div className="shelf-title-group">
                        <Lock size={13} color="#7F1D2B" />
                        <h2 className="shelf-heading burgundy">Private Desk</h2>
                      </div>
                      <span className="shelf-caption">
                        Visible only to {currentUser?.fullName} — hidden from PA accounts
                      </span>
                    </div>
                    <div className="sheet private">
                      {privateCases.map((c) => renderRow(c, false))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {ingestOpen && currentUser && (
        <IngestModal
          initialTab="forward"
          currentUser={currentUser}
          users={users}
          onClose={() => setIngestOpen(false)}
          onSimulateForward={async (payload) => {
            const created = await api.simulateForward(currentUserId, payload);
            await loadAll(currentUserId);
            setSelectedDetail(created);
            showToast(`Logged ${created.reference} for sorting (${created.visibility}).`);
          }}
          onUploadEml={async (file, vis) => {
            const created = await api.uploadEml(currentUserId, file, vis);
            await loadAll(currentUserId);
            setSelectedDetail(created);
            showToast(`Parsed email into ${created.reference} (${created.visibility}).`);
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
