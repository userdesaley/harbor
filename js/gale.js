// The Great Storm: one night that comes to the harbor itself. A day before it Tomas warns you, and you choose what your teams protect. There is always more to protect than there are teams.
// State: s.gale = null, or { at, to, base, price, list, picks, hired, fish, sent, seen, over, out } from the warning until the next one; s.nextGale = when the next may come.
import * as D from './data.js';
import { BERTH } from './layout.js';
import * as NL from './lights.js';

const DAY = 1440, HOUR = 60, G = D.GALE, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), round = v => Math.round(v / 100) * 100;
const HOUSES = ['fuel', 'workshop', 'restaurant', 'warehouse', 'boatyard', 'beachclub'];       // without the office and the terminal nothing would sail at all
const dockOf = m => BERTH[m.berth].dock, strong = b => b.refit === 'hull' || b.skipper.trait === 'stormhand';

// From the warning until the storm is over.
export const on = sim => !!sim.s.gale && !sim.s.gale.over;
// Until it is here one may choose, and change one's mind.
export const open = sim => on(sim) && sim.s.now < sim.s.gale.at;
export const teams = sim => Math.min(G.most, G.teams + (sim.level('lighttower') > 0 ? 1 : 0) + (sim.s.gale?.hired ? 1 : 0));

/* ---------- what is in danger ---------- */
// The own boats at a dock that the waves can hurt: the dearest first, as many as the limit allows, and for how long they are out of work.
// What she brings in a day: what one more like her would bring, or what she has really brought so far.
function worth(sim, b) { const days = (sim.s.now - b.boughtAt) / DAY; return Math.max(0, sim.estimate(b.type, b.berth).perDay, days > 2 ? (b.earned - b.spent) / days : 0); }
function boatsAt(sim, dock, base) {
  const lim = G.boats * base, all = sim.s.boats.filter(b => dockOf(b) === dock), weak = all.filter(b => !strong(b)).map(b => ({ b, day: worth(sim, b), fix: G.wear * sim._pointPrice(b) })).sort((x, y) => y.day - x.day);
  const hit = []; let day = 0, fix = 0; for (const x of weak) if (!hit.length || fix + x.fix + (day + x.day) * G.out[0] / 24 <= lim) { hit.push(x); day += x.day; fix += x.fix; }
  const hours = day ? Math.round(clamp((lim - fix) / day * 24, G.out[0], G.out[1])) : G.out[0]; return { boats: hit.map(x => x.b), safe: all.length - weak.length, hours, loss: round(fix + day * hours / 24) };
}
// The guests at a dock who would leave early and want their money back.
function guestsAt(sim, dock, at, base) {
  const lim = G.guests * base, all = sim.s.visitors.filter(v => dockOf(v) === dock && v.nav.st !== 'out' && (v.leaveAt === null || v.leaveAt > at)).map(v => ({ v, back: sim._refund(v, at) })).sort((x, y) => y.back - x.back), go = []; let loss = 0;
  for (const x of all) if (!go.length || loss + x.back <= lim) { go.push(x.v); loss += Math.min(lim, x.back); } return { guests: go, loss: round(loss), rep: Math.min(G.rep.most, go.length * G.rep.guest) };
}
const fixPrice = (sim, type, base) => { const p = sim.s.plots.find(p => p?.type === type); return p ? round(Math.min(G.house * base, p.spent * G.part)) : 0; };
const reward = base => round(G.lamp * base);

// One thing of the list as it stands now. loss: about what it costs when nobody protects it, or what the lamp brings when somebody does.
export function thing(sim, key) {
  const g = sim.s.gale, [kind, id] = key.split(':'), on = g.picks.includes(key);
  if (kind === 'boats') return { key, kind, id, on, name: D.DOCKS[id].label, ...boatsAt(sim, id, g.base) };
  if (kind === 'guests') return { key, kind, id, on, name: D.DOCKS[id].label, ...guestsAt(sim, id, g.to, g.base) };
  if (kind === 'house') return { key, kind, id, on, name: D.BUILDINGS[id].label, loss: fixPrice(sim, id, g.base) };
  return { key, kind: 'lamp', id: '', on, name: 'The old lamp', loss: 0, gain: reward(g.base), rep: G.rep.lamp };
}
const fishers = sim => sim.s.boats.filter(b => b.type === 'fishing' && !b.mine && !b.lentUntil);
// Everything the page needs, or null.
export function view(sim) {
  const g = sim.s.gale; if (!g) return null; const n = teams(sim);
  return { at: g.at, to: g.to, open: open(sim), over: g.over, seen: g.seen, things: g.over ? [] : g.list.map(k => thing(sim, k)), teams: n, free: Math.max(0, n - g.picks.length), light: sim.level('lighttower') > 0, hired: g.hired, price: g.price, fish: g.fish, fishers: fishers(sim).length, out: g.out };
}

/* ---------- the calendar ---------- */
// Called every hour. It never comes together with Vivian, a story, a test of the town or another storm, and it waits a day when one of them is there.
export function hourly(sim, now) {
  const s = sim.s; if (s.tier < G.tier || sim.learning()) return; s.nextGale ??= now + G.first * DAY;
  if (on(sim) || NL.on(sim) || now < s.nextGale || now % DAY !== G.hour * HOUR || s.flag || s.exam?.on || s.contracts.active.some(c => c.aim === 'exam') || s.cards.some(c => c.key === 'tale' || c.kind === 'urgent') || sim.wx().state === 'storm' || sim.stormAhead()) return;
  const list = pickList(sim, now + DAY); if (list.length < 3) return;
  const base = Math.max(G.base, sim.netPerDay()); s.gale = { at: now + DAY, to: now + DAY + G.long * HOUR, base, price: round(Math.max(G.least, G.hire * base)), list, picks: [], hired: false, fish: false, sent: 0, seen: false, over: false, out: null };
  s.weather = weather(s.weather, s.gale.at, s.gale.to, now); sim._fc = null;
  sim._log('Tomas: The Great Storm comes tomorrow evening.', 'bad'); sim.emit('gale', { state: 'warn' });
}
// The dock where the most is at stake, for boats and for guests, one building, and the lamp. Without guests a second dock with boats takes their place.
function pickList(sim, at) {
  const s = sim.s, base = Math.max(G.base, sim.netPerDay()), docks = s.docks.filter(d => !s.closed.includes(d)), boats = docks.map(d => [d, boatsAt(sim, d, base)]).filter(([, x]) => x.boats.length).sort((x, y) => y[1].loss - x[1].loss), guests = docks.map(d => [d, guestsAt(sim, d, at + G.long * HOUR, base)]).filter(([, x]) => x.loss > 0).sort((x, y) => y[1].loss - x[1].loss);
  const houses = HOUSES.filter(t => sim.level(t) > 0), list = []; if (boats[0]) list.push(`boats:${boats[0][0]}`); if (guests[0]) list.push(`guests:${guests[0][0]}`); else if (boats[1]) list.push(`boats:${boats[1][0]}`);
  if (houses.length) list.push(`house:${sim.pickOne(houses)}`); else if (guests[0] && boats[1]) list.push(`boats:${boats[1][0]}`); if (list.length) list.push('lamp'); return list;
}
// The storm takes its place in the weather. It comes instead of the ordinary ones around it.
function weather(W, at, to, now) {
  const out = []; for (const b of W) { if (b.to <= at || b.from >= to) { out.push(b); continue; } if (b.from < at) out.push({ ...b, to: at }); if (b.to > to) out.push({ ...b, from: to }); }
  for (const b of out) if (b.state === 'storm' && b.from > now && b.from < to + G.rest * DAY) { b.state = b.guess = 'rough'; b.look = 'rain'; }
  out.push({ from: at, to, state: 'storm', guess: 'storm', look: 'storm' }); return out.sort((a, b) => a.from - b.from);
}

/* ---------- what you decide ---------- */
export function whyNotProtect(sim, key) {
  const g = sim.s.gale; if (!open(sim)) return 'It is too late to choose.'; if (!g.list.includes(key)) return 'This is not in danger.';
  return !g.picks.includes(key) && g.picks.length >= teams(sim) ? 'No team is left. Take one away from something else first.' : '';
}
export function protect(sim, key) { if (whyNotProtect(sim, key)) return false; const g = sim.s.gale; g.picks = g.picks.includes(key) ? g.picks.filter(k => k !== key) : [...g.picks, key]; return sim._done(); }
export function whyNotHire(sim) {
  if (!open(sim)) return 'It is too late to choose.'; if (sim.s.gale.hired) return 'You have already hired a team.'; return teams(sim) >= G.most ? 'There are no more teams in town.' : sim._needMoney(sim.s.gale.price);
}
export function hire(sim) { if (whyNotHire(sim)) return false; const g = sim.s.gale; g.hired = true; sim.spend('other', g.price, 'A team for the storm'); return sim._done(); }
export function whyNotFish(sim) { return !open(sim) ? 'It is too late to choose.' : fishers(sim).length ? '' : 'You have no fishing boat with a skipper.'; }
export function setFish(sim, v) { if (whyNotFish(sim)) return false; sim.s.gale.fish = !!v; return sim._done(); }
export function seen(sim) { const g = sim.s.gale; if (!g || g.seen) return false; g.seen = true; return sim._done(); }

/* ---------- the night ---------- */
export function minute(sim, now) {
  const g = sim.s.gale; if (!on(sim)) return;
  if (now === g.at) begin(sim); if (now === g.at + G.hit * HOUR) strike(sim); if (now >= g.to) end(sim, now);
}
function begin(sim) {
  const g = sim.s.gale, all = g.list.map(k => thing(sim, k)).filter(x => !x.on).sort((x, y) => y.loss - x.loss), mine = g.picks.length;
  while (g.picks.length < teams(sim) && all.length) g.picks.push(all.shift().key);                        // a team without a place goes where Tomas sends it: to the dearest thing
  if (g.fish) for (const b of fishers(sim)) { const r = sim._idle(b) && !b.then && sim.openTrips(b)[0]; if (r && sim.prepare(b.id, r)) g.sent++; else if (b.trip) g.sent++; }
  sim.emit('gale', { state: 'here', tomas: g.picks.length - mine });
}
function strike(sim) {
  const s = sim.s, g = s.gale, rows = [];
  for (const key of g.list) {
    const x = thing(sim, key), ok = x.on, row = { key, ok, n: 0, hours: 0, v: 0, rep: 0, who: '' };
    if (x.kind === 'boats') {
      const L = x.boats.filter(b => b.nav.st === 'berth'); row.n = L.length; row.who = (L[0] || s.boats.find(b => dockOf(b) === x.id))?.skipper.name || '';
      if (!ok && L.length) { row.hours = x.hours; for (const b of L) { sim.wearBoat(b, G.wear); if (!b.trip && (!b.busy || b.busy.kind === 'turn')) { b.busy = { kind: 'storm', left: x.hours * HOUR, total: x.hours * HOUR, waiting: false }; b.then = null; b.since = null; } } row.v = x.loss; }
    } else if (x.kind === 'guests') {
      const L = x.guests.filter(v => v.nav.st === 'berth'); row.n = L.length; row.who = L[0]?.name || '';
      if (!ok && L.length) { for (const v of L) v.leaveAt = g.to; row.v = x.loss; if (row.v) sim._bill('other', row.v, 'Guests leave early'); row.rep = Math.min(G.rep.most, L.length * G.rep.guest); sim.addRep(-row.rep); }
    } else if (x.kind === 'house') { const p = s.plots.find(p => p?.type === x.id); row.n = p ? 1 : 0; if (!ok && p) { p.hurt = row.v = Math.max(100, x.loss); sim._fc = null; } }
    else if (ok) { const b = sim.freeBerth('S'), v = b && sim.addVisitor(b, 'sailboat', 1); row.n = 1; row.v = x.gain; row.rep = x.rep; row.who = v ? v.name : 'Little Tern'; sim.earn('visitors', x.gain, 'Thanks of the lost boat'); sim.addRep(x.rep); }
    if (row.v) sim._mark(ok ? row.v : -row.v, ok ? `${row.who} found the way in by your lamp.` : 'The Great Storm hit the harbor.');
    rows.push(row);
  }
  g.out = rows; sim.version++;
}
function end(sim, now) {
  const s = sim.s, g = s.gale; g.over = true; g.seen = false; s.nextGale = now + G.every * DAY - 12 * HOUR; sim._fc = null; sim._log('The Great Storm is over.'); sim.emit('gale', { state: 'over' });
}

/* ---------- a broken building ---------- */
export function whyNotMend(sim, plot) { const p = sim._plot(plot); return !p?.hurt ? 'Nothing is broken here.' : sim._needMoney(p.hurt); }
export function mend(sim, plot) { if (whyNotMend(sim, plot)) return false; const p = sim.s.plots[plot], cost = p.hurt; p.hurt = 0; sim._fc = null; sim.spend('repair', cost, D.BUILDINGS[p.type].label, { plot }); sim.emit('built', { kind: 'mended', id: p.type, plot, level: p.level }); return sim._done(); }

/* ---------- old saves ---------- */
export function older(s) { s.gale ??= null; s.nextGale ??= null; for (const p of s.plots || []) if (p) p.hurt ??= 0; }
