import React, { useRef, useState } from 'react';
import { Download, Forward, Lock, UploadCloud, X } from 'lucide-react';
import type { SimulateForwardPayload, UserProfile, VisibilityLevel } from '../services/types';

interface Props {
  initialTab: 'forward' | 'eml';
  currentUser: UserProfile;
  users: UserProfile[];
  onClose: () => void;
  onSimulateForward: (payload: SimulateForwardPayload) => Promise<void>;
  onUploadEml: (file: File, visibility: VisibilityLevel) => Promise<void>;
}

const SAMPLE_EML = `From: Cllr Margaret Shaw <margaret.shaw@northshire.gov.uk>
To: ceo.office@northshire.gov.uk
Subject: Urgent Resident Enquiry: Flood Defences at Riverside Terrace
Date: Tue, 22 Dec 2026 09:15:00 +0000
Message-ID: <sample-riverside-2026@northshire.gov.uk>
MIME-Version: 1.0
Content-Type: text/plain; charset="utf-8"

Dear Chief Executive,

Following last night's heavy rainfall, residents along Riverside Terrace asked for an update on the temporary pump deployment and planned gulley clearance schedule ahead of the weekend.

Could your office please share a short written update I can pass on to ward residents?

Kind regards,
Cllr Margaret Shaw
Ward Member — Riverside & West
`;

export const IngestModal: React.FC<Props> = ({
  initialTab,
  currentUser,
  users,
  onClose,
  onSimulateForward,
  onUploadEml,
}) => {
  const [tab, setTab] = useState<'forward' | 'eml'>(initialTab);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mailboxOptions = users.flatMap((u) => {
    if (currentUser.role === 'PA') {
      return u.sharedMailboxEmail
        ? [
            {
              label: `${u.sharedMailboxEmail} (${u.fullName}'s Office → Shared with PA)`,
              value: u.sharedMailboxEmail,
              ownerId: u.id,
            },
          ]
        : [];
    }
    const opts = [];
    if (u.id === currentUser.id) {
      opts.push({
        label: `${u.personalEmail} (Personal → defaults Private)`,
        value: u.personalEmail,
        ownerId: u.id,
      });
      if (u.sharedMailboxEmail) {
        opts.push({
          label: `${u.sharedMailboxEmail} (Office → shared with PA)`,
          value: u.sharedMailboxEmail,
          ownerId: u.id,
        });
      }
    }
    return opts;
  });

  const [selectedMailbox, setSelectedMailbox] = useState(
    mailboxOptions[0]?.value ?? currentUser.personalEmail
  );
  const [senderName, setSenderName] = useState('Local Government Association');
  const [senderEmail, setSenderEmail] = useState('briefings@lga.example');
  const [subject, setSubject] = useState('Winter Resilience & Emergency Planning Roundtable');
  const [body, setBody] = useState(
    'Dear Chief Executive,\n\nAhead of the upcoming seasonal briefing, please confirm whether Northshire Council wishes to nominate a senior officer for the regional resilience roundtable.\n\nKind regards,\nLGA Policy Team'
  );

  const [emlVisibility, setEmlVisibility] = useState<VisibilityLevel>(
    currentUser.role === 'PA' ? 'Office' : 'Private'
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const activeMailboxMeta = mailboxOptions.find((m) => m.value === selectedMailbox);

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_EML], { type: 'message/rfc822' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-riverside-enquiry.eml';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleForwardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onSimulateForward({
        senderName,
        senderEmail,
        fromMailboxEmail: selectedMailbox,
        subject,
        body,
        ownerOfficerId: activeMailboxMeta?.ownerId,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log email.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please select an .eml file first.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onUploadEml(selectedFile, emlVisibility);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse .eml file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ingest-modal-title">
      <div className="modal-dialog">
        <div className="modal-header">
          <div>
            <h2 className="modal-title" id="ingest-modal-title">Log an Email</h2>
            <p className="form-hint" style={{ margin: '4px 0 0' }}>
              ExecDesk never reads your mailbox automatically. Emails only enter when you choose to send them here.
            </p>
          </div>
          <button type="button" className="btn btn-text" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-tabs">
            <button
              type="button"
              id="tab-ingest-forward"
              className={`modal-tab ${tab === 'forward' ? 'active' : ''}`}
              onClick={() => setTab('forward')}
            >
              <Forward size={14} /> Forward from Outlook
            </button>
            <button
              type="button"
              id="tab-ingest-eml"
              className={`modal-tab ${tab === 'eml' ? 'active' : ''}`}
              onClick={() => setTab('eml')}
            >
              <UploadCloud size={14} /> Upload .eml File
            </button>
          </div>

          {error && <div className="notice-burgundy">{error}</div>}

          {tab === 'forward' ? (
            <form id="forward-form" onSubmit={handleForwardSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="fwd-mailbox">Forwarded from</label>
                <select
                  id="fwd-mailbox"
                  className="form-select"
                  value={selectedMailbox}
                  onChange={(e) => setSelectedMailbox(e.target.value)}
                >
                  {mailboxOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                <span className="form-hint">
                  Personal forwards always default to <strong>Private</strong> until you decide to share them.
                </span>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="fwd-sender-name">Sender name</label>
                  <input
                    id="fwd-sender-name"
                    className="form-input"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="fwd-sender-email">Sender email</label>
                  <input
                    id="fwd-sender-email"
                    type="email"
                    className="form-input"
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fwd-subject">Subject</label>
                <input
                  id="fwd-subject"
                  className="form-input"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="fwd-body">Message</label>
                <textarea
                  id="fwd-body"
                  className="form-textarea"
                  rows={5}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  required
                />
              </div>
            </form>
          ) : (
            <form id="eml-form" onSubmit={handleEmlSubmit}>
              <div className="dropzone">
                <UploadCloud size={26} color="#1b4332" />
                <p style={{ margin: '8px 0 12px', fontWeight: 600 }}>
                  {selectedFile ? selectedFile.name : 'Choose an .eml file exported from Outlook'}
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".eml,message/rfc822"
                  style={{ display: 'none' }}
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                />
                <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => fileRef.current?.click()}
                  >
                    Browse Computer
                  </button>
                  <button
                    type="button"
                    className="btn btn-text btn-sm"
                    onClick={handleDownloadSample}
                  >
                    <Download size={13} /> Download sample .eml
                  </button>
                </div>
              </div>

              {currentUser.role !== 'PA' ? (
                <div className="form-group" style={{ marginTop: 16, marginBottom: 0 }}>
                  <span className="form-label">Initial visibility</span>
                  <div className="segmented">
                    <button
                      type="button"
                      className={emlVisibility === 'Office' ? 'active' : ''}
                      onClick={() => setEmlVisibility('Office')}
                    >
                      Shared with PA
                    </button>
                    <button
                      type="button"
                      className={emlVisibility === 'Private' ? 'active burgundy' : ''}
                      onClick={() => setEmlVisibility('Private')}
                    >
                      <Lock size={12} /> Private (Only Me)
                    </button>
                  </div>
                </div>
              ) : (
                <p className="form-hint" style={{ marginTop: 14, marginBottom: 0 }}>
                  Emails uploaded by a PA enter the shared office queue automatically.
                </p>
              )}
            </form>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            id="ingest-submit-btn"
            form={tab === 'forward' ? 'forward-form' : 'eml-form'}
            className="btn btn-primary"
            disabled={busy}
          >
            {busy ? 'Logging…' : 'Log Email'}
          </button>
        </div>
      </div>
    </div>
  );
};
