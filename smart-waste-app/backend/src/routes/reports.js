import { Router } from 'express';
import { store } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { binLevel, readingsByBin, wrap } from '../services/util.js';
import { getSimTime } from '../services/simulation.js';

const router = Router();

router.get('/summary', requireAuth('admin'), wrap(async (_req, res) => {
  const [bins, zones, readings, complaints, pickups, routes] = await Promise.all([
    store.all('bins'), store.all('zones'), store.all('readings'),
    store.all('complaints'), store.all('pickups'), store.all('routes'),
  ]);
  const history = readingsByBin(readings);
  const latest = new Map(bins.map((b) => {
    const l = history.get(b.id) || [];
    return [b.id, l.length ? l[l.length - 1].fill : 0];
  }));

  const byLevel = { ok: 0, filling: 0, high: 0, critical: 0 };
  let sum = 0;
  for (const b of bins) { const f = latest.get(b.id); byLevel[binLevel(f)]++; sum += f; }

  const count = (arr, key, val) => arr.filter((x) => x[key] === val).length;
  const done = routes.filter((r) => r.status === 'completed');

  res.json({
    simTime: (await getSimTime()).toISOString(),
    bins: { total: bins.length, byLevel, avgFill: bins.length ? Math.round((sum / bins.length) * 10) / 10 : 0 },
    zones: zones.map((z) => {
      const zb = bins.filter((b) => b.zoneId === z.id);
      const avg = zb.length ? zb.reduce((s, b) => s + latest.get(b.id), 0) / zb.length : 0;
      return { zoneId: z.id, name: z.name, bins: zb.length, avgFill: Math.round(avg * 10) / 10 };
    }),
    complaints: {
      total: complaints.length, open: count(complaints, 'status', 'open'),
      in_progress: count(complaints, 'status', 'in_progress'), resolved: count(complaints, 'status', 'resolved'),
    },
    pickups: {
      pending: count(pickups, 'status', 'pending'), scheduled: count(pickups, 'status', 'scheduled'),
      completed: count(pickups, 'status', 'completed'), cancelled: count(pickups, 'status', 'cancelled'),
    },
    routes: {
      total: routes.length, completed: done.length,
      kmDriven: Math.round(done.reduce((s, r) => s + r.totalDistanceKm, 0) * 10) / 10,
      // Distance avoided compared with visiting every bin in the zone on each trip
      kmSavedVsAllBins: Math.round(done.reduce((s, r) => s + (r.allBinsDistanceKm - r.totalDistanceKm), 0) * 10) / 10,
    },
  });
}));

export default router;
