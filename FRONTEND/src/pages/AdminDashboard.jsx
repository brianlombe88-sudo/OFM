import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAdminDashboard, getAdminProducts, getAdminTransactions, getAdminIntelligence } from '../api'
import { formatCurrency } from '../utils/currency'
import './AdminIntelligence.css'

function getUser() {
  try { return JSON.parse(localStorage.getItem('fm_user') || 'null') }
  catch { return null }
}

const number = value => Number(value || 0).toLocaleString()
const shortDate = value => value ? new Date(value).toLocaleDateString('en', { day: 'numeric', month: 'short' }) : '—'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const token = localStorage.getItem('fm_token')
  const [user] = useState(getUser)
  const [stats, setStats] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [products, setProducts] = useState([])
  const [intelligence, setIntelligence] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true)
    else setLoading(true)
    setError('')
    try {
      const [dashboardData, transactionData, productData, intelligenceData] = await Promise.all([
        getAdminDashboard(token), getAdminTransactions(token), getAdminProducts(token), getAdminIntelligence(token)
      ])
      const requestError = dashboardData.message || transactionData.message || productData.message || intelligenceData.message
      if (requestError) throw new Error(requestError)
      setStats(dashboardData.stats || null)
      setTransactions(transactionData.transactions || [])
      setProducts(productData.products || [])
      setIntelligence(intelligenceData || null)
    } catch (requestError) {
      setError(requestError.message || 'Admin data could not be loaded.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [token])

  useEffect(() => {
    if (!token) { navigate('/login'); return }
    if (user?.role !== 'admin') { navigate('/'); return }
    load()
  }, [navigate, token, user, load])

  if (loading) return <div className="dashboard-shell"><div className="dashboard-loading">Preparing your OFM intelligence workspace…</div></div>

  const summary = intelligence?.summary || {}
  const daily = intelligence?.dailyTrends || []
  const hasDailyData = daily.some(day => day.users || day.listings || day.orders)

  return (
    <main className="dashboard-shell admin-workspace intelligence-workspace">
      <header className="intel-hero">
        <div className="intel-hero-copy">
          <span className="intel-eyebrow">OFM · EXECUTIVE COMMAND</span>
          <h1>Your marketplace.<br /><em>Under command.</em></h1>
          <p>One control room for the people, products, movement and decisions powering the OFM network.</p>
        </div>
        <div className="intel-hero-meta">
          <span className="intel-live-dot" /> PLATFORM OVERVIEW
          <small>Live operational snapshot · 30-day intelligence</small>
          <button type="button" onClick={() => load(true)} disabled={refreshing}>
            <span aria-hidden="true">↻</span> {refreshing ? 'Updating…' : 'Refresh insights'}
          </button>
          <button type="button" onClick={() => navigate('/admin-onboarding')}>
            Accounts, invitations & storage
          </button>
        </div>
        <div className="intel-hero-mark" aria-hidden="true">OFM</div>
      </header>

      {error && <div role="alert" className="intel-alert">{error}</div>}

      <section className="intel-command-grid" aria-label="Administration shortcuts">
        <button type="button" className="intel-command-card intel-command-primary" onClick={() => navigate('/admin-onboarding')}>
          <span className="intel-command-icon" aria-hidden="true">✳</span>
          <span className="intel-command-copy"><small>PEOPLE & FACILITIES</small><strong>Onboarding desk</strong><em>Invitations, applications, approvals and storage facilities.</em></span>
          <span className="intel-command-arrow" aria-hidden="true">↗</span>
        </button>
        <button type="button" className="intel-command-card" onClick={() => navigate('/admin-control')}>
          <span className="intel-command-icon" aria-hidden="true">⌘</span>
          <span className="intel-command-copy"><small>PLATFORM GOVERNANCE</small><strong>Control & security</strong><em>Accounts, listing moderation, alerts and audit history.</em></span>
          <span className="intel-command-arrow" aria-hidden="true">↗</span>
        </button>
        <button type="button" className="intel-command-card" onClick={() => navigate('/storage')}>
          <span className="intel-command-icon" aria-hidden="true">⌂</span>
          <span className="intel-command-copy"><small>MARKET INFRASTRUCTURE</small><strong>Storage network</strong><em>Explore the storage facilities connected to OFM.</em></span>
          <span className="intel-command-arrow" aria-hidden="true">↗</span>
        </button>
      </section>

      <section className="intel-section intel-overview">
        <div className="intel-section-heading">
          <div><span className="intel-eyebrow">01 / EXECUTIVE OVERVIEW</span><h2>The marketplace, today.</h2></div>
          <p>Current platform totals and activity recorded in the last 30 days.</p>
        </div>
        <div className="intel-kpi-grid">
          <Kpi label="Registered users" value={stats?.totalUsers} note="All account roles" symbol="◉" tone="forest" />
          <Kpi label="Active sellers" value={stats?.totalSellers} note="Farmer & marketeer accounts" symbol="♧" tone="sage" />
          <Kpi label="Product listings" value={stats?.totalProducts} note={`+${number(summary.newListings)} added · 30 days`} symbol="▤" tone="gold" />
          <Kpi label="Orders placed" value={stats?.totalOrders} note={`${number(summary.orders)} placed · 30 days`} symbol="↗" tone="clay" />
        </div>
        <div className="intel-mini-grid">
          <MiniMetric label="New users" value={summary.newUsers} />
          <MiniMetric label="New listings" value={summary.newListings} />
          <MiniMetric label="Orders this period" value={summary.orders} />
          <MiniMetric label="Active supply" value={summary.activeListings} />
          <MiniMetric label="Low-stock listings" value={summary.lowStockListings} />
        </div>
      </section>

      <section className="intel-section">
        <div className="intel-section-heading">
          <div><span className="intel-eyebrow">02 / MARKETPLACE MOMENTUM</span><h2>Activity over time.</h2></div>
          <span className="intel-period-tag">30 DAY VIEW</span>
        </div>
        <div className="intel-panel intel-trend-panel">
          <div className="intel-panel-top">
            <div><h3>Daily marketplace activity</h3><p>New accounts, product listings and orders by day.</p></div>
            <div className="intel-legend"><span><i className="legend-users" /> Users</span><span><i className="legend-listings" /> Listings</span><span><i className="legend-orders" /> Orders</span></div>
          </div>
          {hasDailyData ? <ActivityChart data={daily} /> : <EmptyState title="Activity is still building" detail="Daily trends will appear here as users, listings and orders are recorded." />}
        </div>
      </section>

      <section className="intel-section intel-two-col">
        <div className="intel-panel">
          <div className="intel-panel-top"><div><span className="intel-eyebrow">DEMAND SIGNALS</span><h3>What buyers are searching for</h3><p>Recorded search terms · 30 days</p></div></div>
          {intelligence?.topSearches?.length ? <RankList items={intelligence.topSearches} nameKey="keyword" valueKey="searches" unit="searches" /> : <EmptyState title="No search data yet" detail="Search terms will rank here when buyers search the marketplace." />}
        </div>
        <div className="intel-panel">
          <div className="intel-panel-top"><div><span className="intel-eyebrow">PRODUCT INTEREST</span><h3>Most viewed listings</h3><p>All-time recorded product views</p></div></div>
          {intelligence?.topViewedListings?.length ? <div className="intel-view-list">{intelligence.topViewedListings.slice(0, 6).map((item, index) => <div className="intel-view-row" key={item.id}><span className="intel-rank">{String(index + 1).padStart(2, '0')}</span><div className="intel-view-name"><strong>{item.title}</strong><small>{item.category || 'Other'}</small></div><b>{number(item.views)} <small>views</small></b></div>)}</div> : <EmptyState title="No product views yet" detail="Product interest will appear as shoppers browse listings." />}
        </div>
      </section>

      <section className="intel-section">
        <div className="intel-section-heading">
          <div><span className="intel-eyebrow">03 / SUPPLY & DEMAND</span><h2>Where demand meets supply.</h2></div>
          <p>Orders are used as an activity signal, not as proof of completed sales.</p>
        </div>
        <div className="intel-panel">
          <div className="intel-panel-top"><div><h3>Category activity</h3><p>Orders placed in the period compared with current active listings.</p></div><span className="intel-period-tag">BY CATEGORY</span></div>
          {intelligence?.categorySignals?.length ? <CategoryBars rows={intelligence.categorySignals} /> : <EmptyState title="Category signals need more activity" detail="Comparisons will appear when orders and active listings exist in the same categories." />}
        </div>
      </section>

      <section className="intel-section intel-two-col">
        <div className="intel-panel">
          <div className="intel-panel-top"><div><span className="intel-eyebrow">GEOGRAPHIC REACH</span><h3>Regional activity</h3><p>Orders grouped by sellers’ saved province.</p></div></div>
          {intelligence?.regionalActivity?.length ? <RankList items={intelligence.regionalActivity} nameKey="province" valueKey="orders" unit="orders" /> : <EmptyState title="Regional order data unavailable" detail="This view needs orders linked to sellers with a saved province." />}
        </div>
        <div className="intel-panel">
          <div className="intel-panel-top"><div><span className="intel-eyebrow">COMMUNITY FOOTPRINT</span><h3>Where members are joining</h3><p>New accounts by saved province · 30 days.</p></div></div>
          {intelligence?.regionalUsers?.length ? <RankList items={intelligence.regionalUsers} nameKey="province" valueKey="users" unit="members" /> : <EmptyState title="No regional sign-up data yet" detail="New member locations will appear when province information is available." />}
        </div>
      </section>

      <section className="intel-section">
        <div className="intel-section-heading"><div><span className="intel-eyebrow">04 / ORDER HEALTH</span><h2>Order status distribution.</h2></div><p>All order statuses recorded in the last 30 days.</p></div>
        <div className="intel-panel intel-status-panel">
          {intelligence?.orderStatuses?.length ? <StatusDistribution items={intelligence.orderStatuses} /> : <EmptyState title="No orders in this period" detail="The distribution will populate when orders are placed." />}
        </div>
      </section>

      <section className="intel-section">
        <div className="intel-section-heading"><div><span className="intel-eyebrow">05 / OPERATIONS</span><h2>Recent marketplace records.</h2></div><p>Latest transactions and inventory entries from the database.</p></div>
        <div className="intel-panel intel-table-panel">
          <div className="intel-panel-top"><div><h3>Recent transactions</h3><p>Latest recorded order transactions.</p></div></div>
          {transactions.length ? <div className="table-wrap"><table><thead><tr><th>Reference</th><th>Buyer</th><th>Seller</th><th>Amount</th><th>Platform fee</th><th>Status</th></tr></thead><tbody>{transactions.map(item => <tr key={item._id}><td className="font-mono">#{String(item._id).slice(-8).toUpperCase()}</td><td>{item.buyer?.name || '—'}</td><td>{item.seller?.name || '—'}</td><td>{formatCurrency(item.amount, item.currency)}</td><td>{formatCurrency(item.platformFee, item.currency)}</td><td><span className="status-pill">{item.status}</span></td></tr>)}</tbody></table></div> : <EmptyState title="No transactions recorded" detail="New transaction records will appear here." />}
        </div>
        <div className="intel-panel intel-table-panel">
          <div className="intel-panel-top"><div><h3>Recent product listings</h3><p>Latest inventory submitted to OFM.</p></div></div>
          {products.length ? <div className="table-wrap"><table><thead><tr><th>Product</th><th>Seller</th><th>Category</th><th>Price</th><th>Availability</th></tr></thead><tbody>{products.map(item => <tr key={item._id}><td><strong>{item.title}</strong></td><td>{item.seller?.name || '—'}</td><td>{item.category || '—'}</td><td>{formatCurrency(item.price, item.currency)}</td><td><span className={`status-pill${item.isSoldOut || !item.quantity ? ' danger' : ''}`}>{item.isSoldOut || !item.quantity ? 'Sold out' : `${item.quantity} ${item.unit || 'units'}`}</span></td></tr>)}</tbody></table></div> : <EmptyState title="No listings found" detail="Product inventory will appear here." />}
        </div>
      </section>

      <footer className="intel-footnote"><span>DATA INTEGRITY NOTE</span><p>{intelligence?.dataNote || 'All figures are derived from available OFM database records. Missing records are not estimated.'}</p><small>Reporting window begins {daily[0]?.date || 'when data becomes available'} · Updated {shortDate(new Date())}</small></footer>
    </main>
  )
}

function Kpi({ label, value, note, symbol, tone }) {
  return <article className={`intel-kpi intel-${tone}`}><div className="intel-kpi-top"><span>{label}</span><i aria-hidden="true">{symbol}</i></div><strong>{number(value)}</strong><small>{note}</small></article>
}
function MiniMetric({ label, value }) { return <div className="intel-mini-metric"><span>{label}</span><strong>{number(value)}</strong></div> }
function EmptyState({ title, detail }) { return <div className="intel-empty"><span aria-hidden="true">◌</span><strong>{title}</strong><p>{detail}</p></div> }

function RankList({ items, nameKey, valueKey, unit }) {
  const max = Math.max(1, ...items.map(item => Number(item[valueKey]) || 0))
  return <div className="intel-rank-list">{items.map((item, index) => <div className="intel-rank-item" key={item[nameKey]}><div className="intel-rank-label"><span><i>{String(index + 1).padStart(2, '0')}</i>{item[nameKey]}</span><b>{number(item[valueKey])} <small>{unit}</small></b></div><div className="intel-rank-track"><span style={{ width: `${Math.max(2, (Number(item[valueKey]) || 0) / max * 100)}%` }} /></div></div>)}</div>
}

function ActivityChart({ data }) {
  const width = 900, height = 260, left = 38, right = 12, top = 16, bottom = 34
  const max = Math.max(1, ...data.flatMap(day => [day.users, day.listings, day.orders]))
  const x = index => left + index * (width - left - right) / Math.max(1, data.length - 1)
  const y = value => top + (height - top - bottom) * (1 - value / max)
  const points = key => data.map((day, index) => `${x(index)},${y(day[key])}`).join(' ')
  const ticks = Array.from({ length: 4 }, (_, i) => Math.round(max * i / 3))
  return <div className="intel-chart-wrap"><svg className="intel-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Line chart of daily users, listings and orders over 30 days">
    {ticks.map(value => <g key={value}><line x1={left} x2={width - right} y1={y(value)} y2={y(value)} className="intel-gridline" /><text x={left - 9} y={y(value) + 4} textAnchor="end" className="intel-axis-label">{value}</text></g>)}
    <polyline points={points('users')} className="intel-line intel-line-users" />
    <polyline points={points('listings')} className="intel-line intel-line-listings" />
    <polyline points={points('orders')} className="intel-line intel-line-orders" />
    {data.filter((_, index) => index % 5 === 0 || index === data.length - 1).map(day => { const index = data.indexOf(day); return <text key={day.date} x={x(index)} y={height - 8} textAnchor="middle" className="intel-axis-label">{day.label}</text> })}
  </svg></div>
}

function CategoryBars({ rows }) {
  const maxOrders = Math.max(1, ...rows.map(row => row.orders30d || 0))
  const maxSupply = Math.max(1, ...rows.map(row => row.activeListings || 0))
  return <div className="intel-category-list">{rows.slice(0, 8).map(row => <div className="intel-category-row" key={row.category}><div className="intel-category-name"><strong>{row.category}</strong><span>{row.orders30d} orders · {row.activeListings} active listings</span></div><div className="intel-category-bars"><div><i className="bar-demand" style={{ width: `${row.orders30d ? Math.max(2, row.orders30d / maxOrders * 100) : 0}%` }} /></div><div><i className="bar-supply" style={{ width: `${row.activeListings ? Math.max(2, row.activeListings / maxSupply * 100) : 0}%` }} /></div></div><b>{row.ordersPerListing === null ? '—' : row.ordersPerListing.toFixed(2)}<small>orders / listing</small></b></div>)}
    <div className="intel-category-legend"><span><i className="bar-demand" /> Orders in period</span><span><i className="bar-supply" /> Current active listings</span></div>
  </div>
}

function StatusDistribution({ items }) {
  const total = items.reduce((sum, item) => sum + (Number(item.count) || 0), 0)
  const colors = ['#315b43', '#b08b49', '#8a9d7b', '#b86f50', '#657b70', '#c8bda7', '#8a8274']
  let offset = 0
  const segments = items.map((item, index) => { const start = offset; offset += total ? item.count / total * 100 : 0; return `${colors[index % colors.length]} ${start}% ${offset}%` })
  return <div className="intel-status-layout"><div className="intel-donut" style={{ background: `conic-gradient(${segments.join(', ')})` }}><div><strong>{number(total)}</strong><small>ORDERS</small></div></div><div className="intel-status-legend">{items.map((item, index) => <div key={item.status}><i style={{ background: colors[index % colors.length] }} /><span>{item.status}</span><b>{number(item.count)}</b><small>{total ? Math.round(item.count / total * 100) : 0}%</small></div>)}</div></div>
}
