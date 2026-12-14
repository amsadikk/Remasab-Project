import { Router } from 'express';
import { store } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { wrap } from '../services/util.js';

const router = Router();
const STATUSES = ['pending', 'scheduled', 'completed', 'cancelled'];

router.post('/', requireAuth('citizen', 'admin'), wrap(async (req, res) => {
  const { scheduledDate, address, zoneId, note } = req.body || {};
  if (!scheduledDate || !address) return res.status(400).json({ error: 'Date and address are required' });
  if (Number.isNaN(Date.parse(scheduledDate))) return res.status(400).json({ error: 'Invalid date' });
  const doc = await store.insert('pickups', {
    userId: req.user.id, zoneId: zoneId || null, address: String(address).trim(), note: note || '',
    scheduledDate, status: 'pending', createdAt: new Date().toISOString(),
  });
  res.status(201).json(doc);
}));

router.get('/', requireAuth('citizen', 'admin'), wrap(async (req, res) => {
  let list = await store.all('pickups');
  if (req.user.role === 'citizen') list = list.filter((p) => p.userId === req.user.id);
  const users = new Map((await store.all('users')).map((u) => [u.id, u.name]));
  res.json(list
    .map((p) => ({ ...p, userName: users.get(p.userId) || 'Unknown' }))
    .sort((a, b) => (a.scheduledDate < b.scheduledDate ? 1 : -1)));
}));

router.patch('/:id', requireAuth('admin'), wrap(async (req, res) => {
  const { status } = req.body || {};
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const doc = await store.update('pickups', req.params.id, { status });
  if (!doc) return res.status(404).json({ error: 'Pickup request not found' });
  res.json(doc);
}));

export default router;
