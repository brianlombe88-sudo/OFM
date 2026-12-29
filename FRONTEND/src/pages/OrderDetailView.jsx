import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getOrder, openOrderDispute } from '../api'
import { formatCurrency } from '../utils/currency'
import OrderTimeline from '../components/OrderTimeline'

function currentRole() {
  try { return JSON.parse(localStorage.getItem('fm_user') || 'null')?.role || '' }
  catch { return '' }
}

export default function OrderDetailView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const token = localStorage.getItem('fm_token')
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const [lastUpdated, setLastUpdated] = useState(null)
  const [disputeReason, setDisputeReason] = useState('damaged_goods')
  const [disputeDescription, setDisputeDescription] = useState('')
  const [disputeBusy, setDisputeBusy] = useState(false)
  const [disputeMessage, setDisputeMessage] = useState('')

  const loadOrder = useCallback(async (initial = false) => {
    if (initial) setLoading(true)
    try {
      const result = await getOrder(id, token)
      if (!result.order) throw new Error(result.message || 'Order details could not be loaded.')
      setOrder(result.order)
      setError('')
      setRefreshError('')
      setLastUpdated(new Date())
    } catch (requestError) {
      const message = requestError.message || 'Order details could not be loaded.'
      if (initial) setError(message)
      else setRefreshError(message)
    } finally {
      if (initial) setLoading(false)
      setRefreshing(false)
    }
  }, [id, token])

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }
    loadOrder(true)
    const interval = window.setInterval(() => loadOrder(false), 20000)
    return () => window.clearInterval(interval)
  }, [token, navigate, loadOrder])

  function refreshOrder() {
    setRefreshing(true)
    loadOrder(false)
  }

  if (loading) return <div className="page-shell order-detail-page"><div className="dashboard-loading">Loading order details…</div></div>
  if (error || !order) return <div className="page-shell"><div role="alert" className="catalog-state">{error || 'Order not found.'}<p><Link to="/orders" className="btn-secondary">Back to orders</Link></p></div></div>

  const currency = order.currency || order.product?.currency

  async function submitDispute(event) {
    event.preventDefault()
    setDisputeBusy(true)
    setDisputeMessage('')
    try {
      const result = await openOrderDispute(order._id, disputeReason, disputeDescription, token)
      if (!result.dispute) throw new Error(result.message || 'Dispute could not be submitted.')
      setOrder(current => ({ ...current, dispute: result.dispute }))
      setDisputeMessage('Your issue has been submitted for review.')
      setDisputeDescription('')
    } catch (error) { setDisputeMessage(error.message || 'Dispute could not be submitted.') }
    finally { setDisputeBusy(false) }
  }

  return (
    <div className="page-shell">
      <Link to="/orders" className="mb-5 inline-flex font-semibold text-green-800 hover:underline">← Orders</Link>
      <header className="mb-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="section-kicker">Order details</p><h1 className="display-heading text-4xl">Order #{String(order._id).slice(-8).toUpperCase()}</h1><p className="mt-2 text-gray-600">{order.createdAt ? new Date(order.createdAt).toLocaleString() : ''}</p></div>
          <button type="button" onClick={refreshOrder} disabled={refreshing} className="btn-secondary">{refreshing ? 'Refreshing…' : 'Refresh progress'}</button>
        </div>
        {lastUpdated && <p className="mt-2 text-xs text-gray-500">Last checked {lastUpdated.toLocaleTimeString()}</p>}
        {refreshError && <p role="status" className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Could not refresh the latest updates. Showing the last saved information. {refreshError}</p>}
      </header>
      <OrderTimeline order={order} />
      <div className="order-detail-layout grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
        <section className="dashboard-panel">
          <div className="flex items-start justify-between gap-3"><div><p className="section-kicker">Produce</p><h2>{order.product?.title || 'Farm order'}</h2></div><span className="status-pill">{order.status}</span></div>
          {order.product?.images?.[0] && <img src={order.product.images[0]} alt={order.product.title || ''} className="mb-5 aspect-[1.8] w-full rounded-xl object-cover" />}
          <dl className="grid gap-4 sm:grid-cols-2">
            <Info label="Quantity" value={`${order.quantity} ${order.product?.unit || 'units'}`} />
            <Info label="Seller" value={order.seller?.name || '—'} />
            <Info label="Delivery method" value={order.deliveryMethod || 'pickup'} />
            <Info label="Currency" value={currency || 'NGN'} />
          </dl>
          {order.deliveryAddress && <div className="mt-5 border-t pt-4"><p className="text-sm text-gray-500">Delivery address</p><p className="font-semibold">{order.deliveryAddress}</p></div>}
        </section>
        <section className="dashboard-panel">
          <p className="section-kicker">Original listing currency · {currency || 'NGN'}</p><h2>Payment summary</h2>
          <div className="space-y-3 text-sm">
            <Amount label="Item subtotal" value={order.subtotal} currency={currency} />
            <Amount label="Platform fee" value={order.platformFee} currency={currency} />
            <Amount label="Delivery" value={order.deliveryFee} currency={currency} />
            <Amount label="Total" value={order.totalAmount} currency={currency} strong />
          </div>
          <p className="mt-5 text-xs leading-5 text-gray-500">This order is displayed in its original listing currency. No exchange conversion is applied.</p>
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm"><p className="font-semibold text-amber-900">Payment: {(order.paymentStatus || 'unpaid').replace('_', ' ')}</p><p className="mt-1 text-amber-800">{order.paymentStatus === 'paid' ? 'Payment has been confirmed.' : 'Payment has not been collected or verified by OFM. Pay the seller using the agreed cash method.'}</p><p className="mt-1 text-xs text-amber-800">Method: {(order.paymentMethod || 'cash_on_pickup').replaceAll('_', ' ')}</p></div>
        </section>
      </div>
      {currentRole() === 'buyer' && ['processing', 'ready'].includes(order.status) && order.deliveryMethod === 'pickup' && <section className="dashboard-panel mt-5"><p className="section-kicker">Flexible collection</p><h2>Need more time to collect?</h2><p className="mt-2 text-sm text-gray-600">Request temporary storage at an activated participating market facility. Storage is subject to facility approval and available capacity.</p><Link to={'/storage?order=' + order._id} className="btn-primary mt-3 inline-flex">Request temporary storage</Link></section>}
      {order.deliveryMethod === 'delivery' && <section className="dashboard-panel mt-5">
        <p className="section-kicker">Live fulfilment</p>
        <h2>Delivery progress</h2>
        {order.deliveryRequest ? <>
          <div className="mt-4 grid gap-3 sm:grid-cols-5">
            {[
              ['requested', 'Requested'],
              ['accepted', 'Transporter assigned'],
              ['pickedup', 'Picked up'],
              ['intransit', 'On the way'],
              ['delivered', 'At destination']
            ].map(([status, label], index) => {
              const steps = ['requested', 'accepted', 'pickedup', 'intransit', 'delivered']
              const current = steps.indexOf(order.deliveryRequest.status)
              const complete = current >= index
              return <div key={status} className="flex items-center gap-2 sm:block">
                <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${complete ? 'bg-green-700 text-white' : 'bg-gray-100 text-gray-500'}`}>{complete ? '✓' : index + 1}</span>
                <span className="text-sm font-semibold text-gray-700 sm:mt-2 sm:block">{label}</span>
              </div>
            })}
          </div>
          {order.deliveryRequest.transporter && <div className="mt-5 rounded-xl bg-green-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-green-800">Assigned transporter</p>
            <p className="mt-1 font-semibold text-green-950">{order.deliveryRequest.transporter.name}</p>
            {order.deliveryRequest.transporter.phone && <p className="text-sm text-green-900">{order.deliveryRequest.transporter.phone}</p>}
          </div>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2 text-sm">
            <div><p className="text-gray-500">Pickup</p><p className="font-semibold">{order.deliveryRequest.pickup?.address || order.deliveryRequest.pickup?.location || 'Seller location'}</p></div>
            <div><p className="text-gray-500">Drop-off</p><p className="font-semibold">{order.deliveryRequest.dropoff?.address || order.deliveryRequest.dropoff?.location || order.deliveryAddress}</p></div>
          </div>
          {order.deliveryRequest.proofOfDelivery?.receivedBy && <div className="mt-4 rounded-xl border border-green-200 p-4 text-sm">
            <p className="font-semibold text-green-900">Delivery recorded</p>
            <p>Received by: <strong>{order.deliveryRequest.proofOfDelivery.receivedBy}</strong></p>
            {order.deliveryRequest.proofOfDelivery.note && <p className="mt-1 text-gray-600">{order.deliveryRequest.proofOfDelivery.note}</p>}
            {order.deliveryRequest.proofOfDelivery.confirmedAt && <p className="mt-1 text-xs text-gray-500">{new Date(order.deliveryRequest.proofOfDelivery.confirmedAt).toLocaleString()}</p>}
          </div>}
          {order.deliveryRequest.status === 'delivered' && order.status !== 'delivered' && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">The transporter has recorded delivery. Please confirm receipt from your Orders page once you have checked the produce.</p>}
        </> : <p className="mt-3 text-sm text-gray-600">The seller has not dispatched this order yet. A transporter request will appear here after dispatch.</p>}
      </section>}
      <section className="dashboard-panel mt-5">
        <p className="section-kicker">Order protection</p><h2>Report an issue</h2>
        {order.dispute ? <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm">A dispute has been submitted. Status: <strong>{order.dispute.status.replace('_', ' ')}</strong></p> : order.status === 'cancelled' ? <p className="mt-2 text-sm text-gray-500">Cancelled orders cannot be disputed.</p> : <form onSubmit={submitDispute} className="mt-3 grid gap-3 sm:max-w-xl">
          <label className="grid gap-1 text-sm font-semibold">Reason<select className="form-control" value={disputeReason} onChange={event => setDisputeReason(event.target.value)}><option value="missing_items">Missing items</option><option value="damaged_goods">Damaged goods</option><option value="incorrect_quantity">Incorrect quantity or weight</option><option value="not_received">Order not received</option><option value="other">Other issue</option></select></label>
          <label className="grid gap-1 text-sm font-semibold">Details<textarea className="form-control" rows="3" maxLength="1500" value={disputeDescription} onChange={event => setDisputeDescription(event.target.value)} placeholder="Explain what went wrong (optional)"/></label>
          <button type="submit" disabled={disputeBusy} className="btn-primary w-fit">{disputeBusy ? 'Submitting…' : 'Submit issue'}</button>
          {disputeMessage && <p role="status" className="text-sm">{disputeMessage}</p>}
        </form>}
      </section>
    </div>
  )
}

function Info({ label, value }) {
  return <div><dt className="text-sm text-gray-500">{label}</dt><dd className="mt-1 font-semibold text-gray-900">{value}</dd></div>
}

function Amount({ label, value, currency, strong = false }) {
  return <div className={`flex justify-between gap-3 ${strong ? 'border-t pt-3 text-base font-bold text-green-900' : ''}`}><span>{label}</span><span>{formatCurrency(value, currency)}</span></div>
}
