import React, { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getCategories, getProducts, trackAnalyticsEvent } from '../api'
import { CURRENCY_OPTIONS } from '../utils/currency'
import ProductCard from './ProductCard'

const FALLBACK_CATEGORIES = ['Vegetables', 'Fruits', 'Grains', 'Tubers', 'Livestock', 'Poultry', 'Eggs', 'Dairy', 'Other']

function SkeletonGrid({ count }) {
  return (
    <div className="product-grid" aria-label="Loading products" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-card" key={index}>
          <div className="skeleton-block skeleton-image" />
          <div className="skeleton-block skeleton-copy" />
          <div className="skeleton-block skeleton-copy" />
        </div>
      ))}
    </div>
  )
}

export default function ProductCatalog({ compact = false, onProductsLoaded }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [category, setCategory] = useState(searchParams.get('category') || '')
  const [currency, setCurrency] = useState(searchParams.get('currency') || '')
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest')
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '')
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '')
  const [province, setProvince] = useState(searchParams.get('province') || '')
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES)
  const [products, setProducts] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [categoriesError, setCategoriesError] = useState('')
  const limit = compact ? 8 : 20

  useEffect(() => {
    let active = true
    getCategories().then(data => {
      if (!active) return
      if (Array.isArray(data.categories) && data.categories.length) setCategories(data.categories)
      setCategoriesError(data.message || '')
    }).catch(requestError => {
      if (active) setCategoriesError(requestError.message || 'Category filters could not be loaded.')
    })
    return () => { active = false }
  }, [reload])

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        const data = await getProducts({
          q: query.trim(),
          category,
          currency,
          sort,
          minPrice,
          maxPrice,
          province,
          page,
          limit
        })
        if (data.message && !Array.isArray(data.products)) throw new Error(data.message)
        if (active) {
          const nextProducts = data.products || []
          setProducts(nextProducts)
          setTotal(Number(data.total) || 0)
          onProductsLoaded?.(nextProducts)
        }
      } catch (requestError) {
        if (active) {
          setProducts([])
          setTotal(0)
          setError(requestError.message || 'Products could not be loaded.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [query, category, currency, sort, minPrice, maxPrice, province, page, limit, reload, onProductsLoaded])

  function syncUrl(next) {
    const params = new URLSearchParams()
    if (next.q) params.set('q', next.q)
    if (next.category) params.set('category', next.category)
    if (next.currency) params.set('currency', next.currency)
    if (next.sort && next.sort !== 'newest') params.set('sort', next.sort)
    if (next.minPrice) params.set('minPrice', next.minPrice)
    if (next.maxPrice) params.set('maxPrice', next.maxPrice)
    if (next.province) params.set('province', next.province)
    setSearchParams(params, { replace: true })
  }

  function changeFilter(name, value) {
    const next = { q: query.trim(), category, currency, sort, minPrice, maxPrice, province }
    next[name] = value
    if (name === 'q') setQuery(value)
    if (name === 'category') setCategory(value)
    if (name === 'currency') {
      setCurrency(value)
      setMinPrice('')
      setMaxPrice('')
      next.minPrice = ''
      next.maxPrice = ''
    }
    if (name === 'sort') setSort(value)
    if (name === 'minPrice') setMinPrice(value)
    if (name === 'maxPrice') setMaxPrice(value)
    if (name === 'province') setProvince(value)
    setPage(1)
    syncUrl(next)
  }

  function search(event) {
    event.preventDefault()
    if (query.trim().length >= 2) trackAnalyticsEvent({ type: 'search', keyword: query.trim() })
    setPage(1)
    syncUrl({ q: query.trim(), category, currency, sort, minPrice, maxPrice, province })
  }

  function clearFilters() {
    setQuery('')
    setCategory('')
    setCurrency('')
    setSort('newest')
    setMinPrice('')
    setMaxPrice('')
    setProvince('')
    setPage(1)
    setSearchParams('', { replace: true })
  }

  const farmerGroups = useMemo(() => {
    const groups = new Map()
    products.forEach(product => {
      const sellerId = product.seller?._id || product.seller?.name || 'community'
      if (!groups.has(sellerId)) groups.set(sellerId, { id: sellerId, name: product.seller?.name || 'OFM farmers', location: [product.seller?.location?.district, product.seller?.location?.province].filter(Boolean).join(', '), products: [] })
      groups.get(sellerId).products.push(product)
    })
    return Array.from(groups.values())
  }, [products])

  const pages = Math.ceil(total / limit)
  const filtered = Boolean(query || category || currency || sort !== 'newest' || minPrice || maxPrice || province)

  return (
    <section className="catalog-section" aria-labelledby="catalog-heading">
      <div className="catalog-heading-row">
        <div>
          <p className="section-kicker">The OFM marketplace</p>
          <h2 className="catalog-title" id="catalog-heading">{compact ? 'Fresh from the market' : 'Explore farm produce'}</h2>
        </div>
        {compact && <Link className="btn-secondary" to="/market">View all listings</Link>}
      </div>

      <div className="catalog-tools">
        <div className="row g-2">
          <form className="catalog-search col-12 col-xl-4" onSubmit={search} role="search">
            <span aria-hidden="true">⌕</span>
            <input className="form-control" aria-label="Search products" placeholder="Search produce, sellers..." value={query} onChange={event => setQuery(event.target.value)} />
            <button type="submit" className="btn-quiet">Search</button>
          </form>
          <div className="col-12 col-sm-6 col-xl-2"><select className="form-select" aria-label="Filter by category" value={category} onChange={event => changeFilter('category', event.target.value)}>
            <option value="">All categories</option>
            {categories.map(item => <option key={item} value={item}>{item}</option>)}
          </select></div>
          <div className="col-12 col-sm-6 col-xl-2"><select className="form-select" aria-label="Filter by currency" value={currency} onChange={event => changeFilter('currency', event.target.value)}>
            <option value="">All currencies</option>
            {CURRENCY_OPTIONS.map(item => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}
          </select></div>
          <div className="col-12 col-sm-6 col-xl-2"><select className="form-select" aria-label="Sort products" value={sort} onChange={event => changeFilter('sort', event.target.value)}>
            <option value="newest">Newest listings</option>
            <option value="price_asc" disabled={!currency}>Price: low to high{!currency ? ' · choose currency' : ''}</option>
            <option value="price_desc" disabled={!currency}>Price: high to low{!currency ? ' · choose currency' : ''}</option>
          </select></div>
          <div className="col-12 col-sm-6 col-xl-1"><input className="form-control catalog-filter-input" aria-label="Minimum price" type="number" min="0" placeholder={`Min price${currency ? ` · ${currency}` : ''}`} value={minPrice} disabled={!currency} onChange={event => changeFilter('minPrice', event.target.value)} /></div>
          <div className="col-12 col-sm-6 col-xl-1"><input className="form-control catalog-filter-input" aria-label="Maximum price" type="number" min="0" placeholder={`Max price${currency ? ` · ${currency}` : ''}`} value={maxPrice} disabled={!currency} onChange={event => changeFilter('maxPrice', event.target.value)} /></div>
          <div className="col-12 col-sm-6 col-xl-2"><input className="form-control catalog-filter-input" aria-label="Filter by province" placeholder="Province" value={province} onChange={event => changeFilter('province', event.target.value)} /></div>
        </div>
      </div>
      {categoriesError && <p className="catalog-category-error" role="status">Category filters could not be refreshed. Common category options remain available.</p>}

      <div className="catalog-result-line">
        <span>{loading ? 'Finding fresh listings…' : `${total} ${total === 1 ? 'listing' : 'listings'}${currency ? ` · ${currency}` : ''}`}</span>
        {filtered && <button type="button" className="btn-quiet" onClick={clearFilters}>Clear filters</button>}
      </div>

      {loading ? <SkeletonGrid count={compact ? 4 : 8} /> : error ? (
        <div className="catalog-state" role="alert">
          <strong>We couldn’t load the marketplace.</strong>
          <p>{error}</p>
          <button type="button" className="btn-secondary" onClick={() => setReload(value => value + 1)}>Try again</button>
        </div>
      ) : products.length ? (
        <>
          <div className="farmer-feed">{farmerGroups.map(group => <section className="farmer-feed-group" key={group.id}><header><div><strong>{group.name}</strong>{group.location && <span>{group.location}</span>}</div><small>{group.products.length} listings</small></header><div className="farmer-product-track">{group.products.map(product => <ProductCard key={product._id} product={product} />)}</div></section>)}</div>
          {!compact && pages > 1 && <nav className="flex items-center justify-center gap-3 pt-7" aria-label="Product pages">
            <button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Previous</button>
            <span className="text-sm text-gray-600">Page {page} of {pages}</span>
            <button type="button" className="btn-secondary" disabled={page >= pages} onClick={() => setPage(value => value + 1)}>Next</button>
          </nav>}
        </>
      ) : (
        <div className="catalog-state">
          <strong>No listings match those filters yet.</strong>
          <p>Try a different search or clear the filters to see all available produce.</p>
          {filtered && <button type="button" className="btn-secondary" onClick={clearFilters}>Show all products</button>}
        </div>
      )}
    </section>
  )
}
