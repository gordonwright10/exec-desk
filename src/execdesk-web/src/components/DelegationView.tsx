import React, { useState } from 'react';
import { Check, Lock, Plus, Trash2 } from 'lucide-react';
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
  const canManage = currentUser.role === 'ChiefExecutive' || currentUser.role === 'Director';

  const [showAdd, setShowAdd] = useState(false);
  const [officerUserId, setOfficerUserId] = useState(
    canManage ? currentUser.id : officers[0]?.id ?? 'jane-sterling'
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
      setShowAdd(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="desk-greeting">
        <div>
          <h1 className="desk-title">Office Setup &amp; Cover</h1>
          <p className="desk-summary">
            Manage who supports each executive office. Temporary cover never grants access to <strong>Private</strong> correspondence.
          </p>
        </div>
        {canManage && !showAdd && (
          <button type="button" className="btn btn-primary" onClick={() => setShowAdd(true)}>
            <Plus size={15} /> Add Leave Cover
          </button>
        )}
      </div>

      {showAdd && canManage && (
        <section className="work-sheet" style={{ marginBottom: 26 }}>
          <div className="work-sheet-header">
            <h2 className="work-sheet-title">Grant Office Cover</h2>
          </div>
          <form onSubmit={handleAdd}>
            <div className="form-row-2">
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
                      <option key={o.id} value={o.id}>{o.fullName}</option>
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
            </div>
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={isTemporaryCover}
                  onChange={(e) => setIsTemporaryCover(e.target.checked)}
                />
                Limit access to specific cover dates
              </label>
            </div>
            {isTemporaryCover && (
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="del-start">Starts on</label>
                  <input id="del-start" type="date" className="form-input" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="del-end">Ends on</label>
                  <input id="del-end" type="date" className="form-input" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
                </div>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                Save Cover
              </button>
              <button type="button" className="btn btn-text" onClick={() => setShowAdd(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="desk-shelf">
        <div className="shelf-header">
          <h2 className="shelf-heading">Active Office Delegations</h2>
        </div>
        <div className="sheet" style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Executive</th>
                <th>Delegated PA / Cover</th>
                <th>Arrangement</th>
                <th>Dates</th>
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
                    <span className={`tag ${d.isTemporaryCover ? 'tag-ochre' : 'tag-office'}`}>
                      {d.isTemporaryCover ? 'Leave Cover' : 'Permanent'}
                    </span>
                  </td>
                  <td className="mono" style={{ fontSize: 12 }}>
                    {d.startsOn || d.endsOn
                      ? `${d.startsOn?.slice(0, 10) ?? '—'} → ${d.endsOn?.slice(0, 10) ?? '—'}`
                      : 'Ongoing'}
                  </td>
                  <td>
                    <span className={`tag ${d.isEffectiveToday ? 'tag-sage' : 'tag-neutral'}`}>
                      {d.isEffectiveToday ? 'Active' : 'Scheduled / Expired'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {(currentUser.id === d.officerUserId || currentUser.role === 'ChiefExecutive') && (
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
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
      </section>

      <section className="desk-shelf">
        <div className="shelf-header">
          <div className="shelf-title-group">
            <Lock size={13} color="#7f1d2b" />
            <h2 className="shelf-heading burgundy">How Privacy &amp; Send Rules Work</h2>
          </div>
        </div>
        <div className="sheet" style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Rule</th>
                <th>Executive</th>
                <th>Active PA</th>
                <th>Asked Colleague</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Shared Office item</strong></td>
                <td><Check size={14} color="#245b43" /> Full view</td>
                <td><Check size={14} color="#245b43" /> Full view</td>
                <td>Own question only</td>
              </tr>
              <tr>
                <td><strong>Private item</strong></td>
                <td><Check size={14} color="#245b43" /> Full view</td>
                <td style={{ color: '#7f1d2b', fontWeight: 600 }}>Completely hidden</td>
                <td>Standalone question only</td>
              </tr>
              <tr>
                <td><strong>Send from office mailbox</strong></td>
                <td><Check size={14} color="#245b43" /> Allowed</td>
                <td><Check size={14} color="#245b43" /> Shared items only</td>
                <td style={{ color: '#7f1d2b' }}>Not allowed</td>
              </tr>
              <tr>
                <td><strong>Send from personal mailbox</strong></td>
                <td><Check size={14} color="#245b43" /> Allowed</td>
                <td style={{ color: '#7f1d2b', fontWeight: 600 }}>Blocked</td>
                <td style={{ color: '#7f1d2b' }}>Not allowed</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
