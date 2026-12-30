import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { createAdminAccount, createAgentInvitation } from '../api'

export default function AdminAccountProvisioning() {
  const token = localStorage.getItem('fm_token')
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'agent', password: '', approveImmediately: false })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteLink, setInviteLink] = useState('')
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      const response = await createAdminAccount(form, token)
      if (!response.user) throw new Error(response.message || 'Account could not be created.')
      setNotice(response.message || 'Account created.')
      setForm({ name: '', email: '', phone: '', role: 'agent', password: '', approveImmediately: false })
    } catch (err) { setError(err.message || 'Account could not be created.') }
    finally { setBusy(false) }
  }
  async function invite(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice(''); setInviteLink('')
    try { const result = await createAgentInvitation(inviteEmail, token); if (!result.invitation?.token) throw new Error(result.message || 'Invitation could not be created.'); setInviteLink(window.location.origin + '/agent-invite/' + result.invitation.token); setNotice(result.message); setInviteEmail('') }
    catch (err) { setError(err.message || 'Invitation could not be created.') }
    finally { setBusy(false) }
  }
  return <main className="page-shell">
    <header className="mb-6"><p className="section-kicker">OFM · PRIVATE ADMINISTRATION</p><h1 className="display-heading text-4xl sm:text-5xl">Account <em>provisioning.</em></h1><p className="mt-3 max-w-2xl text-gray-600">Create authorised facility agents, farmers and transporters. Agent accounts created here remain inactive until an administrator approves them. Agents cannot sign in before activation.</p></header>
    {error && <div role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    {notice && <div role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">{notice}</div>}
    <section className="surface-card mb-5 max-w-3xl p-5 sm:p-7"><h2 className="text-xl font-bold">Invite an agent</h2><p className="mt-1 text-sm text-gray-600">Create a private, single-use link tied to the agent's email. Share the link with that person. The account remains inactive until you approve it.</p><form onSubmit={invite} className="mt-4 flex flex-col gap-3 sm:flex-row"><input className="form-control flex-1" type="email" placeholder="Agent email address" value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)} required/><button className="btn-primary" disabled={busy}>{busy?'Creating…':'Create invitation link'}</button></form>{inviteLink&&<div className="mt-4 rounded-xl bg-green-50 p-3"><p className="text-sm font-semibold text-green-900">Invitation link ready · expires in 72 hours</p><input className="form-control mt-2" readOnly value={inviteLink}/><button type="button" className="btn-secondary mt-2" onClick={()=>navigator.clipboard?.writeText(inviteLink)}>Copy invitation link</button></div>}<Link to="/admin-agent-approvals" className="btn-secondary mt-4 inline-flex">Review pending agent registrations</Link></section>
    <section className="surface-card max-w-3xl p-5 sm:p-7">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <Field label="Full name" value={form.name} onChange={v => setForm({ ...form, name: v })} />
        <Field label="Email address" type="email" value={form.email} onChange={v => setForm({ ...form, email: v })} />
        <Field label="Phone number" type="tel" value={form.phone} onChange={v => setForm({ ...form, phone: v })} />
        <label className="grid gap-1 text-sm font-semibold">Account type<select className="form-control" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}><option value="agent">Facility agent</option><option value="farmer">Farmer</option><option value="transporter">Transporter</option></select></label>
        <div className="sm:col-span-2"><Field label="Initial password (set with the account holder)" type="password" value={form.password} onChange={v => setForm({ ...form, password: v })} /></div>
        {form.role === 'agent' && <label className="sm:col-span-2 flex items-start gap-2 text-sm"><input type="checkbox" checked={form.approveImmediately} onChange={e => setForm({ ...form, approveImmediately: e.target.checked })} className="mt-1"/><span><strong>Approve and activate immediately</strong><small className="block text-gray-600">Only administrators can select this. Leave unchecked to create a pending agent for later review.</small></span></label>}
        <div className="sm:col-span-2"><button className="btn-primary" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button></div>
      </form>
      <p className="mt-4 text-xs leading-6 text-gray-500">For security, set the initial password with the account holder present and share it privately. Creating an account does not certify identity, land ownership, farm status or transporter credentials. Verification and approval remain separate administrator responsibilities.</p>
    </section>
    <section className="surface-card mt-5 max-w-3xl p-5"><h2 className="text-lg font-bold">Facility assignment</h2><p className="mt-1 text-sm text-gray-600">After creating an agent, open the storage network to register or manage a facility and assign the agent using their OFM email address.</p><Link className="btn-primary mt-4 inline-flex" to="/storage">Manage storage facilities</Link></section>
  </main>
}
function Field({ label, value, onChange, type = 'text' }) { return <label className="grid gap-1 text-sm font-semibold">{label}<input className="form-control" type={type} value={value} onChange={e => onChange(e.target.value)} minLength={type === 'password' ? 10 : undefined} required /></label> }
