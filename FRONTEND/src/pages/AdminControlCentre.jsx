import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getSecurityUsers, updateSecurityUser, moderateSecurityListing,
  getSecurityAlerts, updateSecurityAlert, getAdminAuditLogs,
  getAdminPromotions, featureAdminListing, getSecurityListings,
  createManagedAccount, getPendingAgents, reviewAgentApplication
} from '../api';
import './AdminControlCentre.css';

const token = () => localStorage.getItem('fm_token');
const currentUser = () => {
  try { return JSON.parse(localStorage.getItem('fm_user') || 'null'); }
  catch { return null; }
};
const dateTime = value => value ? new Date(value).toLocaleString() : '—';
const count = value => Number(value || 0).toLocaleString();

export default function AdminControlCentre() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [pendingAgents, setPendingAgents] = useState([]);
  const [accountForm, setAccountForm] = useState({ name: '', email: '', phone: '', password: '', role: 'farmer' });
  const [alerts, setAlerts] = useState([]);
  const [logs, setLogs] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [alertStatus, setAlertStatus] = useState('open');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const authToken = token();
    if (!authToken || currentUser()?.role !== 'admin') { navigate('/login'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      if (tab === 'accounts') {
        const [pending, data] = await Promise.all([getPendingAgents(authToken), getSecurityUsers(authToken, { role: 'agent', status: 'all', limit: 50 })]);
        if (pending.message && !pending.agents) throw new Error(pending.message);
        setPendingAgents(pending.agents || []); setUsers(data.users || []);
      } else if (tab === 'users') {
        const data = await getSecurityUsers(authToken, { q: query, status, limit: 50 });
        setUsers(data.users || []);
      } else if (tab === 'alerts') {
        const data = await getSecurityAlerts(authToken, alertStatus);
        setAlerts(data.alerts || []);
      } else if (tab === 'content') {
        const data = await getSecurityListings(authToken, { limit: 50 });
        setProducts(data.products || []);
      } else if (tab === 'promotions') {
        const data = await getAdminPromotions(authToken);
        setPromotions(data.promotions || []);
      } else if (tab === 'audit') {
        const data = await getAdminAuditLogs(authToken);
        setLogs(data.logs || []);
      }
    } catch (err) { setError(err.message || 'Could not load this section.'); }
    finally { setBusy(false); }
  }, [navigate, tab, query, status, alertStatus]);

  useEffect(() => {
    if (currentUser()?.role !== 'admin') { navigate('/login'); return; }
    load();
  }, [load, navigate]);

  const run = async action => {
    setBusy(true); setError(''); setNotice('');
    try { await action(); setNotice('The action was completed and recorded in the audit history.'); await load(); }
    catch (err) { setError(err.message || 'The action could not be completed.'); }
    finally { setBusy(false); }
  };

  const accountAction = (user, action) => {
    const confirmed = action !== 'delete' || window.confirm('This will disable the account and anonymise its contact details while retaining transaction records. Continue?');
    if (!confirmed) return;
    const reason = window.prompt('Enter the reason for this account action (at least 8 characters):');
    if (!reason || reason.trim().length < 8) return;
    run(() => updateSecurityUser(token(), { userId: user._id, action, reason }));
  };

  const listingAction = (product, action) => {
    const reason = window.prompt('Enter the moderation reason (at least 8 characters):');
    if (!reason || reason.trim().length < 8) return;
    run(() => moderateSecurityListing(token(), { productId: product._id, action, reason }));
  };

  const feature = product => {
    const days = Number(window.prompt('How many days should this listing be featured? (1–30)', '7'));
    if (!Number.isInteger(days) || days < 1 || days > 30) return;
    const reason = window.prompt('Why is this listing being featured?');
    if (!reason || reason.trim().length < 8) return;
    const endsAt = new Date(Date.now() + days * 86400000).toISOString();
    run(() => featureAdminListing(token(), { productId: product._id, endsAt, reason }));
  };

  const alertAction = (alert, action) => {
    const reason = window.prompt('Add a short investigation note:');
    if (!reason || reason.trim().length < 4) return;
    run(() => updateSecurityAlert(token(), { alertId: alert._id, action, reason }));
  };

  const tabs = [
    ['accounts', 'Account setup'], ['users', 'Accounts'], ['content', 'Content'], ['promotions', 'Promotions'],
    ['alerts', 'Security alerts'], ['audit', 'Audit history']
  ];

  return (
    <main className="admin-control-page">
      <header className="acc-hero">
        <div>
          <span className="acc-eyebrow">OFM · PRIVATE ADMINISTRATION</span>
          <h1>Control &amp; <em>Security Centre</em></h1>
          <p>Manage marketplace integrity, review unusual activity and keep a record of administrative decisions.</p>
        </div>
        <div className="acc-hero-mark" aria-hidden="true">OFM</div>
      </header>

      <nav className="acc-tabs" aria-label="Admin control sections">
        {tabs.map(([id, label]) => <button key={id} type="button" className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>)}
      </nav>

      {error && <div className="acc-message error" role="alert">{error}</div>}
      {notice && <div className="acc-message success" role="status">{notice}</div>}
      {busy && <div className="acc-loading">Updating secure records…</div>}


      {tab === 'accounts' && <section className="acc-panel">
        <div className="acc-panel-head"><div><span className="acc-eyebrow">ACCOUNT ONBOARDING</span><h2>Create an account</h2><p>Set up an agent, farmer or transporter account.</p></div></div>
        <form className="acc-create-form" onSubmit={event => {
          event.preventDefault();
          run(async () => {
            const result = await createManagedAccount(token(), accountForm);
            if (result.message && !result.user) throw new Error(result.message);
            setAccountForm({ name: '', email: '', phone: '', password: '', role: 'farmer' });
          });
        }}>
          <label>Full name<input required maxLength="100" value={accountForm.name} onChange={e => setAccountForm(v => ({ ...v, name: e.target.value }))} /></label>
          <label>Email address<input required type="email" value={accountForm.email} onChange={e => setAccountForm(v => ({ ...v, email: e.target.value }))} /></label>
          <label>Phone number<input required type="tel" value={accountForm.phone} onChange={e => setAccountForm(v => ({ ...v, phone: e.target.value }))} /></label>
          <label>Account type<select value={accountForm.role} onChange={e => setAccountForm(v => ({ ...v, role: e.target.value }))}><option value="farmer">Farmer</option><option value="transporter">Transporter</option><option value="agent">Agent</option></select></label>
          <label className="acc-password-field">Temporary password<input required type="password" minLength="8" maxLength="128" autoComplete="new-password" value={accountForm.password} onChange={e => setAccountForm(v => ({ ...v, password: e.target.value }))} /><small>At least 8 characters. Share it privately with the account holder.</small></label>
          <button type="submit" disabled={busy}>Create {accountForm.role} account</button>
        </form>
        <p className="acc-note">Accounts created here are activated immediately. Public agent applications still require your approval.</p>
        <div className="acc-panel-head acc-pending-head"><div><span className="acc-eyebrow">REQUIRES YOUR DECISION</span><h2>Pending agent applications ({pendingAgents.length})</h2><p>Only an administrator can approve or reject these applications.</p></div></div>
        <div className="acc-list">
          {pendingAgents.map(agent => <article className="acc-listing" key={agent._id}>
            <div><strong>{agent.name}</strong><small>{agent.email} · {agent.phone}</small><small>Applied {dateTime(agent.createdAt)}</small></div>
            <div className="acc-actions">
              <button disabled={busy} onClick={() => { const reason = window.prompt('Reason for approving this agent (at least 8 characters):'); if (reason?.trim().length >= 8) run(async () => { const result = await reviewAgentApplication(token(), { userId: agent._id, decision: 'approve', reason }); if (result.message && !result.agent) throw new Error(result.message); }); }}>Approve &amp; activate</button>
              <button className="acc-danger" disabled={busy} onClick={() => { const reason = window.prompt('Reason for rejecting this application (at least 8 characters):'); if (reason?.trim().length >= 8) run(async () => { const result = await reviewAgentApplication(token(), { userId: agent._id, decision: 'reject', reason }); if (result.message && !result.agent) throw new Error(result.message); }); }}>Reject</button>
            </div>
          </article>)}
          {!pendingAgents.length && <div className="acc-empty">There are no agent applications awaiting review.</div>}
        </div>
      </section>}

      {tab === 'users' && <section className="acc-panel">
        <div className="acc-panel-head"><div><span className="acc-eyebrow">ACCOUNT GOVERNANCE</span><h2>User accounts</h2><p>Search members, review account status and enforce marketplace rules.</p></div></div>
        <form className="acc-filters" onSubmit={e => { e.preventDefault(); setQuery(search); }}>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email or phone" aria-label="Search accounts" />
          <select value={status} onChange={e => setStatus(e.target.value)} aria-label="Filter account status"><option value="all">All accounts</option><option value="active">Active</option><option value="inactive">Suspended</option></select>
          <button type="submit">Search accounts</button>
        </form>
        <div className="acc-table-wrap"><table><thead><tr><th>Member</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead><tbody>
          {users.map(user => <tr key={user._id}><td><strong>{user.name}</strong><small>{user.email}</small><small>{user.phone}</small></td><td>{user.role}</td><td><span className={'acc-status ' + (user.isActive ? 'active' : 'inactive')}>{user.isActive ? 'Active' : 'Suspended'}</span></td><td>{dateTime(user.createdAt)}</td><td>{user.role === 'admin' || user.email?.toLowerCase() === 'brianlombe88@gmail.com' ? <span className="acc-protected">Protected</span> : user.isActive ? <><button className="acc-danger" onClick={() => accountAction(user, 'suspend')} disabled={busy}>Suspend</button><button className="acc-danger" onClick={() => accountAction(user, 'delete')} disabled={busy}>Delete</button></> : user.isAdminDeleted ? <span className="acc-protected">Anonymised</span> : <button onClick={() => accountAction(user, 'reactivate')} disabled={busy}>Reactivate</button>}</td></tr>)}
          {!users.length && <tr><td colSpan="5" className="acc-empty">No matching accounts found.</td></tr>}
        </tbody></table></div>
        <p className="acc-note">Account enforcement blocks access without destroying order and transaction history. Administrator accounts are protected.</p>
      </section>}

      {tab === 'content' && <section className="acc-panel">
        <div className="acc-panel-head"><div><span className="acc-eyebrow">MARKETPLACE INTEGRITY</span><h2>Listing moderation</h2><p>Hide unrelated, misleading or prohibited listings. Every decision requires a reason.</p></div></div>
        <div className="acc-list">
          {products.map(product => <article className="acc-listing" key={product._id}>
            <div><strong>{product.title}</strong><small>{product.seller?.name || 'Seller'} · {product.category || 'Uncategorised'}</small><small>{product.currency || 'NGN'} {count(product.price)} · {product.isAdminHidden ? 'Hidden by admin' : product.isPaused ? 'Seller paused' : 'Visible'}</small></div>
            <div className="acc-actions">
              <button onClick={() => feature(product)} disabled={busy || product.isPaused || product.isAdminHidden || product.isSoldOut}>Feature</button>
              {product.isAdminHidden ? <button onClick={() => listingAction(product, 'restore')} disabled={busy}>Restore</button> : <button className="acc-danger" onClick={() => listingAction(product, 'hide')} disabled={busy}>Hide listing</button>}
            </div>
          </article>)}
          {!products.length && <div className="acc-empty">No listings available to review.</div>}
        </div>
        <p className="acc-note">Listings are hidden rather than physically deleted, preserving order references and moderation history.</p>
      </section>}

      {tab === 'promotions' && <section className="acc-panel">
        <div className="acc-panel-head"><div><span className="acc-eyebrow">MARKETPLACE VISIBILITY</span><h2>Promotion management</h2><p>Featured placements are selected by an administrator and are free to the seller.</p></div></div>
        <div className="acc-promo-callout"><strong>Featured placements are available.</strong><p>Use the Content tab to feature a suitable listing for up to 30 days. Placements are recorded in the audit history.</p></div>
        <div className="acc-promo-callout pending"><strong>Paid / sponsored promotions are not yet accepting payments.</strong><p>OFM's payment confirmation integration is not operational yet. Sponsored placements will remain unavailable until payment can be verified securely.</p></div>
        <h3 className="acc-subheading">Recent promotions</h3>
        <div className="acc-table-wrap"><table><thead><tr><th>Listing</th><th>Seller</th><th>Type</th><th>Status</th><th>Period</th></tr></thead><tbody>
          {promotions.map(item => <tr key={item._id}><td>{item.product?.title || 'Listing unavailable'}</td><td>{item.seller?.name || '—'}</td><td>{item.type}</td><td>{item.status}</td><td>{dateTime(item.startsAt)} – {dateTime(item.endsAt)}</td></tr>)}
          {!promotions.length && <tr><td colSpan="5" className="acc-empty">No promotions recorded yet.</td></tr>}
        </tbody></table></div>
      </section>}

      {tab === 'alerts' && <section className="acc-panel">
        <div className="acc-panel-head"><div><span className="acc-eyebrow">PLATFORM-WIDE MONITORING</span><h2>Security alerts</h2><p>Alerts are indicators for investigation, not proof of misconduct.</p></div><select value={alertStatus} onChange={e => setAlertStatus(e.target.value)} aria-label="Filter alerts"><option value="open">Open</option><option value="acknowledged">Acknowledged</option><option value="resolved">Resolved</option></select></div>
        <div className="acc-alert-list">
          {alerts.map(alert => <article className="acc-alert" key={alert._id}>
            <div className="acc-alert-top"><span className={'acc-severity ' + alert.severity}>{alert.severity}</span><time>{dateTime(alert.lastSeenAt)}</time></div>
            <h3>{alert.title}</h3><p>{alert.message}</p><small>{alert.occurrenceCount} occurrence(s) · {alert.type}</small>
            {alert.status !== 'resolved' && <div className="acc-actions">{alert.status === 'open' && <button onClick={() => alertAction(alert, 'acknowledge')} disabled={busy}>Acknowledge</button>}<button className="acc-danger" onClick={() => alertAction(alert, 'resolve')} disabled={busy}>Resolve</button></div>}
            {alert.status === 'resolved' && <span className="acc-protected">Resolved</span>}
          </article>)}
          {!alerts.length && <div className="acc-empty">No alerts in this category.</div>}
        </div>
      </section>}

      {tab === 'audit' && <section className="acc-panel">
        <div className="acc-panel-head"><div><span className="acc-eyebrow">ACCOUNTABILITY</span><h2>Administrative audit history</h2><p>Recent actions with actor, target, timestamp and recorded reason.</p></div></div>
        <div className="acc-table-wrap"><table><thead><tr><th>Action</th><th>Administrator</th><th>Target</th><th>Reason</th><th>When</th></tr></thead><tbody>
          {logs.map(log => <tr key={log._id}><td>{log.action}</td><td>{log.actor?.name || 'Admin'}</td><td>{log.targetType} · {String(log.targetId || '').slice(-8)}</td><td>{log.reason}</td><td>{dateTime(log.createdAt)}</td></tr>)}
          {!logs.length && <tr><td colSpan="5" className="acc-empty">No admin actions have been recorded yet.</td></tr>}
        </tbody></table></div>
        <p className="acc-note">Audit history is read-only in this interface. Each moderation and alert action creates a separate record.</p>
      </section>}
    </main>
  );
}
