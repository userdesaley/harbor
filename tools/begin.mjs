// Plays the beginning "From nothing" without a screen: every scene, every answer, every trip steered by a simple pilot, and a save at each step.
import { Sim } from '../js/sim.js';
import * as B from '../js/begin.js';
import { berthPose } from '../js/nav.js';
import { BERTHS, DOCKS, ISLANDS, BREAKWATER } from '../js/layout.js';
import { hazards } from '../js/hazards.js';
const seg = (x, z, a, b) => { const ex = b[0] - a[0], ez = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - a[0] - ex * k, z - a[1] - ez * k); };
export const ground = (x, z) => { if (z < 0) return 2; for (const I of ISLANDS) if (Math.hypot(x - I.x, z - I.z) < I.r) return 5; for (const w of BREAKWATER) for (let i = 1; i < w.length; i++) if (seg(x, z, w[i - 1], w[i]) < 7) return 3; return -12; };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function pilot(H) {                                       // keys for the next moment
  let T = H.target(); if (T.berth) { const A = H.alley - H.dx; if (H.z > 175) T = { x: 40, z: 170 }; else if (H.z > 70) T = { x: H.dx + A * 0.8, z: 62 }; else if (Math.abs(H.z - H.home.z) > 8) T = { x: H.dx + A * 0.75, z: H.home.z }; }
  else if (H.z < 150) T = { x: 30, z: 160 };
  const d = Math.hypot(T.x - H.x, T.z - H.z), a = wrap(Math.atan2(T.x - H.x, T.z - H.z) - H.h);
  const home = Math.hypot(H.home.x - H.x, H.home.z - H.z), v = home < 18 ? 2.6 : home < 45 ? 4 : Math.abs(a) > 1.2 ? 4 : H.z < 150 ? 10 : 16;      // as fast as a careful captain goes here: nothing in the boat holds her back
  return { turn: Math.max(-1, Math.min(1, -a * 2.5)), go: T.hold && d < T.r * 0.7 ? 0 : H.v > v + 1.2 ? -1 : v / H.top };
}
// The same, but looking ahead: turns away from what lies in front.
export const careful = list => H => {
  const k = pilot(H), s = Math.sin(H.h), c = Math.cos(H.h); let near = 42, turn = 0;
  for (const o of list) { const dx = o.x - H.x, dz = o.z - H.z, ahead = dx * s + dz * c, side = dx * c - dz * s; if (ahead > -2 && ahead < near && Math.abs(side) < 9) { near = ahead; turn = side > 0 ? 1 : -1; } }
  return turn ? { turn, go: k.go < 0 ? k.go : k.go * (near < 15 ? 0.4 : 0.8) } : k;
};
export function drive(job, steer = pilot, limit = 400, berth = 's1.0', o = {}, others = []) {
  const H = new B.Helm(job, berth, berthPose(berth, o.type || 'motorboat'), ground, true, o); let t = 0;
  for (; t < limit; t += 1 / 60) if (H.step(1 / 60, H.phase === 'sail' ? steer(H) : { go: 0, turn: 0 }, others) === 'done') break;
  return { secs: t, hearts: H.hearts, ok: H.phase === 'done', H };
}
if (process.argv[1]?.endsWith('begin.mjs')) {
  let bad = 0; const fail = t => { bad++; console.log('PROBLEM', t); };
  for (const j in B.JOBS) { const r = drive(j); console.log(j.padEnd(5), r.ok ? `${r.secs.toFixed(0)} s, hearts ${r.hearts}` : `STUCK at ${r.H.x.toFixed()},${r.H.z.toFixed()} point ${r.H.i} ${r.H.phase}`); if (!r.ok) fail(j); }
  // Later: every small berth, both small boats, all docks built, with the fuel the trip takes.
  const piers = DOCKS.map(d => ({ x: d.x, hw: d.w / 2, len: d.len, finger: d.size === 'L' ? null : { half: d.w / 2 + (d.size === 'M' ? 8 : 5.5), z: (d.slots[0] + d.slots[1]) / 2 } })), ways = { motorboat: ['tour', 'isle'], fishing: ['fish', 'deep'] }; let most = 0, n = 0;
  for (const b of BERTHS.filter(b => b.size === 'S')) for (const type in ways) for (const j of ways[type]) { const r = drive(j, pilot, 400, b.id, { type, piers, fuel: 100, use: 100 }); n++; most = Math.max(most, r.H.used); if (!r.ok || !r.H.reached || r.hearts < 2) fail(`${type} from ${b.id}, ${j}: ${r.H.phase} at ${r.H.x.toFixed()},${r.H.z.toFixed()}, hearts ${r.hearts}, fuel ${r.H.used.toFixed()}`); }
  { const r = drive('tour', pilot, 400, 's1.0', { piers, fuel: 40, use: 100 }); if (r.H.phase !== 'dry' || r.H.left !== 0) fail('a tank for half the way is enough'); }
  // No limit in the harbor: full speed is reached inside the breakwater, and half the lever gives half of it. The brake stops her much sooner than the water does, and a fast boat turns wider.
  { const run = (z, v, go, secs, turn = 0) => { const H = new B.Helm('tour', 's1.0', berthPose('s1.0', 'motorboat'), () => -12, false); H.phase = 'sail'; H.x = 40; H.z = z; H.h = Math.PI / 2; H.v = v; for (let i = 0; i < secs * 60; i++) H.step(1 / 60, { go, turn }); return H; }, W = [run(80, 0, 1, 7), run(80, 0, .5, 7), run(80, 20, 0, 3), run(80, 20, -1, 2), run(300, 8, 8 / 24, 2, 1), run(300, 24, 1, 2, 1)];
    if (W[0].v < 23) fail(`a limit in the harbor: ${W[0].v.toFixed(1)}`); if (Math.abs(W[1].v - W[0].top / 2) > .5) fail('half the lever is not half the speed'); if (W[2].v < 6 || W[3].v > 3) fail(`braking: coasts at ${W[2].v.toFixed(1)}, brakes to ${W[3].v.toFixed(1)}`); if (W[5].v / Math.abs(W[5].w) < 2 * W[4].v / Math.abs(W[4].w)) fail('a fast boat turns as tight as a slow one'); }
  let struck = 0, few = 99, dodged = 0; for (let d = 1; d <= 60; d++) { const L = hazards(d, d); few = Math.min(few, L.length); for (const j of ['tour', 'fish', 'isle', 'deep']) { const r = drive(j, pilot, 400, 's1.0', {}, L); if (3 - r.hearts > 0) struck++; const q = drive(j, careful(L), 400, 's1.0', {}, L); if (q.hearts === 3) dodged++; if (q.H.phase !== 'done') fail(`day ${d}: ${j} is blocked at ${q.H.x.toFixed()},${q.H.z.toFixed()}`); } }
  console.log(`${n} trips from all berths, at most ${most.toFixed()}% of the fuel; ${few} hazards or more a day, somebody who never looks hits one on ${Math.round(struck / 2.4)}% of the trips, somebody who does on ${Math.round(100 - dodged / 2.4)}%`); if (few < 9) fail('too few hazards');
  // Docking: near the dock without touching it costs nothing, a gentle touch at your own berth neither, a hard hit does.
  const at = (x, z, h, v, finger = false, others = []) => { const H = new B.Helm('tour', 's1.0', berthPose('s1.0', 'motorboat'), ground, finger); H.phase = 'sail'; H.i = 9; H.x = x; H.z = z; H.h = h; H.v = v; for (let i = 0; i < 60; i++) if (H.step(1 / 60, { go: 0, turn: 0 }, others) === 'moored') break; return H.bumps; };
  const S1 = Math.PI, E1 = Math.PI / 2, sail = berthPose('s1.2', 'sailboat'), guest = { ...sail, len: 11, beam: 3.4 };
  if (at(-3.6, 45, S1, 5)) fail('a boat 15 cm beside the pier loses a heart'); if (at(-6.2, 31, S1, 4)) fail('a pier that is not there costs a heart'); if (at(-10, 27.5, E1, 3)) fail('a gentle touch at the own berth costs a heart');
  if (at(sail.x - 8, 41, S1, 5, false, [guest])) fail('a boat 1 m beside a guest loses a heart'); if (!at(-9, 45, E1, 5.5)) fail('a hard hit costs no heart'); if (!at(sail.x, 46, S1, 5.5, false, [guest])) fail('hitting a guest costs no heart');
  for (let seed = 1; seed <= 30; seed++) {
    const store = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; } }, sim = new Sim({ storage: store }), log = []; sim.newGame(['relaxed', 'standard'][seed % 2], seed, true); if (!sim.s.hands) { sim.newGame('standard', seed, true); }
    let guard = 0, lates = 0; const seen = []; sim.on('step', e => log.push(`${e.id}@${sim.day()}`)); sim.on('scene', e => { if (e.id === 'late') lates++; });
    const talk = () => { while (sim.sceneLine()) { const L = sim.sceneLine(), o = L.options ? Math.floor(seed / 2) % L.options.length : 0; if (sim.next(o) === false) return fail('scene stuck'); check(); } };
    const check = () => { const t = sim.exportText(), o = new Sim({ storage: null }), why = o.importText(t); if (why) fail(`seed ${seed} step ${sim.s.hands?.step}: save refused`); };
    talk();
    while (sim.s.hands && guard++ < 900) {
      const H = sim.s.hands, st = B.STEPS[H.step]; if (H.scene) { talk(); continue; } check();
      if (sim.sail('nothing') || sim.whyNotBuyBoat('motorboat') === '' ) fail('something allowed too early');
      // One kind of thing at a time: what open() names works, and everything else is refused.
      const id = sim.s.boats[0].id, now = B.open(sim), L = B.lesson(sim), can = { fuel: !sim.whyNotRefuel(id), repair: !sim.whyNotRepair(id), do: !sim.whyNotWork(), sleep: !sim.whyNotSleep(), trip: Object.keys(B.JOBS).some(j => !sim.whyNotSail(j)) };
      for (const k in can) if (can[k] !== (k === now)) fail(`seed ${seed} step ${H.step}: ${k} is ${can[k] ? 'open' : 'closed'} while the story asks for ${now || 'patience'}`); if (L && !seen.includes(L)) seen.push(L);
      if (H.step === 4 && (now === 'sleep' || now === 'trip' || sim.s.money < 150)) fail(`seed ${seed}: the lamp has to wait, ${sim.s.money}`);
      if (now === 'do') sim.work(); else if (now === 'fuel') sim.refuel(id); else if (now === 'repair') sim.repair(id); else if (now === 'sleep') sim.sleep();
      else if (now === 'trip') { const jobs = ['mia', 'isle', 'fish', 'tour'].filter(j => !sim.whyNotSail(j)); if (seed % 3 === 0 && guard % 2) { sim.advance(120); continue; } sim.sail(jobs[guard % jobs.length]); sim.advance(200); sim.land({ hearts: guard % 4, towed: seed % 5 === 0 && guard % 5 === 0 || seed > 24 }); } else sim.advance(15);
      if (sim.s.money < 0) fail('no money left');
    }
    if (sim.s.hands) { fail(`seed ${seed} never finishes, step ${sim.s.hands.step}, money ${sim.s.money | 0}, wx ${sim.wx().state}`); continue; }
    if (seen.join() !== 'fuel,repair') fail(`seed ${seed}: lessons seen: ${seen}`); check(); sim.advance(5 * 1440); if (sim.sceneLine()) fail('scene after the end');
    if (seed < 7) console.log(seed, log.join(' '), `money ${sim.s.money | 0} loan ${sim.s.loan} late ${lates}`, 'five days later: cards', sim.s.cards.length, 'trips', sim.s.stats.trips);
  }
  console.log(bad ? `${bad} problems` : 'all fine');
}
