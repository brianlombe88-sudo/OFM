import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ProductCatalog from '../components/ProductCatalog'
import Icon from '../components/Icon'
import { formatCurrency, getProductCurrency } from '../utils/currency'
import { getCommunityStats } from '../api'

const categories = ['Vegetables', 'Fruits', 'Grains', 'Tubers', 'Poultry', 'Dairy']

export default function Home() {
  const [search, setSearch] = useState('')
  const [featuredProduct, setFeaturedProduct] = useState(null)
  const [stats, setStats] = useState(null)
  const navigate = useNavigate()
  const updateFeaturedProduct = useCallback(products => setFeaturedProduct(products[0] || null), [])
  useEffect(() => { getCommunityStats().then(data => setStats(data.stats || null)).catch(() => {}) }, [])
  function submitSearch(event) {
    event.preventDefault()
    navigate(search.trim() ? `/market?q=${encodeURIComponent(search.trim())}` : '/market')
  }
  const statItems = [
    { label: 'Farmers', value: stats?.farmers, icon: 'users' },
    { label: 'Buyers', value: stats?.buyers, icon: 'user' },
    { label: 'Transporters', value: stats?.transporters, icon: 'truck' }
  ]
  return <div className="home-page social-home">
    <section className="social-hero">
      <div className="social-hero-copy">
        <span className="social-kicker">OUR FARM MARKET</span>
        <h1>Fresh from the farm.</h1>
        <p>Find produce. Meet the people behind it.</p>
        <form className="social-search" onSubmit={submitSearch}><Icon name="search"/><input type="search" placeholder="Search produce..." aria-label="Search produce" value={search} onChange={e => setSearch(e.target.value)}/><button type="submit">Search</button></form>
        <div className="social-hero-links"><Link to="/market">Explore market <Icon name="search" size={17}/></Link><Link to="/register?role=farmer">Sell on OFM <Icon name="plus" size={17}/></Link></div>
      </div>
      <div className="social-hero-photo">
        {featuredProduct?.images?.[0] ? <img src={featuredProduct.images[0]} alt={featuredProduct.title}/> : <div className="social-photo-placeholder"><Icon name="package" size={54}/></div>}
        {featuredProduct && <Link className="social-feature-label" to={`/product/${featuredProduct._id}`}><strong>{featuredProduct.title}</strong><span>{formatCurrency(featuredProduct.price, getProductCurrency(featuredProduct))} / {featuredProduct.unit || 'unit'}</span></Link>}
      </div>
    </section>
    <section className="community-strip" aria-label="OFM community">
      {statItems.map(item => <div className="community-stat" key={item.label}><Icon name={item.icon} size={23}/><div><strong>{stats ? Number(item.value || 0).toLocaleString() : '—'}</strong><span>{item.label}</span></div></div>)}
    </section>
    <section className="social-categories"><div className="social-section-head"><h2>Explore categories</h2><Link to="/market">See all</Link></div><div className="social-category-row">{categories.map((category, index) => <Link key={category} to={`/market?category=${encodeURIComponent(category)}`} className="social-category"><span><Icon name={['leaf','apple','wheat','carrot','egg','milk'][index]} size={27}/></span><strong>{category}</strong></Link>)}</div></section>
    <ProductCatalog compact onProductsLoaded={updateFeaturedProduct}/>
    <section className="social-join"><div><h2>Grow with OFM</h2><p>Join farmers, buyers and transporters trading in one place.</p></div><Link to="/register">Create account <Icon name="plus" size={18}/></Link></section>
  </div>
}
