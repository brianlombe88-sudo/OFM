import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ProductCatalog from '../components/ProductCatalog'

const categories = ['Vegetables', 'Fruits', 'Grains', 'Tubers', 'Poultry', 'Dairy']

export default function Home() {
  const [search, setSearch] = useState('')
  const navigate = useNavigate()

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
            <h1 className="hero-title">A closer connection<br />to <em>what grows.</em></h1>
            <p className="hero-description">
              Discover fresh produce listed by farmers and marketeers. Browse local harvests,
              compare original listing prices, and buy with confidence.
            </p>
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
            <div className="hero-note"><span>●</span> Open marketplace · No account needed to browse</div>
          </div>
          <aside className="hero-aside" aria-label="Marketplace information">
            <div className="hero-aside-label">Rooted in good trade</div>
            <div className="hero-aside-title">A fairer way to bring harvests to market.</div>
            <div className="hero-aside-row"><span>Browse independently</span><strong>Always open</strong></div>
            <div className="hero-aside-row"><span>Seller-set listing currency</span><strong>No conversion</strong></div>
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

      <ProductCatalog compact />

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
