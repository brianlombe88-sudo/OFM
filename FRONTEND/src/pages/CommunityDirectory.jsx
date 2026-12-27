import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getCommunityDirectory } from '../api'
import Icon from '../components/Icon'

const DIRECTORY = {
  farmers: { title: 'Farmers', intro: 'Meet the people growing and supplying produce on OFM.', singular: 'farmer' },
  marketeers: { title: 'Marketeers / sellers', intro: 'Meet businesses and marketeers supplying produce through OFM.', singular: 'marketeer' },
  buyers: { title: 'Buyers', intro: 'Discover active buyers in the OFM community.', singular: 'buyer' },
  transporters: { title: 'Transporters', intro: 'Find delivery partners registered with OFM.', singular: 'transporter' }
}

export default function CommunityDirectory() {
  const { role } = useParams()
  const config = DIRECTORY[role]
  const [data,setData] = useState([])
  const [total,setTotal] = useState(0)
  const [query,setQuery] = useState('')
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  const [reload,setReload] = useState(0)
  useEffect(()=>{
    if(!config){setLoading(false);setError('This community directory does not exist.');return}
    let active=true
    setLoading(true);setError('')
    getCommunityDirectory(role,1,query).then(result=>{
      if(!active)return
      setData(Array.isArray(result.users)?result.users:[])
      setTotal(Number(result.total)||0)
    }).catch(err=>{if(active)setError(err.message||'The directory is temporarily unavailable.')})
      .finally(()=>{if(active)setLoading(false)})
    return()=>{active=false}
  },[role,query,reload])
  if(!config)return <div className="page-shell"><p role="alert">{error}</p><Link to="/">Return home</Link></div>
  return <div className="page-shell community-directory">
    <Link className="directory-back-link" to="/"><Icon name="arrow-left" size={16}/> Back to marketplace</Link>
    <header className="directory-heading">
      <p className="section-kicker">OFM community</p>
      <h1 className="display-heading">{config.title} directory</h1>
      <p>{config.intro}</p>
      <strong>{loading?'Loading registered members…':error?'Member count temporarily unavailable':`${total.toLocaleString()} registered ${config.title.toLowerCase()}`}</strong>
    </header>
    <label className="directory-search"><Icon name="search"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={`Search ${config.title.toLowerCase()} by name or location`} aria-label={`Search ${config.title.toLowerCase()}`}/></label>
    {loading?<p className="directory-state">Loading community members…</p>:error?<div className="directory-state" role="alert"><strong>We couldn’t load this directory.</strong><p>{error}</p><button className="btn-secondary" onClick={()=>setReload(value=>value+1)}>Try again</button></div>:data.length?<div className="directory-grid">{data.map(person=><Link className="directory-card" to={`/seller/${person._id}`} key={person._id}>
      <div className="directory-avatar">{person.profilePhoto?<img src={person.profilePhoto} alt=""/>:<span>{person.name?.slice(0,1)?.toUpperCase()||'O'}</span>}</div>
      <div className="directory-person-copy"><strong>{person.name}</strong><span>{[person.location?.town,person.location?.district,person.location?.province].filter(Boolean).join(', ')||'Location not listed'}</span><small>{person.isOnline?<><i className="presence-dot online"/> Online now</>:person.lastSeenAt?<>Last active {new Date(person.lastSeenAt).toLocaleDateString()}</>:'Recently joined OFM'}</small></div>
      <Icon name="arrow-up-right" size={18}/>
    </Link>)}</div>:<div className="directory-state"><strong>No {config.title.toLowerCase()} found.</strong><p>Try another name or location.</p></div>}
  </div>
}
