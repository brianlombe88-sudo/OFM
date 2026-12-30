import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  getAgentDashboard, createAgentAccount, updateStorageRequest,
  recordStorageFee, confirmStoragePayment, createAgentInvitation
} from '../api'
import './AgentDashboard.css'

const token = () => localStorage.getItem('fm_token')
const money = (amount, currency) => `${currency || 'ZMW'} ${Number(amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const date = value => value ? new Date(value).toLocaleString() : '—'

export default function AgentDashboard() {
  const navigate = useNavigate()
  const authToken = token()
  const [data, setData] = useState({ summary: {}, facilities: [], requests: [] })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [account, setAccount] = useState({ name: '', email: '', phone: '', role: 'farmer', password: '' })
  const [feeForms, setFeeForms] = useState({})
  const [paymentForms, setPaymentForms] = useState({})
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteLink, setInviteLink] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const result = await getAgentDashboard(authToken)
      if (result.message) throw new Error(result.message)
      setData({ summary: result.summary || {}, facilities: result.facilities || [], requests: result.requests || [] })
    } catch (err) {
      setError(err.message || 'Agent workspace could not be loaded.')
    } finally { setLoading(false) }
  }, [authToken])

  useEffect(() => {
    if (!authToken) { navigate('/login'); return }
    load()
  }, [authToken, navigate, load])

  async function run(id, action, callback) {
    setBusy(id); setError(''); setNotice('')
    try {
      const result = await callback()
      if (result.message && !result.request && !result.user) throw new Error(result.message)
      setNotice(result.message || 'Update recorded.')
      await load()
    } catch (err) { setError(err.message || 'The action could not be completed.') }
    finally { setBusy('') }
  }

  async function createAccount(event) {
    event.preventDefault()
    await run('account', 'create', async () => {
      const result = await createAgentAccount(account, authToken)
      if (!result.user) throw new Error(result.message || 'Account could not be created.')
      setAccount({ name: '', email: '', phone: '', role: 'farmer', password: '' })
      return result
    })
  }

  async function inviteAgent(event) {
    event.preventDefault()
    setBusy('invite'); setError(''); setNotice(''); setInviteLink('')
    try { const result = await createAgentInvitation(inviteEmail, authToken); if (!result.invitation?.token) throw new Error(result.message || 'Invitation could not be created.'); setInviteLink(window.location.origin + '/agent-invite/' + result.invitation.token); setInviteEmail(''); setNotice(result.message || 'Invitation link created.') }
    catch (err) { setError(err.message || 'Invitation could not be created.') }
    finally { setBusy('') }
  }

  const updateFee = (id, field, value) => setFeeForms(current => ({ ...current, [id]: { amount: '', currency: 'ZMW', description: 'Temporary produce storage', storageDays: '1', ...(current[id] || {}), [field]: value } }))
  const updatePayment = (id, field, value) => setPaymentForms(current => ({ ...current, [id]: { amount: '', method: 'cash', reference: '', note: '', ...(current[id] || {}), [field]: value } }))

  if (loading) return <main className="agent-shell"><div className="agent-loading">Preparing your facility workspace…</div></main>

  return <main className="agent-shell">
    <header className="agent-hero">
      <div><span className="agent-eyebrow">OFM · FACILITY OPERATIONS</span><h1>Agent <em>workspace.</em></h1><p>Manage your assigned facilities, account onboarding, produce intake, collection and facility charges.</p></div>
      <div className="agent-hero-mark" aria-hidden="true">OFM</div>
    </header>
    {error && <div className="agent-message error" role="alert">{error}</div>}
    {notice && <div className="agent-message success" role="status">{notice}</div>}

    <section className="agent-kpis">
      <Metric label="Assigned facilities" value={data.summary.facilities} />
      <Metric label="Awaiting review" value={data.summary.awaitingReview} />
      <Metric label="Goods in storage" value={data.summary.stored} />
      <Metric label="Facility charges due" value={data.summary.paymentsDue} />
    </section>

    <section className="agent-panel">
      <div className="agent-panel-heading"><div><span className="agent-eyebrow">AGENT INVITATIONS</span><h2>Invite another agent</h2><p>Only approved agents can issue invitations. Every invited account remains inactive until an administrator approves it.</p></div></div>
      <form className="agent-form-grid" onSubmit={inviteAgent}><Field label="Prospective agent email" type="email" value={inviteEmail} onChange={setInviteEmail} required /><div className="agent-form-action"><button className="agent-primary" disabled={busy==='invite'}>{busy==='invite'?'Creating…':'Create private invitation'}</button></div></form>
      {inviteLink&&<div className="agent-reference mt-3"><p>Invitation link · expires in 72 hours</p><input className="form-control mt-2" readOnly value={inviteLink}/><button type="button" className="agent-secondary mt-2" onClick={()=>navigator.clipboard?.writeText(inviteLink)}>Copy link to share</button></div>}
    </section>

    <section className="agent-panel">
      <div className="agent-panel-heading"><div><span className="agent-eyebrow">ACCOUNT ONBOARDING</span><h2>Register a farmer or transporter</h2><p>Create accounts only after checking the person's details and confirming their consent.</p></div></div>
      <form className="agent-form-grid" onSubmit={createAccount}>
        <Field label="Full name" value={account.name} onChange={v => setAccount({ ...account, name: v })} required />
        <Field label="Email address" type="email" value={account.email} onChange={v => setAccount({ ...account, email: v })} required />
        <Field label="Phone number" type="tel" value={account.phone} onChange={v => setAccount({ ...account, phone: v })} required />
        <label>Account type<select value={account.role} onChange={e => setAccount({ ...account, role: e.target.value })}><option value="farmer">Farmer</option><option value="transporter">Transporter</option></select></label>
        <Field label="Initial password (set with the account holder)" type="password" value={account.password} onChange={v => setAccount({ ...account, password: v })} required />
        <div className="agent-form-action"><button className="agent-primary" disabled={busy === 'account'}>{busy === 'account' ? 'Creating account…' : 'Create account'}</button></div>
      </form>
      <p className="agent-note">Farmer and transporter accounts are created only after checking the person's details and consent. Identity verification and final seller/transporter permissions remain separate administrator responsibilities.</p>
    </section>

    <section className="agent-panel">
      <div className="agent-panel-heading"><div><span className="agent-eyebrow">YOUR LOCATIONS</span><h2>Assigned facilities</h2><p>Register a new facility through the storage network. Your submission remains pending until an administrator approves it.</p></div><Link to="/storage" className="agent-text-link">Register / manage facilities</Link></div>
      {data.facilities.length ? <div className="agent-facility-grid">{data.facilities.map(f => <article className="agent-facility" key={f._id}><span className={'agent-status ' + f.status}>{f.status}</span><h3>{f.name}</h3><p>{f.marketName}</p><small>{f.location?.town}, {f.location?.district}, {f.location?.province}</small><div className="agent-capacity"><span>Available capacity</span><strong>{Math.max(0, Number(f.capacity || 0) - Number(f.reservedCapacity || 0)).toLocaleString()} / {Number(f.capacity || 0).toLocaleString()} {f.capacityUnit}</strong></div></article>)}</div> : <div className="agent-empty">No facilities are assigned to this account yet. Ask an administrator to assign you to a verified facility.</div>}
    </section>

    <section className="agent-panel">
      <div className="agent-panel-heading"><div><span className="agent-eyebrow">STORAGE OPERATIONS</span><h2>Produce intake & collection</h2><p>Every status change is recorded with your account and timestamp.</p></div><button className="agent-secondary" onClick={load}>Refresh</button></div>
      {data.requests.length ? <div className="agent-request-list">{data.requests.map(request => {
        const fee = feeForms[request._id] || { amount: '', currency: 'ZMW', description: 'Temporary produce storage', storageDays: '1' }
        const payment = paymentForms[request._id] || { amount: '', method: 'cash', reference: '', note: '' }
        const paid = (request.storagePayments || []).reduce((sum, item) => sum + Number(item.amount || 0), 0)
        const balance = Math.max(0, Number(request.storageFee?.amount || 0) - paid)
        const actions = request.status === 'requested' ? [['approve','Approve storage'],['reject','Decline']] : request.status === 'approved' ? [['receive','Confirm goods received']] : request.status === 'received' ? [['store','Mark goods stored']] : request.status === 'stored' ? [['dispatch','Mark dispatched'],['collect','Confirm buyer collection']] : request.status === 'dispatched' ? [['collect','Confirm buyer collection']] : []
        return <article className="agent-request" key={request._id}>
          <div className="agent-request-top"><div><span className="agent-eyebrow">{request.productTitle}</span><h3>{Number(request.quantity).toLocaleString()} {request.unit}</h3><p>{request.facility?.name} · {request.facility?.marketName}</p></div><span className="agent-status">{request.status.replaceAll('_',' ')}</span></div>
          <div className="agent-request-meta"><span>Buyer <strong>{request.buyer?.name || '—'}</strong></span><span>Seller <strong>{request.seller?.name || '—'}</strong></span><span>Order <strong>#{String(request.order?._id || request.order || '').slice(-8).toUpperCase()}</strong></span><span>Updated <strong>{date(request.updatedAt)}</strong></span></div>
          {request.collectionReference && <div className="agent-reference">Collection reference <strong>{request.collectionReference}</strong></div>}
          {actions.length > 0 && <div className="agent-actions">{actions.map(([action, label]) => <button key={action} className={action === 'reject' ? 'agent-secondary' : 'agent-primary'} disabled={busy === request._id} onClick={() => run(request._id, action, () => updateStorageRequest(request._id, action, '', authToken))}>{busy === request._id ? 'Saving…' : label}</button>)}</div>}
          {['stored','dispatched','collected'].includes(request.status) && <div className="agent-finance-grid">
            <form className="agent-subform" onSubmit={event => { event.preventDefault(); run(request._id, 'fee', () => recordStorageFee(request._id, fee, authToken)); }}>
              <h4>{request.storageFee?.amount ? 'Recorded facility charge' : 'Record storage charge'}</h4>
              {request.storageFee?.amount ? <p className="agent-balance">{money(request.storageFee.amount, request.storageFee.currency)} · {request.storageFee.storageDays} day(s)<br /><small>{request.storageFee.description}</small></p> : <>
                <Field label="Amount" type="number" value={fee.amount} onChange={v => updateFee(request._id,'amount',v)} required />
                <div className="agent-inline-fields"><label>Currency<select value={fee.currency} onChange={e => updateFee(request._id,'currency',e.target.value)}>{['ZMW','USD','ZAR','BWP'].map(c => <option key={c}>{c}</option>)}</select></label><Field label="Storage days" type="number" value={fee.storageDays} onChange={v => updateFee(request._id,'storageDays',v)} required /></div>
                <Field label="Charge description" value={fee.description} onChange={v => updateFee(request._id,'description',v)} required />
                <button className="agent-secondary" disabled={busy === request._id}>Save facility charge</button>
              </>}
            </form>
            <form className="agent-subform" onSubmit={event => { event.preventDefault(); run(request._id, 'payment', () => confirmStoragePayment(request._id, { ...payment, currency: request.storageFee?.currency }, authToken)); }}>
              <h4>Payment confirmation</h4>
              {request.storageFee?.amount ? <p className="agent-balance">Outstanding: <strong>{money(balance, request.storageFee.currency)}</strong><br /><small>Status: {request.storagePaymentStatus || 'unpaid'}</small></p> : <p className="agent-note">Record the storage charge before accepting payment.</p>}
              <Field label="Amount received" type="number" value={payment.amount} onChange={v => updatePayment(request._id,'amount',v)} required />
              <div className="agent-inline-fields"><label>Method<select value={payment.method} onChange={e => updatePayment(request._id,'method',e.target.value)}><option value="cash">Cash</option><option value="mobile_money">Mobile money</option><option value="bank_transfer">Bank transfer</option></select></label><Field label="Reference (required except cash)" value={payment.reference} onChange={v => updatePayment(request._id,'reference',v)} /></div>
              <button className="agent-primary" disabled={busy === request._id || !request.storageFee?.amount || balance <= 0}>Confirm payment received</button>
              {(request.storagePayments || []).length > 0 && <details className="agent-history"><summary>Payment history ({request.storagePayments.length})</summary>{request.storagePayments.map(p => <p key={p._id}>{money(p.amount,p.currency)} · {p.method.replace('_',' ')} · {date(p.receivedAt)} {p.reference ? '· '+p.reference : ''}</p>)}</details>}
            </form>
          </div>}
          <details className="agent-history"><summary>Activity history ({(request.events || []).length})</summary>{(request.events || []).map((event,index) => <p key={event._id || index}><strong>{event.status.replaceAll('_',' ')}</strong> · {date(event.at)} {event.note ? '· '+event.note : ''}</p>)}</details>
        </article>
      })}</div> : <div className="agent-empty">No storage requests are assigned to your facilities yet.</div>}
    </section>
    <p className="agent-disclaimer">Payment confirmations are manual records of money physically received by the facility agent. They do not process online payments, transfer money or mark the underlying produce order as paid.</p>
  </main>
}

function Metric({ label, value }) { return <article className="agent-metric"><span>{label}</span><strong>{Number(value || 0).toLocaleString()}</strong></article> }
function Field({ label, value, onChange, type = 'text', required = false }) { return <label>{label}<input type={type} value={value} onChange={e => onChange(e.target.value)} required={required} min={type === 'number' ? '0.01' : undefined} minLength={type === 'password' ? 10 : undefined} step={type === 'number' ? '0.01' : undefined} /></label> }
