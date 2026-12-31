import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { verifyEmail, resendEmailVerification } from '../api'

const dashboardForRole = {
  buyer: '/buyer-dashboard',
  farmer: '/seller-dashboard',
  marketeer: '/seller-dashboard',
  transporter: '/transporter-dashboard',
  admin: '/admin-dashboard'
}

export default function VerifyEmail() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [email, setEmail] = useState(params.get('email') || '')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await verifyEmail(email.trim(), code.trim())
      if (!result.token) throw new Error(result.message || 'Email verification failed.')
      localStorage.setItem('fm_token', result.token)
      localStorage.setItem('fm_user', JSON.stringify(result.user))
      const nextPath = ['farmer', 'marketeer', 'transporter'].includes(result.user?.role) && !result.user?.isIdVerified
        ? '/identity-verification'
        : dashboardForRole[result.user?.role] || '/'
      navigate(nextPath)
    } catch (err) {
      setError(err.message || 'Email verification failed.')
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await resendEmailVerification(email.trim())
      setNotice(result.message || 'If the account needs verification, a new code has been sent.')
    } catch (err) {
      setError(err.message || 'A new code could not be sent.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-layout">
      <aside className="auth-story">
        <div className="brand-mark !text-white"><span className="brand-symbol">OFM</span><span>Our Farm Market</span></div>
        <div>
          <div className="hero-eyebrow">One more step</div>
          <h1>Confirm your email. Join the market.</h1>
          <p>Verifying your email helps protect OFM accounts and the people trading through the marketplace.</p>
        </div>
        <Link to="/market" className="font-semibold text-white underline underline-offset-4">Explore the public marketplace</Link>
      </aside>
      <section className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <p className="section-kicker">Account security</p>
          <h2>Check your inbox</h2>
          <p className="mb-6 text-sm leading-6 text-gray-600">Enter the six-digit code sent to your email address. It expires after five minutes.</p>
          {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {notice && <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
          <label>Email address<input className="form-control" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required /></label>
          <label>Six-digit code<input className="form-control" inputMode="numeric" autoComplete="one-time-code" maxLength="6" pattern="[0-9]{6}" value={code} onChange={event => setCode(event.target.value.slice(0, 6))} required /></label>
          <button type="submit" className="btn-primary mt-2 w-full" disabled={busy || code.length !== 6}>{busy ? 'Verifying…' : 'Verify email and continue'}</button>
          <button type="button" className="mt-3 w-full text-sm font-semibold text-green-800" onClick={resend} disabled={busy}>Resend verification code</button>
          <p className="mt-5 text-center text-sm text-gray-600">Already verified? <Link to="/login" className="font-bold text-green-800">Sign in</Link></p>
        </form>
      </section>
    </div>
  )
}
