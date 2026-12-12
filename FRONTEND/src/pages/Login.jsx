import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { login, waitForBackend } from '../api'

const dashboardForRole = {
  buyer: '/buyer-dashboard',
  farmer: '/seller-dashboard',
  marketeer: '/seller-dashboard',
  transporter: '/transporter-dashboard',
  admin: '/admin-dashboard'
}

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)
  const [connectionMessage, setConnectionMessage] = useState('')
  const navigate = useNavigate()

  async function submit(event) {
    event.preventDefault()
    setWorking(true)
    setError('')
    try {
      setConnectionMessage('')
      await waitForBackend(setConnectionMessage)
      setConnectionMessage('Signing in…')
      const result = await login({ email, password })
      if (!result.token) throw new Error(result.message || 'Login failed.')
      localStorage.setItem('fm_token', result.token)
      localStorage.setItem('fm_user', JSON.stringify(result.user))
      navigate(dashboardForRole[result.user?.role] || '/')
    } catch (requestError) {
      setError(requestError.message || 'Login failed. Please try again.')
    } finally {
      setWorking(false)
      setConnectionMessage('')
    }
  }

  return (
    <div className="auth-layout">
      <aside className="auth-story">
        <div className="brand-mark !text-white"><span className="brand-symbol">OFM</span><span>Our Farm Market</span></div>
        <div>
          <div className="hero-eyebrow">Good food begins at the farm</div>
          <h1>Closer to the people who grow it.</h1>
          <p>Discover fresh harvests, stay on top of orders and grow your business in a marketplace built around agriculture.</p>
        </div>
        <Link to="/market" className="font-semibold text-white underline underline-offset-4">Explore the public marketplace</Link>
      </aside>
      <section className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <p className="section-kicker">Welcome back</p>
          <h2>Sign in to OFM</h2>
          <p className="mb-6 text-sm leading-6 text-gray-600">Continue to your marketplace workspace.</p>
          {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {connectionMessage && <p role="status" aria-live="polite" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{connectionMessage}</p>}
          <label>Email<input className="form-control" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required /></label>
          <label>Password<input className="form-control" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
          <button type="submit" className="btn-primary mt-2 w-full" disabled={working}>{working ? connectionMessage || 'Connecting…' : 'Sign in'}</button>
          <p className="mt-5 text-center text-sm text-gray-600">New to OFM? <Link to="/register" className="font-bold text-green-800">Create an account</Link></p>
        </form>
      </section>
    </div>
  )
}
