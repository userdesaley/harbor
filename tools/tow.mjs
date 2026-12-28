// The tug that brings a boat home: from every place to every berth she comes, never touches the boat or an island, never jumps, and is gone at the end.
import { Tow, tugAt } from '../js/tow.js';
import { berthPose, hullGap, legPath, MIN_PER_SEC, poseAt } from '../js/nav.js';
import { BERTHS, DESTS, HULLS, ISLANDS } from '../js/layout.js';
import { BOATS, ROUTES } from '../js/data.js';
import { CLEANERS, cleanerAt } from '../js/cleaners.js';
import { room } from '../js/hazards.js';
let bad = 0, n = 0, near = 99, jump = 0, isle = 99; const fail = t => { if (bad++ < 12) console.log('BAD ', t); };
for (const type of Object.keys(BOATS)) for (const B of BERTHS.filter(b => b.size === HULLS[type].size)) for (const d of new Set(BOATS[type].routes.map(r => ROUTES[r].dest))) for (let slot = 0; slot < DESTS[d].slots.length; slot++) {
  const b = { type, berth: B.id, nav: { st: 'work', dest: d, slot, t0: 0, pace: 1, still: true }, trip: { trouble: { state: 'hired', until: 60, tug: null } } }, end = 60 + legPath(type, B.id, d, slot, 'back').dur * MIN_PER_SEC / 0.65; let was = null, seen = 0, rope = 0; n++;
  for (let t = 0; t <= end; t += 0.6) {
    if (t >= 60 && b.nav.st === 'work') { b.trip = { trouble: null, tow: 'hired' }; Object.assign(b.nav, { st: 'back', t0: 60, w0: 0, pace: 0.65 }); }
    const o = tugAt(b, t, {}); if (!o?.vis) { was = null; continue; } seen++; if (o.rope) rope++;
    const p = poseAt(b, t, {}); if (p.vis) near = Math.min(near, hullGap(o, 'tug', p, type)); for (const I of ISLANDS) isle = Math.min(isle, Math.hypot(o.x - I.x, o.z - I.z) - I.r); if (was) jump = Math.max(jump, Math.hypot(o.x - was.x, o.z - was.z)); was = o;
  }
  if (!seen || !rope) fail(`${type} from ${d} to ${B.id}: no tug to be seen`); if (tugAt(b, end, {})?.vis) fail(`${type} at ${B.id}: the tug is still there`);
}
// Your own tug goes from beside the boat to her bow.
for (const type of Object.keys(BOATS)) for (const B of BERTHS.filter(b => b.size === HULLS[type].size)) for (const d of new Set(BOATS[type].routes.map(r => ROUTES[r].dest))) if (!DESTS[d].off) for (let slot = 0; slot < DESTS[d].slots.length; slot++) for (let t = 30; t <= 60; t += 0.3) {
  const b = { type, berth: B.id, nav: { st: 'work', dest: d, slot, t0: 0, pace: 1, still: true }, trip: { trouble: { state: 'tug', until: 60, tug: 'x' } } }; near = Math.min(near, hullGap(tugAt(b, t, {}), 'tug', poseAt(b, t, {}), type));
}
let steered = 0; for (const type of ['motorboat', 'fishing']) for (const B of BERTHS.filter(b => b.size === 'S')) for (let x = -300; x <= 330; x += 45) for (let z = 215; z <= 520; z += 45) {
  if (ISLANDS.some(I => Math.hypot(x - I.x, z - I.z) < I.r + 14)) continue; const W = new Tow(type, B.id, x, z, x), home = berthPose(B.id, type); let i = 0; steered++;
  while (!W.done && i++ < 6000) { W.step(0.05); for (const I of ISLANDS) if (Math.hypot(W.x - I.x, W.z - I.z) < I.r) { fail(`steered ${x},${z}: towed over ${I.name ?? 'an island'}`); i = 9999; } if (W.tug.vis) near = Math.min(near, hullGap(W.tug, 'tug', W, type)); }
  if (i < 9000 && (!W.done || Math.hypot(W.x - home.x, W.z - home.z) > 0.1)) fail(`steered ${x},${z}: not at ${B.id}`);
}
for (const C of CLEANERS) for (let t = 0; t < 200; t++) { const o = cleanerAt(C.clean, t, {}), q = cleanerAt(C.clean, t + 0.1, {}), h = Math.atan2(q.x - o.x, q.z - o.z); if (room(o.x, o.z) < 6) fail(`${C.id} is in the way of a boat`); if (Math.cos(h - o.h) < 0.95) fail(`${C.id} sails sideways`); }
if (near < 2) fail(`the tug comes within ${near.toFixed(1)} m of the boat`); if (isle < 3) fail(`the tug comes within ${isle.toFixed(1)} m of an island`); if (jump > 8) fail(`the tug jumps ${jump.toFixed(1)} m in a fifth of a second`);
console.log(`${n} ways home, ${steered} for a boat you steer; nearest to the boat ${near.toFixed(1)} m, to an island ${isle.toFixed(1)} m`); console.log(bad ? `${bad} problems` : 'all fine'); process.exitCode = bad ? 1 : 0;
