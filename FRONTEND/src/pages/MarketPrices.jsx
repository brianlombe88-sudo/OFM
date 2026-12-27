import React, { useEffect, useMemo, useState } from 'react'
import { getMarketPrices } from '../api'

const money = (currency, value) => `${currency || 'NGN'} ${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export default function MarketPrices() {
  const [data, setData] = useState({ prices: [], filters: { provinces: [], categories: [] } })
  const [province, setProvince] = useState('')
  const [category, setCategory] = useState('')
  const [currency, setCurrency] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getMarketPrices({ province, category, currency })
      .then(result => {
        if (!active) return
        if (!result || !Array.isArray(result.prices)) throw new Error(result?.message || 'Price data is unavailable.')
        setData(result)
      })
      .catch(err => { if (active) setError('market-prices-unavailable') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [province, category, currency, retryCount])

  const lastUpdated = useMemo(() => data.updatedAt ? new Date(data.updatedAt).toLocaleString() : 'Not available', [data.updatedAt])

  return (
    <div className="page-shell market-prices-page">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="section-kicker">Market intelligence</p>
          <h1 className="display-heading text-4xl sm:text-5xl">Agricultural price watch</h1>
          <p className="mt-2 max-w-2xl text-gray-600">Compare current asking prices across active OFM produce listings.</p>
        </div>
        <a className="btn-secondary" href="/market">Browse produce</a>
      </div>

      <div className="surface-card p-4 sm:p-5 mb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-bold text-lg">Price comparison</h2>
            <p className="text-sm text-gray-500">Filter by province, crop category and currency.</p>
          </div>
          <span className="text-xs font-semibold rounded-full bg-amber-50 text-amber-800 px-3 py-1">OFM listing data</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="text-sm font-semibold">Province
            <select className="form-control" value={province} onChange={e => setProvince(e.target.value)}>
              <option value="">All provinces</option>
              {data.filters.provinces.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">Produce category
            <select className="form-control" value={category} onChange={e => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {data.filters.categories.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">Currency
            <select className="form-control" value={currency} onChange={e => setCurrency(e.target.value)}>
              <option value="">All currencies</option>
              <option value="ZMW">ZMW</option>
              <option value="USD">USD</option>
              <option value="NGN">NGN</option>
            </select>
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="text-sm text-gray-600">{data.prices.length} price groups</p>
        <p className="text-xs text-gray-500">Updated: {lastUpdated}</p>
      </div>

      {loading && <div className="surface-card p-8 text-center text-gray-600">Loading current OFM listing prices…</div>}
      {!loading && error && <div className="surface-card p-6 text-center"><h2 className="font-bold text-lg">Prices are temporarily unavailable</h2><p className="text-sm text-gray-600 mt-2">We couldn’t load market prices right now. Please check your connection and try again.</p><button className="btn-secondary mt-3" onClick={() => setRetryCount(value => value + 1)}>Try again</button></div>}
      {!loading && !error && data.prices.length === 0 && <div className="surface-card p-8 text-center"><h2 className="font-bold text-lg">No matching price data yet</h2><p className="text-sm text-gray-600 mt-1">Try another filter or check back when sellers add listings in this category.</p></div>}

      {!loading && !error && data.prices.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.prices.map((item, index) => (
            <article className="surface-card p-5" key={`${item.category}-${item.province}-${item.currency}-${item.unit}-${index}`}>
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-xs uppercase tracking-wider text-green-800 font-bold">{item.province}</p><h3 className="text-xl font-bold mt-1">{item.category}</h3></div>
                <span className="text-xs rounded-full bg-green-50 text-green-800 px-2 py-1">{item.listingCount} listings</span>
              </div>
              <p className="text-xs text-gray-500 mt-1">Prices per {item.unit}</p>
              <div className="grid grid-cols-3 gap-2 mt-5">
                <div><p className="text-xs text-gray-500">Lowest</p><p className="font-bold text-sm">{money(item.currency, item.lowest)}</p></div>
                <div><p className="text-xs text-gray-500">Average</p><p className="font-bold text-sm text-green-800">{money(item.currency, item.average)}</p></div>
                <div><p className="text-xs text-gray-500">Highest</p><p className="font-bold text-sm">{money(item.currency, item.highest)}</p></div>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <strong>Important:</strong> {data.disclaimer || 'Figures are based on seller asking prices in OFM listings. They are not independently verified wholesale prices, completed sale prices or official market quotations.'}
      </div>
    </div>
  )
}
