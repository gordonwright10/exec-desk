import React, { useState } from 'react';
import { Bell, MailCheck, ShieldCheck } from 'lucide-react';
import type { SimulatedMailMessage, UserProfile } from '../services/types';

interface Props {
  messages: SimulatedMailMessage[];
  currentUser: UserProfile;
}

export const MailLogView: React.FC<Props> = ({ messages, currentUser }) => {
  const [tab, setTab] = useState<'SentItems' | 'Notifications'>('SentItems');

  const filtered = messages.filter((m) => m.folder === tab);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Sent Mail &amp; Notifications</h1>
          <p className="page-subtitle">
            Every outbound reply dispatched from ExecDesk is locked immutably and mirrored here. Private items never appear in a PA&apos;s mail view.
          </p>
        </div>
      </div>

      <div className="context-banner">
        <div className="context-banner-left">
          <ShieldCheck size={16} color="#1A565E" />
          <span>
            Viewing mail log as <strong>{currentUser.fullName}</strong> ({currentUser.jobTitle}). Notification emails for <strong>Private</strong> cases intentionally omit subjects and email bodies.
          </span>
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          id="mail-tab-sent"
          className={`tab-btn ${tab === 'SentItems' ? 'active' : ''}`}
          onClick={() => setTab('SentItems')}
        >
          <MailCheck size={14} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          Sent Items ({messages.filter((m) => m.folder === 'SentItems').length})
        </button>
        <button
          type="button"
          id="mail-tab-notif"
          className={`tab-btn ${tab === 'Notifications' ? 'active' : ''}`}
          onClick={() => setTab('Notifications')}
        >
          <Bell size={14} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          Notifications ({messages.filter((m) => m.folder === 'Notifications').length})
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3>No {tab === 'SentItems' ? 'sent replies' : 'notifications'} visible for this persona</h3>
          <p>Approve &amp; send a reply or assign a sub-action to watch entries appear here.</p>
        </div>
      ) : (
        <div className="case-list">
          {filtered.map((m) => (
            <div className="panel" key={m.id} style={{ marginBottom: 4 }}>
              <div className="list-row-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {m.caseReference && <span className="case-ref">{m.caseReference}</span>}
                  <span className={`badge ${m.folder === 'SentItems' ? 'badge-green' : 'badge-slate'}`}>
                    {m.folder === 'SentItems' ? 'Sent Items Copy' : 'System Notification'}
                  </span>
                </div>
                <span className="audit-time">
                  {new Date(m.sentAtUtc).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                </span>
              </div>
              <h3 style={{ margin: '4px 0 8px', fontSize: 15, color: '#132238' }}>{m.subject}</h3>
              <div className="email-meta-grid" style={{ marginBottom: 10 }}>
                <div>
                  <div className="email-meta-label">From</div>
                  <div className="mono">{m.fromEmail}</div>
                </div>
                <div>
                  <div className="email-meta-label">To</div>
                  <div className="mono">{m.toEmail}</div>
                </div>
              </div>
              <div className="email-body">{m.body}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
