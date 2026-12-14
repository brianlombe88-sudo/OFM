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
    <div className="home-page premium-home">
      <section className="home-hero premium-hero">
        <div className="hero-inner premium-hero-inner">
          <div className="hero-copy premium-hero-copy">
            <div className="hero-eyebrow">A marketplace rooted in the land</div>
            <h1 className="hero-title">Good things grow<br /><em>closer together.</em></h1>
            <p className="hero-description">
              Discover fresh produce from farmers and marketeers, compare real listings, and bring the people behind every harvest closer to the people who need it.
            </p>
            <form className="hero-search premium-search" role="search" onSubmit={submitSearch}>
              <span className="premium-search-icon" aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="What are you looking for today?"
                aria-label="Search marketplace"
                value={search}
                onChange={event => setSearch(event.target.value)}
              />
              <button type="submit">Find produce <span aria-hidden="true">↗</span></button>
            </form>
            <div className="hero-actions premium-hero-actions">
              <Link to="/market" className="hero-primary-action">Explore the marketplace <span aria-hidden="true">→</span></Link>
              <Link to="/register?role=farmer" className="hero-secondary-action">I'm here to sell</Link>
            </div>
            <div className="hero-note"><span aria-hidden="true">●</span> Open to explore · No account needed to browse</div>
          </div>
          <aside
            className="hero-showcase premium-showcase"
            aria-label={featuredProduct ? 'A live OFM marketplace listing' : 'OFM marketplace introduction'}
          >
            {featuredProduct?.images?.[0]
              ? <img className="hero-showcase-image" src={featuredProduct.images[0]} alt={featuredProduct.title} fetchPriority="high" />
              : <div className="hero-showcase-placeholder premium-showcase-placeholder" aria-hidden="true"><span>OFM</span></div>}
            <div className="hero-showcase-caption premium-showcase-caption">
              <div>
                <span className="hero-showcase-label">{featuredProduct ? 'A live marketplace listing' : 'Rooted in local trade'}</span>
                <strong>{featuredProduct?.title || 'From the people who grow it.'}</strong>
                {featuredProduct && <span>{formatCurrency(featuredProduct.price, getProductCurrency(featuredProduct))} · per {featuredProduct.unit || 'unit'}</span>}
              </div>
              {featuredProduct && <Link to={`/product/${featuredProduct._id}`} aria-label={`View ${featuredProduct.title}`}>View listing <span aria-hidden="true">↗</span></Link>}
            </div>
            <div className="premium-image-note">OUR FARM MARKET <span>•</span> FRESH CONNECTIONS</div>
          </aside>
        </div>
        <div className="premium-hero-bottom" aria-hidden="true"><span>GROW</span><span>TRADE</span><span>THRIVE</span></div>
      </section>

      <section className="premium-category-section" aria-labelledby="category-heading">
        <div className="premium-section-heading">
          <div><p className="section-kicker">Start with what you need</p><h2 id="category-heading" className="display-heading">Explore the harvest</h2></div>
          <Link to="/market" className="premium-text-link">View all produce <span aria-hidden="true">↗</span></Link>
        </div>
        <nav className="premium-category-list" aria-label="Browse product categories">
          {categories.map((category, index) => (
            <Link key={category} to={`/market?category=${encodeURIComponent(category)}`} className="premium-category-link">
              <span className="premium-category-number">0{index + 1}</span>
              <span>{category}</span>
              <span className="premium-category-arrow" aria-hidden="true">↗</span>
            </Link>
          ))}
        </nav>
      </section>

      <div className="premium-listings-intro">
        <div><p className="section-kicker">Listed by real sellers</p><h2 className="display-heading">Fresh from the marketplace.</h2><p>Browse available produce and compare each listing in the seller’s original currency.</p></div>
        <Link to="/market" className="btn-secondary">Browse all listings <span aria-hidden="true">→</span></Link>
      </div>
      <ProductCatalog compact onProductsLoaded={updateFeaturedProduct} />

      <section className="home-benefits premium-benefits" aria-label="How OFM works">
        <article className="home-benefit"><div className="home-benefit-mark">01</div><div><strong>Discover local produce</strong><p>Explore public listings from farmers and marketeers before creating an account.</p></div></article>
        <article className="home-benefit"><div className="home-benefit-mark">02</div><div><strong>Know what you are paying</strong><p>Every listing keeps its seller-selected currency. OFM does not silently convert prices.</p></div></article>
        <article className="home-benefit"><div className="home-benefit-mark">03</div><div><strong>Trade when you are ready</strong><p>Create an account when you want to place an order, sell produce or manage deliveries.</p></div></article>
      </section>

      <section className="premium-seller-cta">
        <div><p className="section-kicker">For farmers and marketeers</p><h2 className="display-heading">Your harvest deserves<br />a wider market.</h2><p>Bring your produce online and make it easier for buyers to discover what you have available.</p></div>
        <Link to="/register?role=farmer" className="hero-primary-action">Start selling on OFM <span aria-hidden="true">↗</span></Link>
      </section>
      <footer className="page-footer">OFM · Our Farm Market · A marketplace for fresh produce and the people behind it.</footer>
    </div>
  )
}
