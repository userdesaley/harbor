// What lies outside the harbor: guests lie apart from each other and clear of the lanes, Vivian passes no island, and nothing of the trails is in anybody's way. node tools/offshore.mjs
import { Offshore, rivalAt, spotOf } from '../js/offshore.js';
import { BERTHS, DESTS, HULLS, ISLANDS } from '../js/layout.js';
import { legPath } from '../js/nav.js';
import { BOATS, ROUTES } from '../js/data.js';
import { PLACES, TRAILS } from '../js/trails.js';
const bad = [], types = ['motorboat', 'sailboat', 'yacht', 'liner'], size = { motorboat: 'S', sailboat: 'S', yacht: 'M', liner: 'L' }; let rnd = 7; const r = n => (rnd = rnd * 16807 % 2147483647) % n;
const lanes = []; for (const [t, B] of Object.entries(BOATS)) for (const k of B.routes) for (const dir of ['out', 'back']) for (const b of BERTHS.filter(b => b.size === B.size)) { const P = legPath(t, b.id, ROUTES[k].dest, 0, dir); for (let i = 0; i < P.x.length; i++) if (P.z[i] > 196) lanes.push([P.x[i], P.z[i], HULLS[t].beam]); }
let near = 1e9, most = 0;
for (let n = 0; n < 300; n++) {
  const O = new Offshore(), asks = Array.from({ length: 1 + r(8) }, (_, i) => { const type = types[r(4)]; return { id: `a${n}${i}`, name: `x${n}${i}`, type, size: size[type], door: false, livery: 0 }; }), s = { asks, picks: 3, tomas: false, visitors: [], black: {}, flag: null }, L = [...O.update(s, 0, true)];
  most = Math.max(most, L.length); if (L.length < asks.length) bad.push('no room for a guest');
  for (const a of L) { const H = HULLS[a.type], e = a.off, x0 = e.x - H.len / 2, x1 = e.x + H.len / 2; for (const b of L) if (a !== b && Math.abs(a.off.x - b.off.x) < (H.len + HULLS[b.type].len) / 2 + 6) bad.push('guests touch');
    for (const [x, z, beam] of lanes) { const d = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, Math.abs(z - e.z) - H.beam / 2)) - beam / 2; if (d < near) near = d; if (d < 5) { bad.push(`${a.type} at ${e.x} is in a lane`); break; } } }
}
let isle = 1e9; for (const route of ['bay', 'isle', 'shoal', 'deep', 'cove', 'gull']) { let last = null; for (let t = 0; t <= 1800; t += 1) { const p = rivalAt({ flag: { route, at: 1800 }, black: {} }, t, {}); for (const I of ISLANDS) isle = Math.min(isle, Math.hypot(p.x - I.x, p.z - I.z) - I.r); if (last && Math.hypot(p.x - last.x, p.z - last.z) > 14) bad.push(`Vivian jumps on the way to ${route}`); last = { ...p }; } const q = spotOf(route); if (Math.hypot(last.x - q[0], last.z - q[1]) > 2) bad.push(`Vivian does not get to ${route}`); for (const [x, z] of DESTS[ROUTES[route].dest].slots) if (Math.hypot(x - q[0], z - q[1]) < 26) bad.push(`Vivian lies in a slot of ${route}`); }
// The things of the trails: from every lane, from the circles that boats sail while they work, and from where Vivian and the guests lie.
let thing = 1e9; for (const [id, p] of Object.entries(PLACES)) {
  if (!TRAILS[id]) bad.push(`${id} is no trail`); if (p.to) continue; let d = 1e9; for (const [t, B] of Object.entries(BOATS)) for (const k of B.routes) { const to = ROUTES[k].dest; DESTS[to].slots.forEach((_, slot) => { for (const dir of ['out', 'back']) for (const b of BERTHS.filter(b => b.size === B.size)) { const P = legPath(t, b.id, to, slot, dir); for (let i = 0; i < P.x.length; i++) d = Math.min(d, Math.hypot(P.x[i] - p.x, P.z[i] - p.z) - HULLS[t].beam / 2); } }); }
  for (const Q of Object.values(DESTS)) if (!Q.off) for (const [x, z] of Q.slots) d = Math.min(d, Math.hypot(x - p.x, z - p.z) - Q.r - 8); for (const k of ['bay', 'isle', 'shoal', 'deep', 'cove', 'gull']) d = Math.min(d, Math.hypot(spotOf(k)[0] - p.x, spotOf(k)[1] - p.z) - 20);
  if (d < 12) bad.push(`${id} is in the way, ${d.toFixed(1)} m`); thing = Math.min(thing, d);
}
if (isle < 0) bad.push('Vivian runs aground'); console.log(`${most} guests at once; nearest to a lane ${near.toFixed(1)} m, to an island ${isle.toFixed(0)} m; things of the trails keep ${thing.toFixed(1)} m`); console.log(bad.length ? 'PROBLEMS\n' + [...new Set(bad)].join('\n') : 'all fine'); if (bad.length) process.exitCode = 1;
