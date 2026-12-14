import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { fmtDate, useLoad } from '../../hooks.js';
import BinMap from '../../components/BinMap.jsx';
import { StatusBadge } from '../../components/Badge.jsx';

export default function RoutesPage() {
  const zones = useLoad(() => api.get('/zones'));
  const drivers = useLoad(() => api.get('/users?role=driver'));
  const routes = useLoad(() => api.get('/routes'), [], 10000);

  const [zoneId, setZoneId] = useState('');
  const [threshold, setThreshold] = useState(75);
  const [preds, setPreds] = useState(null);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [selectedId, setSelectedId] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!zoneId && zones.data?.length) setZoneId(zones.data[0].id); }, [zones.data, zoneId]);
  const selected = (routes.data || []).find((r) => r.id === selectedId);

  async function runPrediction() {
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      const r = await api.get(`/predictions?zoneId=${zoneId}&threshold=${threshold}`);
      setPreds(r);
      setNote(r.source === 'fallback' ? 'The Python prediction service is not running, so a simple estimate was used.' : '');
    } catch (err) { setMsg({ type: 'error', text: err.message }); } finally { setBusy(false); }
  }

  async function generate() {
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      const r = await api.post('/routes/generate', { zoneId, threshold: Number(threshold) });
      if (!r.route) { setMsg({ type: '', text: r.message }); return; }
      setMsg({ type: 'success', text: `Route created: ${r.route.flaggedCount} of ${r.route.totalBins} bins, ${r.route.totalDistanceKm} km.` });
      await routes.reload();
      setSelectedId(r.route.id);
    } catch (err) { setMsg({ type: 'error', text: err.message }); } finally { setBusy(false); }
  }

  async function assign(routeId, driverId) {
    if (!driverId) return;
    try { await api.patch(`/routes/${routeId}/assign`, { driverId }); routes.reload(); }
    catch (err) { setMsg({ type: 'error', text: err.message }); }
  }

  return (
    <>
      <h2>Predictions and routes</h2>
      {msg.text && <div className={`alert ${msg.type}`}>{msg.text}</div>}
      <div className="card">
        <div className="grid form2">
          <label>Zone
            <select value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
              {(zones.data || []).map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </label>
          <label>Flag bins predicted at or above (%)
            <input type="number" min={10} max={100} value={threshold} onChange={(e) => setThreshold(e.target.value)} />
          </label>
        </div>
        <div className="row">
          <button className="btn" disabled={busy || !zoneId} onClick={runPrediction}>Run prediction</button>
          <button className="btn primary" disabled={busy || !zoneId} onClick={generate}>Generate route</button>
        </div>
        {note && <div className="alert">{note}</div>}
      </div>

      {preds && (
        <div className="tablewrap">
          <table>
            <thead><tr><th>Bin</th><th>Now</th><th>Predicted 24h</th><th>Hours to overflow</th><th>Flag</th></tr></thead>
            <tbody>
              {preds.predictions.map((p) => (
                <tr key={p.binId} className={p.flagged ? 'flagged' : ''}>
                  <td><strong>{p.label}</strong></td>
                  <td>{p.currentFill}%</td>
                  <td>{p.predictedFill}%</td>
                  <td>{p.hoursToOverflow >= 999 ? '-' : p.hoursToOverflow}</td>
                  <td>{p.flagged ? (p.complaintFlag ? 'Yes (complaint)' : 'Yes') : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3>Generated routes</h3>
      {(routes.data || []).length === 0 && <p className="muted">No routes yet. Generate one above.</p>}
      <div className="list">
        {(routes.data || []).map((r) => (
          <div className={`card item ${r.id === selectedId ? 'selected' : ''}`} key={r.id}>
            <div>
              <strong>{r.zoneName}</strong> <StatusBadge status={r.status} />
              <p className="muted">
                {r.stops.filter((s) => s.completed).length}/{r.stops.length} stops done - {r.totalDistanceKm} km
                (visiting all {r.totalBins} bins: {r.allBinsDistanceKm} km) - {fmtDate(r.createdAt)}
              </p>
              <div className="row wrap">
                <select value={r.driverId || ''} onChange={(e) => assign(r.id, e.target.value)} disabled={r.status === 'completed'}>
                  <option value="">Assign driver...</option>
                  {(drivers.data || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
                {r.driverName && <span className="muted">Driver: {r.driverName}</span>}
                <button className="btn small" onClick={() => setSelectedId(r.id === selectedId ? '' : r.id)}>
                  {r.id === selectedId ? 'Hide map' : 'View on map'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {selected && <BinMap bins={[]} showBins={false} route={selected} height={380} />}
    </>
  );
}
