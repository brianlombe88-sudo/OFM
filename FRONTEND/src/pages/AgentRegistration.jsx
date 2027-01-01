import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { registerInvitedAgent } from '../api';

export default function AgentRegistration() {
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    invitationToken: params.get('token') || '',
    name: '', email: '', phone: '', password: ''
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  function update(event) {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(''); setSuccess('');
    try {
      const result = await registerInvitedAgent(form);
      setSuccess(result.message || 'Your application has been submitted for administrator review.');
      setForm(current => ({ ...current, password: '', invitationToken: '' }));
    } catch (err) {
      setError(err.message || 'Unable to submit your application.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-layout">
      <aside className="auth-story">
        <div className="brand-mark !text-white"><span className="brand-symbol">OFM</span><span>Our Farm Market</span></div>
        <div>
          <div className="hero-eyebrow">OFM registration programme</div>
          <h1>Join the OFM market network.</h1>
          <p>Farmer, transporter and agent registration requires a private invitation. Required account checks are completed before full access is granted.</p>
        </div>
        <Link to="/login" className="font-semibold text-white underline underline-offset-4">Return to sign in</Link>
      </aside>
      <section className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <p className="section-kicker">Private invitation</p>
          <h2>Account registration</h2>
          <p className="mb-6 text-sm leading-6 text-gray-600">Submit your details using the private invitation provided by an OFM administrator or approved agent.</p>
          {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {success && <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{success}</p>}
          <label>Invitation token<input className="form-control" name="invitationToken" value={form.invitationToken} onChange={update} required autoComplete="off" /></label>
          <label>Full name<input className="form-control" name="name" value={form.name} onChange={update} required maxLength="100" autoComplete="name" /></label>
          <label>Email<input className="form-control" name="email" type="email" value={form.email} onChange={update} required autoComplete="email" /></label>
          <label>Phone<input className="form-control" name="phone" type="tel" value={form.phone} onChange={update} required autoComplete="tel" /></label>
          <label>Create password<input className="form-control" name="password" type="password" value={form.password} onChange={update} required minLength="12" maxLength="128" autoComplete="new-password" /></label>
          <button type="submit" className="btn-primary mt-2 w-full" disabled={busy || Boolean(success)}>{busy ? 'Submitting application…' : 'Submit registration'}</button>
          <p className="mt-5 text-center text-sm text-gray-600">Already approved? <Link to="/login" className="font-bold text-green-800">Sign in</Link></p>
        </form>
      </section>
    </div>
  );
}
