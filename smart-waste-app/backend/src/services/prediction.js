import { config } from '../config.js';
import { store } from '../db/index.js';
import { getSimTime } from './simulation.js';
import { readingsByBin } from './util.js';

// Feature order must match FEATURE_NAMES in ml-service/smartwaste_core.py
// [fill_now, change_3h, change_6h, change_24h, hour, day_of_week, zone, hours_since_collection]
function featuresFor(bin, zone, series, simNow) {
  const f = series.map((r) => r.fill);
  const last = f.length - 1;
  const at = (back) => f[Math.max(last - back, 0)];
  const now = f[last];
  const hoursSince = bin.lastCollectedAt
    ? Math.max((simNow - new Date(bin.lastCollectedAt)) / 3600e3, 0)
    : 24;
  return [now, now - at(3), now - at(6), now - at(24),
    simNow.getUTCHours(), simNow.getUTCDay(), zone?.zoneCode ?? 0, hoursSince];
}

async function callModel(rows) {
  const res = await fetch(`${config.mlUrl}/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ features: rows }),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`ML service responded ${res.status}`);
  return (await res.json()).predictions;
}

// Predict fill level 24h ahead for the given bins and save the result.
export async function predictForBins(bins, threshold = config.flagThreshold) {
  const simNow = await getSimTime();
  const zones = new Map((await store.all('zones')).map((z) => [z.id, z]));
  const history = readingsByBin(await store.all('readings'));
  const complaints = await store.all('complaints');
  const complained = new Set(complaints.filter((c) => c.binId && c.status !== 'resolved').map((c) => c.binId));

  const usable = bins.filter((b) => (history.get(b.id) || []).length > 0);
  const rows = usable.map((b) => featuresFor(b, zones.get(b.zoneId), history.get(b.id), simNow));

  let preds;
  let source = 'random-forest';
  try {
    preds = rows.length ? await callModel(rows) : [];
  } catch (e) {
    // Fallback so the app still works when the Python service is not running:
    // assume the next 24h will look like the last 24h.
    source = 'fallback';
    preds = rows.map((r) => r[0] + Math.max(r[3], 0));
  }

  const existing = new Map((await store.all('predictions')).map((p) => [p.binId, p]));
  const out = [];
  for (let i = 0; i < usable.length; i++) {
    const b = usable[i];
    const now = rows[i][0];
    const predicted = Math.min(100, Math.max(0, preds[i]));
    const ratePerHour = Math.max(rows[i][3] / 24, 0.05);
    const doc = {
      binId: b.id,
      currentFill: Math.round(now * 10) / 10,
      predictedFill: Math.round(predicted * 10) / 10,
      hoursToOverflow: Math.min(Math.round(((100 - now) / ratePerHour) * 10) / 10, 999),
      complaintFlag: complained.has(b.id),
      flagged: predicted >= threshold || complained.has(b.id),
      threshold,
      source,
      createdAt: simNow.toISOString(),
    };
    const prev = existing.get(b.id);
    const saved = prev ? await store.update('predictions', prev.id, doc) : await store.insert('predictions', doc);
    out.push(saved);
  }
  return out;
}
