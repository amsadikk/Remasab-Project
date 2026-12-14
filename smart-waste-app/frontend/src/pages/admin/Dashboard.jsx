import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../api.js';
import { fmtDate, useLoad } from '../../hooks.js';
import BinMap from '../../components/BinMap.jsx';

function Stat({ label, value, sub }) {
  return (
    <div className="card stat">
      <div className="statval">{value}</div>
      <div className="statlabel">{label}</div>
      {sub && <small className="muted">{sub}</small>}
    </div>
  );
}

export default function Dashboard() {
  const summary = useLoad(() => api.get('/reports/summary'), [], 10000);
  const bins = useLoad(() => api.get('/bins'), [], 10000);
  const [busy, setBusy] = useState(false);
  const s = summary.data;

  async function advance(hours) {
    setBusy(true);
    try {
      await api.post('/simulator/step', { hours });
      await Promise.all([summary.reload(), bins.reload()]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="row between wrap">
        <h2>Dashboard</h2>
        <div className="row">
          <button className="btn small" disabled={busy} onClick={() => advance(1)}>+1 hour</button>
          <button className="btn small" disabled={busy} onClick={() => advance(24)}>+24 hours</button>
        </div>
      </div>
      {summary.error && <div className="alert error">{summary.error}</div>}
      {s && <p className="muted">Simulated sensor time: {fmtDate(s.simTime)}</p>}

      {s && (
        <div className="grid stats">
          <Stat label="Bins" value={s.bins.total} sub={`Average fill ${s.bins.avgFill}%`} />
          <Stat label="Critical / high" value={`${s.bins.byLevel.critical} / ${s.bins.byLevel.high}`} sub="bins at 90%+ / 75%+" />
          <Stat label="Open complaints" value={s.complaints.open} sub={`${s.complaints.resolved} resolved`} />
          <Stat label="Pending pickups" value={s.pickups.pending} />
          <Stat label="Routes completed" value={s.routes.completed} sub={`${s.routes.kmDriven} km driven`} />
          <Stat label="Distance avoided" value={`${s.routes.kmSavedVsAllBins} km`} sub="vs visiting every bin" />
        </div>
      )}

      {s && (
        <div className="card">
          <h3>Average fill by zone (%)</h3>
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer>
              <BarChart data={s.zones}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Bar dataKey="avgFill" fill="#2e7d32" name="Average fill" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <h3>Live bin map</h3>
      {bins.data && <BinMap bins={bins.data} height={380} />}
    </>
  );
}
