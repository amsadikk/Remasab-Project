import { useEffect } from 'react';
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const COLORS = { ok: '#2e7d32', filling: '#f9a825', high: '#ef6c00', critical: '#c62828', unknown: '#757575' };
const KANO = [11.97, 8.49];

function Fit({ points }) {
  const map = useMap();
  const key = JSON.stringify(points);
  useEffect(() => {
    if (points.length > 1) map.fitBounds(points, { padding: [30, 30], maxZoom: 16 });
    else if (points.length === 1) map.setView(points[0], 15);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

const stopIcon = (n, done) => L.divIcon({
  className: '',
  html: `<div class="stop-pin ${done ? 'done' : ''}">${done ? '&#10003;' : n}</div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});
const depotIcon = L.divIcon({ className: '', html: '<div class="stop-pin depot">D</div>', iconSize: [26, 26], iconAnchor: [13, 13] });

// bins: [{id,label,lat,lon,level,fill,flagged,...}]
// route: { depot:{lat,lon}, stops:[{lat,lon,order,label,completed}] }  (optional)
export default function BinMap({ bins = [], route = null, height = 340, onSelect, showBins = true }) {
  const points = [
    ...(showBins ? bins.map((b) => [b.lat, b.lon]) : []),
    ...(route ? [[route.depot.lat, route.depot.lon], ...route.stops.map((s) => [s.lat, s.lon])] : []),
  ];
  const line = route
    ? [[route.depot.lat, route.depot.lon], ...route.stops.map((s) => [s.lat, s.lon]), [route.depot.lat, route.depot.lon]]
    : [];

  return (
    <div className="mapwrap" style={{ height }}>
      <MapContainer center={KANO} zoom={14} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Fit points={points} />
        {showBins && bins.map((b) => (
          <CircleMarker
            key={b.id}
            center={[b.lat, b.lon]}
            radius={b.flagged ? 11 : 8}
            pathOptions={{ color: b.flagged ? '#000' : '#fff', weight: b.flagged ? 2 : 1, fillColor: COLORS[b.level] || COLORS.unknown, fillOpacity: 0.9 }}
            eventHandlers={onSelect ? { click: () => onSelect(b) } : undefined}
          >
            <Popup>
              <strong>{b.label}</strong><br />
              {b.zoneName}<br />
              Fill: {b.fill == null ? 'no data' : `${Math.round(b.fill)}%`}
              {b.predictedFill != null && <><br />Predicted (24h): {Math.round(b.predictedFill)}%</>}
              {b.flagged && <><br /><b>Flagged for collection</b></>}
            </Popup>
          </CircleMarker>
        ))}
        {route && (
          <>
            <Polyline positions={line} pathOptions={{ color: '#1565c0', weight: 3, dashArray: '6 6' }} />
            <Marker position={[route.depot.lat, route.depot.lon]} icon={depotIcon}><Popup>Depot</Popup></Marker>
            {route.stops.map((s) => (
              <Marker key={s.stopId} position={[s.lat, s.lon]} icon={stopIcon(s.order, s.completed)}>
                <Popup>Stop {s.order}: {s.label}{s.completed ? ' (collected)' : ''}</Popup>
              </Marker>
            ))}
          </>
        )}
      </MapContainer>
      <div className="legend">
        {Object.entries({ ok: 'OK', filling: 'Filling', high: 'High', critical: 'Critical' }).map(([k, v]) => (
          <span key={k}><i style={{ background: COLORS[k] }} />{v}</span>
        ))}
      </div>
    </div>
  );
}
