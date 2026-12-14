const LEVELS = { ok: 'OK', filling: 'Filling', high: 'High', critical: 'Critical', unknown: 'No data' };

export function LevelBadge({ level }) {
  return <span className={`badge level-${level}`}>{LEVELS[level] || level}</span>;
}

export function StatusBadge({ status }) {
  return <span className={`badge st-${status}`}>{String(status).replace('_', ' ')}</span>;
}

export function FillBar({ value }) {
  const v = value ?? 0;
  const color = v >= 90 ? '#c62828' : v >= 75 ? '#ef6c00' : v >= 50 ? '#f9a825' : '#2e7d32';
  return (
    <div className="fillbar" title={`${v}%`}>
      <div style={{ width: `${v}%`, background: color }} />
      <span>{value == null ? '-' : `${Math.round(v)}%`}</span>
    </div>
  );
}
