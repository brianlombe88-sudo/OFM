import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { registerInvitedAccount } from '../managedAccountsApi';

export default function AgentRegistration() {
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    invitationToken: params.get('token') || '', name: '', email: '', phone: '', password: ''
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const update = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setSuccess('');
    try {
      const result = await registerInvitedAccount(form);
      setSuccess(result.message || 'Your application has been submitted for administrator review.');
      setForm(current => ({ ...current, invitationToken: '', password: '' }));
    } catch (err) { setError(err.message || 'Unable to submit your application.'); }
    finally { setBusy(false); }
  }

  return <div className="auth-layout min-h-screen">
    <aside className="auth-story">
      <div className="brand-mark !text-white"><span className="brand-symbol">OFM</span><span>Our Farm Market</span></div>
      <div>
        <div className="hero-eyebrow">Private invitation registration</div>
        <h1>Apply to join OFM.</h1>
        <p>This private page is for invited farmers, transporters and facility agents. It does not provide access to any OFM dashboard.</p>
      </div>
    </aside>
    <section className="auth-panel">
      <div className="auth-form">
        <p className="section-kicker">Secure registration</p>
        <h2>{success ? 'Application received' : 'Create your account'}</h2>
        {success ? (
          <div role="status" className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm leading-6 text-green-900">
            <p className="font-semibold">Your application has been submitted.</p>
            <p>{success}</p>
            <p className="mt-3">Your account remains inactive. You cannot sign in or access an OFM dashboard unless an administrator approves your application.</p>
          </div>
        ) : (
          <>
            <p className="mb-6 text-sm leading-6 text-gray-600">Enter your details to submit your application. Your account will remain inactive until an administrator reviews and approves it.</p>
            {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <form className="auth-form" onSubmit={submit}>
              <label>Full name<input className="form-control" name="name" value={form.name} onChange={update} required maxLength="100" autoComplete="name" /></label>
              <label>Email address<input className="form-control" name="email" type="email" value={form.email} onChange={update} required autoComplete="email" /></label>
              <label>Phone number<input className="form-control" name="phone" type="tel" value={form.phone} onChange={update} required maxLength="40" autoComplete="tel" /></label>
              <label>Create password<input className="form-control" name="password" type="password" value={form.password} onChange={update} required minLength="12" maxLength="128" autoComplete="new-password" /></label>
              <button type="submit" className="btn-primary mt-2 w-full" disabled={busy || !form.invitationToken}>
                {busy ? 'Submitting application…' : 'Submit application'}
              </button>
            </form>
          </>
        )}
        <p className="mt-6 text-center text-xs text-gray-500">Private OFM registration · No dashboard access is provided on this page.</p>
      </div>
    </section>
  </div>;
}
