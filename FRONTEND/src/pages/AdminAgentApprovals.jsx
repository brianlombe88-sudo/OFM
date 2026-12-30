import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { getPendingAgents, reviewAgentApplication, revokeAgentInvitation } from '../api';

export default function AdminAgentApprovals() {
  const token = localStorage.getItem('fm_token');
  const user = (() => { try { return JSON.parse(localStorage.getItem('fm_user') || 'null'); } catch { return null; } })();
  const [agents, setAgents] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!token || user?.role !== 'admin') return;
    setError('');
    try {
      const result = await getPendingAgents(token);
      setAgents(result.agents || []);
      setInvitations(result.invitations || []);
    } catch (err) {
      setError(err.message || 'Pending agent records could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [token, user?.role]);

  useEffect(() => { load(); }, [load]);

  if (!token || user?.role !== 'admin') return <Navigate to="/login" replace />;

  async function review(agent, decision) {
    const reason = window.prompt('Enter the reason for this decision (at least 8 characters):');
    if (!reason || reason.trim().length < 8) return;
    setBusy(agent._id); setError(''); setNotice('');
    try {
      const result = await reviewAgentApplication(token, { userId: agent._id, decision, reason });
      setNotice(result.message || 'Agent application reviewed.');
      await load();
    } catch (err) {
      setError(err.message || 'The application could not be reviewed.');
    } finally {
      setBusy('');
    }
  }

  async function revoke(invitation) {
    if (!window.confirm('Revoke this unused invitation? The link will stop working.')) return;
    setBusy(invitation._id); setError(''); setNotice('');
    try {
      const result = await revokeAgentInvitation(token, invitation._id);
      setNotice(result.message || 'Invitation revoked.');
      await load();
    } catch (err) {
      setError(err.message || 'The invitation could not be revoked.');
    } finally {
      setBusy('');
    }
  }

  return (
    <main className="page-shell">
      <header className="mb-6">
        <p className="section-kicker">OFM · ADMINISTRATOR ONLY</p>
        <h1 className="display-heading text-4xl sm:text-5xl">Agent <em>approvals.</em></h1>
        <p className="mt-3 max-w-2xl text-gray-600">Only an administrator can approve or reject agent applications. An agent cannot approve themselves or another agent.</p>
        <Link className="btn-primary mt-4 inline-flex" to="/admin-accounts">Create or invite an agent</Link>
      </header>
      {error && <div role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {notice && <div role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">{notice}</div>}

      <section className="surface-card mb-5 p-5">
        <h2 className="text-xl font-bold">Pending agent applications ({agents.length})</h2>
        {loading ? <p className="mt-3 text-sm text-gray-600">Loading applications…</p> : agents.length ? <div className="mt-4 grid gap-3">
          {agents.map(agent => <article key={agent._id} className="rounded-xl border border-gray-200 p-4">
            <strong>{agent.name}</strong>
            <p className="text-sm text-gray-600">{agent.email} · {agent.phone}</p>
            <p className="mt-1 text-xs text-gray-500">Submitted {new Date(agent.createdAt).toLocaleString()}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-primary" disabled={busy === agent._id} onClick={() => review(agent, 'approve')}>Approve &amp; activate</button>
              <button className="btn-secondary" disabled={busy === agent._id} onClick={() => review(agent, 'reject')}>Reject application</button>
            </div>
          </article>)}
        </div> : <p className="mt-3 text-sm text-gray-600">No agent applications are awaiting review.</p>}
      </section>

      <section className="surface-card p-5">
        <h2 className="text-xl font-bold">Open invitations ({invitations.length})</h2>
        {invitations.length ? <div className="mt-3 grid gap-2">
          {invitations.map(invitation => <div key={invitation._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 py-3 text-sm">
            <span><strong>{invitation.email}</strong><small className="block text-gray-500">Expires {new Date(invitation.expiresAt).toLocaleString()}</small></span>
            <button className="btn-secondary" disabled={busy === invitation._id} onClick={() => revoke(invitation)}>Revoke invitation</button>
          </div>)}
        </div> : <p className="mt-3 text-sm text-gray-600">No unexpired invitations are open.</p>}
      </section>
    </main>
  );
}
