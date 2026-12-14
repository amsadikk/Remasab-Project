import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { config } from './config.js';
import { startAutoSimulation } from './services/simulation.js';
import authRoutes from './routes/auth.js';
import zoneRoutes from './routes/zones.js';
import binRoutes from './routes/bins.js';
import predictionRoutes from './routes/predictions.js';
import complaintRoutes from './routes/complaints.js';
import pickupRoutes from './routes/pickups.js';
import routeRoutes from './routes/routes.js';
import reportRoutes from './routes/reports.js';
import userRoutes from './routes/users.js';
import simulatorRoutes from './routes/simulator.js';

const app = express();
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json());
app.use('/uploads', express.static(path.resolve('uploads')));

app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
app.use('/api/auth', authRoutes);
app.use('/api/zones', zoneRoutes);
app.use('/api/bins', binRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/pickups', pickupRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/users', userRoutes);
app.use('/api/simulator', simulatorRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.name === 'MulterError') return res.status(400).json({ error: err.message });
  res.status(500).json({ error: 'Something went wrong on the server' });
});

app.listen(config.port, () => {
  console.log(`API running on http://localhost:${config.port}  (storage: ${config.dbDriver})`);
  if (config.simAuto) startAutoSimulation(config.simIntervalMs);
});
