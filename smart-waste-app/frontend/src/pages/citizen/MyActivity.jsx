import { api, assetUrl } from '../../api.js';
import { fmtDate, useLoad } from '../../hooks.js';
import { StatusBadge } from '../../components/Badge.jsx';

export default function MyActivity() {
  const complaints = useLoad(() => api.get('/complaints'), [], 15000);
  const pickups = useLoad(() => api.get('/pickups'), [], 15000);

  return (
    <>
      <h2>My reports</h2>
      {complaints.error && <div className="alert error">{complaints.error}</div>}
      {complaints.data && complaints.data.length === 0 && <p className="muted">You have not reported anything yet.</p>}
      <div className="list">
        {(complaints.data || []).map((c) => (
          <div className="card item" key={c.id}>
            <div>
              <strong>{c.category.replace('_', ' ')}</strong> {c.binLabel && <span className="muted">- bin {c.binLabel}</span>}
              <p>{c.description}</p>
              {c.adminNote && <p className="muted">REMASAB: {c.adminNote}</p>}
              <small className="muted">{fmtDate(c.createdAt)}</small>
              {c.imageUrl && <div><img className="thumb" src={assetUrl(c.imageUrl)} alt="Reported problem" /></div>}
            </div>
            <div className="right"><StatusBadge status={c.status} /></div>
          </div>
        ))}
      </div>

      <h2>My pickup requests</h2>
      {pickups.data && pickups.data.length === 0 && <p className="muted">No pickup requests yet.</p>}
      <div className="list">
        {(pickups.data || []).map((p) => (
          <div className="card item" key={p.id}>
            <div>
              <strong>{p.scheduledDate}</strong>
              <p>{p.address}</p>
              {p.note && <p className="muted">{p.note}</p>}
            </div>
            <div className="right"><StatusBadge status={p.status} /></div>
          </div>
        ))}
      </div>
    </>
  );
}
