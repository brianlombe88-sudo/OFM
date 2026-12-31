import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  getOrders, getStorageFacilities, getManagedStorageFacilities, getMyStorageFacilities,
  getStorageRequests, createStorageRequest, updateStorageRequest,
  createStorageFacility, updateStorageFacility
} from '../api'

const statusText = {
  requested: 'Awaiting facility review', approved: 'Approved · awaiting delivery',
  received: 'Received by facility', stored: 'Stored · ready for collection',
  collected: 'Collected', rejected: 'Declined', cancelled: 'Cancelled'
}
const eligible = ['processing', 'ready']

function currentUser() {
  try { return JSON.parse(localStorage.getItem('fm_user') || 'null') }
  catch { return null }
}

export default function StorageNetwork() {
  const [searchParams] = useSearchParams()
  const requestedOrderId = searchParams.get('order') || ''
  const token = localStorage.getItem('fm_token')
  const user = currentUser()
  const role = user?.role || ''
  const isAdmin = role === 'admin'
  const isAgent = Boolean(user?.isFacilityAgent) || role === 'facility_agent'
  const isBuyer = role === 'buyer'
  const [facilities, setFacilities] = useState([])
  const [orders, setOrders] = useState([])
  const [requests, setRequests] = useState([])
  const [form, setForm] = useState({ orderId: requestedOrderId, facilityId: '', buyerNote: '' })
  const [facilityForm, setFacilityForm] = useState({
    name: '', marketName: '', province: '', district: '', town: '',
    address: '', contactPhone: '', capacity: '', capacityUnit: 'kg', agentEmail: ''
  })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    if (!token) { setLoading(false); return }
    setLoading(true)
    setError('')
    try {
      const requestResult = await getStorageRequests(token)
      if (requestResult.message) throw new Error(requestResult.message)
      setRequests(requestResult.requests || [])
      if (isAdmin) {
        const facilityResult = await getManagedStorageFacilities(token)
        if (facilityResult.message) throw new Error(facilityResult.message)
        setFacilities(facilityResult.facilities || [])
      } else if (isAgent) {
        const facilityResult = await getMyStorageFacilities(token)
        if (facilityResult.message) throw new Error(facilityResult.message)
        let assigned = facilityResult.facilities || []
        if (isBuyer) {
          const [publicResult, orderResult] = await Promise.all([getStorageFacilities(), getOrders('buyer', token)])
          const byId = new Map([...assigned, ...(publicResult.facilities || [])].map(item => [item._id, item]))
          assigned = Array.from(byId.values())
          setOrders((orderResult.orders || []).filter(order => eligible.includes(order.status) && order.deliveryMethod === 'pickup'))
        }
        setFacilities(assigned)
      } else {
        const facilityResult = await getStorageFacilities()
        setFacilities(facilityResult.facilities || [])
        if (isBuyer) {
          const orderResult = await getOrders('buyer', token)
          setOrders((orderResult.orders || []).filter(order => eligible.includes(order.status) && order.deliveryMethod === 'pickup'))
        }
      }
    } catch (err) {
      setError(err.message || 'Storage information could not be loaded.')
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [token, role])

  async function submitStorage(event) {
    event.preventDefault()
    setBusy('request'); setError(''); setNotice('')
    try {
      const result = await createStorageRequest(form, token)
      if (!result.request) throw new Error(result.message || 'Storage request could not be submitted.')
      setNotice(result.message || 'Storage request submitted.')
      setForm(current => ({ ...current, buyerNote: '' }))
      await load()
    } catch (err) { setError(err.message || 'Storage request could not be submitted.') }
    finally { setBusy('') }
  }

  async function actOnRequest(id, action) {
    setBusy(id); setError(''); setNotice('')
    try {
      const result = await updateStorageRequest(id, action, '', token)
      if (!result.request) throw new Error(result.message || 'Storage update failed.')
      setNotice(result.message || 'Storage request updated.')
      await load()
    } catch (err) { setError(err.message || 'Storage update failed.') }
    finally { setBusy('') }
  }

  async function registerFacility(event) {
    event.preventDefault()
    setBusy('facility'); setError(''); setNotice('')
    try {
      const result = await createStorageFacility(facilityForm, token)
      if (!result.facility) throw new Error(result.message || 'Facility could not be registered.')
      setNotice(result.message || 'Facility registered.')
      setFacilityForm({ name: '', marketName: '', province: '', district: '', town: '', address: '', contactPhone: '', capacity: '', capacityUnit: 'kg', agentEmail: '' })
      await load()
    } catch (err) { setError(err.message || 'Facility could not be registered.') }
    finally { setBusy('') }
  }

  async function changeFacilityStatus(id, status) {
    const reason = window.prompt('Record why this facility status is changing (at least 8 characters):')
    if (!reason || reason.trim().length < 8) return
    setBusy(id); setError(''); setNotice('')
    try {
      const result = await updateStorageFacility(id, { status, reason }, token)
      if (!result.facility) throw new Error(result.message || 'Facility status could not be changed.')
      setNotice(result.message || 'Facility updated.')
      await load()
    } catch (err) { setError(err.message || 'Facility update failed.') }
    finally { setBusy('') }
  }

  async function assignFacilityAgent(id) {
    const agentEmail = window.prompt('Enter the email of an active, administrator-approved OFM Agent:')
    if (!agentEmail || !agentEmail.trim()) return
    const reason = window.prompt('Record why this agent is being assigned (at least 8 characters):')
    if (!reason || reason.trim().length < 8) return
    setBusy(id); setError(''); setNotice('')
    try {
      const result = await updateStorageFacility(id, { agentEmail: agentEmail.trim(), reason }, token)
      if (!result.facility) throw new Error(result.message || 'Agent could not be assigned.')
      setNotice(result.message || 'Facility agent assigned.')
      await load()
    } catch (err) { setError(err.message || 'Agent assignment failed.') }
    finally { setBusy('') }
  }

  async function removeFacilityAgent(id) {
    const reason = window.prompt('Record why this agent assignment is being removed (at least 8 characters):')
    if (!reason || reason.trim().length < 8) return
    setBusy(id); setError(''); setNotice('')
    try {
      const result = await updateStorageFacility(id, { removeAgent: true, reason }, token)
      if (!result.facility) throw new Error(result.message || 'Agent assignment could not be removed.')
      setNotice(result.message || 'Facility agent assignment removed.')
      await load()
    } catch (err) { setError(err.message || 'Agent removal failed.') }
    finally { setBusy('') }
  }

  if (!token) return <div className="page-shell"><div className="surface-card p-8 text-center"><h1 className="display-heading text-3xl">Storage & collection</h1><p className="mt-2 text-gray-600">Sign in to request or manage temporary produce storage.</p><Link className="btn-primary mt-4 inline-flex" to="/login">Sign in</Link></div></div>

  return <div className="page-shell">
    <header className="mb-6">
      <p className="section-kicker">OFM logistics network</p>
      <h1 className="display-heading text-4xl sm:text-5xl">Storage & collection</h1>
      <p className="mt-2 max-w-3xl text-gray-600">Request temporary storage for an eligible pickup order, then collect it from the participating market facility when convenient.</p>
    </header>

    <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <strong>Important:</strong> OFM is building a network of participating facilities. Only facilities verified and activated by an OFM administrator appear as available. A listing here is not a claim that OFM owns the facility.
    </div>
    {notice && <div role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">{notice}</div>}
    {error && <div role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}

    {isAdmin && <section className="surface-card mb-6 p-5">
      <p className="section-kicker">Administration</p><h2 className="mb-2 text-xl font-bold">Register a verified participating facility</h2><p className="mb-4 text-sm text-gray-600">Only register a site after checking its location, operator and stated capacity. Administrator-created facilities become active immediately.</p>
      <form onSubmit={registerFacility} className="grid gap-3 sm:grid-cols-2">
        <Field label="Facility name" value={facilityForm.name} onChange={v => setFacilityForm({...facilityForm,name:v})} required />
        <Field label="Market name" value={facilityForm.marketName} onChange={v => setFacilityForm({...facilityForm,marketName:v})} required />
        <Field label="Province" value={facilityForm.province} onChange={v => setFacilityForm({...facilityForm,province:v})} required />
        <Field label="District" value={facilityForm.district} onChange={v => setFacilityForm({...facilityForm,district:v})} required />
        <Field label="Town" value={facilityForm.town} onChange={v => setFacilityForm({...facilityForm,town:v})} required />
        <Field label="Physical address / market section" value={facilityForm.address} onChange={v => setFacilityForm({...facilityForm,address:v})} required />
        <Field label="Contact phone (optional)" value={facilityForm.contactPhone} onChange={v => setFacilityForm({...facilityForm,contactPhone:v})} />
        <Field label="Approved facility agent email (optional)" value={facilityForm.agentEmail} onChange={v => setFacilityForm({...facilityForm,agentEmail:v})} type="email" />
        <label className="grid gap-1 text-sm font-semibold">Storage capacity
          <input className="form-control" type="number" min="0.01" step="0.01" value={facilityForm.capacity} onChange={e => setFacilityForm({...facilityForm,capacity:e.target.value})} required />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Capacity unit
          <select className="form-control" value={facilityForm.capacityUnit} onChange={e => setFacilityForm({...facilityForm,capacityUnit:e.target.value})}>
            {['kg','tonnes','crates','bags','boxes','units'].map(unit => <option key={unit}>{unit}</option>)}
          </select>
        </label>
        <div className="sm:col-span-2"><button className="btn-primary" disabled={busy === 'facility'}>{busy === 'facility' ? 'Registering…' : 'Register and activate facility'}</button></div>
      </form>
    </section>}

    {isBuyer && <section className="surface-card mb-6 p-5">
      <p className="section-kicker">Buyer service</p><h2 className="mb-3 text-xl font-bold">Request temporary storage</h2>
      {orders.length === 0 ? <p className="text-sm text-gray-600">You have no eligible pickup orders yet. A seller must first accept and start preparing an order before storage can be requested. <Link className="font-semibold text-green-800 underline" to="/orders">View your orders</Link>.</p> :
        facilities.length === 0 ? <p className="text-sm text-gray-600">There are currently no activated facilities accepting storage requests. Please check again later.</p> :
        <form onSubmit={submitStorage} className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Eligible order
            <select className="form-control" value={form.orderId} onChange={e => setForm({...form,orderId:e.target.value})} required>
              <option value="">Choose an order</option>
              {orders.map(order => <option key={order._id} value={order._id}>{order.productSnapshot?.title || order.product?.title || 'Produce'} · {order.quantity} {order.productSnapshot?.unit || order.product?.unit || 'units'} · #{String(order._id).slice(-8).toUpperCase()}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Participating facility
            <select className="form-control" value={form.facilityId} onChange={e => setForm({...form,facilityId:e.target.value})} required>
              <option value="">Choose a facility</option>
              {facilities.map(facility => <option key={facility._id} value={facility._id}>{facility.name} · {facility.marketName}, {facility.location?.town} · {facility.capacityUnit} capacity</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Note to facility (optional)
            <textarea className="form-control" rows="2" maxLength="500" value={form.buyerNote} onChange={e => setForm({...form,buyerNote:e.target.value})} placeholder="Any handling or collection details…" />
          </label>
          <div className="sm:col-span-2"><button className="btn-primary" disabled={busy === 'request'}>{busy === 'request' ? 'Sending…' : 'Send storage request'}</button></div>
        </form>}
    </section>}

    {loading ? <div className="surface-card p-8 text-center text-gray-600">Loading storage network…</div> : <>
      {(isAdmin || isAgent || isBuyer || ['farmer','marketeer'].includes(role)) && <section className="mb-6">
        <div className="mb-3"><p className="section-kicker">{isAdmin ? 'Facility register' : isAgent ? 'Your assigned sites' : 'Participating sites'}</p><h2 className="text-2xl font-bold">Facilities</h2></div>
        {facilities.length ? <div className="grid gap-3 md:grid-cols-2">
          {facilities.map(facility => <article key={facility._id} className="surface-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-bold">{facility.name}</h3><p className="text-sm text-gray-600">{facility.marketName}</p></div><span className={'status-pill' + (facility.status === 'active' ? '' : ' danger')}>{facility.status}</span></div>
            <p className="mt-3 text-sm text-gray-700">{facility.location?.address}, {facility.location?.town}, {facility.location?.district}, {facility.location?.province}</p>
            <p className="mt-2 text-sm text-gray-600">Capacity: {Math.max(0, Number(facility.capacity || 0) - Number(facility.reservedCapacity || 0)).toLocaleString()} / {Number(facility.capacity || 0).toLocaleString()} {facility.capacityUnit} available</p>
            {facility.contactPhone && <p className="mt-1 text-sm text-gray-600">Contact: {facility.contactPhone}</p>}
            {isAdmin && <div className="mt-4 flex flex-wrap gap-2">
              {facility.status !== 'active' && <button className="btn-primary" disabled={busy === facility._id} onClick={() => changeFacilityStatus(facility._id,'active')}>Activate after verification</button>}
              {facility.status === 'active' && <button className="btn-secondary" disabled={busy === facility._id} onClick={() => changeFacilityStatus(facility._id,'suspended')}>Suspend</button>}
              {facility.status === 'suspended' && <button className="btn-secondary" disabled={busy === facility._id} onClick={() => changeFacilityStatus(facility._id,'pending')}>Return to pending</button>}
              <button className="btn-secondary" disabled={busy === facility._id} onClick={() => assignFacilityAgent(facility._id)}>{facility.agents?.length ? 'Replace assigned agent' : 'Assign approved agent'}</button>
              {facility.agents?.length > 0 && <button className="btn-secondary" disabled={busy === facility._id} onClick={() => removeFacilityAgent(facility._id)}>Remove agent</button>}
            </div>}
            {isAdmin && facility.agents?.length > 0 && <p className="mt-3 text-xs text-gray-500">Agent: {facility.agents.map(agent => agent.name).join(', ')}</p>}
          </article>)}
        </div> : <div className="surface-card p-6 text-sm text-gray-600">{isAdmin ? 'No facilities have been registered yet.' : isAgent ? 'No active facilities are assigned to this account.' : 'No participating facilities are currently activated.'}</div>}
      </section>}

      <section>
        <div className="mb-3"><p className="section-kicker">{isAgent ? 'Facility operations' : 'Order-linked records'}</p><h2 className="text-2xl font-bold">Storage requests</h2></div>
        {requests.length ? <div className="grid gap-3">
          {requests.map(request => {
            const agentActions = request.status === 'requested' ? [['approve','Approve'],['reject','Decline']] : request.status === 'approved' ? [['receive','Record received']] : request.status === 'received' ? [['store','Mark stored']] : request.status === 'stored' ? [['collect','Confirm collection']] : []
            return <article key={request._id} className="surface-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="section-kicker">{request.productTitle}</p><h3 className="text-lg font-bold">{request.quantity} {request.unit}</h3><p className="text-sm text-gray-600">{request.facility?.name} · {request.facility?.marketName}</p></div><span className="status-pill">{statusText[request.status] || request.status}</span></div>
              <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <p>Buyer: <strong>{request.buyer?.name || '—'}</strong></p><p>Seller: <strong>{request.seller?.name || '—'}</strong></p>
                <p>Order: <strong>#{String(request.order?._id || request.order || '').slice(-8).toUpperCase()}</strong></p>
                <p>Requested: <strong>{new Date(request.createdAt).toLocaleDateString()}</strong></p>
              </div>
              {request.collectionReference && <div className="mt-3 rounded-lg border border-green-200 bg-green-50 p-3 text-sm"><span className="text-green-900">Collection reference</span><p className="font-mono text-lg font-bold tracking-wider text-green-950">{request.collectionReference}</p><p className="text-xs text-green-900">Keep this reference for collection. Present it to the facility agent.</p></div>}
              {request.buyerNote && <p className="mt-3 text-sm text-gray-600">Buyer note: {request.buyerNote}</p>}
              {isBuyer && request.status === 'requested' && <button className="mt-3 text-sm font-semibold text-red-700" disabled={busy === request._id} onClick={() => actOnRequest(request._id,'cancel')}>Cancel request</button>}
              {(isAgent || isAdmin) && agentActions.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{agentActions.map(([action,label]) => <button key={action} className={action === 'approve' ? 'btn-primary' : 'btn-secondary'} disabled={busy === request._id} onClick={() => actOnRequest(request._id,action)}>{busy === request._id ? 'Updating…' : label}</button>)}</div>}
            </article>
          })}
        </div> : <div className="surface-card p-6 text-sm text-gray-600">No storage requests have been recorded.</div>}
      </section>
    </>}
  </div>
}

function Field({ label, value, onChange, required = false, type = 'text' }) {
  return <label className="grid gap-1 text-sm font-semibold">{label}<input className="form-control" type={type} value={value} onChange={event => onChange(event.target.value)} required={required} /></label>
}
