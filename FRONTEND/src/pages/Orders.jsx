import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { getOrders, createReview, updateOrderStatus, confirmDelivery } from '../api'
import { formatCurrency } from '../utils/currency'

export default function Orders() {
  const navigate = useNavigate()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [filterRole, setFilterRole] = useState('buyer')
  const [reviewOrderId, setReviewOrderId] = useState(null)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewTags, setReviewTags] = useState([])
  const [reviewType, setReviewType] = useState('product')
  const [reviewBusy, setReviewBusy] = useState(false)
  const [actionBusy, setActionBusy] = useState('')

  const token = localStorage.getItem('fm_token')

  const loadOrders = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const data = await getOrders(filterRole, token)
      if (!Array.isArray(data.orders)) throw new Error(data.message || 'The orders response was incomplete.')
      setOrders(data.orders)
      setLoadError('')
    } catch (error) {
      console.error('Failed to load orders:', error)
      setLoadError(error.message || 'Orders could not be refreshed. Please try again.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [filterRole, token])

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }
    loadOrders(false)
    const interval = window.setInterval(() => loadOrders(true), 30000)
    return () => window.clearInterval(interval)
  }, [token, navigate, loadOrders])

  function refreshOrders() {
    setRefreshing(true)
    loadOrders(true)
  }

  async function submitReview(event) {
    event.preventDefault()
    setReviewBusy(true)
    try {
      const result = await createReview(reviewOrderId, reviewRating, reviewComment, reviewType, token, reviewTags)
      if (!result.review) throw new Error(result.message || 'Could not submit review.')
      setReviewOrderId(null)
      setReviewComment('')
      setReviewTags([])
      setReviewType('product')
      await loadOrders()
    } catch (error) { window.alert(error.message || 'Could not submit review.') }
    finally { setReviewBusy(false) }
  }


  async function changeStatus(orderId, status) {
    setActionBusy(orderId)
    try {
      const result = await updateOrderStatus(orderId, status, token)
      if (!result.order) throw new Error(result.message || 'Order update failed.')
      await loadOrders()
    } catch (error) { window.alert(error.message || 'Order update failed.') }
    finally { setActionBusy('') }
  }

  async function markReceived(orderId) {
    setActionBusy(orderId)
    try {
      const result = await confirmDelivery(orderId, token)
      if (!result.order) throw new Error(result.message || 'Could not confirm receipt.')
      await loadOrders()
    } catch (error) { window.alert(error.message || 'Could not confirm receipt.') }
    finally { setActionBusy('') }
  }

  const sellerNextAction = order => ({
    pending: ['processing', 'Accept & prepare'],
    paid: ['processing', 'Start preparing'],
    processing: ['ready', 'Mark ready'],
    ready: order.deliveryMethod === 'delivery' ? ['shipped', 'Dispatch to transporter'] : null
  }[order.status])

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800'
      case 'paid':
        return 'bg-blue-100 text-blue-800'
      case 'processing':
        return 'bg-purple-100 text-purple-800'
      case 'ready':
        return 'bg-green-100 text-green-800'
      case 'shipped':
        return 'bg-blue-100 text-blue-800'
      case 'delivered':
        return 'bg-green-100 text-green-800'
      case 'cancelled':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusEmoji = (status) => {
    switch (status) {
      case 'pending':
        return '⏳'
      case 'paid':
        return '💳'
      case 'processing':
        return '⚙️'
      case 'ready':
        return '📦'
      case 'shipped':
        return '🚚'
      case 'delivered':
        return '✅'
      case 'cancelled':
        return '❌'
      default:
        return '📋'
    }
  }

  if (!token) return <p className="text-center py-8">Please log in to view orders</p>

  return (
    <div className="page-shell orders-page">
      <header className="orders-page-heading flex flex-wrap items-end justify-between gap-3"><div><p className="section-kicker">Your marketplace activity</p><h1 className="display-heading text-4xl sm:text-5xl">Orders & purchases</h1><p>Keep track of purchases and sales from one place.</p></div><button type="button" onClick={refreshOrders} disabled={refreshing} className="btn-secondary">{refreshing ? 'Refreshing…' : 'Refresh orders'}</button></header>
      {loadError && <div role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{loadError} <button type="button" onClick={refreshOrders} className="ml-1 font-semibold underline">Try again</button></div>}

      {/* Filter Tabs */}
      <div className="flex gap-4 mb-8 border-b">
        <button
          onClick={() => setFilterRole('buyer')}
          className={`px-6 py-3 font-semibold ${
            filterRole === 'buyer'
              ? 'border-b-2 border-green-600 text-green-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          My Purchases
        </button>
        <button
          onClick={() => setFilterRole('seller')}
          className={`px-6 py-3 font-semibold ${
            filterRole === 'seller'
              ? 'border-b-2 border-green-600 text-green-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          My Sales
        </button>
      </div>

      {/* Orders List */}
      {loading ? (
        <p className="text-center text-gray-500">Loading orders...</p>
      ) : orders.length === 0 ? (
        <div className="bg-white p-8 rounded-lg shadow-md text-center">
          <p className="text-gray-600 mb-4">
            {filterRole === 'buyer' ? 'You haven\'t made any purchases yet.' : 'You haven\'t received any orders yet.'}
          </p>
          <Link
            to="/market"
            className="inline-block text-green-600 font-semibold hover:underline"
          >
            {filterRole === 'buyer' ? 'Start Shopping →' : 'Go to Marketplace →'}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order._id} className="order-card bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Order ID</p>
                  <p className="font-mono font-bold">{order._id.slice(-8).toUpperCase()}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Date</p>
                  <p className="font-semibold">{new Date(order.createdAt).toLocaleDateString()}</p>
                </div>
                <div className={`px-4 py-2 rounded-full font-semibold text-center ${getStatusColor(order.status)}`}>
                  {getStatusEmoji(order.status)} {order.status.toUpperCase()}
                </div>
              </div>

              {/* Product Details */}
              <div className="bg-gray-50 p-4 rounded-lg mb-4 flex gap-4">
                <div className="bg-white w-16 h-16 rounded flex items-center justify-center flex-shrink-0">
                  <span className="text-2xl">
                    {order.product?.category === 'Vegetables' && '🥬'}
                    {order.product?.category === 'Fruits' && '🍎'}
                    {order.product?.category === 'Grains' && '🌾'}
                    {order.product?.category === 'Dairy' && '🥛'}
                    {order.product?.category === 'Meat' && '🍖'}
                    {order.product?.category === 'Spices' && '🌶️'}
                    {!order.product?.category && '📦'}
                  </span>
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-lg">{order.product?.title}</h3>
                  <p className="text-gray-600 text-sm">
                    Quantity: {order.quantity} × {formatCurrency(order.productPrice, order.currency || order.product?.currency)} = {formatCurrency(order.quantity * order.productPrice, order.currency || order.product?.currency)}
                  </p>
                  {filterRole === 'buyer' && order.seller && (
                    <p className="text-gray-600 text-sm mt-1">Seller: {order.seller.name}</p>
                  )}
                  {filterRole === 'seller' && order.buyer && (
                    <p className="text-gray-600 text-sm mt-1">Buyer: {order.buyer.name}</p>
                  )}
                </div>
              </div>

              {/* Pricing Breakdown */}
              <div className="bg-gray-50 p-4 rounded-lg mb-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-gray-600">Subtotal</p>
                  <p className="font-bold">{formatCurrency(order.subtotal, order.currency || order.product?.currency)}</p>
                </div>
                <div>
                  <p className="text-gray-600">Platform Fee</p>
                  <p className="font-bold">{formatCurrency(order.platformFee, order.currency || order.product?.currency)}</p>
                </div>
                <div>
                  <p className="text-gray-600">Delivery</p>
                  <p className="font-bold">{formatCurrency(order.deliveryFee || 0, order.currency || order.product?.currency)}</p>
                </div>
                <div>
                  <p className="text-gray-600">Total</p>
                  <p className="font-bold text-lg text-green-600">{formatCurrency(order.totalAmount, order.currency || order.product?.currency)}</p>
                </div>
              </div>

              {/* Delivery Info */}
              {order.deliveryMethod && (
                <div className="mb-4 text-sm">
                  <p className="text-gray-600">
                    Delivery: {order.deliveryMethod === 'pickup' ? '🏪 Pickup at Market' : '🚚 Delivery'}
                  </p>
                  {order.deliveryAddress && (
                    <p className="text-gray-600">Address: {order.deliveryAddress}</p>
                  )}
                  {order.deliveryRequest && <p className="mt-1 text-sm text-green-800">Transport: {order.deliveryRequest.status.replace('_', ' ')}{order.deliveryRequest.transporter?.name ? ` · ${order.deliveryRequest.transporter.name}` : ''}</p>}
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2 pt-4 border-t">
                <Link
                  to={`/order/${order._id}`}
                  className="flex-1 text-center bg-green-600 hover:bg-green-700 text-white py-2 rounded-lg font-semibold transition"
                >
                  View Details
                </Link>
                {filterRole === 'seller' && sellerNextAction(order) && <button type="button" disabled={actionBusy === order._id} onClick={() => changeStatus(order._id, sellerNextAction(order)[0])} className="flex-1 rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white disabled:opacity-50">{actionBusy === order._id ? 'Updating…' : sellerNextAction(order)[1]}</button>}
                {filterRole === 'buyer' && ((order.deliveryMethod === 'pickup' && order.status === 'ready') || (order.deliveryMethod === 'delivery' && order.status === 'shipped' && order.deliveryRequest?.status === 'delivered')) && <button type="button" disabled={actionBusy === order._id} onClick={() => markReceived(order._id)} className="flex-1 rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white disabled:opacity-50">{actionBusy === order._id ? 'Updating…' : 'Confirm received'}</button>}
                {filterRole === 'buyer' && order.status === 'delivered' && (
                  <button type="button" onClick={() => { setReviewType('product'); setReviewOrderId(order._id) }} className="flex-1 bg-yellow-500 hover:bg-yellow-600 text-white py-2 rounded-lg font-semibold transition">Leave Review</button>
                )}
              </div>
              {reviewOrderId === order._id && <form onSubmit={submitReview} className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <h4 className="font-bold text-gray-900">How was this order?</h4>
                <label className="mt-3 block text-sm font-semibold">Review about
                  <select value={reviewType} onChange={event => setReviewType(event.target.value)} className="form-control mt-1 max-w-xs">
                    <option value="product">Produce quality</option>
                    <option value="seller">Seller experience</option>
                    {order.deliveryRequest?.transporter && <option value="transporter">Transporter experience</option>}
                  </select>
                </label>
                <label className="mt-3 block text-sm font-semibold">Rating
                  <select value={reviewRating} onChange={event => setReviewRating(Number(event.target.value))} className="form-control max-w-32"><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select>
                </label>
                <div className="mt-3 flex flex-wrap gap-2">{['Fresh produce','Fast delivery','Accurate weight','Good communication','Fair price'].map(tag => <label key={tag} className="flex items-center gap-2 rounded-full border bg-white px-3 py-2 text-xs font-semibold"><input type="checkbox" checked={reviewTags.includes(tag)} onChange={event => setReviewTags(current => event.target.checked ? [...current,tag] : current.filter(item => item !== tag))}/>{tag}</label>)}</div>
                <textarea value={reviewComment} onChange={event => setReviewComment(event.target.value)} rows="3" maxLength="1000" placeholder="Share a short review (optional)" className="form-control mt-3"/>
                <div className="mt-3 flex gap-2"><button type="submit" disabled={reviewBusy} className="btn-primary">{reviewBusy ? 'Submitting…' : 'Submit review'}</button><button type="button" onClick={() => setReviewOrderId(null)} className="btn-secondary">Cancel</button></div>
              </form>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
