import { useState } from 'react';
import { api, assetUrl } from '../../api.js';
import { fmtDate, useLoad } from '../../hooks.js';
import { StatusBadge } from '../../components/Badge.jsx';

function Complaint({ c, onChange }) {
  const [note, setNote] = useState(c.adminNote || '');
  const [err, setErr] = useState('');

  async function save(patch) {
    setErr('');
    try { await api.patch(`/complaints/${c.id}`, patch); onChange(); } catch (e) { setErr(e.message); }
  }

  return (
    <div className="card item">
      <div style={{ flex: 1 }}>
        <strong>{c.category.replace('_', ' ')}</strong> <StatusBadge status={c.status} />
        <p>{c.description}</p>
        <small className="muted">
          By {c.userName}{c.binLabel ? ` - bin ${c.binLabel}` : ''} - {fmtDate(c.createdAt)}
          {c.lat != null && ` - location ${c.lat.toFixed(4)}, ${c.lon.toFixed(4)}`}
        </small>
        {c.imageUrl && <div><a href={assetUrl(c.imageUrl)} target="_blank" rel="noreferrer"><img className="thumb" src={assetUrl(c.imageUrl)} alt="Complaint" /></a></div>}
        {err && <div className="alert error">{err}</div>}
        <div className="row wrap" style={{ marginTop: 8 }}>
          <select value={c.status} onChange={(e) => save({ status: e.target.value })}>
            <option value="open">Open</option>
            <option value="in_progress">In progress</option>
            <option value="resolved">Resolved</option>
          </select>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note to the resident" style={{ flex: 1, minWidth: 160 }} />
          <button className="btn small" onClick={() => save({ adminNote: note })}>Save note</button>
        </div>
      </div>
    </div>
  );
}

export default function ComplaintsPage() {
  const { data, error, reload } = useLoad(() => api.get('/complaints'), [], 15000);
  const [filter, setFilter] = useState('all');
  const list = (data || []).filter((c) => filter === 'all' || c.status === filter);

  return (
    <>
      <div className="row between wrap">
        <h2>Complaints</h2>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All</option>
          <option value="open">Open</option>
          <option value="in_progress">In progress</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>
      {error && <div className="alert error">{error}</div>}
      {data && list.length === 0 && <p className="muted">Nothing to show.</p>}
      <div className="list">{list.map((c) => <Complaint key={c.id} c={c} onChange={reload} />)}</div>
    </>
  );
}
