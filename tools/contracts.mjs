// Plays contracts like a beginner: a few boats, take a job, press its button, wait. Prints how many jobs succeed.
//   node tools/contracts.mjs [seeds=40]
import { Sim } from '../js/sim.js';
const T = {}, seeds = +(process.argv[2] || 40), problems = [], last = {};
for (let seed = 1; seed <= seeds; seed++) {
  const sim = new Sim({ seed }), s = sim.s; sim.skipGuide(); s.money = 60000; s.tier = seed % 2 ? 1 : 2; if (s.tier === 2) sim.buildDock('s2');
  sim.buyBoat('fishing'); if (seed % 3 === 0) sim.buyBoat('motorboat'); for (const b of sim.s.boats) if (b.mine) sim.hire(b.id, sim.s.crew[0].id); sim.advance(400);
  for (let k = 0; k < 8000 && sim.day() < 28; k++) {
    for (const c of [...s.cards]) sim.answer?.(c.id, 0);
    for (const b of s.boats) { if (!sim.whyNotRepair(b.id) && b.condition < 60) sim.repair(b.id); else if (b.fuel < 160 * 0.95 && !sim.whyNotRefuel(b.id)) sim.refuel(b.id); }       // without contracts the player looks after the boats
    for (const c of s.contracts.active) if (!sim.mayRepeat() && !sim.whyNotWorkContract(c.id)) sim.workContract(c.id);     // and presses the button again
    if (s.money < 5000) s.money = 20000;
    for (const c of [...s.contracts.offers]) if (!sim.whyNotAcceptContract(c.id)) { sim.acceptContract(c.id); break; }
    for (const c of [...s.contracts.active]) {
      const i = sim.contractInfo(c.id); if (!i.how || !i.now || /undefined|NaN|null/.test(i.how + i.now)) problems.push(JSON.stringify(i));
      T[c.kind] ||= { seen: new Set(), ok: 0, fail: 0 }; T[c.kind].seen.add(seed + c.id); c.kind && (last[c.id] = c.kind);
      if (!sim.whyNotWorkContract(c.id) && !sim.workContract(c.id)) problems.push('button refused ' + c.title);
    }
    const before = new Map(s.contracts.active.map(c => [c.id, c.kind])), done = s.contracts.done, failed = s.contracts.failed; sim.advance(30);
    for (const [id, kind] of before) if (!s.contracts.active.some(c => c.id === id)) { if (s.contracts.failed > failed) T[kind].fail++; else if (s.contracts.done > done) T[kind].ok++; else T[kind].off = (T[kind].off || 0) + 1; }
  }
}
for (const k in T) console.log(k.padEnd(7), 'taken', T[k].seen.size, 'finished', T[k].ok, 'failed', T[k].fail, 'called off', T[k].off || 0);
console.log(problems.length ? 'PROBLEMS ' + problems.slice(0, 5).join('\n') : 'no problems in the texts or the button');
if (problems.length) process.exitCode = 1;
