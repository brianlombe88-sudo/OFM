import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAdminDashboard, getAdminProducts, getAdminTransactions, getAdminIntelligence } from '../api'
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
  const [intelligence, setIntelligence] = useState(null)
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
      getAdminProducts(token),
      getAdminIntelligence(token).catch(() => null)
    ]).then(([dashboardData, transactionData, productData, intelligenceData]) => {
      const requestError = dashboardData.message || transactionData.message || productData.message
      if (requestError) throw new Error(requestError)
      if (!active) return
      setStats(dashboardData.stats || null)
      setTransactions(transactionData.transactions || [])
      setProducts(productData.products || [])
      setIntelligence(intelligenceData?.message ? null : intelligenceData)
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

      <section className="dashboard-panel space-y-5">
        <div><p className="section-kicker">OFM intelligence · last 30 days</p><h2 className="!mb-1">Marketplace signals</h2><p className="text-sm text-gray-600">Trends calculated from recorded marketplace activity. These are operational signals, not forecasts.</p></div>
        {!intelligence ? <p className="text-sm text-gray-500">Intelligence data is temporarily unavailable or has not been recorded yet.</p> : <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <InsightStat label="New users" value={intelligence.summary?.newUsers} />
            <InsightStat label="New listings" value={intelligence.summary?.newListings} />
            <InsightStat label="Orders placed" value={intelligence.summary?.orders} />
            <InsightStat label="Active listings" value={intelligence.summary?.activeListings} />
            <InsightStat label="Low-stock listings" value={intelligence.summary?.lowStockListings} />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div><h3 className="mb-2 font-bold">Most searched produce</h3>{intelligence.topSearches?.length ? intelligence.topSearches.map(item => <div key={item.keyword} className="flex justify-between gap-3 border-b py-2 text-sm"><span className="capitalize">{item.keyword}</span><strong>{Number(item.searches).toLocaleString()}</strong></div>) : <p className="text-sm text-gray-500">No search activity recorded yet.</p>}</div>
            <div><h3 className="mb-2 font-bold">Most viewed listings</h3>{intelligence.topViewedListings?.length ? intelligence.topViewedListings.slice(0,6).map(item => <div key={item.id} className="flex justify-between gap-3 border-b py-2 text-sm"><span className="min-w-0 truncate">{item.title}</span><strong>{Number(item.views).toLocaleString()} views</strong></div>) : <p className="text-sm text-gray-500">No product views recorded yet.</p>}</div>
          </div>
          <div><h3 className="mb-2 font-bold">Category activity and supply</h3>
            {intelligence.categorySignals?.length ? <div className="table-wrap"><table><thead><tr><th>Category</th><th>Orders · 30d</th><th>Active listings</th><th>Orders per listing</th></tr></thead><tbody>{intelligence.categorySignals.map(row => <tr key={row.category}><td className="font-semibold">{row.category}</td><td>{row.orders30d}</td><td>{row.activeListings}</td><td>{row.ordersPerListing === null ? "No active supply" : row.ordersPerListing.toFixed(2)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-gray-500">Category signals will appear as orders and active listings accumulate.</p>}
          </div>
          <div><h3 className="mb-2 font-bold">Order status distribution</h3><div className="flex flex-wrap gap-2">{intelligence.orderStatuses?.length ? intelligence.orderStatuses.map(item => <span key={item.status} className="rounded-lg bg-green-50 px-3 py-2 text-sm capitalize"><strong>{item.count}</strong> {item.status}</span>) : <p className="text-sm text-gray-500">No orders recorded in this period.</p>}</div></div>
          <p className="text-xs leading-5 text-gray-500">{intelligence.dataNote}</p>
        </>}
      </section>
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

function InsightStat({ label, value }) {
  return <article className="rounded-xl border border-green-100 bg-green-50/60 p-4"><div className="text-xs font-semibold text-gray-600">{label}</div><div className="mt-1 text-2xl font-extrabold text-green-950">{Number(value || 0).toLocaleString()}</div></article>
}
function Stat({ label, value }) {
  return <article className="dashboard-stat"><div className="dashboard-stat-label">{label}</div><div className="dashboard-stat-value">{Number(value || 0).toLocaleString()}</div><div className="dashboard-stat-detail">Current database count</div></article>
}
