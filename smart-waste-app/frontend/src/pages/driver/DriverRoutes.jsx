import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useLoad } from '../../hooks.js';
import BinMap from '../../components/BinMap.jsx';
import { StatusBadge } from '../../components/Badge.jsx';

export default function DriverRoutes() {
  const { data, error, reload } = useLoad(() => api.get('/routes'), [], 15000);
  const [selectedId, setSelectedId] = useState('');
  const [err, setErr] = useState('');
  const [busyStop, setBusyStop] = useState('');

  const routes = data || [];
  useEffect(() => {
    if (!selectedId && routes.length) {
      const active = routes.find((r) => r.status !== 'completed') || routes[0];
      setSelectedId(active.id);
    }
  }, [routes, selectedId]);
  const route = routes.find((r) => r.id === selectedId);
  const nextStop = route?.stops.find((s) => !s.completed);

  async function complete(stop) {
    setErr(''); setBusyStop(stop.stopId);
    try { await api.patch(`/routes/${route.id}/stops/${stop.stopId}`); await reload(); }
    catch (e) { setErr(e.message); } finally { setBusyStop(''); }
  }

  return (
    <>
      <h2>My routes</h2>
      {error && <div className="alert error">{error}</div>}
      {data && routes.length === 0 && <p className="muted">No routes have been assigned to you yet.</p>}

      {routes.length > 1 && (
        <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
          {routes.map((r) => <option key={r.id} value={r.id}>{r.zoneName} - {r.status} ({r.stops.length} stops)</option>)}
        </select>
      )}

      {route && (
        <>
          <div className="card">
            <strong>{route.zoneName}</strong> <StatusBadge status={route.status} />
            <p className="muted">
              {route.stops.filter((s) => s.completed).length}/{route.stops.length} stops collected - {route.totalDistanceKm} km planned
            </p>
          </div>
          <BinMap bins={[]} showBins={false} route={route} height={300} />
          {err && <div className="alert error">{err}</div>}
          <div className="list">
            {route.stops.map((s) => (
              <div className={`card item ${nextStop?.stopId === s.stopId ? 'selected' : ''}`} key={s.stopId}>
                <div>
                  <strong>{s.order}. {s.label}</strong>
                  <p className="muted">
                    Predicted fill {s.predictedFill == null ? '-' : `${Math.round(s.predictedFill)}%`}
                    {' - '}
                    <a href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`} target="_blank" rel="noreferrer">Directions</a>
                  </p>
                </div>
                <div className="right">
                  {s.completed
                    ? <span className="badge st-resolved">collected</span>
                    : <button className="btn primary small" disabled={busyStop === s.stopId} onClick={() => complete(s)}>Mark collected</button>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
