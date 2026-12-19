import type { ExecDeskApiClient } from './clientInterface';
import type {
  CorrespondenceDetail,
  CorrespondenceSummary,
  Delegation,
  SimulatedMailMessage,
  UserProfile,
  VisibilityLevel,
} from './types';

function headers(userId: string, json = true): HeadersInit {
  const h: Record<string, string> = { 'X-Demo-User-Id': userId };
  if (json) h['Content-Type'] = 'application/json';
  return h;
}

async function ensureOk(res: Response): Promise<void> {
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) msg = data.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(msg);
  }
}

export const httpApiClient: ExecDeskApiClient = {
  isDemoMode: false,

  async getUsers() {
    const res = await fetch('/api/users');
    await ensureOk(res);
    return (await res.json()) as UserProfile[];
  },

  async getDelegations() {
    const res = await fetch('/api/delegations');
    await ensureOk(res);
    return (await res.json()) as Delegation[];
  },

  async createDelegation(userId, payload) {
    const res = await fetch('/api/delegations', {
      method: 'POST',
      headers: headers(userId),
      body: JSON.stringify(payload),
    });
    await ensureOk(res);
  },

  async deleteDelegation(userId, id) {
    const res = await fetch(`/api/delegations/${id}`, {
      method: 'DELETE',
      headers: headers(userId, false),
    });
    await ensureOk(res);
  },

  async getCorrespondence(userId, params) {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.status) qs.set('status', params.status);
    if (params?.type) qs.set('type', params.type);
    if (params?.visibility) qs.set('visibility', params.visibility);
    if (params?.scope) qs.set('scope', params.scope);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const res = await fetch(`/api/correspondence${suffix}`, { headers: headers(userId, false) });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceSummary[];
  },

  async getCorrespondenceDetail(userId, id) {
    const res = await fetch(`/api/correspondence/${id}`, { headers: headers(userId, false) });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async simulateForward(userId, payload) {
    const res = await fetch('/api/correspondence/ingest/forward', {
      method: 'POST',
      headers: headers(userId),
      body: JSON.stringify(payload),
    });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async uploadEml(userId, file, visibility?: VisibilityLevel) {
    const fd = new FormData();
    fd.append('file', file);
    if (visibility) fd.append('visibility', visibility);
    const res = await fetch('/api/correspondence/ingest/eml', {
      method: 'POST',
      headers: headers(userId, false),
      body: fd,
    });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async triageCase(userId, id, payload) {
    const res = await fetch(`/api/correspondence/${id}/triage`, {
      method: 'PATCH',
      headers: headers(userId),
      body: JSON.stringify(payload),
    });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async changeVisibility(userId, id, payload) {
    const res = await fetch(`/api/correspondence/${id}/visibility`, {
      method: 'PATCH',
      headers: headers(userId),
      body: JSON.stringify(payload),
    });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async addRecipient(userId, id, payload) {
    const res = await fetch(`/api/correspondence/${id}/recipients`, {
      method: 'POST',
      headers: headers(userId),
      body: JSON.stringify(payload),
    });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async confirmDigest(userId, id, note) {
    const res = await fetch(`/api/correspondence/${id}/digest`, {
      method: 'POST',
      headers: headers(userId),
      body: JSON.stringify({ note }),
    });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async remindRecipient(userId, id, recipientId) {
    const res = await fetch(`/api/correspondence/${id}/recipients/${recipientId}/remind`, {
      method: 'POST',
      headers: headers(userId, false),
    });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async createSubAction(userId, id, payload) {
    const res = await fetch(`/api/correspondence/${id}/subactions`, {
      method: 'POST',
      headers: headers(userId),
      body: JSON.stringify(payload),
    });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async respondSubAction(userId, id, subId, responseText) {
    const res = await fetch(`/api/correspondence/${id}/subactions/${subId}/respond`, {
      method: 'POST',
      headers: headers(userId),
      body: JSON.stringify({ responseText }),
    });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async reviewSubAction(userId, id, subId, decision, clarificationNote) {
    const res = await fetch(`/api/correspondence/${id}/subactions/${subId}/review`, {
      method: 'PATCH',
      headers: headers(userId),
      body: JSON.stringify({ decision, clarificationNote }),
    });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async saveDraft(userId, id, payload) {
    const res = await fetch(`/api/correspondence/${id}/draft`, {
      method: 'PUT',
      headers: headers(userId),
      body: JSON.stringify(payload),
    });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async sendReply(userId, id, payload) {
    const res = await fetch(`/api/correspondence/${id}/send`, {
      method: 'POST',
      headers: headers(userId),
      body: JSON.stringify(payload),
    });
    await ensureOk(res);
    return (await res.json()) as CorrespondenceDetail;
  },

  async getMailLog(userId) {
    const res = await fetch('/api/mail-log', { headers: headers(userId, false) });
    await ensureOk(res);
    return (await res.json()) as SimulatedMailMessage[];
  },

  async resetDemo() {
    const res = await fetch('/api/demo/reset', { method: 'POST' });
    await ensureOk(res);
  },
};
