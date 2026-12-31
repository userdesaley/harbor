// The Great Storm (js/gale.js): does it come when it should, does it take what it says, and can every choice be made?
// node tools/gale.mjs [seeds=1,2,3]
import { Bot } from './bots.mjs';
import { readSave, Sim } from '../js/sim.js';
import * as D from '../js/data.js';
let bad = 0; const test = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
const at = (sim, stop) => { for (let i = 0; i < 60 * 24 * 12 && !stop(); i++) sim.advance(1); }, copy = text => { const s = new Sim(); s.importText(text); return s; };
for (const seed of (process.argv[2] || '1,2,3').split(',').map(Number)) {
  const bot = new Bot('plan', seed), { sim } = bot; let text = ''; sim.on('gale', e => { if (e.state === 'warn' && !text) text = sim.exportText(); }); for (let d = 14; d < 40 && !text; d++) bot.play(d);
  if (!text) { test(`${seed}: a storm comes`, false); continue; }
  let S = copy(text), g = S.gale(); const start = JSON.parse(text);
  test(`${seed}: the warning comes a day before`, start.tier >= D.GALE.tier && g.at - S.s.now === 1440 && !!readSave(text), g.things.map(x => `${x.key} ${x.loss || x.gain}`).join(', '));
  test(`${seed}: the forecast is sure of it`, S.forecast().some(w => w.state === 'storm' && w.sure && w.from === g.at && w.to === g.to) && S.stormAhead()?.from === g.at);
  test(`${seed}: the harm stays below half a day`, g.things.reduce((n, x) => n + x.loss, 0) <= S.s.gale.base * 0.5);
  // two teams, a third for money, never four
  const K = g.things.map(x => x.key), pick = n => K.slice(0, n).forEach(k => S.protect(k)); pick(2); const third = S.whyNotProtect(K[2]), cash = S.s.money = Math.max(S.s.money, g.price); S.hireTeam();
  test(`${seed}: two teams, and a third for money`, !!third && !S.whyNotProtect(K[2]) && Math.round(cash - S.s.money) === g.price && !!S.whyNotHireTeam()); S.protect(K[2]); test(`${seed}: never four`, K.length < 4 || !!S.whyNotProtect(K[3])); S.protect(K[0]); test(`${seed}: a team can be taken away again`, !S.s.gale.picks.includes(K[0]) && S.gale().free === 1);
  // nobody answers: Tomas does
  S = copy(text); at(S, () => S.s.now >= S.s.gale.at); test(`${seed}: Tomas sends the free teams`, S.s.gale.picks.length === S.gale().teams && !!S.whyNotProtect(K[0]) && S.wx().state === 'storm');
  // everything is hit, or everything is safe
  for (const save of [false, true]) {
    S = copy(text); let hit = null; at(S, () => S.s.now >= S.s.gale.at); S.s.gale.picks = save ? [...K] : []; at(S, () => S.s.now >= S.s.gale.at + D.GALE.hit * 60 - 1); const rep = S.s.rep, boats = S.s.boats.length, inPort = S.gale().things.map(x => ({ key: x.key, n: (x.boats || x.guests || []).filter(m => m.nav.st === 'berth').length })); S.advance(1); hit = S.s.gale.out;
    const laid = S.s.boats.filter(b => b.busy?.kind === 'storm').length, broken = S.s.plots.filter(p => p?.hurt).length;
    test(`${seed}: ${save ? 'nothing is hit with a team everywhere' : 'what nobody protects is hit'}`, hit.every(r => r.ok === save) && (save ? !laid && !broken && S.s.rep > rep : broken === K.filter(k => k.startsWith('house')).length && S.s.rep <= rep) && hit.every(r => !/^(boats|guests)/.test(r.key) || r.n === inPort.find(x => x.key === r.key).n) && S.s.boats.length === boats && !!readSave(S.exportText()), `${laid} boats out of work, ${broken} broken, reputation ${rep.toFixed(1)} to ${S.s.rep.toFixed(1)}`);
    if (!save && broken) { const i = S.s.plots.findIndex(p => p?.hurt), t = S.s.plots[i].type; S.s.money = 1e6; test(`${seed}: a broken building does nothing until it is repaired`, S.level(t) === 0 && !!S.whyNotMoveBuilding(i, 0) && S.mend(i) && S.level(t) > 0); }
    at(S, () => S.s.gale.over); test(`${seed}: over at 06:00, and the next is some days away`, S.s.now % 1440 === 360 && S.s.nextGale - S.s.now > 6 * 1440 && !S.galeOn()); const n = S.s.boats.filter(b => b.busy?.kind === 'storm').length; S.advance(40 * 60); test(`${seed}: every boat works again`, !S.s.boats.some(b => b.busy?.kind === 'storm') && !!readSave(S.exportText()), `${n} were out`);
  }
  // an old save knows nothing of it
  const old = JSON.parse(text); delete old.gale; delete old.nextGale; for (const p of old.plots) if (p) delete p.hurt; test(`${seed}: an old save opens`, !!readSave(JSON.stringify(old)));
}
console.log(bad ? `${bad} problems` : 'all fine'); process.exitCode = bad ? 1 : 0;
