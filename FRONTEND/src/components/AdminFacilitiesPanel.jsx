import React, { useEffect, useState } from 'react';
import { createStorageFacility, getManagedStorageFacilities, updateStorageFacility } from '../api';

const token = () => localStorage.getItem('fm_token');
const emptyForm = {
  name: '', marketName: '', province: '', district: '', town: '', address: '',
  capacity: '', capacityUnit: 'kg', contactPhone: '', agentEmail: ''
};

export default function AdminFacilitiesPanel() {
  const [facilities, setFacilities] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function refresh() {
    const data = await getManagedStorageFacilities(token());
    setFacilities(data.facilities || []);
  }
  useEffect(() => { refresh().catch(err => setError(err.message || 'Unable to load facilities.')); }, []);

  function update(event) {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const data = await createStorageFacility(form, token());
      setNotice(data.message || 'Facility registered.');
      setForm(emptyForm);
      await refresh();
    } catch (err) { setError(err.message || 'Unable to register facility.'); }
    finally { setBusy(false); }
  }

  async function setStatus(item, status) {
    const reason = window.prompt('Reason for changing this facility status:');
    if (!reason || reason.trim().length < 4) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await updateStorageFacility(item._id, status, token(), reason);
      setNotice('Facility status updated.');
      await refresh();
    } catch (err) { setError(err.message || 'Unable to update facility.'); }
    finally { setBusy(false); }
  }

  return (
    <section className="acc-panel">
      <div className="acc-panel-head"><div><span className="acc-eyebrow">STORAGE NETWORK GOVERNANCE</span><h2>Storage facilities</h2><p>Administrator-created facilities can be activated directly. Agent-submitted facilities arrive pending review.</p></div></div>
      {error && <div className="acc-message error" role="alert">{error}</div>}
      {notice && <div className="acc-message success" role="status">{notice}</div>}
      <div className="acc-promo-callout">
        <strong>Register a facility as administrator</strong>
        <form className="acc-filters" onSubmit={submit}>
          <input name="name" value={form.name} onChange={update} placeholder="Facility name" required />
          <input name="marketName" value={form.marketName} onChange={update} placeholder="Market name" required />
          <input name="province" value={form.province} onChange={update} placeholder="Province" required />
          <input name="district" value={form.district} onChange={update} placeholder="District" required />
          <input name="town" value={form.town} onChange={update} placeholder="Town" required />
          <input name="address" value={form.address} onChange={update} placeholder="Physical address" required />
          <input name="capacity" type="number" min="0.01" step="0.01" value={form.capacity} onChange={update} placeholder="Capacity" required />
          <input name="capacityUnit" value={form.capacityUnit} onChange={update} placeholder="Capacity unit (e.g. kg)" required />
          <input name="contactPhone" value={form.contactPhone} onChange={update} placeholder="Contact phone" />
          <input name="agentEmail" type="email" value={form.agentEmail} onChange={update} placeholder="Assign active agent email (optional)" />
          <button type="submit" disabled={busy}>Register facility</button>
        </form>
      </div>
      <div className="acc-list">
        {facilities.map(item => <article className="acc-listing" key={item._id}>
          <div><strong>{item.name}</strong><small>{item.marketName} · {item.location?.district}, {item.location?.province}</small><small>Capacity: {item.capacity} {item.capacityUnit} · {item.agents?.length || 0} assigned agent(s)</small><span className={'acc-status ' + (item.status === 'active' ? 'active' : 'inactive')}>{item.status}</span></div>
          <div className="acc-actions">
            {item.status !== 'active' && <button type="button" onClick={() => setStatus(item, 'active')} disabled={busy}>Approve &amp; activate</button>}
            {item.status === 'active' && <button type="button" className="acc-danger" onClick={() => setStatus(item, 'suspended')} disabled={busy}>Suspend</button>}
            {item.status === 'suspended' && <button type="button" onClick={() => setStatus(item, 'active')} disabled={busy}>Reactivate</button>}
          </div>
        </article>)}
        {!facilities.length && <div className="acc-empty">No storage facilities registered yet.</div>}
      </div>
    </section>
  );
}
