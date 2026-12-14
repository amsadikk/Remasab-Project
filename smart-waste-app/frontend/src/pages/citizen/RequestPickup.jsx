import { useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../AuthContext.jsx';
import { useLoad } from '../../hooks.js';

export default function RequestPickup() {
  const { user } = useAuth();
  const { data: zones } = useLoad(() => api.get('/zones'));
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ scheduledDate: today, address: '', zoneId: user.zoneId || '', note: '' });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      await api.post('/pickups', form);
      setMsg({ type: 'success', text: 'Pickup request sent. REMASAB will update its status.' });
      setForm({ ...form, address: '', note: '' });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Request a pickup</h2>
      {msg.text && <div className={`alert ${msg.type}`}>{msg.text}</div>}
      <label>Preferred date<input type="date" min={today} value={form.scheduledDate} onChange={set('scheduledDate')} required /></label>
      <label>Address / landmark<input value={form.address} onChange={set('address')} required placeholder="House number, street, area" /></label>
      <label>Zone
        <select value={form.zoneId} onChange={set('zoneId')}>
          <option value="">Select zone</option>
          {(zones || []).map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
        </select>
      </label>
      <label>Note (optional)<textarea rows={3} value={form.note} onChange={set('note')} placeholder="Type of waste, access instructions..." /></label>
      <button className="btn primary" disabled={busy}>{busy ? 'Sending...' : 'Request pickup'}</button>
    </form>
  );
}
