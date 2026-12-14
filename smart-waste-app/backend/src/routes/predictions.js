import { Router } from 'express';
import { config } from '../config.js';
import { store } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { wrap } from '../services/util.js';
import { predictForBins } from '../services/prediction.js';

const router = Router();

// Runs the model for all bins (optionally one zone) and returns the results.
router.get('/', requireAuth('admin'), wrap(async (req, res) => {
  const threshold = Number(req.query.threshold) || config.flagThreshold;
  let bins = await store.all('bins');
  if (req.query.zoneId) bins = bins.filter((b) => b.zoneId === req.query.zoneId);
  const preds = await predictForBins(bins, threshold);
  const byId = new Map(bins.map((b) => [b.id, b]));
  res.json({
    threshold,
    source: preds[0]?.source || 'none',
    predictions: preds
      .map((p) => ({ ...p, label: byId.get(p.binId)?.label, zoneId: byId.get(p.binId)?.zoneId }))
      .sort((a, b) => b.predictedFill - a.predictedFill),
  });
}));

export default router;
