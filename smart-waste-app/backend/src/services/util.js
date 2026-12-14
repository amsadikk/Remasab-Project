// Shared helpers

export function binLevel(fill) {
  if (fill >= 90) return 'critical';
  if (fill >= 75) return 'high';
  if (fill >= 50) return 'filling';
  return 'ok';
}

// Group readings by bin, each list sorted oldest -> newest
export function readingsByBin(readings) {
  const map = new Map();
  for (const r of readings) {
    if (!map.has(r.binId)) map.set(r.binId, []);
    map.get(r.binId).push(r);
  }
  for (const list of map.values()) list.sort((a, b) => (a.ts < b.ts ? -1 : 1));
  return map;
}

export function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}

export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
