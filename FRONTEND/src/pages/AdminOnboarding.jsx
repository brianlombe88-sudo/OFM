import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createManagedInvitation, getManagedApplications, reviewManagedApplication,
  getManagedFacilities, setFacilityStatus, submitFacility
} from '../managedAccountsApi';

const token = () => localStorage.getItem('fm_token');

export default function AdminOnboarding() {
  const [tab, setTab] = useState('applications');
  const [applications, setApplications] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [role, setRole] = useState('agent');
  const [email, setEmail] = useState('');
  const [inviteLink, setInviteLink] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [facility, setFacility] = useState({ name: '', marketName: '', province: '', district: '', town: '', address: '', capacity: '', capacityUnit: 'kg', contactPhone: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    const authToken = token();
    const [apps, sites] = await Promise.all([getManagedApplications(authToken), getManagedFacilities(authToken)]);
    setApplications(apps.applications || []);
    setFacilities(sites.facilities || []);
  }, []);

  useEffect(() => { refresh().catch(err => setError(err.message)); }, [refresh]);

  async function invite(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice(''); setInviteLink('');
    try {
      const result = await createManagedInvitation(token(), role, email);
      setInviteLink(`${window.location.origin}/agent-register?token=${encodeURIComponent(result.invitation.token)}`);
      setNotice('Invitation created. It expires in seven days and can be used once.');
      setEmail('');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function review(application, action) {
    const reason = window.prompt(`Reason for ${action === 'approve' ? 'approval' : 'rejection'} (at least 8 characters):`);
    if (!reason || reason.trim().length < 8) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await reviewManagedApplication(token(), application._id, action, reason);
      setNotice(action === 'approve' ? 'Application approved and account activated.' : 'Application rejected; account remains inactive.');
      await refresh();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function createFacility(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await submitFacility(token(), { ...facility, agentEmail });
      setFacility({ name: '', marketName: '', province: '', district: '', town: '', address: '', capacity: '', capacityUnit: 'kg', contactPhone: '' });
      setAgentEmail('');
      setNotice('Facility registered and activated by an administrator.');
      await refresh();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function facilityStatus(site, status) {
    setBusy(true); setError('');
    try {
      await setFacilityStatus(token(), site._id, status);
      setNotice(`Facility ${status}.`); await refresh();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const tabs = [['applications','Account applications'],['invitations','Issue invitations'],['facilities','Storage facilities']];

  return <main className="dashboard-shell"><section className="dashboard-panel">
    <p className="section-kicker">OFM · ADMINISTRATION</p><h1>Managed account onboarding</h1>
    <p className="text-sm text-gray-600">Review farmer, transporter and facility-agent applications. Only administrators can approve accounts or activate facilities.</p>
    {error && <p role="alert" className="my-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="my-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
    <nav className="my-6 flex flex-wrap gap-2">{tabs.map(([id,label])=><button key={id} className={`rounded-lg border px-4 py-2 ${tab===id?'bg-green-800 text-white':'bg-white'}`} onClick={()=>setTab(id)}>{label}</button>)}</nav>
    {busy && <p className="text-sm text-gray-500">Updating records…</p>}
    {tab==='applications' && <div className="space-y-3">
      {applications.map(app=><article key={app._id} className="rounded-xl border p-4">
        <div className="flex flex-wrap justify-between gap-2"><strong>{app.user?.name || 'Applicant'}</strong><span className="text-xs font-bold uppercase">{app.requestedRole}</span></div>
        <p className="text-sm text-gray-600">{app.user?.email} · {app.user?.phone}</p>
        <p className="text-sm">Invited by: {app.invitedBy?.name || '—'} · Submitted: {new Date(app.createdAt).toLocaleString()}</p>
        <div className="mt-3 flex gap-2"><button className="btn-primary" disabled={busy} onClick={()=>review(app,'approve')}>Approve &amp; activate</button><button className="btn-secondary" disabled={busy} onClick={()=>review(app,'reject')}>Reject</button></div>
      </article>)}
      {!applications.length && <p className="text-sm text-gray-500">No pending applications.</p>}
    </div>}
    {tab==='invitations' && <form className="grid gap-3 md:grid-cols-2" onSubmit={invite}>
      <label className="text-sm font-medium">Account type<select className="form-control mt-1" value={role} onChange={e=>setRole(e.target.value)}><option value="agent">Facility agent</option><option value="farmer">Farmer</option><option value="transporter">Transporter</option></select></label>
      <label className="text-sm font-medium">Applicant email (optional)<input className="form-control mt-1" type="email" value={email} onChange={e=>setEmail(e.target.value)} /></label>
      <button className="btn-primary md:col-span-2" disabled={busy}>Create private invitation</button>
      {inviteLink && <div className="md:col-span-2 rounded-xl border p-3"><strong>Single-use invitation link</strong><input className="form-control mt-2" readOnly value={inviteLink} onFocus={e=>e.target.select()} /><button type="button" className="btn-secondary mt-2" onClick={()=>navigator.clipboard?.writeText(inviteLink)}>Copy link</button></div>}
    </form>}
    {tab==='facilities' && <div className="space-y-5">
      <form className="grid gap-3 rounded-xl border p-4 md:grid-cols-2" onSubmit={createFacility}>
        <h2 className="text-lg font-bold md:col-span-2">Register an administrator-managed facility</h2>
        {['name','marketName','province','district','town','address','capacity','capacityUnit','contactPhone'].map(key => <label key={key} className="text-sm font-medium">{({name:'Facility name',marketName:'Market name',province:'Province',district:'District',town:'Town',address:'Physical address',capacity:'Capacity',capacityUnit:'Capacity unit',contactPhone:'Contact phone'})[key]}<input className="form-control mt-1" required={key !== 'contactPhone'} type={key === 'capacity' ? 'number' : 'text'} min={key === 'capacity' ? '0.01' : undefined} value={facility[key]} onChange={e=>setFacility(current=>({...current,[key]:e.target.value}))} /></label>)}
        <label className="text-sm font-medium md:col-span-2">Assign approved agent email (optional)<input className="form-control mt-1" type="email" value={agentEmail} onChange={e=>setAgentEmail(e.target.value)} /></label>
        <button className="btn-primary md:col-span-2" disabled={busy}>Register and activate facility</button>
      </form>
      <h2 className="text-lg font-bold">Facility review and management</h2>
      {facilities.map(site=><article key={site._id} className="rounded-xl border p-4"><div className="flex justify-between gap-2"><strong>{site.name}</strong><span className="text-xs font-bold uppercase">{site.status}</span></div><p className="text-sm text-gray-600">{site.marketName} · {site.location?.town}, {site.location?.district}</p>
        {site.status!=='active' && <button className="btn-primary mt-3" disabled={busy} onClick={()=>facilityStatus(site,'active')}>Approve &amp; activate</button>}
        {site.status==='active' && <button className="btn-secondary mt-3" disabled={busy} onClick={()=>facilityStatus(site,'suspended')}>Suspend facility</button>}
      </article>)}
      {!facilities.length && <p className="text-sm text-gray-500">No facilities are registered yet.</p>}
    </div>}
    <div className="mt-6"><button className="btn-secondary" type="button" onClick={()=>refresh().catch(err=>setError(err.message))}>Refresh records</button> <Link to="/admin-control" className="ml-3 font-semibold text-green-800 underline">Back to control centre</Link></div>
  </section></main>;
}
