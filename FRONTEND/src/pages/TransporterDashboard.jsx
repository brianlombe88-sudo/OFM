import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { acceptDelivery, getAvailableDeliveryJobs, getMyDeliveries, updateDeliveryStatus } from '../api'

const nextStatus = { accepted: 'pickedup', pickedup: 'intransit', intransit: 'delivered' }
const actionLabel = { accepted: 'Mark picked up', pickedup: 'Mark in transit', intransit: 'Complete delivery' }

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('fm_user') || 'null')
  } catch {
    return null
  }
}

export default function TransporterDashboard() {
  const navigate = useNavigate()
  const token = localStorage.getItem('fm_token')
  const [user] = useState(getUser)
  const [jobs, setJobs] = useState([])
  const [deliveries, setDeliveries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [workingId, setWorkingId] = useState('')
  const [proofById, setProofById] = useState({})

  const load = useCallback(async () => {
    setError('')
    try {
      const [jobData, deliveryData] = await Promise.all([
        getAvailableDeliveryJobs({ limit: 30 }, token),
        getMyDeliveries(token)
      ])
      if (jobData.message || deliveryData.message) throw new Error(jobData.message || deliveryData.message)
      setJobs(jobData.jobs || [])
      setDeliveries(deliveryData.deliveries || [])
    } catch (requestError) {
      setError(requestError.message || 'Transport jobs could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }
    if (user?.role !== 'transporter') {
      navigate('/')
      return
    }
    load()
  }, [navigate, token, user, load])

  async function accept(job) {
    setWorkingId(job._id)
    setError('')
    try {
      const result = await acceptDelivery(job._id, token)
      if (!result.job) throw new Error(result.message || 'Could not accept this delivery.')
      await load()
    } catch (requestError) {
      setError(requestError.message || 'Could not accept this delivery.')
    } finally {
      setWorkingId('')
    }
  }

  async function advance(delivery) {
    const status = nextStatus[delivery.status]
    if (!status) return
    const proof = proofById[delivery._id] || {}
    if (status === 'delivered' && String(proof.receivedBy || '').trim().length < 2) {
      setError('Enter the name of the person who received the order before completing delivery.')
      return
    }
    setWorkingId(delivery._id)
    setError('')
    try {
      const result = await updateDeliveryStatus(delivery._id, status, token, proof)
      if (!result.job) throw new Error(result.message || 'Could not update delivery status.')
      await load()
    } catch (requestError) {
      setError(requestError.message || 'Could not update delivery status.')
    } finally {
      setWorkingId('')
    }
  }

  function updateProof(deliveryId, field, value) {
    setProofById(current => ({
      ...current,
      [deliveryId]: { ...(current[deliveryId] || {}), [field]: value }
    }))
  }

  if (loading) return <div className="dashboard-shell"><div className="dashboard-loading">Loading your transport workspace…</div></div>

  const active = deliveries.filter(delivery => ['accepted', 'pickedup', 'intransit'].includes(delivery.status))
  const completed = deliveries.filter(delivery => delivery.status === 'delivered')

  return (
    <div className="dashboard-shell transporter-workspace space-y-7">
      <header className="dashboard-hero">
        <div><p className="section-kicker !text-green-100">OFM logistics</p><h1>Delivery workspace</h1><p>Browse available delivery requests and manage jobs assigned to you.</p></div>
        <Link to="/market" className="btn-secondary">Marketplace</Link>
      </header>
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{error} <button type="button" className="ml-2 underline" onClick={load}>Try again</button></div>}
      <section className="grid gap-4 sm:grid-cols-3">
        <Stat label="Available requests" value={jobs.length} detail="Open for a transporter" />
        <Stat label="Active deliveries" value={active.length} detail="Assigned to your account" />
        <Stat label="Completed deliveries" value={completed.length} detail="Marked delivered" />
      </section>

      <section className="dashboard-panel">
        <p className="section-kicker">Open board</p><h2>Available delivery requests</h2>
        {jobs.length ? <div className="grid gap-3 md:grid-cols-2">
          {jobs.map(job => <article key={job._id} className="rounded-xl border border-gray-200 p-4">
            <div className="flex items-start justify-between gap-3">
              <div><h3 className="font-bold text-gray-900">{job.pickup?.location || job.pickup?.address || 'Pickup location'}</h3><p className="mt-1 text-sm text-gray-600">To {job.dropoff?.location || job.dropoff?.address || 'delivery location'}</p></div>
              <span className="status-pill">Requested</span>
            </div>
            <p className="mt-3 text-sm text-gray-600">Order {job.order?._id ? `#${job.order._id.slice(-6).toUpperCase()}` : ''} · {job.order?.quantity || '—'} units · {job.order?.product?.title || 'Produce order'}</p>
            {job.order?.seller?.name && <p className="mt-1 text-xs text-gray-500">Pickup from {job.order.seller.name}</p>}
            {job.order?.buyer?.name && <p className="mt-1 text-xs text-gray-500">Deliver to {job.order.buyer.name}</p>}
            <button type="button" className="btn-primary mt-4" disabled={workingId === job._id} onClick={() => accept(job)}>{workingId === job._id ? 'Accepting…' : 'Accept request'}</button>
          </article>)}
        </div> : <div className="dashboard-empty">There are no open delivery requests right now.</div>}
      </section>

      <section className="dashboard-panel">
        <p className="section-kicker">My route</p><h2>Assigned deliveries</h2>
        {deliveries.length ? <div className="table-wrap">
          <table><thead><tr><th>Route</th><th>Order</th><th>Status</th><th>Next step</th></tr></thead>
            <tbody>{deliveries.map(delivery => <tr key={delivery._id}>
              <td>{delivery.pickup?.location || delivery.pickup?.address || 'Pickup'} → {delivery.dropoff?.location || delivery.dropoff?.address || 'Drop-off'}</td>
              <td>{delivery.order?._id ? `#${delivery.order._id.slice(-6).toUpperCase()}` : '—'}</td>
              <td><span className="status-pill">{delivery.status}</span></td>
              <td>
                {delivery.status === 'intransit' && <div className="mb-2 grid min-w-48 gap-2">
                  <input className="form-control" value={proofById[delivery._id]?.receivedBy || ''} onChange={event => updateProof(delivery._id, 'receivedBy', event.target.value)} placeholder="Name of receiver" aria-label="Name of person receiving order" maxLength={120} />
                  <input className="form-control" value={proofById[delivery._id]?.note || ''} onChange={event => updateProof(delivery._id, 'note', event.target.value)} placeholder="Delivery note (optional)" aria-label="Delivery note" maxLength={500} />
                </div>}
                {nextStatus[delivery.status]
                  ? <button type="button" className="btn-secondary" disabled={workingId === delivery._id} onClick={() => advance(delivery)}>{workingId === delivery._id ? 'Updating…' : actionLabel[delivery.status]}</button>
                  : delivery.proofOfDelivery?.receivedBy ? <span className="text-xs text-gray-600">Received by {delivery.proofOfDelivery.receivedBy}</span> : 'Complete'}
                <details className="mt-2 min-w-48">
                  <summary className="cursor-pointer text-xs font-semibold text-green-800">View delivery history</summary>
                  {(delivery.events || []).length ? <ol className="mt-2 space-y-2">
                    {delivery.events.map((event, index) => <li key={event._id || [event.status, event.at, index].join('-')} className="border-l-2 border-green-200 pl-2">
                      <p className="text-xs font-semibold capitalize text-gray-800">{String(event.status || 'update').replaceAll('_', ' ')}</p>
                      {event.note && <p className="text-xs text-gray-600">{event.note}</p>}
                      {event.at && <time className="text-[11px] text-gray-500" dateTime={new Date(event.at).toISOString()}>{new Date(event.at).toLocaleString()}</time>}
                    </li>)}
                  </ol> : <p className="mt-2 text-xs text-gray-500">No delivery history recorded yet.</p>}
                </details>
              </td>
            </tr>)}</tbody>
          </table>
        </div> : <div className="dashboard-empty">No deliveries have been assigned yet.</div>}
      </section>
    </div>
  )
}

function Stat({ label, value, detail }) {
  return <article className="dashboard-stat"><div className="dashboard-stat-label">{label}</div><div className="dashboard-stat-value">{value}</div><div className="dashboard-stat-detail">{detail}</div></article>
}
