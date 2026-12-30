// Traffic check: node tools/traffic.mjs [seed] [days]. All 26 berths busy; prints hull overlaps (must be 0) and waiting times.
import { BERTHS, HULLS } from '../js/layout.js';
import * as N from '../js/nav.js';
let seed = +process.argv[2] || 1; const DAYS = +process.argv[3] || 30;
const R = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const kinds = { S: ['motorboat', 'fishing', 'sailboat'], M: ['yacht', 'tug', 'sailboat'], L: ['ferry', 'cargo', 'liner'] };
const routes = { motorboat: ['bay', 'isle'], fishing: ['shoal', 'deep'], sailboat: ['edge'], yacht: ['cove'], tug: ['deep'], ferry: ['gull'], cargo: ['coast', 'ocean'], liner: ['edge'] };
const work = { bay: 30, isle: 40, shoal: 90, deep: 240, cove: 180, gull: 70, coast: 480, ocean: 1560, edge: 900 }, turn = { S: 30, M: 60, L: 90 };
const V = BERTHS.map((b, i) => ({ id: b.id, berth: b.id, type: kinds[b.size][i % 3], nav: { st: 'berth' }, ready: R() * 300 }));
const waits = {}, trips = {}; let overlaps = 0; const first = [];
for (let now = 0; now < DAYS * 1440; now++) {
  for (const v of V) if (v.nav.st === 'out' || v.nav.st === 'back') {
    const end = N.legEnd(v); if (now < end) continue;
    if (v.nav.st === 'out') { v.nav = { ...v.nav, st: 'work', t0: end }; v.ready = now + work[v.nav.dest] / (HULLS[v.type].quick || 1) * (0.8 + R() * 0.4); }
    else { v.nav = { st: 'berth' }; v.ready = now + turn[HULLS[v.type].size]; trips[v.type] = (trips[v.type] || 0) + 1; }
  }
  if (now % 3 === 0) N.dispatch(V.filter(v => (v.nav.st === 'berth' || v.nav.st === 'work') && v.ready <= now).map(m => ({ m, since: m.ready, plan: () => {
    if (m.nav.st === 'work') return N.backNav(m, now);
    const h = now / 60 % 24; if (['motorboat', 'yacht', 'ferry'].includes(m.type) && (h < 6 || h >= 20)) { m.ready = now; return null; }   // waiting starts when it is allowed to go
    const dest = routes[m.type][R() * routes[m.type].length | 0], slot = N.freeSlot(dest, V);
    return slot < 0 ? null : { st: 'out', dest, slot, t0: now, pace: (0.9 + R() * 0.35) * (HULLS[m.type].quick || 1) };
  } })), now, V, (m, nav) => { (waits[`${m.type} ${nav.st}`] ??= []).push(now - m.ready); m.nav = nav; });
  const P = V.map(v => N.poseAt(v, now, {}));
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) {
    if (!P[i].vis || !P[j].vis || (P[i].st === 'berth' && P[j].st === 'berth') || Math.hypot(P[i].x - P[j].x, P[i].z - P[j].z) > 70) continue;
    if (N.hullGap(P[i], V[i].type, P[j], V[j].type) < 1) { overlaps++; if (first.length < 9) first.push(`${V[i].id} ${V[i].type} ${P[i].st} / ${V[j].id} ${V[j].type} ${P[j].st} at ${P[i].x | 0},${P[i].z | 0}`); }
  }
}
console.log('overlaps', overlaps, first);
for (const k in waits) { const a = waits[k].sort((x, y) => x - y); console.log(k.padEnd(16), String(a.length).padStart(4), 'avg wait', Math.round(a.reduce((x, y) => x + y) / a.length), 'min, worst', Math.round(a.at(-1))); }
console.log('trips per day', Object.fromEntries(Object.entries(trips).map(([k, v]) => [k, +(v / DAYS).toFixed(1)])));
process.exitCode = overlaps ? 1 : 0;
