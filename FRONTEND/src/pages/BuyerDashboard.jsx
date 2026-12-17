import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getOrders, getProducts } from '../api'
import ProductCard from '../components/ProductCard'

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('fm_user') || 'null')
  } catch {
    return null
  }
}

export default function BuyerDashboard() {
  const navigate = useNavigate()
  const token = localStorage.getItem('fm_token')
  const [user] = useState(getStoredUser)
  const [orders, setOrders] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }
    if (user?.role !== 'buyer') {
      navigate('/')
      return
    }
    let active = true
    Promise.all([getOrders('buyer', token), getProducts({ limit: 6 })])
      .then(([orderData, productData]) => {
        if (orderData.message || productData.message) throw new Error(orderData.message || productData.message)
        if (!active) return
        setOrders(orderData.orders || [])
        setProducts(productData.products || [])
      })
      .catch(requestError => { if (active) setError(requestError.message || 'Dashboard data could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [navigate, token, user])

  const activeOrders = useMemo(
    () => orders.filter(order => ['pending', 'paid', 'processing', 'ready', 'shipped'].includes(order.status)),
    [orders]
  )

  if (loading) return <div className="dashboard-shell"><div className="dashboard-loading">Loading your buyer workspace…</div></div>

  return (
    <div className="dashboard-shell buyer-workspace space-y-7">
      <header className="dashboard-hero">
        <div>
          <p className="section-kicker !text-green-100">Buyer workspace</p>
          <h1>Welcome{user?.name ? `, ${user.name.split(' ')[0]}` : ' back'}</h1>
          <p>Your orders and the latest produce from registered OFM sellers.</p>
        </div>
        <Link to="/market" className="btn-secondary">Browse marketplace</Link>
      </header>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{error}</div>}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Buyer order summary">
        <Stat label="Active orders" value={activeOrders.length} detail="Orders currently in progress" />
        <Stat label="All purchases" value={orders.length} detail="Your order history" />
        <Stat label="Completed orders" value={orders.filter(order => order.status === 'delivered').length} detail="Marked delivered" />
        <Stat label="Fresh listings" value={products.length} detail="Currently available to browse" />
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><p className="section-kicker">Live listings</p><h2 className="display-heading mt-1 text-3xl">Fresh on the market</h2></div>
          <Link to="/market" className="font-semibold text-green-800 hover:underline">See all listings →</Link>
        </div>
        {products.length ? <div className="product-grid">{products.map(product => <ProductCard key={product._id} product={product} />)}</div> : <div className="dashboard-empty">No products are available right now.</div>}
      </section>

      <section className="dashboard-panel">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div><p className="section-kicker">Your activity</p><h2>Recent purchases</h2></div>
          <Link to="/orders" className="font-semibold text-green-800 hover:underline">Order history →</Link>
        </div>
        {orders.length ? <div className="table-wrap">
          <table>
            <thead><tr><th>Product</th><th>Quantity</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>{orders.slice(0, 6).map(order => <tr key={order._id}>
              <td className="font-semibold">{order.product?.title || 'Farm order'}</td>
              <td>{order.quantity || 1} {order.product?.unit || 'units'}</td>
              <td>{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '—'}</td>
              <td><span className="status-pill">{order.status}</span></td>
            </tr>)}</tbody>
          </table>
        </div> : <div className="dashboard-empty">No purchases yet. Browse the marketplace to find your next order.</div>}
      </section>
    </div>
  )
}

function Stat({ label, value, detail }) {
  return <article className="dashboard-stat"><div className="dashboard-stat-label">{label}</div><div className="dashboard-stat-value">{value}</div><div className="dashboard-stat-detail">{detail}</div></article>
}
