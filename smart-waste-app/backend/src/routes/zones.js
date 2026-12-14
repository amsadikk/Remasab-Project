import { Router } from 'express';
import { store } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { wrap } from '../services/util.js';

const router = Router();

// Zones are listed publicly so the registration form can offer them.
router.get('/', wrap(async (_req, res) => res.json(await store.all('zones'))));

router.post('/', requireAuth('admin'), wrap(async (req, res) => {
  const { name, zoneCode = 0, depot, center } = req.body || {};
  if (!name || !depot?.lat || !depot?.lon) return res.status(400).json({ error: 'Name and depot location are required' });
  res.status(201).json(await store.insert('zones', {
    name, zoneCode: Number(zoneCode), depot, center: center || depot,
  }));
}));

export default router;
