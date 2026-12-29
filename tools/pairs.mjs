// What one thing is worth: two copies of the same harbor, one with it and one without, played by the same test player for some days with the shop closed.
//   node tools/pairs.mjs [what=all | fuel1,yacht,...] [pairs a harbor=8] [days=10] [style=day]        PAIRS=file keeps the harbors between two runs
// Weather, prices, guests and contracts are the same in both copies: chance starts afresh every hour from the number of the pair.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Sim } from '../js/sim.js';
import { Bot } from './bots.mjs';
import * as D from '../js/data.js';
import { INVEST, WEATHER } from '../js/content.js';
import { BERTHS, BERTH } from '../js/layout.js';

// TUNE='{"ROUGH":{"pax":0.4}}' tries other numbers without touching data.js.
const tune = (o, q) => { for (const k in q) if (q[k] && typeof q[k] === 'object' && !Array.isArray(q[k]) && o[k]) tune(o[k], q[k]); else o[k] = q[k]; }; tune({ ...D, WEATHER }, JSON.parse(process.env.TUNE || '{}'));
const DAY = 1440, HOUR = 60, ALL = Object.keys(D.BOATS), SEEDS = [31, 32, 33], hash = (a, b) => { let x = Math.imul(a ^ 0x9E3779B9, 2654435761) ^ Math.imul(b + 77, 1597334677); x = Math.imul(x ^ x >>> 15, 2246822519); return (x ^ x >>> 13) | 0; };

/* ================= harbors to start from ================= */
// The day player's own harbor halfway through every tier, one minute before the page of the morning.
function harbors(seed) {
  const bot = new Bot('day', seed), all = [], { sim } = bot, look = bot.look.bind(bot); let at = null;
  sim.on('report', () => { if (at) all[at.day] = at; }); const step = sim._step.bind(sim); sim._step = now => { if (now % DAY === 6 * HOUR) at = { day: sim.day(), tier: sim.s.tier, text: JSON.stringify({ ...sim.s, now: now - 1 }) }; step(now); };
  bot.look = look; bot.play(60, 6); const out = {}; for (let t = 1; t <= 5; t++) { const L = all.filter(x => x && x.tier === t); if (L.length) out[t] = L[Math.floor(L.length * (t === 5 ? 0.15 : 0.5))].text; } return out;
}

/* ================= building the two copies ================= */
const PLACES = [0, 1, 2, 3, 4, 5, 6, 7], cost = (t, l = 1) => D.BUILDINGS[t].cost[l - 1], TIER = { fuel: 1, workshop: 1, office: 2, restaurant: 2, warehouse: 3, terminal: 3 };
export const kit = sim => {
  const s = sim.s, K = {
    drop(type) { s.plots.forEach((p, i) => { if (p?.type === type) s.plots[i] = null; }); sim._fc = null; return K; },
    // The building stands ready on that plot. Whoever was there takes its old place or an empty one.
    put(type, plot, level = 1) { const was = s.plots.findIndex(p => p?.type === type), there = s.plots[plot]; if (there && there.type !== type) { const to = was >= 0 ? was : s.plots.findIndex((p, i) => !p && i !== plot); if (to >= 0) s.plots[to] = there; } else if (was >= 0) s.plots[was] = null; s.plots[plot] = { type, level, spent: D.BUILDINGS[type].cost[0], work: null }; sim._fc = null; return K; },
    best(type, level) {
      const now = s.plots.map(p => p && { ...p }), at = s.boats.map(b => b.berth), all = () => s.boats.reduce((n, b) => n + sim._yield(b.type, 1, b.berth), 0) + (type === 'office' ? s.boats.reduce((n, b) => n + 0.35 * (D.HELP.office[level - 1] - 1) * (sim.frontOf(BERTH[b.berth].dock).includes('office') && !sim._forJob(D.BOATS[b.type].routes[0]) ? sim._yield(b.type, 1, b.berth) : 0), 0) : 0); let top = -1, pick = 0;
      for (const p of PLACES) { K.put(type, p, level).arrange(); const v = all(); if (v > top) { top = v; pick = p; } s.plots.splice(0, 8, ...now.map(q => q && { ...q })); s.boats.forEach((b, i) => { b.berth = at[i]; }); } return K.put(type, pick, level);
    },
    docks(...ids) { for (const d of ids) if (!s.docks.includes(d)) s.docks.push(d); s.closed = s.closed.filter(d => !ids.includes(d)); return K; },
    // So many boats of these types, in good order.
    fleet(want) {
      for (const [type, n] of Object.entries(want)) {
        const mine = s.boats.filter(b => b.type === type); for (const b of mine.slice(n)) s.boats.splice(s.boats.indexOf(b), 1);
        for (let i = mine.length; i < n; i++) { let at = sim.freeBerth(D.BOATS[type].size); if (!at) { const v = s.visitors.find(v => BERTH[v.berth].size === D.BOATS[type].size); if (!v) break; s.visitors.splice(s.visitors.indexOf(v), 1); at = v.berth; } const b = sim._makeBoat(type, at, true); b.nav = { st: 'berth' }; b.skipper.level = 2; b.skipper.xp = 6; s.boats.push(b); }
      } return K;
    },
    // Every boat where she earns most.
    arrange() {
      for (const z of ['S', 'M', 'L']) {
        const boats = s.boats.filter(b => D.BOATS[b.type].size === z), open = BERTHS.filter(b => b.size === z && sim._berthOpen(b.id) && !sim._visitorAt(b.id)), pairs = boats.flatMap(b => open.map(o => ({ b, o, v: sim._yield(b.type, 1, o.id) - Math.min(...open.map(q => sim._yield(b.type, 1, q.id))) }))).sort((x, y) => y.v - x.v);
        const done = new Set(), used = new Set(); for (const p of pairs) if (!done.has(p.b) && !used.has(p.o)) { p.b.berth = p.o.id; done.add(p.b); used.add(p.o); }
      } return K;
    },
  }; return K;
};
// Name of the thing: tier it is tried at, what it costs, what both copies get (both), and what only the first one gets (add).
export const TRIES = {};
// At level 1 on every plot, and every level on the plot where it is worth most to the boats of this harbor.
for (const t of Object.keys(TIER)) {
  const ferry = t === 'terminal', crew = ferry ? { ferry: 1 } : {}, bare = (K, sim) => { if (ferry) K.docks('q1').fleet({ ferry: 0 }); if (sim.s.tier === 1) K.drop('fuel').drop('workshop'); K.drop(t).arrange(); };
  for (const p of PLACES) TRIES[`${t}1@${p}`] = { tier: TIER[t], cost: () => cost(t) + (ferry ? D.BOATS.ferry.price : 0), both: bare, add: K => K.put(t, p).fleet(crew).arrange() };
  TRIES[t + 1] = { ...TRIES[t + '1@0'], add: K => K.fleet(crew).best(t, 1).arrange() };
  for (const l of [2, 3]) TRIES[t + l] = { tier: l + 1, cost: () => cost(t, l), both: K => { if (ferry) K.docks('q1', ...(l > 2 ? ['q2'] : [])).put(t, 6).fleet({ cargo: 0, ferry: l }); if (t === 'warehouse' && l === 2) K.fleet({ fishing: 5 }); K.best(t, l - 1).arrange(); }, add: (K, sim) => { sim.s.plots.find(p => p?.type === t).level = l; K.arrange(); } };
}
const boat = (type, tier, n, ready) => ({ tier, cost: () => D.BOATS[type].price, both: K => ready(K).fleet({ [type]: n - 1 }).arrange(), add: K => K.fleet({ [type]: n }).arrange() });
for (const n of [1, 2]) Object.assign(TRIES, {
  ['yacht' + n]: boat('yacht', 3, n, K => K.docks('m1').put('restaurant', 1)), ['ferry' + n]: boat('ferry', 3, n, K => K.docks('q1').put('terminal', 6, n)),
  ['cargo' + n]: boat('cargo', 4, n, K => K.docks('q1', 'q2').put('warehouse', 7, n)), ['tug' + n]: boat('tug', 3, n, K => K.docks('m1')),
});
const special = (t, tier, ready) => ({ tier, shop: true, cost: () => cost(t), both: (K, sim, bot) => { bot.o.special = ''; for (const k of ['beachclub', 'boatyard', 'lighttower']) K.drop(k); ready(K, sim, bot); }, add: K => K.put(t, 0).arrange() });
const KINDS = { grows: (K, sim) => { sim.s.money += 200000; }, guests: (K, sim, bot) => { K.docks('s1', 's2', 's3', 'm1', 'm2').fleet({ motorboat: 1, yacht: 1, ferry: 0 }).arrange(); bot.grow = () => {}; }, sails: (K, sim, bot) => { K.docks('m1', 'q1').put('terminal', 6).put('restaurant', 1).fleet({ motorboat: 4, yacht: 3, ferry: 2 }).arrange(); bot.grow = () => {}; } };
for (const t of ['lighttower', 'boatyard', 'beachclub']) for (const k of Object.keys(KINDS)) TRIES[`${t}-${k}`] = special(t, 3, KINDS[k]);
for (const t of ['lighttower', 'boatyard', 'beachclub']) TRIES[t + '-grows4'] = special(t, 4, KINDS.grows);

// Heeding the forecast on one bad day, or sending the boats out as on any other day; two calm days follow.
const bad = (state, tier) => ({ tier, days: 3, quiet: true, sky: (now, seed) => [{ from: now - 1, to: now + (state === 'storm' ? (seed & 1 ? 6 : 12) : 0) * HOUR + 1, state: 'calm' }, { state, hours: state === 'storm' ? (seed & 2 ? 6 : 12) : 24 }], watch: (sim, bot, side) => { bot.o.wx = !!side; sim.on('report', () => { bot.nights = (bot.nights || 0) + 1; if (bot.nights > 1) bot.o.wx = true; }); } });
for (const t of [1, 2, 3, 4, 5]) for (const k of ['rough', 'storm']) TRIES[`${k}${t}`] = bad(k, t);
// A storm tomorrow, while the long trips of today are still out.
for (const t of [4, 5]) TRIES[`morrow${t}`] = { ...bad('storm', t), days: 4, sky: (now, seed) => [{ from: now - 1, to: now + (seed & 1 ? 18 : 24) * HOUR + 1 }, { state: 'storm', hours: seed & 2 ? 6 : 12 }] };

// Vivian names a place on the first morning: stand guard, or let her have it. The page of the morning says which is better.
for (const t of [2, 3, 4, 5]) TRIES[`guard${t}`] = { tier: t, days: 7, quiet: true, both: K => K.fleet({ cargo: 0 }).arrange(), watch: (sim, bot, side) => { sim.s.rival = { strength: 50, next: 0, gone: false, deals: 0, glut: 0 }; sim.s.black = {}; bot.o.flag = side ? 'all' : 'no'; const v = bot.vivian.bind(bot); bot.vivian = () => { const f = sim.flag(); if (!f) return; if (!bot.page) bot.page = { ...f, fee: f.door.fee }; sim.s.rival.next = 1e9; if (side) v(); else sim.letGo(); }; } };

/* ================= one copy, played ================= */
function play({ text, what, side, pair, days, style }) {
  const bot = new Bot(style, 1), { sim } = bot, T = TRIES[what], seed = hash(pair, 5); sim.importText(text); const s = sim.s, K = kit(sim); bot.tiers = []; bot.grow = T.shop ? bot.grow : () => {}; s.guide.off = true; s.cards.length = 0; s.asks.length = 0; s.flag = null;
  for (const b of s.boats) { b.nav = { st: 'berth' }; b.trip = b.busy = b.since = null; b.lentUntil = null; } sim._checkTier = () => {};
  s.rng = seed; days = T.days || days; const W = s.weather = [{ ...s.weather[0], from: s.now - 1, to: Math.floor(s.now / 360) * 360 + 360 }];
  if (T.sky) { const [a, b] = T.sky(s.now, pair), day = (from, to, state) => ({ from, to, state, guess: state, look: state === 'calm' ? 'clear' : state === 'rough' ? 'rain' : state }), end = a.to + b.hours * HOUR; s.weather = [day(a.from, a.to, 'calm'), day(a.to, end, b.state), day(end, end + 20 * DAY, 'calm')]; } else while (W.at(-1).to < s.now + (days + 4) * DAY) { const l = W.at(-1), state = sim._rollState(l.to, l.state), n = state === 'storm' ? sim._int(1, s.tier < 3 ? 1 : 2) : state === 'fog' ? 1 : sim._int(2, 4); W.push({ from: l.to, to: l.to + n * 360, state, guess: sim._guess(state), look: state === 'calm' ? 'clear' : state === 'rough' ? 'rain' : state }); }
  const m = sim._morning.bind(sim), h = sim._hourly.bind(sim); sim._morning = now => { s.rng = hash(seed, now); m(now); }; sim._hourly = now => { s.rng = hash(seed, now + 7); h(now); };
  if (T.quiet) { s.contracts.offers.length = s.contracts.active.length = 0; sim._renewOffers = sim._randomEvent = sim._life = () => {}; }        // no luck from contracts and events where one day decides
  T.both?.(K, sim, bot); if (side) T.add?.(K, sim, bot); else T.not?.(K, sim, bot); for (const k of Object.keys(s.sea)) s.sea[k] = Math.min(s.sea[k], sim.seaMax(k));
  const list = () => s.boats.reduce((n, b) => n + D.BOATS[b.type].price * (b.refit ? 1.25 : 1), 0) + s.plots.reduce((n, p) => n + (p ? D.BUILDINGS[p.type].cost.slice(0, p.work ? p.work.to : p.level).reduce((a, c) => a + c, 0) : 0), 0) + [...s.docks, ...Object.keys(s.dockWork)].reduce((n, d) => n + D.DOCKS[d].cost, 0) + Object.keys(s.invest).reduce((n, k) => n + (s.invest[k] ? INVEST[k].cost : 0), 0);
  // A trip that is still under way counts for the part of it that is done.
  const left = {}; sim.on('depart', e => { if (e.own) left[e.id] = s.now; });
  const under = b => { const t = b.trip, R = t && !t.guard && !t.helps && D.ROUTES[t.route]; if (!R || left[b.id] === undefined || t.recalled) return 0; const w = t.wx ?? sim.wx().state, part = Math.min(1, (s.now - left[b.id]) / sim._minutes(b, t.route)); return part * (t.pay ?? (t.lots !== null ? t.lots * s.fish.price : (R.pay || (R.lots[0] + R.lots[1]) / 2 * s.fish.price) * sim._payFactor(b, t.route, w) * t.demand)); };
  const value = () => (T.shop ? list() : 0) + s.money - s.loan + s.fish.stock * s.fish.price - s.boats.reduce((n, b) => n + (100 - b.condition) * D.BOATS[b.type].repair + (D.BOATS[b.type].tank - b.fuel) * D.FUEL_PRICE, 0) + s.boats.reduce((n, b) => n + under(b), 0), from = value(), t0 = s.now; if (T.watch) T.watch(sim, bot, side);
  let first = null; sim.on('report', () => { if (first === null && s.now > t0 + DAY) first = value() - from; }); const went = {}; if (process.env.SHOW) sim.on('money', e => { if (e.amount > 0) { const k = '$' + (e.visitor ? s.visitors.find(v => v.id === e.visitor)?.gift === 'rep' ? 'rep guest' : 'guest' : e.reason); went[k] = (went[k] || 0) + e.amount; } }); if (process.env.SHOW) { const c = sim._caught.bind(sim); sim._caught = b => { const was = b.trip.caught; c(b); if (b.trip.caught && !was) { const k = 'caught-' + b.trip.route; went[k] = (went[k] || 0) + 1; } }; } if (process.env.SHOW) sim.on('depart', e => { if (e.own) { const k = Math.floor((s.now - t0) / DAY) + (sim.boat(e.id).trip?.guard ? 'guard' : sim.boat(e.id).trip?.route) + (sim.boat(e.id).trip?.demand < 1 ? '-half' : ''); went[k] = (went[k] || 0) + 1; } });
  sim.advance(1); bot.looked = false; bot.look(); while (s.now < t0 + days * DAY) { sim.advance(Math.min(30 - s.now % 30, t0 + days * DAY - s.now)); if (s.now < t0 + days * DAY && (!bot.o.dawn || s.now % DAY === 6 * HOUR)) bot.look(); }
  if (process.env.SHOW && bot.page) went['fee' + (bot.page.fee > bot.page.worth - bot.page.cost ? 'HIGH' : 'low') + bot.page.door.size + '-' + bot.page.route] = bot.page.fee;
  if (process.env.SHOW) console.log(what, side ? 'with   ' : 'without', pair, Math.round((value() - from) / days), Object.entries(went).sort().map(([k, v]) => k + ' ' + v).join(', '));
  return { gain: (value() - from) / days, first, page: bot.page && { place: bot.page.route, guard: bot.page.worth - bot.page.cost, let: bot.page.fee, n: bot.page.n } };
}

const line = L => { const mx = L.reduce((n, p) => n + p[0], 0) / L.length, my = L.reduce((n, p) => n + p[1], 0) / L.length, b = L.reduce((n, p) => n + (p[0] - mx) * (p[1] - my), 0) / L.reduce((n, p) => n + (p[0] - mx) ** 2, 0); return [my - b * mx, b]; };
if (!isMainThread) { if (workerData?.pairs) parentPort.on('message', j => parentPort.postMessage(j.seed ? harbors(j.seed) : play(j))); }
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const names = !process.argv[2] || process.argv[2] === 'all' ? Object.keys(TRIES) : process.argv[2].split(',').flatMap(q => q.endsWith('*') ? Object.keys(TRIES).filter(k => k.startsWith(q.slice(0, -1))) : [q]), pairs = +process.argv[3] || 8, days = +process.argv[4] || 10, style = process.argv[5] || 'day', file = process.env.PAIRS;
  const crew = Array.from({ length: 3 }, () => new Worker(fileURLToPath(import.meta.url), { workerData: { pairs: true } }).setMaxListeners(0)), run = jobs => { const out = Array(jobs.length); let i = 0; return Promise.all(crew.map(async w => { while (i < jobs.length) { const k = i++; out[k] = await new Promise((ok, no) => { w.once('message', ok); w.once('error', no); w.postMessage(jobs[k]); }); } })).then(() => out); };
  let H = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null; if (!H) { H = await run(SEEDS.map(seed => ({ seed }))); if (file) writeFileSync(file, JSON.stringify(H)); }
  const jobs = names.flatMap(what => H.flatMap((h, i) => Array.from({ length: pairs }, (_, k) => [1, 0].map(side => ({ what, side, pair: i * 100 + k + 1, h: i, days, style, text: h[TRIES[what].tier] }))).flat())), out = await run(jobs);
  console.log('what              tier      cost |  without    with | more a day        | pays for itself in days | by harbor');
  for (const what of names) {
    const L = jobs.map((j, i) => ({ ...j, ...out[i] })).filter(j => j.what === what), d = L.filter(j => j.side).map(a => ({ h: a.h, pair: a.pair, v: a.gain - L.find(b => !b.side && b.pair === a.pair).gain })), mean = l => l.reduce((a, b) => a + b, 0) / l.length, m = mean(d.map(x => x.v)), se = Math.sqrt(d.reduce((a, x) => a + (x.v - m) ** 2, 0) / (d.length - 1) / d.length), T = TRIES[what], price = T.cost?.() || 0, n = v => String(Math.round(v)).padStart(8);
    console.log(`${what.padEnd(17)} ${T.tier}  ${n(price)} | ${n(mean(L.filter(j => !j.side).map(j => j.gain)))}${n(mean(L.filter(j => j.side).map(j => j.gain)))} | ${n(m)} +-${String(Math.round(se)).padEnd(6)} | ${T.sky ? `${[m, se].map(v => Math.round(v * T.days / mean(L.filter(j => j.side).map(j => j.first)) * 100)).join('% +-')}% of that day` : `${(m > 0 ? (price / m).toFixed(1) : 'never').padStart(6)} (${m + se > 0 ? (price / (m + se)).toFixed(1) : '-'} to ${m - se > 0 ? (price / (m - se)).toFixed(1) : 'never'})`} | ${H.map((_, i) => n(mean(d.filter(x => x.h === i).map(x => x.v)))).join('')}`);
    if (!L[0].page) continue; const P = L.filter(j => j.side && j.page).map(j => ({ ...j.page, real: d.find((x, i) => x.pair === j.pair).v * T.days })), odds = P.map(p => Math.max(p.guard, p.let) / Math.max(1, Math.min(p.guard, p.let))).sort((a, b) => a - b), part = f => `${Math.round(P.filter(f).length / P.length * 100)}%`;
    console.log(`   the page says guard in ${part(p => p.guard > p.let)}, by a third or more in ${part(p => Math.max(p.guard, p.let) > 1.33 * Math.min(p.guard, p.let))}, middle case ${odds[odds.length >> 1].toFixed(1)} times; it is right in ${part(p => (p.guard > p.let) === (p.real > 0))}. Middle guard ${n(P.map(p => p.guard).sort((a, b) => a - b)[P.length >> 1])}, guest ${n(P.map(p => p.let).sort((a, b) => a - b)[P.length >> 1])}. Guarding brought ${n(mean(P.filter(p => p.guard > p.let).map(p => p.real)))} (page ${n(mean(P.filter(p => p.guard > p.let).map(p => p.guard - p.let)))}) where it said so and ${n(mean(P.filter(p => p.guard <= p.let).map(p => p.real)))} (page ${n(mean(P.filter(p => p.guard <= p.let).map(p => p.guard - p.let)))}) where not. Real = ${(([a, b]) => `${Math.round(a)} + ${b.toFixed(2)} x page`)(line(P.map(p => [p.guard - p.let, p.real])))}, loss ${(([a, b]) => `${Math.round(a)} + ${b.toFixed(2)} x guard`)(line(P.map(p => [p.guard, p.real + p.let])))}. ${Object.entries(P.reduce((o, p) => { o[p.place] = (o[p.place] || 0) + 1; return o; }, {})).map(([k, v]) => `${v} ${k}`).join(', ')}`);
  }
  for (const w of crew) w.terminate();
}
