import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createManagedInvitation, getMyManagedInvitations, getMyFacilities,
  submitFacility, getStorageRequests, updateStorageRequest
} from '../managedAccountsApi';

const token = () => localStorage.getItem('fm_token');
const emptyFacility = { name: '', marketName: '', province: '', district: '', town: '', address: '', capacity: '', capacityUnit: 'kg', contactPhone: '' };

export default function AgentDashboard() {
  const [tab, setTab] = useState('operations');
  const [role, setRole] = useState('farmer');
  const [email, setEmail] = useState('');
  const [link, setLink] = useState('');
  const [facility, setFacility] = useState(emptyFacility);
  const [invitations, setInvitations] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [requests, setRequests] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    const authToken = token();
    const [invites, sites, goods] = await Promise.all([
      getMyManagedInvitations(authToken), getMyFacilities(authToken), getStorageRequests(authToken)
    ]);
    setInvitations(invites.invitations || []);
    setFacilities(sites.facilities || []);
    setRequests(goods.requests || []);
  }, []);

  useEffect(() => { refresh().catch(err => setError(err.message)); }, [refresh]);

  async function issueInvitation(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice(''); setLink('');
    try {
      const result = await createManagedInvitation(token(), role, email);
      setLink(window.location.origin + '/managed-register?token=' + encodeURIComponent(result.invitation.token));
      setNotice('Private invitation created. It expires in seven days and can only be used once.');
      setEmail(''); await refresh();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function addFacility(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await submitFacility(token(), facility);
      setFacility(emptyFacility); setNotice('Facility submitted. It will remain pending until an administrator approves it.');
      await refresh();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function goodsAction(item, action) {
    let details = {};
    if (action === 'confirm-payment') {
      const paymentReference = window.prompt('Enter the payment reference or confirmation note:');
      if (!paymentReference?.trim()) return;
      details = { paymentReference };
    }
    setBusy(true); setError(''); setNotice('');
    try {
      await updateStorageRequest(token(), item._id, action, details);
      setNotice(action === 'confirm-payment' ? 'Buyer payment confirmation recorded.' : 'Storage record updated.');
      await refresh();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const tabs = [['operations', 'Goods operations'], ['facilities', 'Facilities'], ['invitations', 'Invitations']];

  return <main className="dashboard-shell"><section className="dashboard-panel">
    <p className="section-kicker">OFM FIELD OPERATIONS</p><h1>Facility-agent dashboard</h1>
    <p className="text-sm text-gray-600">Manage assigned storage operations and invite farmers or transporters. Agent applications and facility submissions require administrator approval.</p>
    {error && <p role="alert" className="my-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="my-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
    {link && <div className="my-4 rounded-xl border bg-gray-50 p-4"><strong>Private invitation link</strong><input className="form-control mt-2" readOnly value={link} onFocus={e => e.target.select()} /><button className="btn-primary mt-2" type="button" onClick={() => navigator.clipboard?.writeText(link)}>Copy link</button></div>}
    <nav className="my-6 flex flex-wrap gap-2">{tabs.map(([id, label]) => <button key={id} type="button" className={`rounded-lg border px-4 py-2 ${tab === id ? 'bg-green-800 text-white' : 'bg-white'}`} onClick={() => setTab(id)}>{label}</button>)}</nav>
    {busy && <p className="text-sm text-gray-500">Saving changes…</p>}
    {tab === 'operations' && <div className="space-y-4">
      <h2 className="text-xl font-bold">Assigned storage requests</h2>
      {requests.map(item => <article key={item._id} className="rounded-xl border p-4">
        <div className="flex flex-wrap justify-between gap-2"><strong>{item.productTitle}</strong><span className="text-sm font-semibold uppercase">{item.status}</span></div>
        <p className="text-sm text-gray-600">{item.quantity} {item.unit} · {item.facility?.marketName || item.facility?.name}</p>
        <p className="text-sm">Buyer: {item.buyer?.name || '—'} · Payment: {item.paymentStatus || 'pending'}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {item.status === 'requested' && <><button className="btn-primary" disabled={busy} onClick={() => goodsAction(item, 'approve')}>Approve</button><button className="btn-secondary" disabled={busy} onClick={() => goodsAction(item, 'reject')}>Reject</button></>}
          {item.status === 'approved' && <button className="btn-primary" disabled={busy} onClick={() => goodsAction(item, 'receive')}>Record goods received</button>}
          {item.status === 'received' && <button className="btn-primary" disabled={busy} onClick={() => goodsAction(item, 'store')}>Record goods stored</button>}
          {item.status === 'stored' && item.paymentStatus !== 'confirmed' && <button className="btn-primary" disabled={busy} onClick={() => goodsAction(item, 'confirm-payment')}>Confirm buyer payment</button>}
          {item.status === 'stored' && item.paymentStatus === 'confirmed' && <button className="btn-primary" disabled={busy} onClick={() => goodsAction(item, 'collect')}>Record goods dispatched / collected</button>}
        </div>
      </article>)}
      {!requests.length && <p className="text-sm text-gray-500">No storage requests are assigned to you yet.</p>}
      <button className="btn-secondary" type="button" onClick={() => refresh().catch(err => setError(err.message))}>Refresh operations</button>
    </div>}
    {tab === 'facilities' && <div className="space-y-5">
      <div><h2 className="text-xl font-bold">Register a storage facility</h2><p className="text-sm text-gray-600">Your submission remains pending until an administrator verifies and activates the facility.</p></div>
      <form className="grid gap-3 md:grid-cols-2" onSubmit={addFacility}>
        {['name','marketName','province','district','town','address','capacity','capacityUnit','contactPhone'].map(key => <label key={key} className="text-sm font-medium">{({name:'Facility name',marketName:'Market name',province:'Province',district:'District',town:'Town',address:'Physical address',capacity:'Capacity',capacityUnit:'Capacity unit',contactPhone:'Contact phone'})[key]}<input className="form-control mt-1" required={key !== 'contactPhone'} type={key === 'capacity' ? 'number' : 'text'} min={key === 'capacity' ? '0.01' : undefined} value={facility[key]} onChange={e => setFacility(current => ({...current,[key]:e.target.value}))} /></label>)}
        <button className="btn-primary md:col-span-2" disabled={busy}>Submit facility for approval</button>
      </form>
      <h3 className="font-bold">Your facility records</h3>
      {facilities.map(site => <article key={site._id} className="rounded-lg border p-3"><strong>{site.name}</strong><p className="text-sm">{site.marketName} · {site.location?.town}</p><p className="text-sm">Status: <strong>{site.status}</strong></p></article>)}
      {!facilities.length && <p className="text-sm text-gray-500">No facilities registered or assigned.</p>}
    </div>}
    {tab === 'invitations' && <div className="space-y-4">
      <h2 className="text-xl font-bold">Invite a farmer, transporter or facility agent</h2>
      <form className="grid gap-3 md:grid-cols-2" onSubmit={issueInvitation}>
        <label className="text-sm font-medium">Account type<select className="form-control mt-1" value={role} onChange={e => setRole(e.target.value)}><option value="farmer">Farmer</option><option value="transporter">Transporter</option><option value="agent">Facility agent</option></select></label>
        <label className="text-sm font-medium">Applicant email (optional)<input className="form-control mt-1" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Restrict invitation to this email" /></label>
        <button className="btn-primary md:col-span-2" disabled={busy}>Create private invitation</button>
      </form>
      <h3 className="font-bold">Invitations issued</h3>
      {invitations.map(item => <article key={item._id} className="rounded-lg border p-3"><strong>{item.invitedRole}</strong><p className="text-sm">{item.invitedEmail || 'Any email'} · {item.consumedAt ? 'Used' : new Date(item.expiresAt) < new Date() ? 'Expired' : 'Unused'}</p></article>)}
      {!invitations.length && <p className="text-sm text-gray-500">No invitations issued yet.</p>}
    </div>}
    <Link className="mt-6 inline-block font-semibold text-green-800 underline" to="/storage">Open public storage network</Link>
  </section></main>;
}
