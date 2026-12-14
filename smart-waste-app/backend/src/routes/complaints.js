import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { store } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { wrap } from '../services/util.js';

const uploadDir = path.resolve('uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)),
});

const router = Router();
const CATEGORIES = ['overflow', 'missed_collection', 'illegal_dump', 'other'];
const STATUSES = ['open', 'in_progress', 'resolved'];

router.post('/', requireAuth('citizen', 'admin'), upload.single('image'), wrap(async (req, res) => {
  const { binId, category = 'other', description, lat, lon } = req.body || {};
  if (!description || description.trim().length < 5) {
    return res.status(400).json({ error: 'Please describe the problem (at least 5 characters)' });
  }
  if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'Invalid category' });
  if (binId && !(await store.get('bins', binId))) return res.status(400).json({ error: 'Unknown bin' });
  const doc = await store.insert('complaints', {
    userId: req.user.id, binId: binId || null, category, description: description.trim(),
    imageUrl: req.file ? `/uploads/${req.file.filename}` : null,
    lat: lat ? Number(lat) : null, lon: lon ? Number(lon) : null,
    status: 'open', adminNote: '', createdAt: new Date().toISOString(),
  });
  res.status(201).json(doc);
}));

router.get('/', requireAuth('citizen', 'admin'), wrap(async (req, res) => {
  let list = await store.all('complaints');
  if (req.user.role === 'citizen') list = list.filter((c) => c.userId === req.user.id);
  const [users, bins] = await Promise.all([store.all('users'), store.all('bins')]);
  const uName = new Map(users.map((u) => [u.id, u.name]));
  const bLabel = new Map(bins.map((b) => [b.id, b.label]));
  res.json(list
    .map((c) => ({ ...c, userName: uName.get(c.userId) || 'Unknown', binLabel: c.binId ? bLabel.get(c.binId) : null }))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));
}));

router.patch('/:id', requireAuth('admin'), wrap(async (req, res) => {
  const { status, adminNote } = req.body || {};
  const patch = {};
  if (status !== undefined) {
    if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
    patch.status = status;
  }
  if (adminNote !== undefined) patch.adminNote = String(adminNote);
  const doc = await store.update('complaints', req.params.id, patch);
  if (!doc) return res.status(404).json({ error: 'Complaint not found' });
  res.json(doc);
}));

export default router;
