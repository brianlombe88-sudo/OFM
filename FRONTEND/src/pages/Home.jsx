import React, { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ProductCatalog from '../components/ProductCatalog'
import { formatCurrency, getProductCurrency } from '../utils/currency'

const categories = ['Vegetables', 'Fruits', 'Grains', 'Tubers', 'Poultry', 'Dairy']

export default function Home() {
  const [search, setSearch] = useState('')
  const [featuredProduct, setFeaturedProduct] = useState(null)
  const navigate = useNavigate()

  const updateFeaturedProduct = useCallback(products => {
    setFeaturedProduct(products[0] || null)
  }, [])

  function submitSearch(event) {
    event.preventDefault()
    const query = search.trim()
    navigate(query ? `/market?q=${encodeURIComponent(query)}` : '/market')
  }

  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="hero-inner">
          <div className="hero-copy">
            <div className="hero-eyebrow">Good food begins at the farm</div>
            <h1 className="hero-title">Fresh from the farm.<br /><em>Closer to everyone.</em></h1>
            <p className="hero-description">
              Discover fresh produce, connect with farmers and marketeers, and bring better trade closer to home.
            </p>
            <div className="hero-actions">
              <Link to="/market" className="hero-primary-action">Explore Marketplace</Link>
              <Link to="/register?role=farmer" className="hero-secondary-action">Start Selling <span aria-hidden="true">→</span></Link>
            </div>
            <form className="hero-search" role="search" onSubmit={submitSearch}>
              <input
                type="search"
                placeholder="What are you looking for?"
                aria-label="Search marketplace"
                value={search}
                onChange={event => setSearch(event.target.value)}
              />
              <button type="submit">Explore produce</button>
            </form>
            <div className="hero-note"><span aria-hidden="true">●</span> Open marketplace · No account needed to browse</div>
          </div>
          <aside
            className="hero-showcase"
            aria-label={featuredProduct ? 'A real listing from the OFM marketplace' : 'OFM marketplace preview'}
          >
            {featuredProduct?.images?.[0]
              ? <img className="hero-showcase-image" src={featuredProduct.images[0]} alt={featuredProduct.title} fetchPriority="high" />
              : <div className="hero-showcase-placeholder" aria-hidden="true"><span>OFM</span></div>}
            <div className="hero-showcase-caption">
              <div>
                <span className="hero-showcase-label">{featuredProduct ? 'From the marketplace' : 'The OFM marketplace'}</span>
                <strong>{featuredProduct?.title || 'Real harvests. Direct connections.'}</strong>
                {featuredProduct && <span>{formatCurrency(featuredProduct.price, getProductCurrency(featuredProduct))} · {featuredProduct.unit || 'unit'}</span>}
              </div>
              {featuredProduct && <Link to={`/product/${featuredProduct._id}`} aria-label={`View ${featuredProduct.title}`}>View listing <span aria-hidden="true">↗</span></Link>}
            </div>
          </aside>
        </div>
      </section>

      <nav className="catalog-section !pb-0" aria-label="Browse product categories">
        <div className="flex flex-wrap gap-2">
          {categories.map(category => (
            <Link key={category} to={`/market?category=${encodeURIComponent(category)}`} className="btn-secondary">
              {category}
            </Link>
          ))}
        </div>
      </nav>

      <ProductCatalog compact onProductsLoaded={updateFeaturedProduct} />

      <section className="home-benefits" aria-label="Why use OFM">
        <article className="home-benefit">
          <div className="home-benefit-mark">01</div>
          <div><strong>From the people who grow it</strong><p>Meet local farmers and marketeers through their public listings.</p></div>
        </article>
        <article className="home-benefit">
          <div className="home-benefit-mark">02</div>
          <div><strong>Prices in the seller’s currency</strong><p>See each original listing amount and currency, without silent conversion.</p></div>
        </article>
        <article className="home-benefit">
          <div className="home-benefit-mark">03</div>
          <div><strong>Browse first, join when ready</strong><p>Explore products freely; sign in when you want to order or sell.</p></div>
        </article>
      </section>
      <footer className="page-footer">OFM · Our Farm Market · A marketplace for fresh produce and the people behind it.</footer>
    </div>
  )
}
