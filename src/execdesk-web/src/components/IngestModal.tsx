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
Date: Sat, 19 Dec 2026 10:15:00 +0000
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
        ? [{ label: `${u.sharedMailboxEmail} (${u.fullName}'s Shared Office Mailbox → Office)`, value: u.sharedMailboxEmail, ownerId: u.id, isPrivate: false }]
        : [];
    }
    const opts = [];
    if (u.id === currentUser.id) {
      opts.push({
        label: `${u.personalEmail} (Your Personal Mailbox → defaults Private)`,
        value: u.personalEmail,
        ownerId: u.id,
        isPrivate: true,
      });
      if (u.sharedMailboxEmail) {
        opts.push({
          label: `${u.sharedMailboxEmail} (Shared Office Mailbox → defaults Office)`,
          value: u.sharedMailboxEmail,
          ownerId: u.id,
          isPrivate: false,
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
  const [subject, setSubject] = useState('Follow-up: Winter Resilience & Emergency Planning Readiness');
  const [body, setBody] = useState(
    'Dear Chief Executive,\n\nAhead of the upcoming Met Office seasonal briefing, please confirm whether Northshire Council wishes to nominate a senior officer for the regional resilience roundtable.\n\nKind regards,\nLGA Policy Team'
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
      setError(err instanceof Error ? err.message : 'Failed to log forwarded email.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please choose an .eml file first.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onUploadEml(selectedFile, emlVisibility);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse .eml file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ingest-modal-title">
      <div className="modal-dialog">
        <div className="modal-header">
          <div>
            <h2 className="modal-title" id="ingest-modal-title">
              Log Incoming Correspondence
            </h2>
            <div className="form-hint">
              Push-only intake: zero mailbox read access, zero Outlook add-ins required.
            </div>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="tabs" style={{ marginBottom: 16 }}>
            <button
              type="button"
              id="tab-ingest-forward"
              className={`tab-btn ${tab === 'forward' ? 'active' : ''}`}
              onClick={() => setTab('forward')}
            >
              <Forward size={14} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
              Simulate Forward to Hub
            </button>
            <button
              type="button"
              id="tab-ingest-eml"
              className={`tab-btn ${tab === 'eml' ? 'active' : ''}`}
              onClick={() => setTab('eml')}
            >
              <UploadCloud size={14} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
              Upload .eml File
            </button>
          </div>

          {error && <div className="private-notice-banner">{error}</div>}

          {tab === 'forward' ? (
            <form id="forward-form" onSubmit={handleForwardSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="fwd-mailbox">
                  Forwarded from Mailbox
                </label>
                <select
                  id="fwd-mailbox"
                  className="form-select"
                  value={selectedMailbox}
                  onChange={(e) => setSelectedMailbox(e.target.value)}
                >
                  {mailboxOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <span className="form-hint">
                  Fail-closed rule: forwarding from a personal address defaults strictly to <strong>Private</strong>; forwarding from a shared mailbox defaults to <strong>Office</strong>.
                </span>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="fwd-sender-name">Original Sender Name</label>
                  <input
                    id="fwd-sender-name"
                    className="form-input"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="fwd-sender-email">Original Sender Email</label>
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

              <div className="form-group">
                <label className="form-label" htmlFor="fwd-body">Email Body</label>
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
                <UploadCloud size={28} color="#1A565E" />
                <p style={{ margin: '8px 0 10px', fontWeight: 600 }}>
                  {selectedFile ? selectedFile.name : 'Select an .eml file exported from Outlook'}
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
                    Choose .eml File
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={handleDownloadSample}
                  >
                    <Download size={14} /> Download Sample .eml
                  </button>
                </div>
              </div>

              {currentUser.role !== 'PA' ? (
                <div className="form-group" style={{ marginTop: 14 }}>
                  <label className="form-label" htmlFor="eml-vis">Initial Visibility</label>
                  <select
                    id="eml-vis"
                    className="form-select"
                    value={emlVisibility}
                    onChange={(e) => setEmlVisibility(e.target.value as VisibilityLevel)}
                  >
                    <option value="Private">Private (Officer Only — hidden from PAs)</option>
                    <option value="Office">Office / Delegated (Officer + PA)</option>
                  </select>
                </div>
              ) : (
                <div className="context-banner" style={{ marginTop: 14, marginBottom: 0 }}>
                  <div className="context-banner-left">
                    <Lock size={14} />
                    <span>Uploaded items from a PA account are logged to the Office queue.</span>
                  </div>
                </div>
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
            {busy ? 'Logging…' : tab === 'forward' ? 'Log to Triage Queue' : 'Parse & Log .eml'}
          </button>
        </div>
      </div>
    </div>
  );
};
