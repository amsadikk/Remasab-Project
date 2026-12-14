import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { store } from '../db/index.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { wrap } from '../services/util.js';

const router = Router();
const safe = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone || '', zoneId: u.zoneId || null });

// Public registration creates CITIZEN accounts only.
// Admin and driver accounts are created with `npm run create-user` or the seed script.
router.post('/register', wrap(async (req, res) => {
  const { name, email, password, phone, zoneId } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  const clean = String(email).trim().toLowerCase();
  if ((await store.find('users', (u) => u.email === clean)).length) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }
  const user = await store.insert('users', {
    name: String(name).trim(), email: clean, phone: phone || '', zoneId: zoneId || null,
    role: 'citizen', passwordHash: await bcrypt.hash(password, 10), createdAt: new Date().toISOString(),
  });
  res.status(201).json({ token: signToken(user), user: safe(user) });
}));

router.post('/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  const clean = String(email || '').trim().toLowerCase();
  const [user] = await store.find('users', (u) => u.email === clean);
  if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
    return res.status(401).json({ error: 'Incorrect email or password' });
  }
  res.json({ token: signToken(user), user: safe(user) });
}));

router.get('/me', requireAuth(), wrap(async (req, res) => {
  const user = await store.get('users', req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: safe(user) });
}));

export default router;
