import React, { useEffect, useState } from 'react';
import { createStorageFacility, getMyStorageFacilities } from '../api';

const token = () => localStorage.getItem('fm_token');
const emptyForm = {
  name: '', marketName: '', province: '', district: '', town: '', address: '',
  capacity: '', capacityUnit: 'kg', contactPhone: ''
};

export default function AgentFacilitiesPanel() {
  const [facilities, setFacilities] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function refresh() {
    const data = await getMyStorageFacilities(token());
    setFacilities(data.facilities || []);
  }

  useEffect(() => { refresh().catch(() => {}); }, []);

  function update(event) {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await createStorageFacility(form, token());
      setNotice(result.message || 'Facility submitted for administrator approval.');
      setForm(emptyForm);
      await refresh();
    } catch (err) {
      setError(err.message || 'Unable to submit facility.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 border-t pt-6">
      <p className="section-kicker">STORAGE NETWORK</p>
      <h2>Register a storage facility</h2>
      <p className="text-sm text-gray-600">Facilities submitted by agents remain pending until an administrator verifies and approves the site.</p>
      {error && <p role="alert" className="my-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="my-3 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
      <form className="auth-form mt-4" onSubmit={submit}>
        <label>Facility name<input className="form-control" name="name" value={form.name} onChange={update} required maxLength="120" /></label>
        <label>Market name<input className="form-control" name="marketName" value={form.marketName} onChange={update} required maxLength="120" /></label>
        <label>Province<input className="form-control" name="province" value={form.province} onChange={update} required /></label>
        <label>District<input className="form-control" name="district" value={form.district} onChange={update} required /></label>
        <label>Town<input className="form-control" name="town" value={form.town} onChange={update} required /></label>
        <label>Physical address<input className="form-control" name="address" value={form.address} onChange={update} required /></label>
        <label>Storage capacity<input className="form-control" type="number" min="0.01" step="0.01" name="capacity" value={form.capacity} onChange={update} required /></label>
        <label>Capacity unit<input className="form-control" name="capacityUnit" value={form.capacityUnit} onChange={update} required /></label>
        <label>Contact phone<input className="form-control" name="contactPhone" value={form.contactPhone} onChange={update} /></label>
        <button className="btn-primary w-full" type="submit" disabled={busy}>{busy ? 'Submitting facility…' : 'Submit facility for approval'}</button>
      </form>
      <h3 className="mt-6 font-semibold">Facilities you registered</h3>
      <div className="mt-3 space-y-2">
        {facilities.map(item => <article key={item._id} className="rounded-lg border p-3">
          <strong>{item.name}</strong>
          <p className="text-sm text-gray-600">{item.marketName} · {item.location?.district}, {item.location?.province}</p>
          <span className="text-sm font-semibold">{item.status}</span>
        </article>)}
        {!facilities.length && <p className="text-sm text-gray-500">No facilities registered yet.</p>}
      </div>
    </section>
  );
}
