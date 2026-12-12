import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { register, waitForBackend } from '../api'
import CurrencySelect from '../components/CurrencySelect'
import { DEFAULT_SELLER_CURRENCY } from '../utils/currency'

const roleOptions = [
  { value: 'buyer', label: 'Buyer' },
  { value: 'farmer', label: 'Farmer' },
  { value: 'marketeer', label: 'Marketeer' },
  { value: 'transporter', label: 'Transporter' }
]

const dashboardForRole = {
  buyer: '/buyer-dashboard',
  farmer: '/seller-dashboard',
  marketeer: '/seller-dashboard',
  transporter: '/transporter-dashboard'
}

export default function Register() {
  const [searchParams] = useSearchParams()
  const requestedRole = searchParams.get('role')
  const initialRole = ['farmer', 'marketeer'].includes(requestedRole) ? requestedRole : 'buyer'
  const [form, setForm] = useState({
    name: '', email: '', phone: '', password: '', role: initialRole, defaultCurrency: DEFAULT_SELLER_CURRENCY
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [connectionMessage, setConnectionMessage] = useState('')
  const navigate = useNavigate()
  const isSeller = ['farmer', 'marketeer'].includes(form.role)

  function update(event) {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      setConnectionMessage('')
      await waitForBackend(setConnectionMessage)
      setConnectionMessage('Creating your account…')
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
      setConnectionMessage('')
    }
  }

  return (
    <div className="auth-layout">
      <aside className="auth-story">
        <div className="brand-mark !text-white"><span className="brand-symbol">OFM</span><span>Our Farm Market</span></div>
        <div>
          <div className="hero-eyebrow">Good trade grows together</div>
          <h1>Make room for a better harvest.</h1>
          <p>Join buyers, farmers, marketeers and transporters building more direct connections around fresh produce.</p>
        </div>
        <span className="text-sm text-green-100">Browse public listings before you join.</span>
      </aside>
      <section className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <p className="section-kicker">Create your account</p>
          <h2>Join the market</h2>
          <p className="mb-6 text-sm leading-6 text-gray-600">Tell us a little about yourself to get started.</p>
          {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {connectionMessage && <p role="status" aria-live="polite" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{connectionMessage}</p>}
          <label>Name<input className="form-control" name="name" value={form.name} onChange={update} required autoComplete="name" /></label>
          <label>Email<input className="form-control" name="email" type="email" value={form.email} onChange={update} required autoComplete="email" /></label>
          <label>Phone<input className="form-control" name="phone" type="tel" value={form.phone} onChange={update} required autoComplete="tel" /></label>
          <label>Password<input className="form-control" name="password" type="password" value={form.password} onChange={update} required minLength="8" maxLength="128" autoComplete="new-password" /></label>
          <label>Account type
            <select className="form-control" name="role" value={form.role} onChange={update}>
              {roleOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          {isSeller && <label>Default listing currency
            <CurrencySelect value={form.defaultCurrency} onChange={update} />
          </label>}
          <button type="submit" className="btn-primary mt-2 w-full" disabled={saving}>{saving ? connectionMessage || 'Connecting…' : 'Create account'}</button>
          <p className="mt-5 text-center text-sm text-gray-600">Already a member? <Link to="/login" className="font-bold text-green-800">Sign in</Link></p>
        </form>
      </section>
    </div>
  )
}
