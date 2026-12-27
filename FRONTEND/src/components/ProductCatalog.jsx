import React, { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getCategories, getProducts, trackAnalyticsEvent } from '../api'
import { CURRENCY_OPTIONS } from '../utils/currency'
import ProductCard from './ProductCard'
import Icon from './Icon'

const FALLBACK_CATEGORIES = ['Vegetables','Fruits','Grains','Tubers','Livestock','Poultry','Eggs','Dairy','Other']
const PROVINCES = ['Central','Copperbelt','Eastern','Luapula','Lusaka','Muchinga','Northern','North-Western','Southern','Western']
const EMPTY = { category:'', currency:'', sort:'newest', minPrice:'', maxPrice:'', province:'' }

function SkeletonGrid({ count }) {
  return <div className="product-grid" aria-label="Loading products" aria-busy="true">{Array.from({length:count},(_,i)=><div className="skeleton-card" key={i}><div className="skeleton-block skeleton-image"/><div className="skeleton-block skeleton-copy"/><div className="skeleton-block skeleton-copy"/></div>)}</div>
}

export default function ProductCatalog({ compact=false, onProductsLoaded }) {
  const [params,setParams] = useSearchParams()
  const [query,setQuery] = useState(params.get('q')||'')
  const [filters,setFilters] = useState({category:params.get('category')||'',currency:params.get('currency')||'',sort:params.get('sort')||'newest',minPrice:params.get('minPrice')||'',maxPrice:params.get('maxPrice')||'',province:params.get('province')||''})
  const [draft,setDraft] = useState(filters)
  const [open,setOpen] = useState(false)
  const [categories,setCategories] = useState(FALLBACK_CATEGORIES)
  const [products,setProducts] = useState([])
  const [total,setTotal] = useState(0)
  const [page,setPage] = useState(1)
  const [reload,setReload] = useState(0)
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  const limit = compact ? 8 : 20

  useEffect(()=>{let live=true;getCategories().then(d=>{if(live&&d.categories?.length)setCategories(d.categories)}).catch(()=>{});return()=>{live=false}},[reload])
  useEffect(()=>{
    let live=true
    async function load(){setLoading(true);setError('');try{
      const d=await getProducts({q:query.trim(),...filters,page,limit})
      if(d.message&&!Array.isArray(d.products))throw new Error(d.message)
      if(live){setProducts(d.products||[]);setTotal(Number(d.total)||0);onProductsLoaded?.(d.products||[])}
    }catch(e){if(live){setProducts([]);setTotal(0);setError(e.message||'Products could not be loaded.')}}finally{if(live)setLoading(false)}}
    load();return()=>{live=false}
  },[query,filters,page,limit,reload,onProductsLoaded])

  function sync(next,q=query.trim()){
    const p=new URLSearchParams();if(q)p.set('q',q)
    Object.entries(next).forEach(([k,v])=>{if(v&&!(k==='sort'&&v==='newest'))p.set(k,v)})
    setParams(p,{replace:true})
  }
  function apply(next){setFilters(next);setDraft(next);setPage(1);sync(next)}
  function quick(key,value){const next={...filters,[key]:value};if(key==='currency'&&!value){next.minPrice='';next.maxPrice=''}apply(next)}
  function search(e){e.preventDefault();const q=query.trim();if(q.length>=2)trackAnalyticsEvent({type:'search',keyword:q});setPage(1);sync(filters,q)}
  function clear(){setQuery('');apply(EMPTY);setParams('',{replace:true})}
  function remove(key){const next={...filters,[key]:key==='sort'?'newest':''};apply(next)}
  const chips=[
    filters.category&&{key:'category',label:filters.category},
    filters.currency&&{key:'currency',label:filters.currency},
    filters.sort!=='newest'&&{key:'sort',label:filters.sort==='price_asc'?'Price: low to high':'Price: high to low'},
    (filters.minPrice||filters.maxPrice)&&{key:'price',label:`${filters.minPrice||'0'}–${filters.maxPrice||'Any'} ${filters.currency}`},
    filters.province&&{key:'province',label:filters.province}
  ].filter(Boolean)
  const groups=useMemo(()=>{const m=new Map();products.forEach(p=>{const id=p.seller?._id||p.seller?.name||'community';if(!m.has(id))m.set(id,{id,name:p.seller?.name||'OFM farmers',location:[p.seller?.location?.district,p.seller?.location?.province].filter(Boolean).join(', '),products:[]});m.get(id).products.push(p)});return [...m.values()]},[products])
  const pages=Math.ceil(total/limit)

  // The card nearest the horizontal track's centre is visually brought to the front.
  useEffect(()=>{
    const tracks=Array.from(document.querySelectorAll('.farmer-product-track'))
    const cleanups=[]
    tracks.forEach(track=>{
      const cards=Array.from(track.querySelectorAll('.product-card'))
      if(!cards.length)return
      let frame=0
      const updateFocus=()=>{
        cancelAnimationFrame(frame)
        frame=requestAnimationFrame(()=>{
          const bounds=track.getBoundingClientRect()
          const centre=bounds.left+bounds.width/2
          let nearest=null,nearestDistance=Infinity
          cards.forEach(card=>{
            const rect=card.getBoundingClientRect()
            const cardCentre=rect.left+rect.width/2
            const distance=Math.abs(centre-cardCentre)
            const normalized=Math.min(distance/(bounds.width*.72),1)
            card.style.setProperty('--card-focus-scale',(1-normalized*.13).toFixed(3))
            card.style.setProperty('--card-focus-depth',String(Math.round((1-normalized)*10)))
            card.classList.toggle('is-focus-card',distance<nearestDistance)
            if(distance<nearestDistance){nearestDistance=distance;nearest=card}
          })
          cards.forEach(card=>card.classList.toggle('is-focus-card',card===nearest))
        })
      }
      track.addEventListener('scroll',updateFocus,{passive:true})
      window.addEventListener('resize',updateFocus)
      updateFocus()
      cleanups.push(()=>{cancelAnimationFrame(frame);track.removeEventListener('scroll',updateFocus);window.removeEventListener('resize',updateFocus)})
    })
    return()=>cleanups.forEach(cleanup=>cleanup())
  },[products,loading])
  const filtered=Boolean(query.trim()||chips.length)
  const categorySelect=<>{categories.map(x=><option key={x} value={x}>{x}</option>)}</>

  return <section className="catalog-section compact-catalog" aria-labelledby="catalog-heading">
    <div className="catalog-heading-row"><div><p className="section-kicker">The OFM marketplace</p><h2 className="catalog-title" id="catalog-heading">{compact?'Fresh from the market':'Explore farm produce'}</h2></div>{compact&&<Link className="btn-secondary" to="/market">View all listings</Link>}</div>
    <div className="catalog-tools compact-catalog-tools">
      <form className="compact-search-row" onSubmit={search} role="search">
        <label className="compact-search-box"><Icon name="search" size={19}/><input aria-label="Search produce and sellers" placeholder="Search produce, sellers..." value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <button type="button" className="compact-filter-trigger" onClick={()=>{setDraft(filters);setOpen(true)}}><Icon name="sliders" size={17}/>Filters{chips.length>0&&<span className="filter-count">{chips.length}</span>}</button>
        <button type="submit" className="compact-search-submit" aria-label="Search"><Icon name="search" size={18}/></button>
      </form>
      <div className="quick-filter-scroll" aria-label="Quick filters">
        <label className={filters.category?'quick-filter active':'quick-filter'}><span>{filters.category||'All categories'}⌄</span><select aria-label="Quick category filter" value={filters.category} onChange={e=>quick('category',e.target.value)}><option value="">All categories</option>{categorySelect}</select></label>
        <label className={filters.currency?'quick-filter active':'quick-filter'}><span>{filters.currency||'All currencies'}⌄</span><select aria-label="Quick currency filter" value={filters.currency} onChange={e=>quick('currency',e.target.value)}><option value="">All currencies</option>{CURRENCY_OPTIONS.map(x=><option key={x.code} value={x.code}>{x.code}</option>)}</select></label>
        <label className={filters.sort!=='newest'?'quick-filter active':'quick-filter'}><span>{filters.sort==='price_asc'?'Price: low to high':filters.sort==='price_desc'?'Price: high to low':'Newest listings'}⌄</span><select aria-label="Sort listings" value={filters.sort} onChange={e=>quick('sort',e.target.value)}><option value="newest">Newest listings</option><option value="price_asc" disabled={!filters.currency}>Price: low to high</option><option value="price_desc" disabled={!filters.currency}>Price: high to low</option></select></label>
        <label className={filters.province?'quick-filter active':'quick-filter'}><span>{filters.province||'Province'}⌄</span><select aria-label="Quick province filter" value={filters.province} onChange={e=>quick('province',e.target.value)}><option value="">All provinces</option>{PROVINCES.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
      </div>
      <div className="catalog-result-line compact-result-line"><div className="result-meta"><span>{loading?'Loading listings…':`${total} ${total===1?'listing':'listings'}`}</span>{chips.map(c=><button type="button" className="active-filter-chip" key={c.key} onClick={()=>c.key==='price'?apply({...filters,minPrice:'',maxPrice:''}):remove(c.key)} aria-label={`Remove ${c.label} filter`}>{c.label}<Icon name="close" size={12}/></button>)}</div>{filtered&&<button type="button" className="clear-all-filters" onClick={clear}>Clear all</button>}</div>
    </div>
    {loading?<SkeletonGrid count={compact?4:8}/>:error?<div className="catalog-state" role="alert"><strong>We couldn’t load the marketplace.</strong><p>{error}</p><button type="button" className="btn-secondary" onClick={()=>setReload(x=>x+1)}>Try again</button></div>:products.length?
      <><div className="farmer-feed">{groups.map(g=><section className="farmer-feed-group" key={g.id}><header><div><strong>{g.name}</strong>{g.location&&<span>{g.location}</span>}</div><small>{g.products.length} listings</small></header><div className="farmer-product-track">{g.products.map(p=><ProductCard key={p._id} product={p}/>)}</div></section>)}</div>{!compact&&pages>1&&<nav className="flex items-center justify-center gap-3 pt-7" aria-label="Product pages"><button className="btn-secondary" disabled={page<=1} onClick={()=>setPage(x=>x-1)}>Previous</button><span>Page {page} of {pages}</span><button className="btn-secondary" disabled={page>=pages} onClick={()=>setPage(x=>x+1)}>Next</button></nav>}</>
      :<div className="catalog-state"><strong>No listings match those filters yet.</strong><p>Try a different search or clear the filters to see all available produce.</p>{filtered&&<button className="btn-secondary" onClick={clear}>Show all products</button>}</div>}
    {open&&<div className="filter-sheet-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setOpen(false)}}><section className="filter-sheet" role="dialog" aria-modal="true" aria-labelledby="filter-sheet-title">
      <header className="filter-sheet-header"><div><span>REFINE YOUR SEARCH</span><h2 id="filter-sheet-title">Filter listings</h2></div><button type="button" className="filter-sheet-close" onClick={()=>setOpen(false)} aria-label="Close filters"><Icon name="close"/></button></header>
      <div className="filter-sheet-content">
        <label className="filter-field"><span>Category</span><select className="form-select" value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}><option value="">All categories</option>{categorySelect}</select></label>
        <label className="filter-field"><span>Province</span><select className="form-select" value={draft.province} onChange={e=>setDraft({...draft,province:e.target.value})}><option value="">All provinces</option>{PROVINCES.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
        <label className="filter-field"><span>Currency</span><select className="form-select" value={draft.currency} onChange={e=>setDraft({...draft,currency:e.target.value,minPrice:'',maxPrice:''})}><option value="">All currencies</option>{CURRENCY_OPTIONS.map(x=><option key={x.code} value={x.code}>{x.code} · {x.name}</option>)}</select></label>
        <label className="filter-field"><span>Sort by</span><select className="form-select" value={draft.sort} onChange={e=>setDraft({...draft,sort:e.target.value})}><option value="newest">Newest listings</option><option value="price_asc" disabled={!draft.currency}>Price: low to high</option><option value="price_desc" disabled={!draft.currency}>Price: high to low</option></select></label>
        <div className="filter-field"><span>Price range{draft.currency?` · ${draft.currency}`:' · Select a currency first'}</span><div className="filter-price-row"><input className="form-control" type="number" min="0" aria-label="Minimum price" placeholder="Min price" value={draft.minPrice} disabled={!draft.currency} onChange={e=>setDraft({...draft,minPrice:e.target.value})}/><input className="form-control" type="number" min="0" aria-label="Maximum price" placeholder="Max price" value={draft.maxPrice} disabled={!draft.currency} onChange={e=>setDraft({...draft,maxPrice:e.target.value})}/></div></div>
      </div><footer className="filter-sheet-footer"><button type="button" className="btn-secondary" onClick={()=>setDraft(EMPTY)}>Reset</button><button type="button" className="btn-primary" onClick={()=>{apply(draft);setOpen(false)}}>Apply filters</button></footer>
    </section></div>}
  </section>
}
