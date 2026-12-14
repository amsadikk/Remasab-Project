import { store } from '../db/index.js';
import { readingsByBin } from './util.js';

// Simulated IoT sensors. Mirrors the model used in Chapter Four (Python version).
export const RESET_LEVEL = 3;

const PAT_RAW = Array.from({ length: 24 }, (_, h) =>
  0.7 + 0.6 * Math.exp(-(((h - 9) / 2.5) ** 2)) + 0.5 * Math.exp(-(((h - 19) / 2.5) ** 2)));
const PAT_MEAN = PAT_RAW.reduce((a, b) => a + b, 0) / 24;
const PAT = PAT_RAW.map((p) => p / PAT_MEAN);
const DOW = [1.1, 1.0, 1.0, 1.0, 1.0, 1.1, 1.2]; // Sun..Sat

function randn() {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

export async function getSimTime() {
  const start = new Date();
  start.setUTCMinutes(0, 0, 0);
  return new Date(await store.getMeta('simTime', start.toISOString()));
}

// Advance the simulated clock by `hours` and store one reading per bin per hour.
export async function stepSimulation(hours = 1) {
  const bins = await store.all('bins');
  let simTime = await getSimTime();
  const history = readingsByBin(await store.all('readings'));
  const level = new Map();
  for (const b of bins) {
    const list = history.get(b.id);
    level.set(b.id, list && list.length ? list[list.length - 1].fill : 20);
  }

  const fresh = [];
  for (let k = 0; k < hours; k++) {
    simTime = new Date(simTime.getTime() + 3600e3);
    const h = simTime.getUTCHours();
    const d = simTime.getUTCDay();
    for (const b of bins) {
      const base = b.fillRate * PAT[h] * DOW[d];
      const spike = Math.random() < 0.01 ? 5 + Math.random() * 5 : 0;
      const fill = Math.min(100, level.get(b.id) + base * Math.exp(0.25 * randn()) + spike);
      level.set(b.id, fill);
      fresh.push({ binId: b.id, fill: Math.round(fill * 100) / 100, ts: simTime.toISOString() });
    }
  }
  if (fresh.length) await store.insertMany('readings', fresh);
  await store.setMeta('simTime', simTime.toISOString());

  const cutoff = new Date(simTime.getTime() - 14 * 24 * 3600e3).toISOString();
  await store.prune('readings', (r) => r.ts < cutoff);
  return simTime.toISOString();
}

// Called when a truck empties a bin
export async function collectBin(binId) {
  const simTime = (await getSimTime()).toISOString();
  await store.insert('readings', { binId, fill: RESET_LEVEL, ts: simTime });
  await store.update('bins', binId, { lastCollectedAt: simTime });
}

let timer = null;
export function startAutoSimulation(intervalMs) {
  if (timer) return;
  timer = setInterval(() => {
    stepSimulation(1).catch((e) => console.error('Simulation step failed:', e.message));
  }, intervalMs);
  console.log(`Sensor simulation running: 1 simulated hour every ${intervalMs / 1000}s`);
}
