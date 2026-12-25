import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getOffers, getProduct, createOfferRequest, respondToOffer } from '../api'
import { formatCurrency } from '../utils/currency'

const statusLabel = status => ({
  pending_seller: 'Waiting for seller', pending_buyer: 'Your response needed',
  accepted: 'Accepted', rejected: 'Declined', withdrawn: 'Withdrawn'
}[status] || status)

export default function Negotiations() {
  const [searchParams] = useSearchParams()
  const productId = searchParams.get('product')
  const token = localStorage.getItem('fm_token')
  let user = null
  try { user = JSON.parse(localStorage.getItem('fm_user') || 'null') } catch {}
  const isBuyer = user?.role === 'buyer'
  const [offers, setOffers] = useState([])
  const [product, setProduct] = useState(null)
  const [kind, setKind] = useState('offer')
  const [quantity, setQuantity] = useState('1')
  const [price, setPrice] = useState('')
  const [expectedDate, setExpectedDate] = useState('')
  const [message, setMessage] = useState('')
  const [counterPrices, setCounterPrices] = useState({})
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function load() {
    if (!token) { setLoading(false); return }
    setLoading(true)
    try { const result = await getOffers(token); setOffers(result.offers || []) }
    catch { setError('We could not load your offers. Please try again.') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [token])
  useEffect(() => {
    if (!productId) { setProduct(null); return }
    getProduct(productId).then(result => {
      if (!result.product) throw new Error(result.message || 'Listing not found.')
      setProduct(result.product); setPrice(String(result.product.price || '')); setQuantity(String(result.product.minQuantity || 1))
    }).catch(err => setError(err.message || 'Could not load this listing.'))
  }, [productId])

  async function submit(event) {
    event.preventDefault(); setBusy('create'); setError(''); setNotice('')
    try {
      const result = await createOfferRequest({ productId, quantity: Number(quantity), offeredPrice: Number(price), kind, expectedDate, message }, token)
      if (!result.offer) throw new Error(result.message || 'Your request could not be sent.')
      setNotice(result.message || 'Your request has been sent.'); setProduct(null); await load()
    } catch (err) { setError(err.message || 'Your request could not be sent.') }
    finally { setBusy('') }
  }
  async function respond(id, action, counterPrice) {
    setBusy(id); setError(''); setNotice('')
    try {
      const result = await respondToOffer(id, { action, price: counterPrice }, token)
      if (!result.offer) throw new Error(result.message || 'Could not update this request.')
      setNotice(result.message || 'Your response has been saved.'); await load()
    } catch (err) { setError(err.message || 'Could not update this request.') }
    finally { setBusy('') }
  }

  if (!token) return <div className="page-shell"><div className="surface-card p-8 text-center"><h1 className="display-heading text-3xl">Offers & pre-orders</h1><p className="mt-2 text-gray-600">Sign in to negotiate with sellers and track your requests.</p><Link className="btn-primary mt-4 inline-flex" to="/login">Sign in</Link></div></div>

  return <div className="page-shell">
    <header className="mb-6"><p className="section-kicker">Buying together</p><h1 className="display-heading text-4xl sm:text-5xl">Offers & pre-orders</h1><p className="mt-2 text-gray-600">Discuss a fair price or request produce for a future date. No payment is taken here.</p></header>
    {notice && <div role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">{notice}</div>}
    {error && <div role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}

    {productId && isBuyer && <section className="surface-card mb-6 p-5">
      {product ? <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><p className="section-kicker">New request</p><h2 className="text-xl font-bold">{product.title}</h2><p className="text-sm text-gray-600">Seller’s asking price: {formatCurrency(product.price, product.currency)} per {product.unit || 'unit'}</p></div>
        <label className="text-sm font-semibold">Request type<select className="form-control" value={kind} onChange={e => setKind(e.target.value)}><option value="offer">Negotiate price</option><option value="preorder">Pre-order for later</option></select></label>
        <label className="text-sm font-semibold">Quantity ({product.unit || 'units'})<input className="form-control" type="number" min={product.minQuantity || 1} max={kind === 'offer' ? product.quantity : undefined} step="0.01" value={quantity} onChange={e => setQuantity(e.target.value)} required /></label>
        <label className="text-sm font-semibold">Your proposed price per {product.unit || 'unit'} ({product.currency || 'ZMW'})<input className="form-control" type="number" min="0.01" step="0.01" value={price} onChange={e => setPrice(e.target.value)} required /></label>
        {kind === 'preorder' && <label className="text-sm font-semibold">When do you need it?<input className="form-control" type="date" min={new Date(Date.now() + 86400000).toISOString().slice(0,10)} value={expectedDate} onChange={e => setExpectedDate(e.target.value)} required /></label>}
        <label className="text-sm font-semibold sm:col-span-2">Message to seller (optional)<textarea className="form-control" rows="2" maxLength="500" value={message} onChange={e => setMessage(e.target.value)} placeholder="Add details about your request…" /></label>
        <div className="sm:col-span-2 flex flex-wrap gap-2"><button className="btn-primary" disabled={busy === 'create'}>{busy === 'create' ? 'Sending…' : 'Send request'}</button><Link className="btn-secondary" to="/market">Cancel</Link></div>
      </form> : <p className="text-gray-600">Loading listing…</p>}
    </section>}

    {loading ? <div className="surface-card p-8 text-center text-gray-600">Loading your requests…</div> : offers.length === 0 ? <div className="surface-card p-8 text-center"><h2 className="text-xl font-bold">No offers yet</h2><p className="mt-2 text-gray-600">{isBuyer ? 'Open a produce listing and choose “Make an offer / pre-order” to start a discussion.' : 'Buyer offers and pre-order requests will appear here.'}</p><Link className="btn-primary mt-4 inline-flex" to="/market">Browse produce</Link></div> : <div className="grid gap-4">
      {offers.map(item => {
        const myTurn = item.status === 'pending_seller' ? !isBuyer : item.status === 'pending_buyer' ? isBuyer : false
        const otherName = isBuyer ? item.seller?.name : item.buyer?.name
        return <article key={item._id} className="surface-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="section-kicker">{item.kind === 'preorder' ? 'Pre-order request' : 'Price offer'}</p><h2 className="text-xl font-bold">{item.productTitle || item.product?.title}</h2><p className="text-sm text-gray-600">{isBuyer ? 'Seller' : 'Buyer'}: {otherName || 'OFM member'}</p></div><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">{statusLabel(item.status)}</span></div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3"><div><p className="text-xs text-gray-500">Quantity</p><strong>{item.quantity} {item.unit}</strong></div><div><p className="text-xs text-gray-500">Current proposed price</p><strong>{formatCurrency(item.offeredPrice, item.currency)} / {item.unit}</strong></div><div><p className="text-xs text-gray-500">Original asking price</p><strong>{formatCurrency(item.askingPrice, item.currency)} / {item.unit}</strong></div></div>
          {item.expectedDate && <p className="mt-3 text-sm text-gray-700">Requested availability: {new Date(item.expectedDate).toLocaleDateString()}</p>}
          {item.message && <p className="mt-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">{item.message}</p>}
          {myTurn && <div className="mt-4 flex flex-wrap items-end gap-2 border-t pt-4">
            <button className="btn-primary" disabled={busy === item._id} onClick={() => respond(item._id, 'accept')}>Accept</button>
            <button className="btn-secondary" disabled={busy === item._id} onClick={() => respond(item._id, 'reject')}>Decline</button>
            <label className="min-w-40 flex-1 text-xs font-semibold">Counter price ({item.currency})<input className="form-control" type="number" min="0.01" step="0.01" value={counterPrices[item._id] || ''} onChange={e => setCounterPrices(current => ({...current, [item._id]: e.target.value}))} placeholder="Enter your price" /></label>
            <button className="btn-secondary" disabled={busy === item._id || !Number(counterPrices[item._id])} onClick={() => respond(item._id, 'counter', Number(counterPrices[item._id]))}>Send counter</button>
          </div>}
          {isBuyer && item.status === 'pending_seller' && <div className="mt-3"><button className="text-sm font-semibold text-red-700" disabled={busy === item._id} onClick={() => respond(item._id, 'withdraw')}>Withdraw request</button></div>}
          {item.status === 'accepted' && <p className="mt-3 rounded-lg bg-green-50 p-3 text-sm text-green-900">Agreed in principle. This has not created an order or collected payment. Contact the other party or proceed through the normal order process.</p>}
          {busy === item._id && <p className="mt-2 text-xs text-gray-500">Updating request…</p>}
        </article>
      })}
    </div>}
  </div>
}
