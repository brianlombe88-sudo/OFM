import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getPendingAgentApprovals, reviewAgentApproval, revokeAgentInvitation } from '../api'

export default function AdminAgentApprovals() {
  const token = localStorage.getItem('fm_token')
  const [data,setData] = useState({users:[],invitations:[]})
  const [loading,setLoading] = useState(true)
  const [busy,setBusy] = useState('')
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')
  const load = useCallback(async()=> {
    setError('')
    try { const result=await getPendingAgentApprovals(token); if(result.message && !Array.isArray(result.users)) throw new Error(result.message); setData({users:result.users||[],invitations:result.invitations||[]}) }
    catch(e){setError(e.message||'Pending agent records could not be loaded.')}
    finally{setLoading(false)}
  },[token])
  useEffect(()=>{load()},[load])
  async function revoke(id){setBusy(id);setError('');setNotice('');try{const result=await revokeAgentInvitation(id,token);if(result.statusCode>=400)throw new Error(result.message||'Invitation could not be revoked.');setNotice(result.message||'Invitation revoked.');await load()}catch(e){setError(e.message||'Invitation could not be revoked.')}finally{setBusy('')}}
  async function review(id,action){
    setBusy(id);setError('');setNotice('')
    try { const result=await reviewAgentApproval(id,action,token); if(!result.user) throw new Error(result.message||'Review could not be saved.');setNotice(result.message);await load() }
    catch(e){setError(e.message||'Review could not be saved.')}
    finally{setBusy('')}
  }
  return <main className="page-shell">
    <header className="mb-6"><p className="section-kicker">OFM · ADMINISTRATOR ONLY</p><h1 className="display-heading text-4xl sm:text-5xl">Agent <em>approvals.</em></h1><p className="mt-3 max-w-2xl text-gray-600">Only administrators can activate agent accounts. Invitations and registrations submitted by agents remain pending until you decide.</p><Link to="/admin-accounts" className="btn-primary mt-4 inline-flex">Create or invite an agent</Link></header>
    {error&&<div role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    {notice&&<div role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">{notice}</div>}
    <section className="surface-card mb-5 p-5"><h2 className="text-xl font-bold">Pending agent registrations ({data.users.length})</h2>
      {loading?<p className="mt-3 text-sm text-gray-600">Loading…</p>:data.users.length?<div className="mt-4 grid gap-3">{data.users.map(user=><article key={user._id} className="rounded-xl border border-gray-200 p-4"><strong>{user.name}</strong><p className="text-sm text-gray-600">{user.email} · {user.phone}</p><p className="mt-1 text-xs text-gray-500">Submitted {new Date(user.createdAt).toLocaleString()}</p><div className="mt-3 flex flex-wrap gap-2"><button className="btn-primary" disabled={busy===user._id} onClick={()=>review(user._id,'approve')}>{busy===user._id?'Saving…':'Approve & activate'}</button><button className="btn-secondary" disabled={busy===user._id} onClick={()=>review(user._id,'reject')}>Reject</button></div></article>)}</div>:<p className="mt-3 text-sm text-gray-600">No pending agent registrations.</p>}
    </section>
    <section className="surface-card p-5"><h2 className="text-xl font-bold">Open invitations ({data.invitations.length})</h2>{data.invitations.length?<div className="mt-3 grid gap-2">{data.invitations.map((item,index)=><div key={item._id||item.email+index} className="flex flex-wrap justify-between gap-2 border-b border-gray-100 py-3 text-sm"><span><strong>{item.email}</strong><small className="block text-gray-500">Invited by {item.createdByRole} · expires {new Date(item.expiresAt).toLocaleString()}</small></span><span className="flex items-center gap-2"><span className="text-amber-700">Awaiting registration</span><button type="button" className="btn-secondary" disabled={busy===item._id} onClick={()=>revoke(item._id)}>Revoke</button></span></div>)}</div>:<p className="mt-3 text-sm text-gray-600">No open invitations.</p>}</section>
  </main>
}
