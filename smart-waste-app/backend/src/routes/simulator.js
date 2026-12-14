import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { wrap } from '../services/util.js';
import { getSimTime, stepSimulation } from '../services/simulation.js';

const router = Router();

router.get('/status', requireAuth('admin'), wrap(async (_req, res) => {
  res.json({ simTime: (await getSimTime()).toISOString() });
}));

// Fast-forward the simulated sensors (useful for demos): { hours: 1..72 }
router.post('/step', requireAuth('admin'), wrap(async (req, res) => {
  const hours = Math.min(Math.max(Number(req.body?.hours) || 1, 1), 72);
  res.json({ simTime: await stepSimulation(hours), advancedHours: hours });
}));

export default router;
