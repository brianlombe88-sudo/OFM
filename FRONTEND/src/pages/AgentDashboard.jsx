import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { createAgentInvitation } from '../api';
import AgentFacilitiesPanel from '../components/AgentFacilitiesPanel';

const token = () => localStorage.getItem('fm_token');

export default function AgentDashboard() {
  const [role, setRole] = useState('farmer');
  const [email, setEmail] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function issueInvitation(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice(''); setLink('');
    try {
      const result = await createAgentInvitation(token(), email, role);
      setLink(window.location.origin + '/agent-register?token=' + encodeURIComponent(result.invitation.token));
      setNotice('Invitation created. It expires in seven days and can only be used once.');
      setEmail('');
    } catch (err) {
      setError(err.message || 'Unable to create invitation.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="dashboard-shell">
      <section className="dashboard-panel">
        <p className="section-kicker">OFM FIELD OPERATIONS</p>
        <h1>Agent dashboard</h1>
        <p>Register approved network participants using private, single-use invitations. All agent applications still require administrator approval.</p>
        {error && <p role="alert" className="my-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="my-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
        <form className="auth-form mt-6" onSubmit={issueInvitation}>
          <h2>Create registration invitation</h2>
          <label>Account type
            <select className="form-control" value={role} onChange={event => setRole(event.target.value)}>
              <option value="farmer">Farmer</option>
              <option value="transporter">Transporter</option>
              <option value="agent">Agent</option>
            </select>
          </label>
          <label>Applicant email (optional)<input className="form-control" type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="Restrict invitation to an email address" /></label>
          <button className="btn-primary w-full" type="submit" disabled={busy}>{busy ? 'Creating invitation…' : 'Create private invitation'}</button>
        </form>
        {link && <section className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4">
          <strong>Private registration link</strong>
          <input className="form-control mt-2" readOnly value={link} onFocus={event => event.target.select()} />
          <button className="btn-primary mt-3 w-full" type="button" onClick={() => navigator.clipboard?.writeText(link)}>Copy invitation link</button>
          <p className="mt-2 text-sm">Share this link directly with the intended applicant. It can only be used once.</p>
        </section>}
        <p className="mt-6 text-sm text-gray-600">Agent applications cannot be approved by agents. Farmer and transporter accounts remain pending identity and role verification until an administrator reviews them.</p>
        <AgentFacilitiesPanel />
        <Link className="mt-4 inline-block font-semibold text-green-800 underline" to="/storage">Open storage network</Link>
      </section>
    </main>
  );
}
