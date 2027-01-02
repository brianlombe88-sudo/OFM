import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  requestInvitedEmailCode,
  verifyInvitedEmailCode,
  registerInvitedAccount
} from '../managedAccountsApi';

export default function AgentRegistration() {
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    invitationToken: params.get('token') || '', name: '', email: '', phone: '', password: ''
  });
  const [code, setCode] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [success, setSuccess] = useState('');

  function update(event) {
    const { name, value } = event.target;
    setForm(current => ({
      ...current,
      [name]: value,
      ...(name === 'email' ? { phone: '', password: '' } : {})
    }));
    if (name === 'email') {
      setEmailSent(false);
      setEmailVerified(false);
      setCode('');
      setNotice('');
      setError('');
    }
  }

  async function sendCode() {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await requestInvitedEmailCode({
        invitationToken: form.invitationToken, email: form.email, name: form.name
      });
      setEmailSent(true);
      setNotice(result.message || 'A verification code has been sent to your email.');
    } catch (err) {
      setError(err.message || 'Unable to send the verification code.');
    } finally { setBusy(false); }
  }

  async function verifyCode() {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await verifyInvitedEmailCode({
        invitationToken: form.invitationToken, email: form.email, code
      });
      setEmailVerified(true);
      setNotice(result.message || 'Email verified. You may now complete your application.');
    } catch (err) {
      setError(err.message || 'The verification code could not be confirmed.');
    } finally { setBusy(false); }
  }

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const result = await registerInvitedAccount(form);
      // The backend consumes the invitation on successful submission. Replace the
      // registration form with a terminal confirmation; re-opening the link cannot
      // submit another application.
      setSuccess(result.message || 'Your application has been submitted for administrator review.');
      setForm({ invitationToken: '', name: '', email: '', phone: '', password: '' });
      setCode('');
    } catch (err) {
      setError(err.message || 'Unable to submit your application.');
    } finally { setBusy(false); }
  }

  const canRequestCode = Boolean(
    form.invitationToken && form.name.trim() &&
    /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(form.email)
  );
  const canSubmit = emailVerified && form.name.trim() &&
    form.phone.trim().length >= 6 &&
    form.password.length >= 12 && form.password.length <= 128;

  if (success) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50 px-5 py-10">
        <section role="status" className="w-full max-w-xl rounded-2xl bg-white p-8 text-center shadow-lg">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-3xl text-green-800">✓</div>
          <p className="section-kicker">Our Farm Market</p>
          <h1 className="mb-4 text-2xl font-bold text-gray-900">Application submitted</h1>
          <p className="mb-3 text-gray-700">{success}</p>
          <p className="text-sm leading-6 text-gray-600">This invitation link has now been used and cannot be used to register again. Your account remains inactive until an OFM administrator reviews and approves your application. You cannot sign in or access a dashboard before approval.</p>
        </section>
      </main>
    );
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
        <h2>Create your account</h2>
        <p className="mb-6 text-sm leading-6 text-gray-600">Enter your name and email address first. After your email is verified, the remaining registration fields will appear. Your account stays inactive until administrator approval.</p>
        {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">{notice}</p>}
        {!form.invitationToken && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">This invitation link is missing or invalid. Please ask the person who invited you for a new link.</p>}
        <form className="auth-form" onSubmit={submit}>
          <label>Full name<input className="form-control" name="name" value={form.name} onChange={update} required maxLength="100" autoComplete="name" disabled={emailVerified} /></label>
          <label>Email address<input className="form-control" name="email" type="email" value={form.email} onChange={update} required autoComplete="email" disabled={emailVerified} /></label>
          {!emailVerified && (
            <button type="button" className="btn-primary w-full" onClick={sendCode} disabled={busy || !canRequestCode}>
              {busy ? 'Please wait…' : emailSent ? 'Resend verification code' : 'Send email verification code'}
            </button>
          )}
          {emailSent && !emailVerified && (
            <label>Email verification code
              <input className="form-control" name="emailCode" inputMode="numeric" autoComplete="one-time-code" maxLength="6" value={code} onChange={event => setCode(event.target.value.replace(/\\D/g, '').slice(0, 6))} placeholder="Enter the 6-digit code" />
              <span className="text-xs text-gray-500">Check your inbox and spam folder. The code expires in five minutes.</span>
              <button type="button" className="btn-secondary mt-2 w-full" onClick={verifyCode} disabled={busy || code.length !== 6}>
                {busy ? 'Verifying…' : 'Verify email'}
              </button>
            </label>
          )}
          {emailVerified && (
            <>
              <p className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">Email address verified. Complete the remaining details below.</p>
              <label>Phone number<input className="form-control" name="phone" type="tel" value={form.phone} onChange={update} required minLength="6" maxLength="40" autoComplete="tel" /></label>
              <label>Create password<input className="form-control" name="password" type="password" value={form.password} onChange={update} required minLength="12" maxLength="128" autoComplete="new-password" /></label>
              <button type="submit" className="btn-primary mt-2 w-full" disabled={busy || !canSubmit}>
                {busy ? 'Submitting application…' : 'Submit application'}
              </button>
            </>
          )}
        </form>
        <p className="mt-6 text-center text-xs text-gray-500">Private OFM registration · Email verification is not account approval · No dashboard access is provided here.</p>
      </div>
    </section>
  </div>;
}
