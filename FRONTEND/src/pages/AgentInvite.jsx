import React, { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { acceptAgentInvitation } from '../api'

export default function AgentInvite() {
  const { token } = useParams()
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (form.password !== form.confirmPassword) return setError('The passwords do not match.')
    setBusy(true)
    try {
      const result = await acceptAgentInvitation({ token, name: form.name, email: form.email, phone: form.phone, password: form.password })
      if (result.statusCode >= 400 || !result.message) throw new Error(result.message || 'Registration could not be completed.')
      setDone(true)
    } catch (err) { setError(err.message || 'Registration could not be completed.') }
    finally { setBusy(false) }
  }

  return <main className="page-shell max-w-2xl">
    <section className="surface-card p-5 sm:p-8">
      <p className="section-kicker">OFM · PRIVATE AGENT ONBOARDING</p>
      <h1 className="display-heading text-3xl sm:text-4xl">Agent <em>invitation.</em></h1>
      {done ? <div role="status" className="mt-5 rounded-xl bg-green-50 p-4 text-sm text-green-900"><strong>Registration submitted.</strong><p className="mt-2">Your account is pending administrator approval. You cannot sign in or operate a facility until an OFM administrator activates your account.</p><Link to="/login" className="btn-primary mt-4 inline-flex">Return to sign in</Link></div> : <>
        <p className="mt-3 text-sm leading-6 text-gray-600">Complete your details using the email address to which this invitation was issued. Invitations are single-use and expire after 72 hours. Only an OFM administrator can approve your account.</p>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Full name" value={form.name} onChange={v => setForm({...form,name:v})} />
          <Field label="Invited email address" type="email" value={form.email} onChange={v => setForm({...form,email:v})} />
          <Field label="Phone number" type="tel" value={form.phone} onChange={v => setForm({...form,phone:v})} />
          <span />
          <Field label="Create password (minimum 10 characters)" type="password" value={form.password} onChange={v => setForm({...form,password:v})} />
          <Field label="Confirm password" type="password" value={form.confirmPassword} onChange={v => setForm({...form,confirmPassword:v})} />
          <div className="sm:col-span-2"><button className="btn-primary w-full" disabled={busy}>{busy ? 'Submitting…' : 'Submit agent registration'}</button></div>
        </form>
      </>}
    </section>
  </main>
}
function Field({label,value,onChange,type='text'}) { return <label className="grid gap-1 text-sm font-semibold">{label}<input className="form-control" type={type} value={value} onChange={e=>onChange(e.target.value)} required minLength={type==='password'?10:undefined}/></label> }
