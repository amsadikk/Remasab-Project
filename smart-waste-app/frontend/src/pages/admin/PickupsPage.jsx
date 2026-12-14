import { api } from '../../api.js';
import { useLoad } from '../../hooks.js';
import { StatusBadge } from '../../components/Badge.jsx';

export default function PickupsPage() {
  const { data, error, reload } = useLoad(() => api.get('/pickups'), [], 15000);

  async function setStatus(id, status) {
    try { await api.patch(`/pickups/${id}`, { status }); reload(); } catch (e) { window.alert(e.message); }
  }

  return (
    <>
      <h2>Pickup requests</h2>
      {error && <div className="alert error">{error}</div>}
      {data && data.length === 0 && <p className="muted">No pickup requests yet.</p>}
      <div className="list">
        {(data || []).map((p) => (
          <div className="card item" key={p.id}>
            <div>
              <strong>{p.scheduledDate}</strong> <StatusBadge status={p.status} />
              <p>{p.address}</p>
              {p.note && <p className="muted">{p.note}</p>}
              <small className="muted">Requested by {p.userName}</small>
            </div>
            <div className="right">
              <select value={p.status} onChange={(e) => setStatus(p.id, e.target.value)}>
                <option value="pending">Pending</option>
                <option value="scheduled">Scheduled</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
