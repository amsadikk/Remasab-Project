import { Router } from 'express';
import { store } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { wrap } from '../services/util.js';

const router = Router();

router.get('/', requireAuth('admin'), wrap(async (req, res) => {
  let users = await store.all('users');
  if (req.query.role) users = users.filter((u) => u.role === req.query.role);
  res.json(users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone || '' })));
}));

export default router;
