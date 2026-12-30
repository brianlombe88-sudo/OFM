import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { createAdminAccount } from '../api'

export default function AdminAccountProvisioning() {
  const token = localStorage.getItem('fm_token')
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'agent', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      const response = await createAdminAccount(form, token)
      if (!response.user) throw new Error(response.message || 'Account could not be created.')
      setNotice(response.message || 'Account created.')
      setForm({ name: '', email: '', phone: '', role: 'agent', password: '' })
    } catch (err) { setError(err.message || 'Account could not be created.') }
    finally { setBusy(false) }
  }
  return <main className="page-shell">
    <header className="mb-6"><p className="section-kicker">OFM · PRIVATE ADMINISTRATION</p><h1 className="display-heading text-4xl sm:text-5xl">Account <em>provisioning.</em></h1><p className="mt-3 max-w-2xl text-gray-600">Create authorised facility agents, farmers and transporters. Agent accounts must be assigned to a facility before they can perform facility operations.</p></header>
    {error && <div role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    {notice && <div role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">{notice}</div>}
    <section className="surface-card max-w-3xl p-5 sm:p-7">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <Field label="Full name" value={form.name} onChange={v => setForm({ ...form, name: v })} />
        <Field label="Email address" type="email" value={form.email} onChange={v => setForm({ ...form, email: v })} />
        <Field label="Phone number" type="tel" value={form.phone} onChange={v => setForm({ ...form, phone: v })} />
        <label className="grid gap-1 text-sm font-semibold">Account type<select className="form-control" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}><option value="agent">Facility agent</option><option value="farmer">Farmer</option><option value="transporter">Transporter</option></select></label>
        <div className="sm:col-span-2"><Field label="Initial password (set with the account holder)" type="password" value={form.password} onChange={v => setForm({ ...form, password: v })} /></div>
        <div className="sm:col-span-2"><button className="btn-primary" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button></div>
      </form>
      <p className="mt-4 text-xs leading-6 text-gray-500">For security, set the initial password with the account holder present and share it privately. Creating an account does not certify identity, land ownership, farm status or transporter credentials. Verification and approval remain separate administrator responsibilities.</p>
    </section>
    <section className="surface-card mt-5 max-w-3xl p-5"><h2 className="text-lg font-bold">Facility assignment</h2><p className="mt-1 text-sm text-gray-600">After creating an agent, open the storage network to register or manage a facility and assign the agent using their OFM email address.</p><Link className="btn-primary mt-4 inline-flex" to="/storage">Manage storage facilities</Link></section>
  </main>
}
function Field({ label, value, onChange, type = 'text' }) { return <label className="grid gap-1 text-sm font-semibold">{label}<input className="form-control" type={type} value={value} onChange={e => onChange(e.target.value)} minLength={type === 'password' ? 10 : undefined} required /></label> }
