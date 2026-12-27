import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { bootstrapOwner } from '../api'

export default function OwnerSetup() {
  const [setupKey, setSetupKey] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)
  const navigate = useNavigate()

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (password.length < 12) return setError('Use a password with at least 12 characters.')
    if (password !== confirmPassword) return setError('The passwords do not match.')
    setWorking(true)
    try {
      const result = await bootstrapOwner({ setupKey, password })
      if (!result.token || result.user?.role !== 'admin') throw new Error(result.message || 'Private setup could not be completed.')
      localStorage.setItem('fm_token', result.token)
      localStorage.setItem('fm_user', JSON.stringify(result.user))
      setSetupKey('')
      setPassword('')
      setConfirmPassword('')
      navigate('/admin-dashboard', { replace: true })
    } catch (requestError) {
      setError(requestError.message || 'Private setup could not be completed.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="auth-layout">
      <aside className="auth-story">
        <div className="brand-mark !text-white"><span className="brand-symbol">OFM</span><span>Our Farm Market</span></div>
        <div>
          <div className="hero-eyebrow">Private owner access</div>
          <h1>Your marketplace. Your control.</h1>
          <p>This one-time setup creates the private OFM owner account. It is not part of public registration.</p>
        </div>
        <Link to="/" className="font-semibold text-white underline underline-offset-4">Return to OFM</Link>
      </aside>
      <section className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <p className="section-kicker">Restricted setup</p>
          <h2>Create owner access</h2>
          <p className="mb-6 text-sm leading-6 text-gray-600">Enter the private setup key configured by the OFM administrator, then choose a strong password. This page does not ask for your email or phone number.</p>
          {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <label>One-time setup key<input className="form-control" type="password" autoComplete="off" value={setupKey} onChange={event => setSetupKey(event.target.value)} required /></label>
          <label>New password<input className="form-control" type="password" autoComplete="new-password" minLength={12} maxLength={128} value={password} onChange={event => setPassword(event.target.value)} required /></label>
          <label>Confirm password<input className="form-control" type="password" autoComplete="new-password" minLength={12} maxLength={128} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required /></label>
          <button type="submit" className="btn-primary mt-2 w-full" disabled={working}>{working ? 'Securing owner account…' : 'Create private owner account'}</button>
          <p className="mt-5 text-center text-xs text-gray-500">This setup can succeed only once, and only when no admin account exists.</p>
        </form>
      </section>
    </div>
  )
}
