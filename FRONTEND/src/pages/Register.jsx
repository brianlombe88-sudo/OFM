import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { register } from '../api'
const dashboardForRole = {
  buyer: '/buyer-dashboard',
  farmer: '/seller-dashboard',
  marketeer: '/seller-dashboard',
  transporter: '/transporter-dashboard'
}

export default function Register() {
  const [form, setForm] = useState({
    name: '', email: '', phone: '', password: '', role: 'buyer'
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const navigate = useNavigate()

  function update(event) {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const { role, ...details } = form
      const result = await register({ ...details, role })
      if (!result.token) throw new Error(result.message || 'Registration failed.')
      localStorage.setItem('fm_token', result.token)
      localStorage.setItem('fm_user', JSON.stringify(result.user))
      navigate(dashboardForRole[result.user?.role] || '/')
    } catch (requestError) {
      setError(requestError.message || 'Registration failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="auth-layout">
      <aside className="auth-story">
        <div className="brand-mark !text-white"><span className="brand-symbol">OFM</span><span>Our Farm Market</span></div>
        <div>
          <div className="hero-eyebrow">Good trade grows together</div>
          <h1>Make room for a better harvest.</h1>
          <p>Join buyers and connect directly with farmers and market sellers.</p>
        </div>
        <span className="text-sm text-green-100">Browse public listings before you join.</span>
      </aside>
      <section className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <p className="section-kicker">Create your account</p>
          <h2>Join the market</h2>
          <p className="mb-6 text-sm leading-6 text-gray-600">Create your buyer account. Farmer, transporter and facility-agent accounts require a private OFM invitation and administrator approval.</p>
          {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <label>Name<input className="form-control" name="name" value={form.name} onChange={update} required autoComplete="name" /></label>
          <label>Email<input className="form-control" name="email" type="email" value={form.email} onChange={update} required autoComplete="email" /></label>
          <label>Phone<input className="form-control" name="phone" type="tel" value={form.phone} onChange={update} required autoComplete="tel" /></label>
          <label>Password<input className="form-control" name="password" type="password" value={form.password} onChange={update} required minLength="8" maxLength="128" autoComplete="new-password" /></label>
          <button type="submit" className="btn-primary mt-2 w-full" disabled={saving}>{saving ? 'Creating account…' : 'Create account'}</button>
          <p className="mt-5 text-center text-sm text-gray-600">Already a member? <Link to="/login" className="font-bold text-green-800">Sign in</Link></p>
        </form>
      </section>
    </div>
  )
}
