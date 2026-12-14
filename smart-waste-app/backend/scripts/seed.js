// Creates demo data: 2 zones, 30 bins, 3 demo users and 3 days of simulated sensor history.
// Usage: npm run seed
// WARNING: this wipes existing data in the configured database.
import bcrypt from 'bcryptjs';
import { store } from '../src/db/index.js';
import { stepSimulation, collectBin } from '../src/services/simulation.js';

// Small seeded random generator so the demo layout is repeatable
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);
const between = (a, b) => a + (b - a) * rand();

// ILLUSTRATIVE coordinates around Kano. Replace with surveyed bin locations for your pilot zone.
const ZONES = [
  { name: 'Zone A - Campus area', zoneCode: 0, center: { lat: 11.978, lon: 8.47 }, depot: { lat: 11.97, lon: 8.485 }, rate: 0.6, bins: 15, prefix: 'A' },
  { name: 'Zone B - Dense residential', zoneCode: 1, center: { lat: 11.96, lon: 8.5 }, depot: { lat: 11.97, lon: 8.485 }, rate: 1.5, bins: 15, prefix: 'B' },
];

console.log('Clearing old data...');
await store.clearAll();

const start = new Date();
start.setUTCMinutes(0, 0, 0);
const simStart = new Date(start.getTime() - 72 * 3600e3);
await store.setMeta('simTime', simStart.toISOString());

for (const z of ZONES) {
  const zone = await store.insert('zones', { name: z.name, zoneCode: z.zoneCode, center: z.center, depot: z.depot });
  const bins = [];
  for (let i = 1; i <= z.bins; i++) {
    bins.push({
      label: `${z.prefix}-${String(i).padStart(2, '0')}`, zoneId: zone.id,
      lat: z.center.lat + between(-0.012, 0.012), lon: z.center.lon + between(-0.012, 0.012),
      capacityLitres: 240, fillRate: z.rate * Math.exp(0.35 * (rand() + rand() + rand() - 1.5) * 1.6),
      lastCollectedAt: simStart.toISOString(), createdAt: new Date().toISOString(),
    });
  }
  const saved = await store.insertMany('bins', bins);
  // starting level for each bin, one hour before the simulation begins
  await store.insertMany('readings', saved.map((b) => ({
    binId: b.id, fill: Math.round(between(10, 40) * 100) / 100, ts: simStart.toISOString(),
  })));
}

const hash = (p) => bcrypt.hashSync(p, 10);
const zones = await store.all('zones');
await store.insertMany('users', [
  { name: 'REMASAB Admin', email: 'admin@remasab.test', role: 'admin', phone: '', passwordHash: hash('admin123'), createdAt: new Date().toISOString() },
  { name: 'Musa Driver', email: 'driver@remasab.test', role: 'driver', phone: '', passwordHash: hash('driver123'), createdAt: new Date().toISOString() },
  { name: 'Aisha Citizen', email: 'citizen@remasab.test', role: 'citizen', phone: '', zoneId: zones[0].id, passwordHash: hash('citizen123'), createdAt: new Date().toISOString() },
]);

// Three days of history. Trucks empty roughly half of the bins at the end of each of the first two
// days, so the demo starts with bins at a realistic mix of levels (not all full).
console.log('Generating 72 hours of simulated sensor history...');
for (let day = 0; day < 3; day++) {
  await stepSimulation(24);
  if (day < 2) {
    for (const b of await store.all('bins')) if (rand() < 0.55) await collectBin(b.id);
  }
}
await store.flush();

console.log('\nDone. Demo accounts (change these before any real use):');
console.log('  admin@remasab.test    / admin123');
console.log('  driver@remasab.test   / driver123');
console.log('  citizen@remasab.test  / citizen123');
process.exit(0);
