import { useState } from 'react';
import { api } from '../../api.js';
import { useLoad } from '../../hooks.js';
import { FillBar, LevelBadge } from '../../components/Badge.jsx';

export default function BinsPage() {
  const bins = useLoad(() => api.get('/bins'), [], 10000);
  const zones = useLoad(() => api.get('/zones'));
  const [form, setForm] = useState({ label: '', zoneId: '', lat: '', lon: '', capacityLitres: 240 });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function add(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.post('/bins', form);
      setForm({ ...form, label: '', lat: '', lon: '' });
      setMsg({ type: 'success', text: 'Bin added. It will show readings after the next simulated hour.' });
      bins.reload();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function remove(b) {
    if (!window.confirm(`Delete bin ${b.label}?`)) return;
    try { await api.del(`/bins/${b.id}`); bins.reload(); } catch (err) { setMsg({ type: 'error', text: err.message }); }
  }

  return (
    <>
      <h2>Bins</h2>
      {msg.text && <div className={`alert ${msg.type}`}>{msg.text}</div>}
      <form className="card" onSubmit={add}>
        <h3>Add a bin</h3>
        <div className="grid form2">
          <label>Label<input value={form.label} onChange={set('label')} required placeholder="e.g. A-16" /></label>
          <label>Zone
            <select value={form.zoneId} onChange={set('zoneId')} required>
              <option value="">Select zone</option>
              {(zones.data || []).map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </label>
          <label>Latitude<input type="number" step="any" value={form.lat} onChange={set('lat')} required placeholder="11.9700" /></label>
          <label>Longitude<input type="number" step="any" value={form.lon} onChange={set('lon')} required placeholder="8.4900" /></label>
          <label>Capacity (litres)<input type="number" value={form.capacityLitres} onChange={set('capacityLitres')} /></label>
        </div>
        <button className="btn primary">Add bin</button>
      </form>

      <div className="tablewrap">
        <table>
          <thead><tr><th>Bin</th><th>Zone</th><th>Fill</th><th>Level</th><th>Predicted 24h</th><th /></tr></thead>
          <tbody>
            {(bins.data || []).map((b) => (
              <tr key={b.id}>
                <td><strong>{b.label}</strong></td>
                <td>{b.zoneName}</td>
                <td style={{ minWidth: 120 }}><FillBar value={b.fill} /></td>
                <td><LevelBadge level={b.level} /></td>
                <td>{b.predictedFill == null ? '-' : `${Math.round(b.predictedFill)}%`} {b.flagged && <span className="badge level-high">flagged</span>}</td>
                <td><button className="btn small danger" onClick={() => remove(b)}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
