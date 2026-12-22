import React, { useState } from 'react';
import { Bell, MailCheck } from 'lucide-react';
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
      <div className="shelf-header" style={{ marginBottom: 14 }}>
        <div className="inline-tabs">
          <button
            type="button"
            id="mail-tab-sent"
            className={`inline-tab ${tab === 'SentItems' ? 'active' : ''}`}
            onClick={() => setTab('SentItems')}
          >
            <MailCheck size={13} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
            Sent Items ({messages.filter((m) => m.folder === 'SentItems').length})
          </button>
          <button
            type="button"
            id="mail-tab-notif"
            className={`inline-tab ${tab === 'Notifications' ? 'active' : ''}`}
            onClick={() => setTab('Notifications')}
          >
            <Bell size={13} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
            System Notifications ({messages.filter((m) => m.folder === 'Notifications').length})
          </button>
        </div>
        <span className="shelf-caption">
          Viewing mail visible to {currentUser.fullName}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-sheet">
          <h3>No {tab === 'SentItems' ? 'sent replies' : 'notifications'} yet</h3>
          <p>Dispatched replies and system reminders visible to this account appear here.</p>
        </div>
      ) : (
        <div className="sheet">
          {filtered.map((m) => (
            <div className="letter-sheet" style={{ boxShadow: 'none', border: 'none', borderBottom: '1px solid #e3ddd0', borderRadius: 0 }} key={m.id}>
              <div className="entry-head" style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {m.caseReference && <span className="mono" style={{ color: '#7a746a' }}>{m.caseReference}</span>}
                  <span className={`tag ${m.folder === 'SentItems' ? 'tag-sage' : 'tag-neutral'}`}>
                    {m.folder === 'SentItems' ? 'Sent Copy' : 'Notification'}
                  </span>
                </div>
                <span className="audit-time">
                  {new Date(m.sentAtUtc).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                </span>
              </div>
              <h3 style={{ margin: '0 0 10px', fontFamily: 'var(--font-serif)', fontSize: 18, fontWeight: 500 }}>
                {m.subject}
              </h3>
              <div className="letter-meta" style={{ marginBottom: 12 }}>
                <div className="letter-meta-row">
                  <span className="letter-meta-key">From</span>
                  <span className="mono" style={{ fontSize: 12 }}>{m.fromEmail}</span>
                </div>
                <div className="letter-meta-row">
                  <span className="letter-meta-key">To</span>
                  <span className="mono" style={{ fontSize: 12 }}>{m.toEmail}</span>
                </div>
              </div>
              <div style={{ whiteSpace: 'pre-wrap', fontSize: 13.5, lineHeight: 1.6, color: '#524e48' }}>
                {m.body}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
