import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import { useLoad } from '../../hooks.js';

const CATEGORIES = [
  ['overflow', 'Overflowing bin'],
  ['missed_collection', 'Missed collection'],
  ['illegal_dump', 'Illegal dumping'],
  ['other', 'Other'],
];

export default function ReportProblem() {
  const [params] = useSearchParams();
  const { data: bins } = useLoad(() => api.get('/bins'));
  const [form, setForm] = useState({ binId: params.get('bin') || '', category: 'overflow', description: '' });
  const [image, setImage] = useState(null);
  const [withLocation, setWithLocation] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const getPosition = () => new Promise((resolve) => {
    if (!withLocation || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition((p) => resolve(p.coords), () => resolve(null), { timeout: 8000 });
  });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      const fd = new FormData();
      fd.append('category', form.category);
      fd.append('description', form.description);
      if (form.binId) fd.append('binId', form.binId);
      if (image) fd.append('image', image);
      const pos = await getPosition();
      if (pos) { fd.append('lat', pos.latitude); fd.append('lon', pos.longitude); }
      await api.postForm('/complaints', fd);
      setMsg({ type: 'success', text: 'Thank you. Your report was submitted. You can follow it under My activity.' });
      setForm({ binId: '', category: 'overflow', description: '' });
      setImage(null);
      e.target.reset();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Report a problem</h2>
      {msg.text && <div className={`alert ${msg.type}`}>{msg.text}</div>}
      <label>What happened?
        <select value={form.category} onChange={set('category')}>
          {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label>Which bin? (optional)
        <select value={form.binId} onChange={set('binId')}>
          <option value="">Not a listed bin / not sure</option>
          {(bins || []).map((b) => <option key={b.id} value={b.id}>{b.label} - {b.zoneName}</option>)}
        </select>
      </label>
      <label>Describe the problem
        <textarea rows={4} value={form.description} onChange={set('description')} required minLength={5} placeholder="For example: the bin near the junction has been full for two days" />
      </label>
      <label>Photo (optional)
        <input type="file" accept="image/*" capture="environment" onChange={(e) => setImage(e.target.files[0] || null)} />
      </label>
      <label className="check">
        <input type="checkbox" checked={withLocation} onChange={(e) => setWithLocation(e.target.checked)} />
        Attach my current location
      </label>
      <button className="btn primary" disabled={busy}>{busy ? 'Sending...' : 'Submit report'}</button>
    </form>
  );
}
