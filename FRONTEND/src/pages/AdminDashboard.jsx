import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAdminDashboard, getAdminProducts, getAdminTransactions } from '../api'
import { formatCurrency } from '../utils/currency'

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('fm_user') || 'null')
  } catch {
    return null
  }
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const token = localStorage.getItem('fm_token')
  const [user] = useState(getUser)
  const [stats, setStats] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }
    if (user?.role !== 'admin') {
      navigate('/')
      return
    }
    let active = true
    Promise.all([
      getAdminDashboard(token),
      getAdminTransactions(token),
      getAdminProducts(token)
    ]).then(([dashboardData, transactionData, productData]) => {
      const requestError = dashboardData.message || transactionData.message || productData.message
      if (requestError) throw new Error(requestError)
      if (!active) return
      setStats(dashboardData.stats || null)
      setTransactions(transactionData.transactions || [])
      setProducts(productData.products || [])
    }).catch(requestError => {
      if (active) setError(requestError.message || 'Admin data could not be loaded.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [navigate, token, user])

  if (loading) return <div className="dashboard-shell"><div className="dashboard-loading">Loading OFM administration…</div></div>

  return (
    <div className="dashboard-shell admin-workspace space-y-7">
      <header className="dashboard-hero">
        <div><p className="section-kicker !text-green-100">OFM administration</p><h1>Marketplace overview</h1><p>Live totals and recent platform activity from the database.</p></div>
      </header>
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{error}</div>}
      {stats && <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Registered users" value={stats.totalUsers} />
        <Stat label="Active sellers" value={stats.totalSellers} />
        <Stat label="Product listings" value={stats.totalProducts} />
        <Stat label="Orders placed" value={stats.totalOrders} />
      </section>}

      <section className="dashboard-panel">
        <div className="mb-4"><p className="section-kicker">Database records</p><h2>Recent transactions</h2></div>
        {transactions.length ? <div className="table-wrap">
          <table><thead><tr><th>Transaction</th><th>Buyer</th><th>Seller</th><th>Amount</th><th>Platform fee</th><th>Status</th></tr></thead>
            <tbody>{transactions.map(transaction => <tr key={transaction._id}>
              <td className="font-mono">#{String(transaction._id).slice(-8).toUpperCase()}</td>
              <td>{transaction.buyer?.name || '—'}</td>
              <td>{transaction.seller?.name || '—'}</td>
              <td className="font-semibold">{formatCurrency(transaction.amount, transaction.currency)}</td>
              <td>{formatCurrency(transaction.platformFee, transaction.currency)}</td>
              <td><span className="status-pill">{transaction.status}</span></td>
            </tr>)}</tbody>
          </table>
        </div> : <div className="dashboard-empty">No transactions are recorded yet.</div>}
      </section>

      <section className="dashboard-panel">
        <div className="mb-4"><p className="section-kicker">Inventory</p><h2>Recent product listings</h2></div>
        {products.length ? <div className="table-wrap">
          <table><thead><tr><th>Product</th><th>Seller</th><th>Category</th><th>Price</th><th>Availability</th></tr></thead>
            <tbody>{products.map(product => <tr key={product._id}>
              <td className="font-semibold">{product.title}</td>
              <td>{product.seller?.name || '—'}</td>
              <td>{product.category || '—'}</td>
              <td>{formatCurrency(product.price, product.currency)}</td>
              <td><span className={`status-pill${product.isSoldOut || !product.quantity ? ' danger' : ''}`}>{product.isSoldOut || !product.quantity ? 'Sold out' : `${product.quantity} ${product.unit || 'units'}`}</span></td>
            </tr>)}</tbody>
          </table>
        </div> : <div className="dashboard-empty">No product listings found.</div>}
      </section>
    </div>
  )
}

function Stat({ label, value }) {
  return <article className="dashboard-stat"><div className="dashboard-stat-label">{label}</div><div className="dashboard-stat-value">{Number(value || 0).toLocaleString()}</div><div className="dashboard-stat-detail">Current database count</div></article>
}
