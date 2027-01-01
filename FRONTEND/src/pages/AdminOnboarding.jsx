import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createManagedInvitation, getManagedApplications, getMyManagedInvitations,
  reviewManagedApplication, getManagedFacilities, setFacilityStatus, submitFacility
} from '../managedAccountsApi';

const token = () => localStorage.getItem('fm_token');
const emptyFacility = { name: '', marketName: '', province: '', district: '', town: '', address: '', capacity: '', capacityUnit: 'kg', contactPhone: '' };
const accountTypes = [
  { role: 'farmer', title: 'Farmer account', detail: 'Invite a farmer to register. The account stays inactive until administrator review.' },
  { role: 'transporter', title: 'Transporter account', detail: 'Invite a transporter to register. Identity verification is required before access.' },
  { role: 'agent', title: 'Facility-agent account', detail: 'Invite a field agent. Only the administrator can approve and activate the agent.' }
];

export default function AdminOnboarding() {
  const [tab, setTab] = useState('overview');
  const [applications, setApplications] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [role, setRole] = useState('agent');
  const [email, setEmail] = useState('');
  const [inviteLink, setInviteLink] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [facility, setFacility] = useState(emptyFacility);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    const authToken = token();
    const [apps, issued, sites] = await Promise.all([getManagedApplications(authToken), getMyManagedInvitations(authToken), getManagedFacilities(authToken)]);
    setApplications(apps.applications || []);
    setInvitations(issued.invitations || []);
    setFacilities(sites.facilities || []);
  }, []);

  useEffect(() => { refresh().catch(err => setError(err.message)); }, [refresh]);

  function startInvitation(nextRole) {
    setRole(nextRole);
    setInviteLink('');
    setError('');
    setNotice('');
    setTab('invitations');
  }

  async function invite(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice(''); setInviteLink('');
    try {
      const result = await createManagedInvitation(token(), role, email);
      setInviteLink(window.location.origin + '/managed-register?token=' + encodeURIComponent(result.invitation.token));
      setNotice('Invitation created. It is valid for seven days and can be used once.');
      setEmail('');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function review(application, action) {
    const checks = {
      farmer: 'Confirm that you have checked the applicant’s original identity document and evidence that they operate the stated farm.',
      transporter: 'Confirm that you have checked the applicant’s original identity document and transport/vehicle details.',
      agent: 'Confirm that you have checked the applicant’s original identity document and suitability for facility-agent duties.'
    };
    const confirmation = action === 'approve'
      ? (checks[application.requestedRole] || 'Confirm that you have checked this applicant’s identity and eligibility.')
      : 'Confirm that you want to reject this application.';
    if (!window.confirm(confirmation)) return;
    const reason = window.prompt('Record the reason for this decision (at least 8 characters):');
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
      setFacility(emptyFacility);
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
      setNotice('Facility status changed to ' + status + '.');
      await refresh();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const tabs = [
    ['overview', 'Overview'],
    ['applications', 'Pending approvals (' + applications.length + ')'],
    ['invitations', 'Create invitations'],
    ['facilities', 'Storage facilities']
  ];

  return <main className="dashboard-shell"><section className="dashboard-panel">
    <p className="section-kicker">OFM · ADMINISTRATION</p>
    <h1>Accounts &amp; field operations</h1>
    <p className="text-sm text-gray-600">Invite farmers, transporters and facility agents; review applications; and manage storage facilities. Only administrators can approve accounts.</p>
    {error && <p role="alert" className="my-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="my-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
    <nav className="my-6 flex flex-wrap gap-2" aria-label="Account management sections">
      {tabs.map(([id, label]) => <button key={id} type="button" className={'rounded-lg border px-4 py-2 ' + (tab === id ? 'bg-green-800 text-white' : 'bg-white')} onClick={() => setTab(id)}>{label}</button>)}
    </nav>
    {busy && <p className="text-sm text-gray-500">Updating records…</p>}

    {tab === 'overview' && <div className="space-y-5">
      <section className="rounded-xl border p-4">
        <h2 className="text-xl font-bold">Register a new managed account</h2>
        <p className="mt-1 text-sm text-gray-600">Choose the account type. OFM will create a private registration link for the person you invite.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {accountTypes.map(item => <article key={item.role} className="rounded-xl border p-4">
            <h3 className="font-bold">{item.title}</h3>
            <p className="mt-2 text-sm text-gray-600">{item.detail}</p>
            <button type="button" className="btn-primary mt-4 w-full" onClick={() => startInvitation(item.role)}>Create {item.role} invitation</button>
          </article>)}
        </div>
      </section>
      <section className="rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-xl font-bold">Administrator approval queue</h2><p className="text-sm text-gray-600">Applications appear here only after an invited person has completed registration.</p></div>
          <strong className="text-2xl">{applications.length} pending</strong>
        </div>
        <button type="button" className="btn-secondary mt-4" onClick={() => { refresh().catch(err => setError(err.message)); setTab('applications'); }}>Review pending applications</button>
      </section>
      <section className="rounded-xl border p-4">
        <h2 className="text-xl font-bold">Storage facilities</h2>
        <p className="mt-1 text-sm text-gray-600">{facilities.length} facility record(s). Administrator-created facilities can activate immediately; agent-submitted facilities require your approval.</p>
        <button type="button" className="btn-secondary mt-4" onClick={() => setTab('facilities')}>Manage storage facilities</button>
      </section>
    </div>}

    {tab === 'applications' && <div className="space-y-3">
      <div className="rounded-lg border p-3 text-sm text-gray-600">An application is listed here after the invited person opens their link and submits the registration form. Creating an invitation alone does not create an application.</div>
      {applications.map(app => <article key={app._id} className="rounded-xl border p-4">
        <div className="flex flex-wrap justify-between gap-2"><strong>{app.user?.name || 'Applicant'}</strong><span className="text-xs font-bold uppercase">{app.requestedRole}</span></div>
        <p className="text-sm text-gray-600">{app.user?.email} · {app.user?.phone}</p>
        <p className="text-sm">Invited by: {app.invitedBy?.name || '—'} · Submitted: {new Date(app.createdAt).toLocaleString()}</p>
        <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Before approval, inspect the original identity document and the relevant farm, vehicle or agent-eligibility evidence outside OFM. Record what you checked in the decision reason.</p>
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn-primary" disabled={busy} onClick={() => review(app, 'approve')}>Approve &amp; activate</button><button type="button" className="btn-secondary" disabled={busy} onClick={() => review(app, 'reject')}>Reject</button></div>
      </article>)}
      {!applications.length && <div className="rounded-xl border border-dashed p-6 text-center"><strong>No pending applications</strong><p className="mt-2 text-sm text-gray-600">First create a farmer, transporter or agent invitation. Once that person completes registration, their application will appear here for your decision.</p><button type="button" className="btn-primary mt-4" onClick={() => setTab('invitations')}>Create an invitation</button></div>}
    </div>}

    {tab === 'invitations' && <div className="space-y-4">
      <div><h2 className="text-xl font-bold">Create a private registration link</h2><p className="text-sm text-gray-600">Each link is single-use and expires after seven days. The applicant cannot sign in until an administrator approves their application.</p></div>
      <div className="flex flex-wrap gap-2">
        {accountTypes.map(item => <button type="button" key={item.role} className={'rounded-lg border px-3 py-2 text-sm ' + (role === item.role ? 'bg-green-800 text-white' : 'bg-white')} onClick={() => { setRole(item.role); setInviteLink(''); }}>{item.title}</button>)}
      </div>
      <form className="grid gap-3 md:grid-cols-2" onSubmit={invite}>
        <label className="text-sm font-medium">Applicant email (optional; restricts the link to this email)<input className="form-control mt-1" type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <div className="flex items-end"><button type="submit" className="btn-primary w-full" disabled={busy}>Create {role} registration link</button></div>
      </form>
      {inviteLink && <div className="rounded-xl border p-4"><strong>Private registration link created</strong><p className="mt-1 text-sm text-gray-600">Send this link only to the intended applicant. It can be used once and expires in seven days.</p><input className="form-control mt-3" readOnly value={inviteLink} onFocus={e => e.target.select()} /><button type="button" className="btn-secondary mt-2" onClick={() => navigator.clipboard?.writeText(inviteLink)}>Copy registration link</button></div>}
      <section className="rounded-xl border p-4">
        <h3 className="font-bold">Invitations you have issued</h3>
        <p className="mt-1 text-sm text-gray-600">Invitation history is shown here. For security, the original private token is not stored or displayed again.</p>
        <div className="mt-3 space-y-2">
          {invitations.map(item => {
            const expired = new Date(item.expiresAt) <= new Date();
            const status = item.consumedAt ? 'Used' : expired ? 'Expired' : 'Unused';
            return <article key={item._id} className="rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-2"><strong className="capitalize">{item.invitedRole}</strong><span className="text-sm font-semibold">{status}</span></div><p className="text-sm text-gray-600">{item.invitedEmail || 'Any email'} · Expires {new Date(item.expiresAt).toLocaleString()}</p></article>;
          })}
          {!invitations.length && <p className="text-sm text-gray-500">No invitations issued yet.</p>}
        </div>
      </section>
    </div>}

    {tab === 'facilities' && <div className="space-y-5">
      <form className="grid gap-3 rounded-xl border p-4 md:grid-cols-2" onSubmit={createFacility}>
        <h2 className="text-lg font-bold md:col-span-2">Register an administrator-managed facility</h2>
        <p className="text-sm text-gray-600 md:col-span-2">Facilities registered here are activated immediately. Facilities submitted by agents appear below as pending for your approval.</p>
        {['name','marketName','province','district','town','address','capacity','capacityUnit','contactPhone'].map(key => <label key={key} className="text-sm font-medium">{({name:'Facility name',marketName:'Market name',province:'Province',district:'District',town:'Town',address:'Physical address',capacity:'Capacity',capacityUnit:'Capacity unit',contactPhone:'Contact phone'})[key]}<input className="form-control mt-1" required={key !== 'contactPhone'} type={key === 'capacity' ? 'number' : 'text'} min={key === 'capacity' ? '0.01' : undefined} value={facility[key]} onChange={e => setFacility(current => ({...current,[key]:e.target.value}))} /></label>)}
        <label className="text-sm font-medium md:col-span-2">Assign an already approved agent email (optional)<input className="form-control mt-1" type="email" value={agentEmail} onChange={e => setAgentEmail(e.target.value)} /></label>
        <button type="submit" className="btn-primary md:col-span-2" disabled={busy}>Register and activate facility</button>
      </form>
      <h2 className="text-lg font-bold">Facility review and management</h2>
      {facilities.map(site => <article key={site._id} className="rounded-xl border p-4"><div className="flex justify-between gap-2"><strong>{site.name}</strong><span className="text-xs font-bold uppercase">{site.status}</span></div><p className="text-sm text-gray-600">{site.marketName} · {site.location?.town}, {site.location?.district}</p>
        {site.status !== 'active' && <button type="button" className="btn-primary mt-3" disabled={busy} onClick={() => facilityStatus(site, 'active')}>Approve &amp; activate</button>}
        {site.status === 'active' && <button type="button" className="btn-secondary mt-3" disabled={busy} onClick={() => facilityStatus(site, 'suspended')}>Suspend facility</button>}
      </article>)}
      {!facilities.length && <p className="text-sm text-gray-500">No facilities are registered yet.</p>}
    </div>}
    <div className="mt-6"><button className="btn-secondary" type="button" onClick={() => refresh().catch(err => setError(err.message))}>Refresh records</button> <Link to="/admin-control" className="ml-3 font-semibold text-green-800 underline">Back to control centre</Link></div>
  </section></main>;
}
