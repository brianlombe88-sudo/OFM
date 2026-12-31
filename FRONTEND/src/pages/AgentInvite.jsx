import React, { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { acceptAgentInvitation } from '../api';

export default function AgentInvite() {
  const { token } = useParams();
  const [params] = useSearchParams();
  const invitedEmail = params.get('email') || '';
  const [form, setForm] = useState({ name: '', email: invitedEmail, phone: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setSuccess('');
    try {
      const result = await acceptAgentInvitation({ ...form, token });
      setSuccess(result.message || 'Registration submitted for administrator approval.');
    } catch (err) {
      setError(err.message || 'This invitation could not be used.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="auth-layout">
    <aside className="auth-story">
      <div className="brand-mark !text-white"><span className="brand-symbol">OFM</span><span>Our Farm Market</span></div>
      <div><div className="hero-eyebrow">Private agent invitation</div><h1>Join the OFM storage network.</h1><p>This invitation is private, linked to one email address and can only be used once.</p></div>
    </aside>
    <section className="auth-panel">
      <form className="auth-form" onSubmit={submit}>
        <p className="section-kicker">Complete your invitation</p>
        <h2>Agent registration</h2>
        <p className="mb-5 text-sm text-gray-600">Your account will remain inactive until an administrator reviews and approves it.</p>
        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {success && <div role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-900">{success}<p className="mt-2"><Link className="font-bold underline" to="/login">Go to sign in</Link> after approval.</p></div>}
        {!success && <>
          <label>Full name<input className="form-control" value={form.name} onChange={e => setForm(old => ({ ...old, name: e.target.value }))} required maxLength="100" /></label>
          <label>Invited email<input className="form-control" type="email" value={form.email} onChange={e => setForm(old => ({ ...old, email: e.target.value }))} required readOnly={Boolean(invitedEmail)} /></label>
          <label>Phone number<input className="form-control" type="tel" value={form.phone} onChange={e => setForm(old => ({ ...old, phone: e.target.value }))} required minLength="6" maxLength="40" /></label>
          <label>Password<input className="form-control" type="password" value={form.password} onChange={e => setForm(old => ({ ...old, password: e.target.value }))} required minLength="10" maxLength="128" autoComplete="new-password" /></label>
          <button className="btn-primary mt-2 w-full" disabled={busy}>{busy ? 'Submitting…' : 'Submit for administrator approval'}</button>
        </>}
        <p className="mt-5 text-center text-sm text-gray-600"><Link to="/login" className="font-bold text-green-800">Return to sign in</Link></p>
      </form>
    </section>
  </div>;
}
