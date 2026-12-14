import { config } from '../config.js';

const ROAD_FACTOR = 1.3; // road distance ~ 1.3 x straight line

export function haversineKm(a, b) {
  const R = 6371;
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h)) * ROAD_FACTOR;
}

// points[0] is the depot. Returns an n x n matrix of kilometres.
export async function distanceMatrix(points) {
  if (config.osrmUrl) {
    try {
      const coords = points.map((p) => `${p.lon},${p.lat}`).join(';');
      const res = await fetch(`${config.osrmUrl}/table/v1/driving/${coords}?annotations=distance`);
      const json = await res.json();
      if (json.code === 'Ok' && json.distances) {
        return json.distances.map((row) => row.map((m) => m / 1000));
      }
    } catch (e) {
      console.warn('OSRM unavailable, using straight-line estimate:', e.message);
    }
  }
  return points.map((a) => points.map((b) => haversineKm(a, b)));
}

export function routeLength(order, D) {
  const path = [0, ...order, 0];
  let km = 0;
  for (let i = 0; i < path.length - 1; i++) km += D[path[i]][path[i + 1]];
  return km;
}

export function nearestNeighbour(D) {
  const unvisited = new Set(Array.from({ length: D.length - 1 }, (_, i) => i + 1));
  const order = [];
  let cur = 0;
  while (unvisited.size) {
    let best = null;
    for (const j of unvisited) if (best === null || D[cur][j] < D[cur][best]) best = j;
    order.push(best);
    unvisited.delete(best);
    cur = best;
  }
  return order;
}

export function twoOpt(order, D) {
  let best = [...order];
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < best.length - 1; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const cand = [...best.slice(0, i), ...best.slice(i, j + 1).reverse(), ...best.slice(j + 1)];
        if (routeLength(cand, D) < routeLength(best, D) - 1e-9) {
          best = cand;
          improved = true;
        }
      }
    }
  }
  return best;
}

// depot: {lat, lon}; bins: [{id, lat, lon, ...}]
// Returns { ordered: bins in visiting order, km }
export async function planRoute(depot, bins) {
  if (!bins.length) return { ordered: [], km: 0 };
  const D = await distanceMatrix([depot, ...bins]);
  const order = twoOpt(nearestNeighbour(D), D);
  return { ordered: order.map((i) => bins[i - 1]), km: routeLength(order, D) };
}
