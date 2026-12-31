// The Night of Lights: the opening of the Grand Harbor. Three groups of ships come in thick fog, and every boat of yours is a light that shows them the way. There are lights for about two of the three.
// State: s.lights = null, or { at, to, need, cash, boats, picks, first, more, seen, over, out }. It happens once.
import * as D from './data.js';
import * as GL from './gale.js';
import { CAST } from './content.js';

const DAY = 1440, HOUR = 60, L = D.LIGHTS, round = v => Math.round(v / 100) * 100;
export const GROUPS = Object.keys(L.need);

// From the news until the ships are in.
export const on = sim => !!sim.s.lights && !sim.s.lights.over;
// The fog is here and the boats are out as lights.
export const out = sim => on(sim) && sim.s.now >= sim.s.lights.at;
const turnAt = g => g.at + L.turn * HOUR;
// One may choose until the fog comes, and once more from midnight on.
export const open = sim => on(sim) && (sim.s.now < sim.s.lights.at || sim.s.now >= turnAt(sim.s.lights));

/* ---------- lights ---------- */
export const crewed = sim => sim.s.boats.filter(b => !b.mine && !b.lentUntil);
export const friends = sim => Object.keys(CAST).filter(k => sim.friend(k));
export const lights = sim => (sim.s.lights?.boats ?? crewed(sim).length) + friends(sim).length;
const extra = g => Math.max(1, Math.round(g.base * L.more));
export const need = (g, key) => g.need[key] + (g.more === key ? extra(g) : 0);
const used = g => g.picks.reduce((n, k) => n + need(g, k), 0);
export const free = sim => Math.max(0, lights(sim) - used(sim.s.lights));

// Everything the page needs, or null.
export function view(sim) {
  const g = sim.s.lights; if (!g) return null; const n = lights(sim), left = free(sim), gone = !!sim.s.rival?.gone;
  return { at: g.at, to: g.to, turn: turnAt(g), state: g.over ? 'over' : sim.s.now < g.at ? 'before' : g.turned ? 'turn' : 'night', open: open(sim), seen: g.seen, lights: n, free: left, boats: g.boats ?? crewed(sim).length, friends: friends(sim), extra: extra(g), more: g.more, gone, cash: g.cash, out: g.out,
    groups: GROUPS.map(key => ({ key, on: g.picks.includes(key), need: need(g, key), short: Math.max(0, need(g, key) - left), promised: g.first.includes(key) })) };
}

/* ---------- the calendar ---------- */
// Called every hour: once the Grand Harbor stands, and no Great Storm is on its way, the first evening that is far enough away.
export function hourly(sim, now) {
  const s = sim.s, h = now % DAY / HOUR; if (s.lights || s.finale.stage < D.FINALE.stages || h < 7 || h > 19 || GL.on(sim)) return;
  let at = Math.floor(now / DAY) * DAY + L.hour * HOUR; if (at - now < L.ahead * HOUR) at += DAY;
  const base = crewed(sim).length + 1, N = {}; for (const k of GROUPS) N[k] = Math.max(1, Math.round(base * (k === 'vivian' && s.rival?.gone ? L.alone : L.need[k])));
  s.lights = { at, to: at + L.long * HOUR, base, need: N, cash: round(L.cash * Math.max(D.GALE.base, sim.netPerDay())), boats: null, picks: [], first: [], more: null, turned: false, seen: false, over: false, out: null };
  s.weather = fog(s.weather, at, s.lights.to); sim._fc = null; sim._log('Tomas: The whole coast comes to the opening of the Grand Harbor.', 'good'); sim.emit('lights', { state: 'news' });
}
function fog(W, at, to) {
  const out = []; for (const b of W) { if (b.to <= at || b.from >= to) { out.push(b); continue; } if (b.from < at) out.push({ ...b, to: at }); if (b.to > to) out.push({ ...b, from: to }); }
  out.push({ from: at, to, state: 'fog', guess: 'fog', look: 'fog' }); return out.sort((a, b) => a.from - b.from);
}

/* ---------- what you decide ---------- */
export function whyNotLight(sim, key) {
  const g = sim.s.lights; if (!on(sim)) return 'It is too late to choose.'; if (!open(sim)) return 'The boats are on their way. You can choose again at midnight.'; if (!GROUPS.includes(key)) return 'Nobody waits there.';
  return !g.picks.includes(key) && need(g, key) > free(sim) ? 'You do not have enough lights left.' : '';
}
export function light(sim, key) { if (whyNotLight(sim, key)) return false; const g = sim.s.lights; g.picks = g.picks.includes(key) ? g.picks.filter(k => k !== key) : [...g.picks, key]; return sim._done(); }
export function seen(sim) { const g = sim.s.lights; if (!g || g.seen) return false; g.seen = true; return sim._done(); }

/* ---------- the night ---------- */
export function minute(sim, now) {
  const g = sim.s.lights; if (!on(sim)) return;
  if (now < g.at) { while (g.picks.length && used(g) > lights(sim)) g.picks.pop(); return; }          // a boat has been sold
  if (now >= g.to) return end(sim, now);
  if (g.boats === null) begin(sim); if (!g.turned && now >= turnAt(g)) turn(sim);
  for (const b of crewed(sim)) if (sim._idle(b)) { b.then = null; b.since = null; b.busy = { kind: 'lights', left: g.to - now, total: g.to - g.at, waiting: false }; }
}
// Tomas gives the lights that are left to whoever they are enough for.
function tomas(sim, first = []) { const g = sim.s.lights; let n = 0; for (const k of [...first, ...GROUPS]) if (!g.picks.includes(k) && need(g, k) <= free(sim)) { g.picks.push(k); n++; } return n; }
function begin(sim) {
  const g = sim.s.lights; g.boats = crewed(sim).length; const n = g.picks.length ? 0 : tomas(sim); g.first = [...g.picks]; sim.emit('lights', { state: 'here', tomas: n });
}
// The fog moves over one of the groups you lead. When your free lights are enough, they go there by themselves.
function turn(sim) {
  const g = sim.s.lights; g.turned = true; if (!g.picks.length) return; g.more = sim.pickOne(g.picks); g.seen = false;
  if (used(g) > lights(sim)) g.picks = g.picks.filter(k => k !== g.more); sim.version++; sim.emit('lights', { state: 'turn' });
}
function end(sim, now) {
  const s = sim.s, g = s.lights, R = s.rival; tomas(sim, g.more ? [g.more] : []);
  if (!s.ended) { s.ended = true; sim.addRep(10); }
  g.out = GROUPS.map(key => {
    const ok = g.picks.includes(key), row = { key, ok, left: !ok && g.first.includes(key), v: 0 };
    if (ok && key === 'cruise') { row.v = g.cash; sim.earn('visitors', g.cash, 'The Night of Lights'); sim._mark(g.cash, 'The cruise ships came to the Night of Lights.'); }
    if (ok && key === 'fish') for (const r of Object.keys(D.ROUTES)) if (D.ROUTES[r].lots) sim.addMod('perk', r, 1 + L.fish);
    if (ok && key === 'vivian') { if (!R || R.gone) sim.addRep(L.rep); else { R.strength = Math.max(0, R.strength - L.weaker); R.next = Math.max(R.next, now + L.away * DAY); R.glut = 0; s.black = {}; if (s.flag) { for (const id of [...(s.flag.boats || [])]) sim._offGuard(sim.boat(id)); s.flag = null; } } }
    if (row.left) sim.addRep(-L.broken); return row;
  });
  g.over = true; g.seen = false; s.show = now + 1; sim._fc = null; sim.version++; sim._log('The Grand Harbor is open. The ships are in.', 'good');
  sim.emit('lights', { state: 'over' }); sim.emit('ending', { stats: { ...s.stats } });
}
export function older(s) { s.lights ??= null; }
