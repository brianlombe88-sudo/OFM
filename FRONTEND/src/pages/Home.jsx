import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ProductCatalog from '../components/ProductCatalog'
import Icon from '../components/Icon'
import { getCommunityStats } from '../api'

export default function Home() {
  const [stats,setStats]=useState(null)
  const [statsError,setStatsError]=useState(false)
  const navigate=useNavigate()
  useEffect(()=>{
    let active=true
    getCommunityStats().then(data=>{if(active){setStats(data.stats||null);setStatsError(false)}}).catch(()=>{if(active)setStatsError(true)})
    return()=>{active=false}
  },[])
  const items=[
    ['farmers','users','Registered farmers','/community/farmers'],
    ['buyers','user','Active buyers','/community/buyers'],
    ['transporters','truck','Delivery partners','/community/transporters']
  ]
  return <main className="ofm-feed">
    <div className="ofm-feed-tools">
      <div className="ofm-community-mini" aria-label="OFM community">
        {items.map(([label,icon,title,path])=><button type="button" className="ofm-community-stat" key={label} title={title} onClick={()=>navigate(path)} aria-label={`Browse ${title.toLowerCase()}`}>
          <Icon name={icon}/><b>{stats?Number(stats[label]||0).toLocaleString():'—'}</b><small>{title}</small><span className="community-stat-open">Explore <Icon name="arrow-right" size={12}/></span>
        </button>)}
      </div>
      {statsError&&<p className="community-stats-note">Community figures are temporarily unavailable.</p>}
    </div>
    <div className="ofm-feed-tabs"><button className="active" onClick={()=>navigate('/market')}><Icon name="store"/> Marketplace</button><button onClick={()=>navigate('/register?role=farmer')}><Icon name="plus-circle"/> List goods</button><button onClick={()=>navigate('/community/farmers')}><Icon name="users"/> Community</button></div>
    <ProductCatalog compact/>
  </main>
}
