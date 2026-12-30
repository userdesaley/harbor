// Nothing disturbs somebody who learns the game: from the first morning to the end of the guide, however slowly it is played, only what belongs to the steps may come up.
// node tools/quiet.mjs [harbors]   Half of the players dawdle for days, and every sky is made as bad as it can be.
import { Sim } from '../js/sim.js';
import * as D from '../js/data.js';
import * as B from '../js/begin.js';
const n = +(process.argv[2] || 40), ok = [/wants to see a second boat/, /three more days/, /lends you/, /has broken down/, /tug/i], all = {}; let bad = 0, ended = 0, after = 0, storms = 0;
const fail = t => { bad++; if (bad < 15) console.log('BAD', t); };
for (let seed = 1; seed <= n; seed++) {
  const sim = new Sim({ seed }); sim.newGame('standard', seed, seed % 4 !== 0); const slow = seed % 2, s = () => sim.s;
  const storm = () => { for (const b of s().weather) { b.state = b.guess = 'storm'; b.look = 'storm'; } sim._fc = null; };
  let over = null; const came = (kind, text) => { if (over !== null) { after++; return; } all[`${kind}: ${text.replace(/[\d$,.]+/g, '#').slice(0, 70)}`] = (all[`${kind}: ${text.replace(/[\d$,.]+/g, '#').slice(0, 70)}`] || 0) + 1; if (!ok.some(r => r.test(text))) fail(`${seed} day ${sim.day()} step ${s().hands ? 'a' + s().hands.step : s().guide.step} ${kind}: ${text}`); };
  sim.on('notice', e => came('notice', e.text)); sim.on('tip', e => came('tip', e.text)); sim.on('word', e => came('word', e.text)); sim.on('found', e => came('found', e.label)); sim.on('sight', e => came('sight', e.kind)); sim.on('call', e => came('call', e.route));
  sim.on('card', e => { if (!['guest', 'breakdown'].includes(e.card.key)) came('card', e.card.key); }); sim.on('weather', e => { if (over === null && (e.soon || e.state !== 'calm')) came('weather', e.state); });
  sim.on('guide', e => { if (e.id === 'done') { over = sim.s.now; ended++; } }); storm();
  for (let i = 0; i < 6000 && over === null; i++) {
    const H = s().hands, b = s().boats[0]; if (i % 50 === 9) storm(); sim.advance(1);
    if (H) {
      if (H.scene) { sim.next(0); continue; } if (!sim.whyNotWork()) { sim.work(); continue; } if (B.night(sim)) { sim.sleep(); continue; }
      const L = B.lesson(sim); if ((L === 'fuel' || b.fuel < 45) && !sim.whyNotRefuel(b.id)) sim.refuel(b.id); if ((L === 'repair' || b.condition < 40) && !sim.whyNotRepair(b.id)) sim.repair(b.id);
      const j = ['mia', 'isle', 'tour'].find(k => !sim.whyNotSail(k)); if (j) { sim.sail(j); sim.land({ hearts: 2 }); } else sim.advance(20); continue;
    }
    if (slow && i % 5) { sim.advance(180); continue; }
    if (!sim.building('fuel')) { const p = s().plots.findIndex(p => !p); if (!sim.whyNotBuild('fuel', p)) sim.build('fuel', p); }
    for (const c of [...s().cards]) for (const o of [0, 1, 2]) if (c.options[o] && !sim.whyNotAnswer(c.id, o)) { sim.answer(c.id, o); break; }
    const K = s().contracts; if (!K.active.length && K.offers.length) for (const c of [...K.offers]) if (!sim.whyNotAcceptContract(c.id) && !K.active.length) sim.acceptContract(c.id); for (const c of K.active) if (!sim.whyNotWorkContract(c.id)) sim.workContract(c.id);
    for (const x of s().boats) { if (x.mine) { const k = s().crew.find(k => !sim.whyNotHire(x.id, k.id)); if (k) sim.hire(x.id, k.id); } if (!sim.whyNotRefuel(x.id)) sim.refuel(x.id); else if (x.condition < 90 && !sim.whyNotRepair(x.id)) sim.repair(x.id); else for (const r of D.BOATS[x.type].routes) if (!sim.whyNotSend(x.id, r)) { sim.send(x.id, r); break; } }
    if (s().guide.step > 6 && s().boats.length < 2) for (const t of seed % 3 ? ['motorboat'] : ['fishing', 'motorboat']) if (s().boats.length < 2 && !sim.whyNotBuyBoat(t)) sim.buyBoat(t); sim.advance(30);
  }
  if (over === null) { fail(`${seed} never ends: step ${s().guide.step}, day ${sim.day()}`); continue; }
  const text = sim.exportText(); if (new Sim({}).importText(text)) fail(`${seed} the save is refused`); if (s().weather[0].state !== 'calm') fail('bad weather at the end'); sim.advance(6 * 1440); if (s().weather.concat(s().log.filter(l => /storm|Rough|rough/.test(l.text))).some(b => b.state && b.state !== 'calm' || b.text)) storms++;
}
for (const [k, v] of Object.entries(all)) console.log(String(v).padStart(4), k);
if (!after) fail('nothing happens afterwards either'); console.log(`${ended} of ${n} guides ended; in the six days after them ${after} messages, and weather came back in ${storms}`); console.log(bad ? `${bad} problems` : 'all fine');
