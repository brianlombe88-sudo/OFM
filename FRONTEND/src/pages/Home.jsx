import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ProductCatalog from '../components/ProductCatalog'
import Icon from '../components/Icon'
import { getCommunityStats } from '../api'

export default function Home() {
  const [search,setSearch]=useState('')
  const [stats,setStats]=useState(null)
  const navigate=useNavigate()
  const updateProducts=useCallback(()=>{},[])
  useEffect(()=>{getCommunityStats().then(data=>setStats(data.stats||null)).catch(()=>{})},[])
  function submit(e){e.preventDefault();navigate(search.trim()?'/market?q='+encodeURIComponent(search.trim()):'/market')}
  const items=[['farmers','users','Registered farmers'],['buyers','user','Active buyers'],['transporters','truck','Delivery partners']]
  return <main className="ofm-feed">
    <div className="ofm-feed-tools">
      <form className="ofm-feed-search" onSubmit={submit}><Icon name="search"/><input aria-label="Search marketplace" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search produce, farms…"/><button aria-label="Search"><Icon name="search"/></button></form>
      <div className="ofm-community-mini" aria-label="OFM community">{items.map(([label,icon,title])=><span key={label} title={title}><Icon name={icon}/><b>{stats?Number(stats[label]||0).toLocaleString():'—'}</b><small>{title}</small></span>)}</div>
    </div>
    <div className="ofm-feed-tabs"><button className="active" onClick={()=>navigate('/market')}><Icon name="store"/> Marketplace</button><button onClick={()=>navigate('/register?role=farmer')}><Icon name="plus-circle"/> List goods</button><button onClick={()=>navigate('/market')}><Icon name="users"/> Community</button></div>
    <ProductCatalog compact onProductsLoaded={updateProducts}/>
  </main>
}