// The Night of Lights (js/lights.js): does it come once, are there lights for about two groups, and does every choice do what it says?
// node tools/lights.mjs [seeds=1,2,3]
import { Bot } from './bots.mjs';
import { readSave, Sim } from '../js/sim.js';
import * as D from '../js/data.js';
let bad = 0; const test = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
const at = (S, stop) => { for (let i = 0; i < 60 * 24 * 4 && !stop(); i++) S.advance(1); }, copy = text => { const s = new Sim(); s.importText(text); return s; }, L = D.LIGHTS, mids = S => S.s.lights.at + L.turn * 60;
for (const seed of (process.argv[2] || '1,2,3').split(',').map(Number)) {
  const bot = new Bot('plan', seed), { sim } = bot; let text = ''; sim.on('lights', e => { if (e.state === 'news' && !text) text = sim.exportText(); }); for (let d = 14; d < 50 && !text; d++) bot.play(d);
  if (!text) { test(`${seed}: the night comes`, false); continue; }
  const start = JSON.parse(text); let S = copy(text), g = S.lights(); const K = g.groups.map(x => x.key), sum = g.groups.reduce((n, x) => n + x.need, 0);
  test(`${seed}: the news comes in time`, g.at - S.s.now >= L.ahead * 60 && g.at % 1440 === L.hour * 60 && !S.s.ended && !!readSave(text), `day ${S.day()}, ${g.boats} boats and ${g.friends.length} friends, ${g.groups.map(x => `${x.key} ${x.need}`).join(', ')}, ${g.extra} more at midnight`);
  test(`${seed}: two groups always, all three at midnight only with many friends`, g.groups[1].need + g.groups[2].need + g.extra <= g.lights && (g.lights >= sum + g.extra) === (g.friends.length >= sum + g.extra - g.boats));
  test(`${seed}: fog is in the forecast`, S.forecast().some(w => w.state === 'fog' && w.from === g.at && w.to === g.to));
  // promise two, keep nothing free: one group is lost at midnight, and can be taken back by leaving the other
  const lost = copy(text); lost.s.lights.need = { cruise: g.lights - g.extra, fish: 1, vivian: g.extra }; lost.light('cruise'); lost.light('fish'); test(`${seed}: never more than the lights`, !!lost.whyNotLight('vivian') && lost.lights().free === g.extra - 1);
  at(lost, () => lost.s.now >= lost.s.lights.at + 5); test(`${seed}: no choice between 20:00 and midnight`, !!lost.whyNotLight('fish') && lost.wx().state === 'fog'); test(`${seed}: boats in port are lights`, lost.s.boats.filter(b => !b.mine && b.nav.st === 'berth').every(b => b.busy) && !!lost.whyNotSend(lost.s.boats.find(b => !b.mine).id, 'shoal') && !!readSave(lost.exportText()));
  lost.advance(60); at(lost, () => lost.s.now >= mids(lost) + 1); const x = lost.lights(); test(`${seed}: at midnight the fog moves`, x.state === 'turn' && !!x.more && !x.seen && !x.groups.find(q => q.key === x.more).on && x.free >= 0, x.more);
  // each choice by itself
  for (const pick of [[], ['cruise'], ['fish'], ['vivian'], K]) {
    S = copy(text); if (pick.length) S.s.lights.need = { cruise: 1, fish: 1, vivian: 1 }; const all = pick.length === 3; pick.forEach(k => S.light(k)); if (!pick.length) S.s.lights.need = { cruise: 900, fish: 900, vivian: 900 };
    let ends = 0; S.on('ending', () => ends++); at(S, () => S.s.now >= mids(S)); if (pick.length) S.s.lights.need = { cruise: 1, fish: 1, vivian: 1 }; S.s.lights.picks = [...pick]; for (const k of K) if (!pick.includes(k)) S.s.lights.need[k] = 900;
    const perks = S.s.mods.filter(m => m.key === 'perk').length, viv = S.s.rival.strength; at(S, () => S.s.now >= S.s.lights.to - 1); S.s.rep = 50; const earned = S.s.earned; S.advance(1); const o = S.s.lights.out, R = Object.fromEntries(o.map(r => [r.key, r.ok]));
    test(`${seed}: ${pick.join(' and ') || 'nobody'} comes in`, K.every(k => R[k] === pick.includes(k)) && ends === 1 && S.s.ended && S.s.rep > 50 && (S.s.earned - earned >= S.s.lights.cash) === pick.includes('cruise') && (S.s.mods.filter(m => m.key === 'perk').length - perks === 2) === pick.includes('fish') && (pick.includes('vivian') ? S.s.rival.strength <= viv - L.weaker + 2 || S.s.rival.strength < 3 : S.s.rival.strength >= viv - 1) && (!pick.includes('vivian') || !S.s.flag && !Object.keys(S.s.black).length) && !!readSave(S.exportText()));
    if (all) { S.advance(3 * 1440); test(`${seed}: afterwards everybody works, and it never comes again`, S.lights().state === 'over' && !S.s.boats.some(b => b.busy?.kind === 'lights') && ends === 1); }
  }
  // a promise broken; a boat sold; Vivian without a company; a game that was finished before
  S = copy(text); S.s.lights.first = ['fish']; at(S, () => S.s.now >= S.s.lights.at); S.s.lights.first = ['fish']; at(S, () => S.s.now >= S.s.lights.to - 1); S.s.lights.picks = []; S.s.lights.need = { cruise: 900, fish: 900, vivian: 900 }; S.advance(1); test(`${seed}: a promise broken is noted`, S.s.lights.out.find(r => r.key === 'fish').left && S.s.lights.out.filter(r => r.left).length === 1);
  S = copy(text); S.s.lights.need = { cruise: g.lights, fish: 1, vivian: 1 }; S.light('cruise'); S.s.boats.pop(); S.advance(2); test(`${seed}: a sold boat takes her light along`, !S.s.lights.picks.length);
  const old = JSON.parse(text); delete old.lights; old.ended = true; old.rival.gone = true; S = copy(JSON.stringify(old)); test(`${seed}: a finished old game opens`, !!S.s && S.s.lights === null); at(S, () => !!S.s.lights); test(`${seed}: and has its night too, with Vivian alone`, S.lights().gone && S.lights().groups[2].need < g.groups[2].need); const rep = S.s.rep = 60; at(S, () => S.s.lights.over); test(`${seed}: without a second prize for the building`, S.s.rep < rep + 9);
  test(`${seed}: the start save is unchanged`, JSON.stringify(JSON.parse(text)) === JSON.stringify(start));
}
console.log(bad ? `${bad} problems` : 'all fine'); process.exitCode = bad ? 1 : 0;
