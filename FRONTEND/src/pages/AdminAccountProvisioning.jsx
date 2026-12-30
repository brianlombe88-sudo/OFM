import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createManagedAccount, createAgentInvitation } from '../api';

const emptyForm = { name: '', email: '', phone: '', password: '', role: 'farmer' };

export default function AdminAccountProvisioning() {
  const navigate = useNavigate();
  const token = localStorage.getItem('fm_token');
  const user = (() => { try { return JSON.parse(localStorage.getItem('fm_user') || 'null'); } catch { return null; } })();
  const [form, setForm] = useState(emptyForm);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteLink, setInviteLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (!token || user?.role !== 'admin') {
    navigate('/login');
    return null;
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await createManagedAccount(token, form);
      if (!result.user) throw new Error(result.message || 'Account could not be created.');
      setNotice(result.message || 'Account created.');
      setForm(emptyForm);
    } catch (err) {
      setError(err.message || 'Account could not be created.');
    } finally {
      setBusy(false);
    }
  }

  async function invite(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice(''); setInviteLink('');
    try {
      const result = await createAgentInvitation(token, inviteEmail);
      if (!result.invitation?.token) throw new Error(result.message || 'Invitation could not be created.');
      const link = window.location.origin + '/agent-invite/' + result.invitation.token + '?email=' + encodeURIComponent(result.invitation.email);
      setInviteLink(link);
      setNotice('Private agent invitation created. It expires in 72 hours.');
      setInviteEmail('');
    } catch (err) {
      setError(err.message || 'Invitation could not be created.');
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setNotice('Invitation link copied. Share it only with the intended recipient.');
    } catch {
      setError('Copy was unavailable. Select and copy the invitation link manually.');
    }
  }

  return (
    <main className="page-shell">
      <header className="mb-6">
        <p className="section-kicker">OFM · ADMINISTRATOR ONLY</p>
        <h1 className="display-heading text-4xl sm:text-5xl">Account <em>management.</em></h1>
        <p className="mt-3 max-w-2xl text-gray-600">Create farmer and transporter accounts, provision agents, and issue private agent invitations. These controls are restricted to administrators.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link className="btn-secondary" to="/admin-agent-approvals">Review pending agents</Link>
          <Link className="btn-secondary" to="/admin-control">Back to Control &amp; Security Centre</Link>
        </div>
      </header>

      {error && <div role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {notice && <div role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">{notice}</div>}

      <section className="surface-card mb-5 max-w-3xl p-5 sm:p-7">
        <h2 className="text-xl font-bold">Create an account directly</h2>
        <p className="mt-1 text-sm text-gray-600">Administrator-created accounts are activated immediately. An agent created here is marked as approved by the administrator.</p>
        <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
          <Field label="Full name" value={form.name} onChange={v => setForm(old => ({ ...old, name: v }))} />
          <Field label="Email address" type="email" value={form.email} onChange={v => setForm(old => ({ ...old, email: v }))} />
          <Field label="Phone number" type="tel" value={form.phone} onChange={v => setForm(old => ({ ...old, phone: v }))} />
          <label className="grid gap-1 text-sm font-semibold">Account type
            <select className="form-control" value={form.role} onChange={e => setForm(old => ({ ...old, role: e.target.value }))}>
              <option value="farmer">Farmer</option>
              <option value="transporter">Transporter</option>
              <option value="agent">Facility agent</option>
            </select>
          </label>
          <div className="sm:col-span-2">
            <Field label="Initial password" type="password" value={form.password} onChange={v => setForm(old => ({ ...old, password: v }))} />
            <small className="mt-1 block text-gray-500">Use a strong password and set it with the account holder. Minimum 10 characters.</small>
          </div>
          <div className="sm:col-span-2">
            <button className="btn-primary" disabled={busy}>{busy ? 'Creating account…' : 'Create and activate account'}</button>
          </div>
        </form>
      </section>

      <section className="surface-card max-w-3xl p-5 sm:p-7">
        <h2 className="text-xl font-bold">Invite an agent privately</h2>
        <p className="mt-1 text-sm text-gray-600">The invitation is tied to one email address, can be used once, and expires after 72 hours. The agent remains inactive until you approve the completed application.</p>
        <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={invite}>
          <input className="form-control flex-1" type="email" required placeholder="Agent's email address" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} />
          <button className="btn-primary" disabled={busy}>{busy ? 'Working…' : 'Create invitation link'}</button>
        </form>
        {inviteLink && <div className="mt-4 rounded-xl border border-green-200 bg-green-50 p-3">
          <p className="text-sm font-semibold text-green-900">Private invitation link · expires in 72 hours</p>
          <input className="form-control mt-2" readOnly value={inviteLink} aria-label="Private agent invitation link" />
          <button type="button" className="btn-secondary mt-2" onClick={copyLink}>Copy invitation link</button>
          <p className="mt-2 text-xs text-green-900">Treat this link like a password. Do not post it publicly or share it with anyone other than the intended recipient.</p>
        </div>}
      </section>
    </main>
  );
}

function Field({ label, value, onChange, type = 'text' }) {
  return <label className="grid gap-1 text-sm font-semibold">{label}
    <input className="form-control" type={type} value={value} onChange={event => onChange(event.target.value)} required maxLength={type === 'password' ? 128 : 100} minLength={type === 'password' ? 10 : undefined} autoComplete={type === 'password' ? 'new-password' : undefined} />
  </label>;
}
