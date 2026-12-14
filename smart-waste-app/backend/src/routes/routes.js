import { Router } from 'express';
import { config } from '../config.js';
import { store } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { wrap } from '../services/util.js';
import { predictForBins } from '../services/prediction.js';
import { planRoute } from '../services/routing.js';
import { collectBin } from '../services/simulation.js';

const router = Router();

// Admin: predict, pick flagged bins in a zone, and build an optimised route.
router.post('/generate', requireAuth('admin'), wrap(async (req, res) => {
  const { zoneId } = req.body || {};
  const threshold = Number(req.body?.threshold) || config.flagThreshold;
  const zone = await store.get('zones', zoneId);
  if (!zone) return res.status(400).json({ error: 'Choose a valid zone' });

  const zoneBins = await store.find('bins', (b) => b.zoneId === zoneId);
  const preds = await predictForBins(zoneBins, threshold);
  const flaggedIds = new Set(preds.filter((p) => p.flagged).map((p) => p.binId));
  const flagged = zoneBins.filter((b) => flaggedIds.has(b.id));
  if (!flagged.length) {
    return res.json({ route: null, message: 'No bins in this zone need collection right now.' });
  }

  const { ordered, km } = await planRoute(zone.depot, flagged);
  const baseline = await planRoute(zone.depot, zoneBins); // optimised route visiting every bin
  const predBy = new Map(preds.map((p) => [p.binId, p]));

  const route = await store.insert('routes', {
    zoneId, zoneName: zone.name, depot: zone.depot, status: 'planned', driverId: null, driverName: null,
    threshold, flaggedCount: flagged.length, totalBins: zoneBins.length,
    totalDistanceKm: Math.round(km * 100) / 100,
    allBinsDistanceKm: Math.round(baseline.km * 100) / 100,
    stops: ordered.map((b, i) => ({
      stopId: `s${i + 1}`, order: i + 1, binId: b.id, label: b.label, lat: b.lat, lon: b.lon,
      predictedFill: predBy.get(b.id)?.predictedFill ?? null, completed: false, completedAt: null,
    })),
    createdAt: new Date().toISOString(), completedAt: null,
  });
  res.status(201).json({ route });
}));

// Admin sees all routes; a driver sees only routes assigned to them.
router.get('/', requireAuth('admin', 'driver'), wrap(async (req, res) => {
  let list = await store.all('routes');
  if (req.user.role === 'driver') list = list.filter((r) => r.driverId === req.user.id);
  res.json(list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));
}));

router.patch('/:id/assign', requireAuth('admin'), wrap(async (req, res) => {
  const driver = await store.get('users', req.body?.driverId);
  if (!driver || driver.role !== 'driver') return res.status(400).json({ error: 'Choose a valid driver' });
  const route = await store.update('routes', req.params.id, {
    driverId: driver.id, driverName: driver.name, status: 'assigned',
  });
  if (!route) return res.status(404).json({ error: 'Route not found' });
  res.json(route);
}));

// Driver (own route) or admin marks a stop as completed.
router.patch('/:id/stops/:stopId', requireAuth('admin', 'driver'), wrap(async (req, res) => {
  const route = await store.get('routes', req.params.id);
  if (!route) return res.status(404).json({ error: 'Route not found' });
  if (req.user.role === 'driver' && route.driverId !== req.user.id) {
    return res.status(403).json({ error: 'This route is not assigned to you' });
  }
  const stop = route.stops.find((s) => s.stopId === req.params.stopId);
  if (!stop) return res.status(404).json({ error: 'Stop not found' });
  if (stop.completed) return res.json(route);

  stop.completed = true;
  stop.completedAt = new Date().toISOString();
  await collectBin(stop.binId); // bin is emptied in the simulation

  // Close open complaints about this bin
  const related = await store.find('complaints', (c) => c.binId === stop.binId && c.status !== 'resolved');
  for (const c of related) {
    await store.update('complaints', c.id, { status: 'resolved', adminNote: 'Bin collected on a scheduled route.' });
  }

  const allDone = route.stops.every((s) => s.completed);
  const updated = await store.update('routes', route.id, {
    stops: route.stops,
    status: allDone ? 'completed' : 'in_progress',
    completedAt: allDone ? new Date().toISOString() : null,
  });
  res.json(updated);
}));

export default router;
