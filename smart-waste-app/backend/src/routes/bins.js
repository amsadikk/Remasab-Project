import { Router } from 'express';
import { store } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { binLevel, readingsByBin, wrap } from '../services/util.js';
import { predictForBins } from '../services/prediction.js';

const router = Router();

// Every logged-in user can see bins (citizens use this for the map).
router.get('/', requireAuth(), wrap(async (_req, res) => {
  const [bins, zones, readings, preds] = await Promise.all([
    store.all('bins'), store.all('zones'), store.all('readings'), store.all('predictions'),
  ]);
  const zoneName = new Map(zones.map((z) => [z.id, z.name]));
  const history = readingsByBin(readings);
  const predByBin = new Map(preds.map((p) => [p.binId, p]));
  res.json(bins.map((b) => {
    const list = history.get(b.id) || [];
    const last = list[list.length - 1];
    const p = predByBin.get(b.id);
    return {
      id: b.id, label: b.label, zoneId: b.zoneId, zoneName: zoneName.get(b.zoneId) || '',
      lat: b.lat, lon: b.lon, capacityLitres: b.capacityLitres,
      fill: last ? last.fill : null, level: last ? binLevel(last.fill) : 'unknown',
      lastReadingAt: last?.ts || null,
      predictedFill: p?.predictedFill ?? null, flagged: p?.flagged ?? false,
    };
  }));
}));

router.get('/:id/readings', requireAuth(), wrap(async (req, res) => {
  const hours = Math.min(Number(req.query.hours) || 48, 336);
  const list = (await store.find('readings', (r) => r.binId === req.params.id))
    .sort((a, b) => (a.ts < b.ts ? -1 : 1));
  res.json(list.slice(-hours).map((r) => ({ ts: r.ts, fill: r.fill })));
}));

router.post('/', requireAuth('admin'), wrap(async (req, res) => {
  const { label, zoneId, lat, lon, capacityLitres = 240, fillRate } = req.body || {};
  if (!label || !zoneId || lat == null || lon == null) {
    return res.status(400).json({ error: 'Label, zone, latitude and longitude are required' });
  }
  const zone = await store.get('zones', zoneId);
  if (!zone) return res.status(400).json({ error: 'Unknown zone' });
  const bin = await store.insert('bins', {
    label, zoneId, lat: Number(lat), lon: Number(lon), capacityLitres: Number(capacityLitres),
    fillRate: Number(fillRate) || (zone.zoneCode === 1 ? 1.5 : 0.6),
    lastCollectedAt: null, createdAt: new Date().toISOString(),
  });
  res.status(201).json(bin);
}));

router.patch('/:id', requireAuth('admin'), wrap(async (req, res) => {
  const allowed = ['label', 'zoneId', 'lat', 'lon', 'capacityLitres', 'fillRate'];
  const patch = {};
  for (const k of allowed) if (req.body?.[k] !== undefined) patch[k] = req.body[k];
  const bin = await store.update('bins', req.params.id, patch);
  if (!bin) return res.status(404).json({ error: 'Bin not found' });
  res.json(bin);
}));

router.delete('/:id', requireAuth('admin'), wrap(async (req, res) => {
  if (!(await store.remove('bins', req.params.id))) return res.status(404).json({ error: 'Bin not found' });
  res.json({ ok: true });
}));

export { predictForBins };
export default router;
