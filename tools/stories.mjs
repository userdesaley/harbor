// Plays every chapter, moment and rare event with every answer, checks texts and saving, then counts how often they come in a normal game.
//   node tools/stories.mjs [seeds=4] [days=40]
import { Sim, readSave } from '../js/sim.js';
import * as C from '../js/content.js';
import { existsSync } from 'node:fs';
import { face } from '../js/faces.js';
import { SCENES } from '../js/begin.js';
const faces = who => { const f = /faces\/([\w-]+)\.webp/.exec(face(who))[1]; return f !== 'hidden' && existsSync(new URL(`../faces/${f}.webp`, import.meta.url)); };
const bad = [], note = m => { if (!bad.includes(m)) bad.push(m); }, words = [];
const fresh = (seed, tier = 5) => {
  const sim = new Sim({ seed }); sim.newGame('standard', seed); const s = sim.s; sim.skipGuide(); Object.assign(s, { tier, money: 1e6, rep: 50, cards: [] }); sim.buildDock('s2'); sim.advance(80); sim.buyBoat('fishing'); sim.hire(s.boats.at(-1).id, s.crew[0].id); sim.advance(500);
  s.cards.length = 0; s.lead = null; s.rival ??= { strength: 50, next: s.now + 1e5, gone: false, move: null, deals: 0, glut: 0 }; sim.on('word', w => words.push(w)); return sim;
};
const text = (t, max, where) => { if (typeof t !== 'string' || !t || t.length > max || /undefined|NaN|null|\[object/.test(t)) note(`${where}: ${t} (${t?.length})`); };
const round = (sim, where) => { const t = sim.exportText(), e = new Sim({ seed: 1 }).importText(t); if (e) note(`${where}: save refused, ${e}`); };
const play = (key, ctx, where, setup) => {
  for (let o = 0; o < 3; o++) for (const tier of [2, 5]) {
    const sim = fresh(o + 1, tier); if (ctx.boat) { const b = sim.s.boats[0]; Object.assign(ctx, { boat: b.id, skipper: b.skipper.id }); } setup?.(sim);
    const card = sim._deal(key, { ...ctx }); text(card.title, 80, where); text(card.text, 300, where); if (card.text.split(' ').length > 45) note(`${where}: long text, ${card.text.split(' ').length} words`);
    if (key === 'tale') { const L = C.linesOf(sim, card); if (!L.length) note(`${where}: nobody speaks`); for (const l of L) { text(l.text, 300, `${where} line`); if (l.text.split(' ').length > 45) note(`${where}: long line, ${l.text.split(' ').length} words`); if (l.who && !faces(l.who)) note(`${where}: ${l.who} has no portrait`); } }
    for (const q of card.options) { text(q.label, 60, where); text(q.note, 100, where); }
    round(sim, where); if (o >= card.options.length) continue; const n = words.length, why = sim.whyNotAnswer(card.id, o); if (why) { note(`${where} answer ${o}: ${why}`); continue; }
    if (!sim.answer(card.id, o)) note(`${where} answer ${o} refused`); if (words.length !== n + 1) note(`${where} answer ${o}: no reply`); else text(words.at(-1).text, 300, `${where} reply`); round(sim, where + ' after');
  }
};
for (const who in C.CAST) C.CAST[who].tale.forEach((_, step) => { for (const f of [0, 1]) play('tale', { who, step }, `${who} ${step + 1}`, sim => { sim.s.people[who] = { picks: Array(step).fill(f), next: 0 }; }); });
{ const g = fresh(3); g.s.rival.gone = true; g.s.people.vivian = { picks: [0, 0, 0], next: 0 }; const c = g._deal('tale', { who: 'vivian', step: 3 }); text(c.text, 300, 'vivian after the buyout'); if (!g.answer(c.id, 0)) note('vivian after the buyout'); }
for (const what in C.MOMENTS) play('moment', { what, boat: 'b', skipper: 'k' }, `moment ${what}`);
for (const what in C.RARE) play('rare', { what }, `rare ${what}`);
// Ignored cards come back or go away without harm.
{ const g = fresh(5); g.s.people.mia = { picks: [], next: 0 }; g._deal('tale', { who: 'mia', step: 0 }); g._dropCards('x'); g._close(g.s.cards[0], 1, true); if (g.s.people.mia.picks.length || g.s.people.mia.next <= g.s.now) note('an ignored chapter must come back later'); }
// A story can be put off and called back; rare things and moments can be closed.
{ const g = fresh(8), s = g.s; s.people.mia = { picks: [], next: 0, later: false }; const c = g._deal('tale', { who: 'mia', step: 0 }); if (!g.whyNotCall('mia')) note('nobody waits yet');
  if (!g.postpone(c.id, 3) || s.cards.length || !s.people.mia.later || s.people.mia.next !== s.now + 3 * 1440 || s.people.mia.picks.length) note('putting a story off'); round(g, 'put off');
  if (!g.call('mia') || s.cards[0]?.ctx.who !== 'mia' || s.people.mia.later) note('calling a story back'); round(g, 'called'); if (g.pass(s.cards[0].id)) note('a story is not passed'); if (!g.answer(s.cards[0].id, 0)) note('answer after calling');
  const what = Object.keys(C.RARE)[0], x = g._deal('rare', { what }), m = s.money; if (g.postpone(x.id) || !g.pass(x.id) || s.cards.some(q => q.id === x.id) || s.money !== m) note('closing a rare thing'); round(g, 'passed'); }
// Sights and the collection.
{ const g = fresh(6), s = g.s; for (const k in C.SIGHTS) { s.sight = null; g.show(k); round(g, 'sight ' + k); if (!g.look()) note('look ' + k); } if (g.look() !== true || s.sets[0] !== 'sight') note('the sights must fill their set'); for (const k in C.FINDS) g.find(k); if (s.sets.length !== Object.keys(C.SETS).length) note('all sets'); round(g, 'album'); s.sight = null; if (g.look()) note('look at nothing'); }
// What the skippers say before a chapter: a line for every one, and then the person comes, with the boat or some hours later, and without a word when no boat brings it.
for (const [who, T] of Object.entries(C.CAST)) {
  if (C.LEADS[who]?.length !== T.tale.length) note(`${who}: ${C.LEADS[who]?.length} leads for ${T.tale.length} chapters`);
  T.tale.forEach((t, step) => {
    const X = C.leadOf(who, step), id = `lead ${who} ${step + 1}`; if (!X) return note(id); text(X.text, 170, id); if (X.text.split(' ').length > 32) note(`${id}: ${X.text.split(' ').length} words`); if (X.ride && t.far) note(`${id}: nobody can get off a boat for a letter`); if (t.leaves && (C.FINDS[t.leaves[0]]?.[0] !== 'trail' || !t.leaves[1])) note(`${id}: leaves nothing`);
    for (const told of [true, false]) {
      const g = fresh(21 + step), s = g.s, b = s.boats[0], heard = []; b.mine = false; s.now = Math.floor(s.now / 1440) * 1440 + 9 * 60; s.lastTale = s.now - 30 * 60; s.people = Object.fromEntries(Object.keys(C.CAST).filter(k => k !== who || step).map(k => [k, { picks: Array(k === who ? step : C.CAST[k].tale.length).fill(0), next: 0, later: false, heard: false }])); if (who === 'vivian') s.rival = { strength: 50, next: 1e9, gone: false, deals: 0, glut: 0 }; s.cards.length = 0;
      const can = g._chapter.bind(g); g._chapter = (k, at) => k === who ? step : can(k, at); const rand = g.rand; g.rand = () => .3; g._stories(s.now); g.rand = rand; g.on('lead', e => heard.push(e)); if (s.lead?.who !== who || s.lead.step !== step) { note(`${id} does not begin`); continue; } round(g, id); if (!g.comes()) note(`${id}: nothing to say about tomorrow`);
      if (told) { g._tells(b); if (X.ride ? s.lead || s.cards[0]?.ctx.by !== b.skipper.name || s.cards[0].ctx.berth !== b.berth : heard.length !== 1 || heard[0].text !== X.text || !s.lead.told || s.lead.due < s.now + 300) note(`${id} is not told`); round(g, `${id} told`); g._tells(b); if (heard.length > 1) note(`${id} is told twice`); }
      for (let i = 0; i < 40 && s.lead; i++) { s.now += 60; s.ledger.today.day = Math.floor(s.now / 1440) + 1; if (s.now / 60 % 24 >= 8 && s.now / 60 % 24 < 20) g._stories(s.now); } if (s.cards.length !== 1 || s.cards[0].ctx.who !== who || s.cards[0].ctx.step !== step) note(`${id}: nobody comes`); round(g, `${id} here`);
    }
  });
}
for (const [k, F] of Object.entries(C.FINDS)) if (F[0] === 'trail' && Object.values(C.CAST).flatMap(T => T.tale).filter(t => t.leaves?.[0] === k).length !== 1) note(`${k} is left behind by nobody, or twice`);
// Put off: the word is out already, and nobody says it again. A save from when the skippers found things by themselves gets what its chapters leave behind now.
{ const g = fresh(10), s = g.s; s.people.mia = { picks: [0], next: 0, later: false, heard: false }; const c = g._deal('tale', { who: 'mia', step: 1 }); g.postpone(c.id, 1); g._chapter = k => k === 'mia' ? 1 : -1; s.now = s.people.mia.next + 60; s.lastTale = 0; g.rand = () => .3; g._stories(s.now); if (!s.lead?.told) note('a rumor is told twice');
  const o = JSON.parse(fresh(11).exportText()); o.trail = { id: 'light', step: 1, from: 0 }; o.trails = { piano: 1 }; o.lastTrail = 0; delete o.lead; o.people = { mia: { picks: [0, 1], next: 0, later: false } }; const q = readSave(JSON.stringify(o)); if (!q || q.trails || q.trail || q.album.flashes === undefined || q.album.letters === undefined || q.album.light !== undefined || q.people.mia.heard !== false) note('a save with trails must load'); }
// Somebody who is called back does not push away whoever has been announced.
{ const g = fresh(12), s = g.s; s.people = { mia: { picks: [], next: 0, later: true, heard: true }, tomas: { picks: [], next: 0, later: false, heard: false } }; s.lead = { who: 'tomas', step: 0, told: s.now, by: 'Ada Finch', from: s.now, due: s.now + 300 }; if (!g.call('mia') || s.lead?.who !== 'tomas') note('a call takes the lead away'); round(g, 'called with a lead'); }
// Saves from before the stories.
{ const g = JSON.parse(fresh(7).exportText()); for (const k of ['people', 'album', 'sets', 'told', 'sight', 'show', 'lastTale', 'lastSight', 'lastRare', 'lead']) delete g[k]; const q = readSave(JSON.stringify(g)); if (!q || !q.people) note('an old save must load'); }
// The beginning, and every skipper one can hire: somebody with a face.
for (const [k, lines] of Object.entries(SCENES)) for (const l of lines) if (l.who && !faces(l.who)) note(`${k}: ${l.who} has no portrait`);
for (const n of C.SKIPPER_NAMES) if (!faces('k:' + n)) note(`skipper ${n} has no portrait`);
console.log(`${words.length} answers played. ${bad.length ? 'PROBLEMS\n' + bad.join('\n') : 'All texts, answers and saves are fine.'}`); if (bad.length) process.exitCode = 1;

// Pacing with the ordinary bot.
const { Bot } = await import('./bots.mjs'), seeds = +process.argv[2] || 4, days = +process.argv[3] || 40;
for (let seed = 1; seed <= seeds; seed++) {
  const b = new Bot('plan', seed, 'standard'), n = {}, first = {}; for (const [e, f] of [['card', x => x.card.key], ['sight', x => 'sight'], ['found', x => 'found'], ['word', () => 'word'], ['lead', () => 'leads'], ['evening', () => 'evening']]) b.sim.on(e, x => { const k = f(x); if (x.card?.ctx.by) n.rides = (n.rides || 0) + 1; n[k] = (n[k] || 0) + 1; first[k] ??= b.sim.day(); if (e === 'sight') b.sim.look(); });
  b.play(days); const s = b.sim.s; console.log(`seed ${seed}, ${days} days, tier ${s.tier}: chapters ${n.tale || 0} (from day ${first.tale}), moments ${n.moment || 0}, rare ${n.rare || 0}, sights ${n.sight || 0} (from day ${first.sight}), told by skippers ${n.leads || 0} (from day ${first.leads}) and ${n.rides || 0} came with a boat, evenings ${n.evening || 0}, other events ${Object.keys(n).filter(k => C.EVENTS[k]).reduce((a, k) => a + n[k], 0)}, collection ${Object.keys(s.album).length} of ${Object.keys(C.FINDS).length}, finished ${Object.keys(s.people).filter(k => s.people[k].picks.length === 4).join(' ')}`);
}
