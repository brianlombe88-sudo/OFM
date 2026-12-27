import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ProductCatalog from '../components/ProductCatalog'
import Icon from '../components/Icon'
import { getCommunityStats } from '../api'

export default function Home() {
  const [stats,setStats]=useState(null)
  const [statsError,setStatsError]=useState(false)
  const communityTrack=useRef(null)
  const feedTabsTrack=useRef(null)
  const navigate=useNavigate()
  useEffect(()=>{
    let active=true
    getCommunityStats().then(data=>{if(active){setStats(data.stats||null);setStatsError(false)}}).catch(()=>{if(active)setStatsError(true)})
    return()=>{active=false}
  },[])
  const items=[
    ['farmers','users','Registered farmers','/community/farmers'],
    ['marketeers','store','Marketeers / sellers','/community/marketeers'],
    ['buyers','user','Registered buyers','/community/buyers'],
    ['transporters','truck','Transport partners','/community/transporters']
  ]
  useEffect(()=>{
    const track=feedTabsTrack.current
    if(!track)return
    const cards=Array.from(track.querySelectorAll('button'))
    let frame=0
    const update=()=>{
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(()=>{
        const bounds=track.getBoundingClientRect(),centre=bounds.left+bounds.width/2
        let nearest=null,distance=Infinity
        cards.forEach(card=>{
          const rect=card.getBoundingClientRect(),d=Math.abs(centre-(rect.left+rect.width/2))
          const normalized=Math.min(d/(bounds.width*.7),1)
          card.style.setProperty('--tab-focus-scale',(1-normalized*.09).toFixed(3))
          if(d<distance){distance=d;nearest=card}
        })
        cards.forEach(card=>card.classList.toggle('is-feed-tab-focus',card===nearest))
      })
    }
    track.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);update()
    return()=>{cancelAnimationFrame(frame);track.removeEventListener('scroll',update);window.removeEventListener('resize',update)}
  },[])
  useEffect(()=>{
    const track=communityTrack.current
    if(!track)return
    const cards=Array.from(track.querySelectorAll('.ofm-community-stat'))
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
          const distance=Math.abs(centre-(rect.left+rect.width/2))
          const normalized=Math.min(distance/(bounds.width*.7),1)
          card.style.setProperty('--community-focus-scale',(1-normalized*.09).toFixed(3))
          if(distance<nearestDistance){nearestDistance=distance;nearest=card}
        })
        cards.forEach(card=>card.classList.toggle('is-community-focus',card===nearest))
      })
    }
    track.addEventListener('scroll',updateFocus,{passive:true})
    window.addEventListener('resize',updateFocus)
    updateFocus()
    return()=>{cancelAnimationFrame(frame);track.removeEventListener('scroll',updateFocus);window.removeEventListener('resize',updateFocus)}
  },[stats])
  return <main className="ofm-feed">
    <div className="ofm-feed-tools">
      <div className="ofm-community-mini" aria-label="OFM community" ref={communityTrack}>
        {items.map(([label,icon,title,path])=><button type="button" className="ofm-community-stat" key={label} title={title} onClick={()=>navigate(path)} aria-label={`Browse ${title.toLowerCase()}`}>
          <Icon name={icon}/><b>{stats&&stats[label]!==undefined?Number(stats[label]||0).toLocaleString():'—'}</b><small>{title}</small><span className="community-stat-open">Explore <Icon name="arrow-right" size={12}/></span>
        </button>)}
      </div>
      {statsError&&<p className="community-stats-note">Community figures are temporarily unavailable.</p>}
    </div>
    <div className="ofm-feed-tabs" ref={feedTabsTrack}><button className="active" onClick={()=>navigate('/market')}><Icon name="store"/> Marketplace</button><button onClick={()=>navigate('/register?role=farmer')}><Icon name="plus-circle"/> List goods</button><button onClick={()=>navigate('/community/farmers')}><Icon name="users"/> Community</button></div>
    <ProductCatalog compact/>
  </main>
}
