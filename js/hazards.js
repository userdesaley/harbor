// Things in the water that a boat can hit: rocks that never move, and logs and lost crates that drift in anew every day.
// Pure functions of the seed and the day, so a save needs nothing. They lie beside the way you steer, never on the lanes the skippers use.
import { DESTS, HULLS, ISLANDS } from './layout.js';
import { legPath } from './nav.js';
import { JOBS } from './begin.js';

export const HAZARDS = { rock: { len: 6, beam: 5 }, log: { len: 6.5, beam: 1.1 }, crate: { len: 3.2, beam: 2.4 } };
const CELL = 12, MARGIN = 7, FROM = 222;
let lanes = null;
function lay() {
  lanes = new Map(); const use = [['motorboat', 's1.0', ['bay', 'isle']], ['fishing', 's1.0', ['shoal', 'deep']], ['sailboat', 's1.0', ['edge']], ['yacht', 'm1.0', ['cove', 'edge']], ['tug', 'm1.0', ['deep']], ['ferry', 'q1.0', ['gull']], ['cargo', 'q1.0', ['coast', 'ocean']], ['liner', 'q1.0', ['edge']]];
  for (const [type, berth, list] of use) for (const dest of list) for (let i = 0; i < DESTS[dest].slots.length; i++) for (const dir of ['out', 'back']) {
    const P = legPath(type, berth, dest, i, dir), w = HULLS[type].beam / 2; for (let j = 0; j < P.x.length; j++) if (P.z[j] > FROM - 30) { const k = `${Math.floor(P.x[j] / CELL)},${Math.floor(P.z[j] / CELL)}`; let L = lanes.get(k); if (!L) lanes.set(k, L = []); L.push(P.x[j], P.z[j], w); }
  }
}
// Distance to the side of the nearest hull that ever passes here, up to about two cells.
export function room(x, z) {
  if (!lanes) lay(); let best = CELL; const a = Math.floor(x / CELL), b = Math.floor(z / CELL);
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const L = lanes.get(`${a + i},${b + j}`); if (L) for (let k = 0; k < L.length; k += 3) best = Math.min(best, Math.hypot(L[k] - x, L[k + 1] - z) - L[k + 2]); }
  for (const D of Object.values(DESTS)) if (!D.off) for (const s of D.slots) best = Math.min(best, Math.hypot(s[0] - x, s[1] - z) - D.r - 7);
  return best;
}
const WAYS = Object.values(JOBS).flatMap(J => J.pts.slice(1).map((p, i) => [J.pts[i], p])), RINGS = Object.values(JOBS).flatMap(J => J.pts);
function scatter(seed, n, kinds, out) {
  let r = seed | 0; const R = () => { r = (r + 0x6D2B79F5) | 0; let t = Math.imul(r ^ r >>> 15, 1 | r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  for (let tries = 0; n > 0 && tries < 400; tries++) {
    const [a, b] = WAYS[Math.floor(R() * WAYS.length)], k = 0.12 + R() * 0.8, side = (R() - 0.5) * 60, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = a[0] + (b[0] - a[0]) * k + (b[1] - a[1]) / L * side, z = a[1] + (b[1] - a[1]) * k - (b[0] - a[0]) / L * side, kind = kinds[Math.floor(R() * kinds.length)], K = HAZARDS[kind];
    if (z < FROM + 8 || RINGS.some(p => Math.hypot(p[0] - x, p[1] - z) < 30) || ISLANDS.some(I => Math.hypot(I.x - x, I.z - z) < I.r + 14) || out.some(o => Math.hypot(o.x - x, o.z - z) < 24) || room(x, z) < K.len / 2 + (kind === 'rock' ? MARGIN - 1 : 3)) continue;
    out.push({ kind, x, z, h: R() * Math.PI * 2, ...K }); n--;
  }
}
export function hazards(seed, day, drifting = 8, rocks = 3) { const out = []; scatter(seed ^ 0x51ed27, rocks, ['rock'], out); scatter(Math.imul(seed ^ day * 7919, 2654435761), drifting, ['log', 'crate', 'log'], out); return out; }
