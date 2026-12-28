// Plays the beginning "From nothing" without a screen: every scene, every answer, every trip steered by a simple pilot, and a save at each step.
import { Sim } from '../js/sim.js';
import * as B from '../js/begin.js';
import { berthPose } from '../js/nav.js';
import { ISLANDS, BREAKWATER } from '../js/layout.js';
const seg = (x, z, a, b) => { const ex = b[0] - a[0], ez = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - a[0] - ex * k, z - a[1] - ez * k); };
export const ground = (x, z) => { if (z < 0) return 2; for (const I of ISLANDS) if (Math.hypot(x - I.x, z - I.z) < I.r) return 5; for (const w of BREAKWATER) for (let i = 1; i < w.length; i++) if (seg(x, z, w[i - 1], w[i]) < 7) return 3; return -12; };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function pilot(H) {                                       // keys for the next moment
  let T = H.target(); if (T.berth) { if (H.z > 175) T = { x: 40, z: 170 }; else if (H.z > 70) T = { x: H.alley * 0.8, z: 62 }; else if (H.z > 26 || Math.abs(H.x) < 13) T = { x: H.alley * 0.75, z: 18 }; }
  else if (H.z < 150) T = { x: 30, z: 160 };
  const d = Math.hypot(T.x - H.x, T.z - H.z), a = wrap(Math.atan2(T.x - H.x, T.z - H.z) - H.h);
  return { turn: Math.max(-1, Math.min(1, -a * 2.5)), go: T.hold && d < T.r * 0.7 ? 0 : Math.abs(a) > 1.2 ? 0.25 : H.homeward && H.z < 70 ? 0.55 : 1 };
}
export function drive(job, steer = pilot, limit = 400) {
  const H = new B.Helm(job, 's1.0', berthPose('s1.0', 'motorboat'), ground); let t = 0;
  for (; t < limit; t += 1 / 60) if (H.step(1 / 60, H.phase === 'sail' ? steer(H) : { go: 0, turn: 0 }) === 'done') break;
  return { secs: t, hearts: H.hearts, ok: H.phase === 'done', H };
}
if (process.argv[1]?.endsWith('begin.mjs')) {
  let bad = 0; const fail = t => { bad++; console.log('PROBLEM', t); };
  for (const j in B.JOBS) { const r = drive(j); console.log(j.padEnd(5), r.ok ? `${r.secs.toFixed(0)} s, hearts ${r.hearts}` : `STUCK at ${r.H.x.toFixed()},${r.H.z.toFixed()} point ${r.H.i} ${r.H.phase}`); if (!r.ok) fail(j); }
  // Docking: near the dock without touching it costs nothing, a gentle touch at your own berth neither, a hard hit does.
  const at = (x, z, h, v, finger = false, others = []) => { const H = new B.Helm('tour', 's1.0', berthPose('s1.0', 'motorboat'), ground, finger); H.phase = 'sail'; H.i = 9; H.x = x; H.z = z; H.h = h; H.v = v; for (let i = 0; i < 60; i++) if (H.step(1 / 60, { go: 0, turn: 0 }, others) === 'moored') break; return H.bumps; };
  const S1 = Math.PI, E1 = Math.PI / 2, sail = berthPose('s1.2', 'sailboat'), guest = { ...sail, len: 11, beam: 3.4 };
  if (at(-3.6, 45, S1, 5)) fail('a boat 15 cm beside the pier loses a heart'); if (at(-6.2, 31, S1, 4)) fail('a pier that is not there costs a heart'); if (at(-10, 27.5, E1, 3)) fail('a gentle touch at the own berth costs a heart');
  if (at(sail.x - 8, 41, S1, 5, false, [guest])) fail('a boat 1 m beside a guest loses a heart'); if (!at(-9, 45, E1, 5.5)) fail('a hard hit costs no heart'); if (!at(sail.x, 46, S1, 5.5, false, [guest])) fail('hitting a guest costs no heart');
  for (let seed = 1; seed <= 24; seed++) {
    const store = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; } }, sim = new Sim({ storage: store }), log = []; sim.newGame(['relaxed', 'standard'][seed % 2], seed, true); if (!sim.s.hands) { sim.newGame('standard', seed, true); }
    let guard = 0, lates = 0; const seen = []; sim.on('step', e => log.push(`${e.id}@${sim.day()}`)); sim.on('scene', e => { if (e.id === 'late') lates++; });
    const talk = () => { while (sim.sceneLine()) { const L = sim.sceneLine(), o = L.options ? Math.floor(seed / 2) % L.options.length : 0; if (sim.next(o) === false) return fail('scene stuck'); check(); } };
    const check = () => { const t = sim.exportText(), o = new Sim({ storage: null }), why = o.importText(t); if (why) fail(`seed ${seed} step ${sim.s.hands?.step}: save refused`); };
    talk();
    while (sim.s.hands && guard++ < 400) {
      const H = sim.s.hands, st = B.STEPS[H.step]; if (H.scene) { talk(); continue; } check();
      if (sim.sail('nothing') || sim.whyNotBuyBoat('motorboat') === '' ) fail('something allowed too early');
      if (st.do && !sim.whyNotWork()) { sim.work(); continue; }
      if (B.night(sim)) { if (!sim.sleep()) fail('cannot sleep'); continue; }
      const care = sim.s.boats[0].id, L = B.lesson(sim); if (L && !seen.includes(L)) seen.push(L); if (H.step === 3 && !H.fueled && !sim.whyNotSail('tour')) fail('sails without the first fuel');
      if ((L === 'fuel' || sim.s.boats[0].fuel < 40) && !sim.whyNotRefuel(care)) { sim.refuel(care); continue; } if (L === 'repair' && !sim.whyNotRepair(care)) { sim.repair(care); continue; }
      const jobs = ['mia', 'isle', 'fish', 'tour'].filter(j => !sim.whyNotSail(j)); 
      if (jobs.length) { if (seed % 3 === 0 && guard % 2) { sim.advance(120); continue; } sim.sail(jobs[guard % jobs.length]); sim.advance(200); sim.land({ hearts: guard % 4, towed: seed % 5 === 0 && guard % 5 === 0 }); } else sim.advance(30);
      if (sim.s.money < 0) fail('no money left');
    }
    if (sim.s.hands) { fail(`seed ${seed} never finishes, step ${sim.s.hands.step}, money ${sim.s.money | 0}, wx ${sim.wx().state}`); continue; }
    if (seen.join() !== 'fuel,repair') fail(`seed ${seed}: lessons seen: ${seen}`); check(); sim.advance(5 * 1440); if (sim.sceneLine()) fail('scene after the end');
    if (seed < 7) console.log(seed, log.join(' '), `money ${sim.s.money | 0} loan ${sim.s.loan} late ${lates}`, 'five days later: cards', sim.s.cards.length, 'trips', sim.s.stats.trips);
  }
  console.log(bad ? `${bad} problems` : 'all fine');
}
