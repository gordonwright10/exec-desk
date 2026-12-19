import React, { useState } from 'react';
import { Check, Lock, Plus, Trash2, Users } from 'lucide-react';
import type { Delegation, UserProfile } from '../services/types';

interface Props {
  currentUser: UserProfile;
  users: UserProfile[];
  delegations: Delegation[];
  onCreateDelegation: (payload: {
    officerUserId: string;
    paUserId: string;
    isTemporaryCover: boolean;
    startsOn?: string | null;
    endsOn?: string | null;
  }) => Promise<void>;
  onDeleteDelegation: (id: string) => Promise<void>;
}

export const DelegationView: React.FC<Props> = ({
  currentUser,
  users,
  delegations,
  onCreateDelegation,
  onDeleteDelegation,
}) => {
  const officers = users.filter((u) => u.role === 'ChiefExecutive' || u.role === 'Director');
  const candidatePas = users.filter((u) => u.id !== currentUser.id);

  const [officerUserId, setOfficerUserId] = useState(
    currentUser.role === 'ChiefExecutive' || currentUser.role === 'Director'
      ? currentUser.id
      : officers[0]?.id ?? 'jane-sterling'
  );
  const [paUserId, setPaUserId] = useState(
    candidatePas.find((u) => u.role === 'PA')?.id ?? candidatePas[0]?.id ?? 'marcus-reid'
  );
  const [isTemporaryCover, setIsTemporaryCover] = useState(true);
  const [startsOn, setStartsOn] = useState(new Date().toISOString().slice(0, 10));
  const [endsOn, setEndsOn] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [busy, setBusy] = useState(false);

  const canManage = currentUser.role === 'ChiefExecutive' || currentUser.role === 'Director';

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onCreateDelegation({
        officerUserId,
        paUserId,
        isTemporaryCover,
        startsOn: isTemporaryCover ? startsOn : null,
        endsOn: isTemporaryCover ? endsOn : null,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Delegation &amp; Privacy Boundaries</h1>
          <p className="page-subtitle">
            Manage permanent Officer–PA pairs and date-limited leave cover. Covering PAs never gain access to <strong>Private</strong> correspondence.
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <Users size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            Active Officer ↔ PA Delegations
          </h2>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Executive Officer</th>
                <th>Delegated PA / Cover</th>
                <th>Type</th>
                <th>Effective Dates</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {delegations.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.officerName}</strong></td>
                  <td>{d.paName}</td>
                  <td>
                    <span className={`badge ${d.isTemporaryCover ? 'badge-amber' : 'badge-office'}`}>
                      {d.isTemporaryCover ? 'Temporary Cover' : 'Permanent'}
                    </span>
                  </td>
                  <td className="mono">
                    {d.startsOn || d.endsOn
                      ? `${d.startsOn?.slice(0, 10) ?? '—'} to ${d.endsOn?.slice(0, 10) ?? '—'}`
                      : 'Ongoing'}
                  </td>
                  <td>
                    <span className={`badge ${d.isEffectiveToday ? 'badge-green' : 'badge-slate'}`}>
                      {d.isEffectiveToday ? 'Active Today' : 'Inactive / Out of Window'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {(currentUser.id === d.officerUserId || currentUser.role === 'ChiefExecutive') && (
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => onDeleteDelegation(d.id)}
                      >
                        <Trash2 size={13} /> Revoke
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="split-grid">
        <div className="panel">
          <h2 className="panel-title" style={{ marginBottom: 12 }}>
            <Plus size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            Add Temporary Leave Cover
          </h2>
          {!canManage ? (
            <div className="context-banner" style={{ marginBottom: 0 }}>
              <div className="context-banner-left">
                <Lock size={14} />
                <span>Switch to <strong>Jane Sterling (CEO)</strong> or <strong>David Patel (Director)</strong> to grant or revoke PA cover.</span>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAdd}>
              <div className="form-group">
                <label className="form-label" htmlFor="del-officer">Executive Officer</label>
                <select
                  id="del-officer"
                  className="form-select"
                  value={officerUserId}
                  onChange={(e) => setOfficerUserId(e.target.value)}
                >
                  {officers
                    .filter((o) => currentUser.role === 'ChiefExecutive' || o.id === currentUser.id)
                    .map((o) => (
                      <option key={o.id} value={o.id}>{o.fullName} ({o.jobTitle})</option>
                    ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="del-pa">Covering PA / Officer</label>
                <select
                  id="del-pa"
                  className="form-select"
                  value={paUserId}
                  onChange={(e) => setPaUserId(e.target.value)}
                >
                  {candidatePas.map((u) => (
                    <option key={u.id} value={u.id}>{u.fullName} ({u.jobTitle})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={isTemporaryCover}
                    onChange={(e) => setIsTemporaryCover(e.target.checked)}
                  />
                  Date-limited temporary cover
                </label>
              </div>
              {isTemporaryCover && (
                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="del-start">Starts On</label>
                    <input id="del-start" type="date" className="form-input" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="del-end">Ends On</label>
                    <input id="del-end" type="date" className="form-input" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
                  </div>
                </div>
              )}
              <button type="submit" className="btn btn-primary" disabled={busy}>
                Grant Delegation
              </button>
            </form>
          )}
        </div>

        <div className="panel">
          <h2 className="panel-title" style={{ marginBottom: 12 }}>
            <Lock size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            Visibility &amp; Send-As Rule Matrix
          </h2>
          <table className="data-table">
            <thead>
              <tr>
                <th>Rule</th>
                <th>Officer</th>
                <th>Active PA</th>
                <th>Assignee</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Office / Delegated</strong></td>
                <td><Check size={14} color="#166534" /> Full</td>
                <td><Check size={14} color="#166534" /> Full</td>
                <td>Own task only</td>
              </tr>
              <tr>
                <td><strong>Private (Officer Only)</strong></td>
                <td><Check size={14} color="#166534" /> Full</td>
                <td style={{ color: '#991B1B', fontWeight: 700 }}>Hidden (403)</td>
                <td>Redacted prompt only</td>
              </tr>
              <tr>
                <td><strong>Restricted (Allow-list)</strong></td>
                <td><Check size={14} color="#166534" /> Full</td>
                <td style={{ color: '#991B1B', fontWeight: 700 }}>Hidden unless listed</td>
                <td>Own task only</td>
              </tr>
              <tr>
                <td><strong>Send as Shared Mailbox</strong></td>
                <td><Check size={14} color="#166534" /> Allowed</td>
                <td><Check size={14} color="#166534" /> Office only</td>
                <td style={{ color: '#991B1B' }}>Blocked</td>
              </tr>
              <tr>
                <td><strong>Send as Personal Mailbox</strong></td>
                <td><Check size={14} color="#166534" /> Allowed</td>
                <td style={{ color: '#991B1B', fontWeight: 700 }}>Blocked (403)</td>
                <td style={{ color: '#991B1B' }}>Blocked</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
