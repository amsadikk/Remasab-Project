import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { distanceKm, useLoad } from '../../hooks.js';
import BinMap from '../../components/BinMap.jsx';
import { FillBar, LevelBadge } from '../../components/Badge.jsx';

export default function CitizenHome() {
  const { data: bins, error, loading } = useLoad(() => api.get('/bins'), [], 20000);
  const [me, setMe] = useState(null);
  const [geoMsg, setGeoMsg] = useState('');

  function locate() {
    if (!navigator.geolocation) { setGeoMsg('Location is not available on this device.'); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { setMe({ lat: p.coords.latitude, lon: p.coords.longitude }); setGeoMsg(''); },
      () => setGeoMsg('Could not get your location. Check the permission and try again.'),
    );
  }

  const list = useMemo(() => {
    if (!bins) return [];
    const withDist = bins.map((b) => ({ ...b, km: me ? distanceKm(me, b) : null }));
    return me ? withDist.sort((a, b) => a.km - b.km).slice(0, 8) : withDist.slice(0, 8);
  }, [bins, me]);

  return (
    <>
      <h2>Bins around Kano</h2>
      {error && <div className="alert error">{error}</div>}
      {loading && <p className="muted">Loading bins...</p>}
      {bins && <BinMap bins={bins} height={360} />}
      <div className="row between">
        <h3>{me ? 'Nearest bins' : 'Bins'}</h3>
        <button className="btn small" onClick={locate}>Use my location</button>
      </div>
      {geoMsg && <div className="alert">{geoMsg}</div>}
      <div className="list">
        {list.map((b) => (
          <div className="card item" key={b.id}>
            <div>
              <strong>{b.label}</strong> <span className="muted">{b.zoneName}</span>
              {b.km != null && <span className="muted"> - {b.km.toFixed(2)} km</span>}
              <FillBar value={b.fill} />
            </div>
            <div className="right">
              <LevelBadge level={b.level} />
              <Link className="btn small" to={`/citizen/report?bin=${b.id}`}>Report</Link>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
