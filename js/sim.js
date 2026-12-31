// The rules of the harbor. No page access and no drawing: this file also runs in Node (see tools/bots.mjs).
// All chance comes from s.rng, so the same seed and the same calls give the same harbor.
import { BERTHS, BERTH, PLOTS, DESTS, HULLS } from './layout.js';
import * as N from './nav.js';
import * as GL from './gale.js';
import * as NL from './lights.js';
import * as D from './data.js';
import * as C from './content.js';
import * as B0 from './begin.js';
import { hazards } from './hazards.js';

const AGAIN = C.GUIDE.findIndex(g => g.id === 'again');
const DAY = D.MIN_PER_DAY, HOUR = 60, BLOCK_MIN = 6 * HOUR;   // weather changes every 6 hours at most
const QUEUE = 30;                                         // minutes a trip usually loses at the harbor entrance
const SAVE_KEY = 'harbor-save-v2', BROKEN_KEY = 'harbor-save-v2-broken';
const LEVEL_XP = [0, 0, 6, 15, 30, 50];                    // experience needed for skipper level 1..5
const SIZE_NAME = { S: 'small', M: 'large', L: 'deep' };
const PLACE = { bay: 'in Harbor Bay', isle: 'at Lighthouse Isle', shoal: 'on the Fisher Bank', deep: 'on the Deep Grounds', cove: 'at Palm Cay', gull: 'at Gull Island', coast: 'off the coast', ocean: 'on the open ocean', edge: 'at sea' };
const FLAGGED = ['bay', 'isle', 'shoal', 'deep', 'cove', 'gull'];       // the places Vivian may want
const BUSY_WHY = { turn: 'She is being prepared for the next trip.', fuel: 'She is refuelling.', repair: 'She is in repair.', refit: 'She is being refitted.', storm: 'The storm has damaged her. She is out of work for now.', lights: 'Tonight she is a light for the ships.' };
const HELD = { storm: 'Waiting for the storm to pass', night: 'Waiting for morning, 06:00', empty: 'Waiting for new good trips', black: 'Waiting until Vivian leaves', guard: 'Stands guard at noon', room: 'Leaves room there for your guard', rest: 'Does not sail there, for Tomas' };
const DRY = ['ask', 'other', 'half', 'wait'];                 // what a boat on Repeat does when the good trips of her place are used up: you are asked, another good trip, half pay, or she waits
const RESCUE = ['ask', 'tow', 'limp'];                     // what happens when a boat breaks down: a card, a tug, or home at half speed
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round10 = v => Math.round(v / 10) * 10;
const has = (o, k) => (typeof k === 'string' || typeof k === 'number') && Object.prototype.hasOwnProperty.call(o, k);
const num = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e12;
const emptyLedger = day => ({ day, in: { trips: 0, fish: 0, visitors: 0, contracts: 0, other: 0 }, out: { fuel: 0, repair: 0, wages: 0, upkeep: 0, purchases: 0, interest: 0, other: 0 } });
const lower = t => t[0].toLowerCase() + t.slice(1);
const noMarks = () => ({ best: null, worst: null });
const goods = R => !!R.lots || (!!R.big && !R.pax);       // fish and freight
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

const hhmm = t => { const m = Math.floor(t) % DAY; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const usd = n => { const v = Math.round(Math.abs(n) || 0); return (n < 0 && v ? '-$' : '$') + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

export class Sim {
  constructor({ storage = null, seed = null } = {}) {
    this.storage = storage; this.s = null; this.version = 0; this.speed = 0; this.hasSave = false; this.brokenSave = false;
    this._subs = new Map(); this._movers = []; this._fc = null; this.words = []; this._saveFailed = false; this._fresh();
    let text = null;
    try { text = storage ? storage.getItem(SAVE_KEY) : null; } catch { /* storage blocked: start fresh */ }
    if (text) {
      const s = readSave(text);
      if (s) { this.s = s; this.hasSave = true; this._freshWords(); }
      else { this.brokenSave = true; try { storage.setItem(BROKEN_KEY, text); } catch { /* cannot keep a copy */ } }
    }
    if (!this.s) this.newGame('standard', seed);
  }

  /* ================= game, clock, events ================= */
  // hands = true: the beginning "From nothing", see begin.js. The bots and the tests use the ordinary start.
  newGame(difficulty = 'standard', seed = null, hands = false) {
    this.helm = null; this.words = []; this._fresh();
    const first = seed === null || !Number.isFinite(+seed) ? Math.floor(Math.random() * 2147483647) : Math.trunc(+seed) | 0;
    const now = D.START.minute;
    const s = this.s = {
      v: 2, tanks: 2, seed: first, rng: first, difficulty: has(D.DIFFICULTY, difficulty) ? difficulty : 'standard',
      now, money: D.START.money, loan: 0, due: 0, earned: 0, rep: D.START.rep, tier: 1, nextId: 1,
      boats: [], visitors: [], docks: ['s1'], dockWork: {}, closed: [],
      plots: PLOTS.map(() => null), weather: [],
      sea: Object.fromEntries(Object.keys(D.ROUTES).map(r => [r, Math.round(D.ROUTES[r].grow * 1.5)])), black: {},                 // good trips waiting, places where Vivian sits and until when
      asks: [], picks: 0, tomas: false, door: null, flag: null,
      fish: { price: D.FISH.base, stock: 0, sellAbove: D.FISH.base },
      contracts: { offers: [], active: [], done: 0, failed: 0, row: 0 }, records: { trip: 0, day: 0, row: 0, from: 3 }, cards: [], rescue: 'ask', dry: { rule: 'ask', day: 0, how: {} }, call: null, lastCall: 0, crew: [], exam: null, rival: null, busy: null, wish: null, week: [noWeek()],
      invest: { gull: null, verran: null }, finale: { stage: 0, left: 0, contracts: 0 }, mods: [],
      tally: {},                                           // income per route, today first, at most 5 days (Vivian reads it)
      marks: [noMarks(), noMarks()],                       // the best and the worst thing of today and of yesterday
      ledger: { today: emptyLedger(1), days: [] }, stats: { trips: 0, lots: 0, visitors: 0, happy: 0, big: 0, turned: 0, deals: 0, incidents: 0, contracts: 0 },
      guide: { step: 0, off: false, fuel: false, repair: false, again: false }, service: { fuel: null, repair: null, sea: null }, tips: [], lentAt: null, lastEvent: 0, ended: false, log: [],
      people: {}, album: {}, sets: [], told: {}, sight: null, show: null, lastTale: 0, lastSight: 0, lastRare: 0, lead: null, hands: null, past: null, gale: null, nextGale: null, lights: null,
    };
    const b = this._makeBoat('motorboat', 's1.0', true); b.name = 'Sandpiper'; b.condition = 80; b.livery = 0; b.nav = { st: 'berth' };
    s.boats.push(b);
    s.weather.push({ from: 0, to: 1.5 * DAY, state: 'calm', guess: 'calm', look: 'clear' });
    this._extendWeather();
    this._renewCrew(); this._easyOffers(); this._renewOffers();
    if (hands) B0.begin(this);
    this.speed = 0; this._fc = null; this.version++;
    this.emit('reset', {}); this.emit('speed', { speed: 0 });
  }
  save() {
    if (!this.storage) return false;
    try { this.storage.setItem(SAVE_KEY, JSON.stringify(this.s)); return true; }
    catch { if (!this._saveFailed) { this._saveFailed = true; this.emit('notice', { text: 'This browser does not allow saving.', kind: 'bad', at: null }); } return false; }
  }
  exportText() { return JSON.stringify(this.s); }
  importText(text) {
    if (typeof text !== 'string' || !text.trim()) return 'Paste the saved text first.';
    const s = readSave(text.trim());
    if (!s) return 'This text is not a complete Harbor save.';
    this.s = s; this.helm = null; this.words = []; this._fresh(); this.speed = 0; this._fc = null; this.version++; this._freshWords();
    this.emit('reset', {}); this.emit('speed', { speed: 0 }); this.save();
    return '';
  }
  // The daylight passes slower than the night, so that there is time to look and to decide. The beginning keeps its own pace.
  pace() { const h = this.s.now / HOUR % 24; return this.s.hands || h < 6 || h >= 20 ? 1 : D.DAYLIGHT; }
  setSpeed(v) { if (!D.SPEEDS.includes(v) || v === this.speed) return; this.speed = v; this.emit('speed', { speed: v }); }
  tick(realSeconds) {
    if (!this.speed || !(realSeconds > 0) || this.s.hands?.scene) return;       // time stands still while somebody talks
    this._run(this.speed * N.MIN_PER_SEC * this.pace() * Math.min(0.25, realSeconds), true);
  }
  advance(minutes) { if (minutes > 0 && Number.isFinite(minutes)) this._run(minutes, false); }
  _run(minutes, live) {
    const s = this.s, target = s.now + minutes;
    while (Math.floor(s.now) < Math.floor(target)) {
      s.now = Math.floor(s.now) + 1; this._step(s.now);
      if (this.s !== s) return;                            // a listener loaded another game
      if (live && !this.speed) return;                     // a listener paused the game (urgent card)
    }
    s.now = target;
  }
  on(name, fn) {
    if (!this._subs.has(name)) this._subs.set(name, new Set());
    this._subs.get(name).add(fn); return () => this._subs.get(name).delete(fn);
  }
  emit(name, data) {
    this.version++;
    const set = this._subs.get(name); if (!set) return;
    for (const fn of [...set]) try { fn(data); } catch (e) { console.error(`Listener for "${name}" failed:`, e); }
  }
  _done() { this._guide(); this.version++; this.emit('change', {}); return true; }

  /* ================= chance ================= */
  rand() {
    const s = this.s; s.rng = (s.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(s.rng ^ s.rng >>> 15, 1 | s.rng); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  pickOne(list) { return list[Math.floor(this.rand() * list.length)]; }
  _int(a, b) { return a + Math.floor(this.rand() * (b - a + 1)); }
  _id(prefix) { return prefix + this.s.nextId++; }

  /* ================= small helpers shared with content.js ================= */
  say(text, kind = 'info', at = null) { this._log(text, kind); this.emit('notice', { text, kind, at }); }
  _log(text, kind = 'info') { const L = this.s.log; L.unshift({ t: this.s.now, text, kind }); if (L.length > 40) L.length = 40; }
  _tip(key) { const s = this.s; if (s.tips.includes(key) || this.learning()) return; s.tips.push(key); this._log(C.TIPS[key]); this.emit('tip', { key, text: C.TIPS[key] }); }
  // Something new is explained once, in one spoken line, by somebody who would say it.
  _intro(key) {
    const s = this.s, I = C.INTROS[key]; if (s.tips.includes(key)) return false; s.tips.push(key);
    const line = { face: I.who, name: C.CAST[I.who].name, text: typeof I.text === 'function' ? I.text(this) : I.text };
    this.words.push(line); this._log(`${line.name}: ${line.text}`); this.emit('word', { ...line, intro: key }); return true;
  }
  _intros(now) {
    const s = this.s, B = s.boats, h = now / HOUR % 24, led = s.guide.off || s.guide.step >= C.GUIDE.length; if (h < 6 || h > 20 || this.learning()) return;
    // What cannot wait is said within the hour, everything else at 06:00, 10:00, 14:00 or 18:00 and never beside an open card, so that there is time for one thing after the other.
    const soon = { flag: s.flag && !s.flag.let, storm: B.length > 0 && this.stormAhead(), rough: led && this.roughAhead() && B.some(b => this._able(b).some(r => D.ROUTES[r].far)) };
    const calm = h % 4 !== 2 || s.cards.length ? {} : { guests: s.asks.length > 0, jobs: s.contracts.offers.some(c => c.aim), stars: s.contracts.done > 0, sea: !s.past || h === 6, turn: led && !s.guide.again && this.waiting().length > 0, menu: led, money: h === 6 && s.ledger.days.length > 0, goals: s.tier >= 2,
      repeat: this.mayRepeat() && B.some(b => !b.mine) && !B.some(b => b.order.repeat), dock: s.tier >= D.DOCKS.s2.tier && s.docks.length === 1 && !Object.keys(s.dockWork).length && !this.freeBerth('S'),
      office: s.tier >= D.BUILDINGS.office.tier && B.length > 1 && !s.plots.some(p => p?.type === 'office'), people: Object.values(s.people).reduce((n, p) => n + p.picks.length, 0) > (s.past ? 2 : 0),
      front: s.asks.some(a => has(D.BUILDINGS, a.wish)) || s.plots.filter(p => p && p.level > 0).length >= 2, name: s.tier >= 2 && s.rep >= 2 * D.GUESTS.fame, fish: B.some(b => b.type === 'fishing'),
      service: s.tier >= D.SERVICE.tier && B.length > 2 && s.stats.trips > 24 && s.service.fuel === null && s.service.repair === null && this.level('fuel') + this.level('workshop') > 0, clean: s.tier >= D.SERVICE.tier && (s.stats.hits || 0) > 1 && s.service.sea === null,
      bold: s.contracts.done >= D.BOLD.after && s.contracts.offers.some(c => this.mayBold(c)),
      refit: led && !B.some(b => b.refit) && this.worker()?.trips > 9 && s.money > 3 * this._refitCost(this.worker(), 'engine') };
    for (const due of [soon, calm]) for (const k of Object.keys(due)) if (due[k] && this._intro(k)) return;
  }
  // Seen, read or closed: it is not shown again by itself.
  heard(key) { if (!this.s.tips.includes(key)) { this.s.tips.push(key); this.version++; } }
  // The boats the first words speak of: one at the dock without a skipper, and the one with the most trips.
  alone() { return this.s.boats.find(b => b.mine && b.nav.st === 'berth' && !b.busy) || null; }
  worker() { return this.s.boats.reduce((a, b) => !b.mine && b.trips > (a?.trips || 0) ? b : a, null); }
  // Remembers the best and the worst thing of a day. v = what it was worth.
  _mark(v, text, day = 0) { const m = this.s.marks[day], k = v > 0 ? 'best' : 'worst'; if (v && (!m[k] || Math.abs(v) > Math.abs(m[k].v))) m[k] = { v, text }; }
  // Above 50 points good news counts for less and less, so a top reputation has to be kept up.
  repGain(v) { const r = this.s.rep; return v > 0 && r > D.REP.easy ? v * (100 - r) / (100 - D.REP.easy) : v; }
  addRep(v) { const s = this.s; s.rep = clamp(s.rep + this.repGain(v), 5, 100); }
  addMod(key, route, value, minutes = null, uses = null) { this.s.mods.push({ key, route, value, until: minutes === null ? null : this.s.now + minutes, uses }); }
  _factor(key) { let f = 1; for (const m of this.s.mods) if (m.key === key) f *= m.value; return f; }
  _extra(key, route = null) { let n = 0; for (const m of this.s.mods) if (m.key === key && m.route === route) n += m.value; return n; }
  wearBoat(b, points) { b.condition = clamp(b.condition - points, 5, 100); }
  placeName(b) { return PLACE[b.nav.dest] || 'at sea'; }

  // Income. `counts` = part of the lifetime earnings that decide the next tier.
  earn(category, amount, reason, ref = {}, counts = true) {
    amount = Math.round(amount); if (!amount) return 0;
    const s = this.s; s.money += amount; s.ledger.today.in[category] += amount; if (counts) s.earned += amount;
    this.emit('money', { amount, reason, ...ref }); return amount;
  }
  spend(category, amount, reason, ref = {}) {
    amount = Math.round(amount); if (!amount) return;
    this.s.money -= amount; this.s.ledger.today.out[category] += amount;
    this.emit('money', { amount: -amount, reason, ...ref });
  }
  // A cost that cannot be refused: what does not fit in the overdraft becomes debt.
  _bill(category, amount, reason) { this.spend(category, amount, reason); this._spill(); }
  _spill() { const s = this.s, floor = -this._overdraft(); if (s.money < floor) { s.loan += floor - s.money; s.money = floor; s.due = Math.max(s.due, Math.ceil(s.loan / D.LOAN.parts)); } }
  _overdraft() { return this.dailyCost() + 500; }
  _tally(key, amount) { const T = this.s.tally; if (!T[key]) T[key] = [0]; T[key][0] += amount; }
  _tallySum(key) { return (this.s.tally[key] || []).reduce((a, b) => a + b, 0); }

  /* ================= vessels: looking things up ================= */
  boat(id) { for (const b of this.s.boats) if (b.id === id) return b; return null; }
  visitor(id) { for (const v of this.s.visitors) if (v.id === id) return v; return null; }
  mover(id) { return this.boat(id) || this.visitor(id); }
  movers() { const M = this._movers, s = this.s; M.length = 0; for (const b of s.boats) M.push(b); for (const v of s.visitors) M.push(v); return M; }
  day() { return Math.floor(this.s.now / DAY) + 1; }
  clock() { return hhmm(this.s.now); }
  _boatAt(berth) { for (const b of this.s.boats) if (b.berth === berth) return b; return null; }
  _visitorAt(berth) { for (const v of this.s.visitors) if (v.berth === berth) return v; return null; }
  _berthOpen(id) { const d = BERTH[id]?.dock; return !!d && this.s.docks.includes(d) && !this.s.closed.includes(d); }
  berths() { return BERTHS.map(b => ({ id: b.id, dock: b.dock, size: b.size, open: this._berthOpen(b.id), boat: this._boatAt(b.id)?.id ?? null, visitor: this._visitorAt(b.id)?.id ?? null })); }
  _free(b) { return this._berthOpen(b.id) && !this._boatAt(b.id) && !this._visitorAt(b.id); }
  freeBerths(size) { return BERTHS.filter(b => b.size === size && this._free(b)).map(b => b.id); }
  freeBerth(size) { return this.freeBerths(size)[0] ?? null; }
  _idle(b) { return b.nav.st === 'berth' && !b.trip && !b.busy && !this.tows(b); }
  // Your own tug while she fetches the boat that you steer.
  tows(b) { return !!this.helm?.tug && this.helm.tug === b.id; }
  // The tug is called: which one comes is settled now, and so is the price.
  callTug() { if (!this.helm || this.s.hands || this.helm.tug !== undefined) return; this.helm.tug = C.CARDS.breakdown.tug(this)?.id ?? null; this.version++; }
  _whyBusy(b) {
    if (!b) return 'That boat is not in your harbor.';
    if (b.mine && this.s.hands) return 'You sail her yourself.'; if (this.helm?.boat === b.id) return 'You are at the wheel.';
    if (b.trip) return b.trip.helps ? 'She is helping another boat.' : 'She is already on a trip.';
    if (b.nav.st !== 'berth') return 'She is still on her way in.'; if (this.tows(b)) return 'She is helping another boat.';
    return b.busy ? BUSY_WHY[b.busy.kind] : '';
  }

  /* ================= buildings and prices ================= */
  building(type) { const P = this.s.plots; for (let i = 0; i < P.length; i++) if (P[i] && P[i].type === type) return { plot: i, level: P[i].level, hurt: P[i].hurt }; return null; }
  level(type) { for (const p of this.s.plots) if (p && p.type === type) return p.hurt ? 0 : p.level; return 0; }          // nothing while it is broken
  _perk(type, field, none = 0) { const l = this.level(type); return l ? D.BUILDINGS[type][field][l - 1] : none; }
  contractSlots() { return D.JOBS.slots; }
  jobsTaken() { return this.s.contracts.active.filter(c => c.aim !== 'exam').length; }          // the test of the town takes no place
  // How many clients ask in the morning. One of them can be chosen.
  clients() { return this._perk('office', 'clients', D.PAIR.clients); }
  // A building helps the docks right in front of its plot.
  front(type, dock) { const b = this.building(type); return !!b && b.level > 0 && !b.hurt && has(D.FRONT, dock) && D.FRONT[dock].includes(b.plot); }
  frontOf(dock) { return has(D.FRONT, dock) ? D.FRONT[dock].map(i => this.s.plots[i]).filter(p => p && p.level > 0 && !p.hurt).map(p => p.type) : []; }
  _helps(type, route) { const R = D.ROUTES[route]; return type === 'warehouse' ? goods(R) : type === 'restaurant' ? !!R.pax && route !== 'gull' : type === 'terminal' ? route === 'gull' : type === 'office' && this._forJob(route); }
  // Does a contract ask for this trip?
  _forJob(route) { return this.s.contracts.active.some(c => c.kind === 'catch' ? !!D.ROUTES[route].lots : c.route === route); }
  placement(type, plot) {
    const good = [], bad = []; if (!has(D.BUILDINGS, type) || !PLOTS[plot]) return { good, bad }; const text = C.FRONT_TEXT[type]; if (!text) return { good: ['Works the same on every plot'], bad };
    for (const d of Object.keys(D.FRONT)) {
      if (!D.FRONT[d].includes(plot)) continue; const name = D.DOCKS[d].label, size = BERTHS.find(b => b.dock === d).size, sails = { restaurant: 'makes day trips or charters', terminal: 'sails to the island', warehouse: 'brings fish or freight' }[type];
      if (sails && !Object.values(D.BOATS).some(T => T.size === size && T.routes.some(r => this._helps(type, r)))) { bad.push(`${name}: no boat there ${sails}`); continue; }
      good.push(`${name}: ${lower(text)}`); if (!this.s.docks.includes(d)) bad.push(`${name} is not built yet`);
    }
    return { good, bad };
  }
  price(kind, id) {
    if (kind === 'boat' && has(D.BOATS, id)) return Math.round(D.BOATS[id].price * (this.level('boatyard') ? D.BUILDINGS.boatyard.buy : 1));
    if (kind === 'dock' && has(D.DOCKS, id)) return D.DOCKS[id].cost;
    if (kind === 'building' && has(D.BUILDINGS, id)) { const b = this.building(id); return D.BUILDINGS[id].cost[b ? Math.max(1, b.level) : 0] ?? 0; }
    return 0;
  }
  _refitCost(b, kind = '') { return Math.round(D.BOATS[b.type].price * (kind === 'tank' ? D.BIG_TANK.price : 0.25) * (this.level('boatyard') ? D.BUILDINGS.boatyard.refit : 1)); }
  refuelCost(boatId) { const b = this.boat(boatId); if (b && this.s.hands) return this.s.hands.fueled ? Math.max(0, Math.min(Math.floor(this.s.money), Math.round((D.tankOf(b) - b.fuel) * this._fuelPrice()))) : 0; return b ? Math.round(Math.max(0, D.tankOf(b) - b.fuel) * this._fuelFor(b.berth)) : 0; }
  _fuelFor(berth) { return this.front('fuel', BERTH[berth].dock) ? 0 : this._fuelPrice(); }
  _fuelPrice() { return D.FUEL_PRICE * (1 - this._perk('fuel', 'discount')) * this._factor('fuelprice'); }
  _pointPrice(b) { return D.BOATS[b.type].repair * (1 - this._perk('workshop', 'discount')) * (this.s.hands ? B0.CARE.price : 1); }
  repairCost(boatId) { const b = this.boat(boatId); if (!b) return 0; const cost = Math.round((100 - b.condition) * this._pointPrice(b)), H = this.s.hands; return H && H.step === 4 && !H.mended ? Math.min(cost, Math.max(0, Math.floor(this.s.money) - B0.CARE.lamp)) : cost; }
  resale(boatId) { const b = this.boat(boatId); return b ? round10(D.BOATS[b.type].price * D.BUILDINGS.boatyard.resale * (0.4 + 0.6 * b.condition / 100)) : 0; }
  _wageOf(type, k) { return Math.round((60 + 40 * k.level) * D.BOATS[type].wage * (k.flaw === 'dear' ? 1.2 : 1)); }
  _wage(b) { return b.mine ? 0 : this._wageOf(b.type, b.skipper); }
  wage(boatId) { const b = this.boat(boatId); return b ? this._wage(b) : 0; }
  _staff() { let n = 0; for (const p of this.s.plots) if (p && p.level) n += D.BUILDINGS[p.type].staff * p.level; return n; }
  _dockUpkeep() { let n = 0; for (const d of this.s.docks) if (!this.s.closed.includes(d)) n += D.DOCKS[d].upkeep; return n; }
  dailyCost() { let n = this._staff() + this._dockUpkeep(); for (const b of this.s.boats) n += this._wage(b) + D.BOATS[b.type].upkeep; return n; }
  // What the next 06:00 will take, as things stand now. For the Money panel.
  nextBill() { const s = this.s, wages = s.boats.reduce((n, b) => n + this._wage(b), 0), upkeep = this.dailyCost() - wages, loan = Math.min(s.due, s.loan); return { wages, upkeep, loan, sum: wages + upkeep + loan }; }
  // Running result of a day. Purchases, grants and boat sales are left out, so the figure shows what the harbor itself earns.
  _result(l) { return l.in.trips + l.in.fish + l.in.visitors + l.in.contracts - l.out.fuel - l.out.repair - l.out.wages - l.out.upkeep - l.out.interest - l.out.other; }
  netPerDay() {
    const days = this.s.ledger.days.slice(0, 3), list = days.length ? days : [this.s.ledger.today];
    let n = 0; for (const l of list) n += this._result(l);
    return Math.round(n / list.length);
  }
  fuelPerDay() { const days = this.s.ledger.days.slice(0, 3); let n = 0; for (const l of days) n += l.out.fuel; return days.length ? Math.round(n / days.length) : 0; }
  loanOffer() { const get = D.LOAN.offer[this.s.tier], back = Math.round(get * D.LOAN.cost); return { get, back, part: Math.ceil(back / D.LOAN.parts), parts: D.LOAN.parts }; }

  /* ================= routes ================= */
  // Good trips that come back to a place every morning.
  grows(route) {
    if (!has(D.ROUTES, route)) return 0;
    const s = this.s, V = s.invest; let g = D.ROUTES[route].grow + (s.rival && s.rival.gone ? 1 : 0) + this._extra('sea', route);
    if (route === 'shoal' && this.friend('tomas')) g++;
    if (route === 'cove') g += this._perk('restaurant', 'coveQ') + (V.gull === 'resort' ? 1 : 0);
    if (route === 'deep' && V.gull === 'fishery') g += 2;
    if (route === 'gull') g += this._perk('terminal', 'gullQ') + (V.verran === 'cruise' ? 1 : 0);
    if (route === 'coast') g += this._perk('warehouse', 'coastQ') + (V.verran === 'freight' ? 1 : 0);
    if (route === 'ocean') g += this._perk('warehouse', 'oceanQ');
    return g;
  }
  // A person whose story is told is a friend of the harbor, and helps it for good.
  friend(who) { return this.s.people[who]?.picks.length > 3; }                    // from the fourth chapter on; the fifth belongs to the old story
  // Guests in port who brought this present.
  gifts(kind) { let n = 0; for (const v of this.s.visitors) if (v.gift === kind && v.nav.st === 'berth') n++; return n; }
  seaMax(route) { return D.SEA.max * this.grows(route) + D.SEA.gift * this.gifts(route); }
  // What the next morning brings when `have` good trips are left tonight: the more are left, the more come back.
  _regrow(route, have) {
    const s = this.s, now = s.now, six = Math.floor((now - 6 * HOUR) / DAY) * DAY + DAY + 6 * HOUR, back = s.black[route];
    if (back) return back > six ? 0 : this.grows(route);
    return Math.max(0, Math.min(this.seaMax(route) - have, Math.round(this.grows(route) * (D.SEA.back + D.SEA.more * have)) + D.SEA.gift * this.gifts(route)));
  }
  addSea(route, n) { const s = this.s; if (!s.black[route]) s.sea[route] = Math.min(Math.max(this.seaMax(route), s.sea[route]), s.sea[route] + n); }
  // Good trips nobody has the order for yet.
  free(route, b = null) { let n = this.s.sea[route] || 0; for (const x of this.s.boats) if (x !== b && x.nav.st === 'berth' && x.trip && !x.trip.helps && !x.trip.guard && x.trip.route === route) n--; return Math.max(0, n); }
  sea(route) {
    if (!has(D.ROUTES, route)) return null; const s = this.s, free = this.free(route);
    return { route, label: D.ROUTES[route].label, place: DESTS[D.ROUTES[route].dest].label, have: s.sea[route], free, max: this.seaMax(route), grow: this.grows(route), gifts: this.gifts(route), tomorrow: this._regrow(route, free), full: free >= this.seaMax(route), black: s.black[route] || null, busy: s.busy && s.busy.route === route && s.busy.to > s.now ? { ...s.busy, on: s.now >= s.busy.from, why: C.BUSY[route], short: `${s.now < s.busy.from ? 'Busy tomorrow' : 'Busy'}: +${Math.round((D.BUSY.pay - 1) * 100)}%`, more: Math.round((D.BUSY.pay - 1) * 100), text: `${s.now < s.busy.from ? 'Busy from tomorrow' : s.busy.to - s.now > DAY ? 'Busy today and tomorrow' : 'Busy, last day'}: +${Math.round((D.BUSY.pay - 1) * 100)}%` } : null,
      boats: s.boats.filter(b => D.BOATS[b.type].routes.includes(route)).length };
  }
  // A contract asks for its own trips: those are paid in full, as long as the boats already under way do not cover them.
  _jobWants(route, b = null) {
    let under = 0; for (const x of this.s.boats) if (x !== b && x.trip && !x.trip.helps && !x.trip.guard && !x.trip.recalled && x.trip.route === route) under++;
    return this.s.contracts.active.some(c => c.route === route && under < c.need - c.have);
  }
  demand(route, b = null) { return this.free(route, b) > 0 || this._jobWants(route, b) ? 1 : D.SEA.thin; }
  _pace(b) { const lame = b.trip && (b.trip.trouble || b.trip.tow); return (lame ? 1 : HULLS[b.type].quick || 1) / (1 - D.SKILL.pace * (b.skipper.level - 1)) / (b.refit === 'engine' ? 0.85 : 1) * (this.wx().state === 'fog' ? 0.77 : 1) / (b.skipper.flaw === 'slow' ? 1.08 : 1); }
  _leg(b, dest, dir) { return N.legMinutes(b.type, b.berth, dest, Math.floor(DESTS[dest].slots.length / 2), dir, this._pace(b)); }
  _minutes(b, routeId) { const r = D.ROUTES[routeId]; return this._leg(b, r.dest, 'out') + r.work / this._pace(b) + this._leg(b, r.dest, 'back'); }
  _fuelUse(b, routeId) { return D.ROUTES[routeId].fuel * (b.skipper.trait === 'thrifty' ? 0.8 : 1) * (b.skipper.flaw === 'thirsty' ? 1.15 : 1); }
  _wearUse(b, routeId, state) { return D.ROUTES[routeId].wear * C.WEATHER[state].wear * (b.refit === 'hull' ? 0.6 : 1) * (b.skipper.trait === 'mechanic' ? 0.75 : 1) * (b.skipper.flaw === 'roughhand' ? 1.2 : 1); }
  _roughPay(route, state) { const R = D.ROUTES[route]; if (state === 'storm' && R.lots) return this.stormFish(); return state !== 'rough' || !R.far ? 1 : R.lots ? D.ROUGH.fish : 1 - (1 - (R.pax ? D.ROUGH.pax : D.ROUGH.freight)) * (this.level('lighttower') ? D.BUILDINGS.lighttower.rough : 1); }
  // The buildings that make this trip pay more from her dock, and how much they add together.
  _frontBy(berth, route) { return D.FRONT[BERTH[berth].dock].map(i => this.s.plots[i]).filter(p => p && p.level > 0 && !p.hurt && this._helps(p.type, route)); }
  _frontPay(b, route) { return this._frontBy(b.berth, route).reduce((f, p) => f + D.HELP[p.type][p.level - 1] - 1, 1); }
  _giftPay(route) { return 1 + D.GUESTS.pay * ((route === 'cove' ? this.gifts('charter') : 0) + (D.ROUTES[route].pax ? this.gifts('pax') : 0)); }
  // A busy place pays more for every trip that leaves while it is busy.
  crowd(route) { const B = this.s.busy; return B && B.route === route && this.s.now >= B.from && this.s.now < B.to ? D.BUSY.pay : 1; }
  // Names the next busy place in the morning, one day ahead. Never the same place twice in a row, and none where Vivian is or will be.
  _nameBusy(now) {
    const s = this.s, last = s.busy; if (s.tier < D.BUSY.tier || (last && now < last.to + (D.BUSY.rest - 1) * DAY)) return;
    const open = Object.keys(D.ROUTES).filter(r => D.ROUTES[r].tier <= s.tier && r !== last?.route && !s.black[r] && (!s.flag || s.flag.deal || s.flag.route !== r) && s.boats.some(b => D.BOATS[b.type].routes.includes(r))); if (!open.length) return;
    const route = this.pickOne(open), from = now + DAY; s.busy = { route, from, to: from + D.BUSY.days * DAY };
    this.words.push({ face: 'tomas', name: C.CAST.tomas.name, text: `${C.BUSY[route]}. ${C.tripNames(route)} pay ${Math.round((D.BUSY.pay - 1) * 100)}% more tomorrow and the day after.` }); this._log(`${C.tripNames(route)} pay ${Math.round((D.BUSY.pay - 1) * 100)}% more tomorrow and the day after.`, 'good');
  }
  _payFactor(b, routeId, state) {
    const k = b.skipper.trait; let f = this._roughPay(routeId, state) * this._frontPay(b, routeId) * this._giftPay(routeId);
    f *= 1 + D.SKILL.pay * (b.skipper.level - 1); if (b.refit === 'comfort') f *= 1.2;
    for (const p of this.s.mods) if ((p.key === 'perk' || p.key === 'thanks') && p.route === routeId) f *= p.value;
    if (D.ROUTES[routeId].pax && k === 'charming') f *= 1.12; if (D.ROUTES[routeId].pax && b.skipper.flaw === 'gruff') f *= 0.92;
    if (D.ROUTES[routeId].lots && k === 'fishnose') f *= 1.18; if (D.ROUTES[routeId].lots && b.skipper.flaw === 'impatient') f *= 0.9;
    return f * D.DIFFICULTY[this.s.difficulty].pay;
  }
  // Pay promised for the next departures on a route (events). Boats that already wait to leave use it up first.
  _bonus(routeId, b) {
    let ahead = 0, f = this.crowd(routeId); for (const x of this.s.boats) if (x !== b && x.trip && !x.trip.helps && !x.trip.guard && x.trip.route === routeId && x.nav.st === 'berth') ahead++;
    for (const m of this.s.mods) if (m.key === 'pay' && m.route === routeId && (m.uses === null || m.uses > ahead)) f *= m.value; return f;
  }
  _takeBonus(routeId) { let f = this.crowd(routeId); for (const m of this.s.mods) if (m.key === 'pay' && m.route === routeId && m.uses !== 0) { f *= m.value; if (m.uses !== null) m.uses--; } return f; }
  _risk(b, state) {
    if (this.s.now < 2 * DAY) return 0;
    let p = C.WEATHER[state].risk + Math.max(0, 60 - b.condition) / 100;
    p *= D.SKILL.risk ** (b.skipper.level - 1); if (b.skipper.trait === 'steady') p *= 0.5; if (b.skipper.flaw === 'careless') p *= 1.4; if (b.refit === 'hull') p *= 0.6;
    if (this.level('lighttower')) p *= D.BUILDINGS.lighttower.incidents;
    return clamp(p, 0, 1);
  }
  // A trip she may start although the tank is too low to finish it. Then a tug has to fetch her.
  // Low means: not enough for what she is doing or does next. At sea that is the rest of this trip; in port the trips she repeats, or else the shortest one she knows.
  fuelLow(b) {
    const t = b.trip; if (t && !t.helps && !t.guard && b.nav.st !== 'berth') return b.fuel < this._fuelUse(b, t.route) * (b.nav.st === 'out' ? t.recalled ? 0.9 : 1 : b.nav.st === 'work' ? 0.5 : 0.05) - 0.01 || !!t.trouble?.dry;
    const able = this._able(b); return b.order.repeat && b.order.route && this.mayRepeat() ? this._orderRoutes(b).some(r => this.short(b, r)) : able.length ? able.every(r => this.short(b, r)) : b.fuel < D.tankOf(b) * 0.25;
  }
  // Enough for the trip, but not if a rock tears the tank.
  tight(b, routeId) { return !this.clean() && !this.short(b, routeId) && b.fuel < this._fuelUse(b, routeId) + D.tankOf(b) * D.HIT.leak[1]; }
  short(b, routeId) { return b.fuel < this._fuelUse(b, routeId) - 0.01; }
  towCost(b, dry = false) { return round10(Math.max(D.TOW.least, D.TOW.share * D.BOATS[b.type].price) * (dry ? D.TOW.dry : 1)); }
  // How likely she hits something out there. Good skippers see it in time.
  hitChance(b, routeId, state = this.wx().state) { return this.clean() ? 0 : D.HIT.chance[b.skipper.level] * (D.ROUTES[routeId].far ? D.HIT.far : 1) * (['rough', 'fog', 'storm'].includes(state) ? D.HIT.rough : 1); }
  // The cleaning boats are at work. A trip at the wheel that began in clean water ends in clean water.
  clean() { return this.serviceOn('sea') || !!this.helm?.clean; }
  hazards() { const s = this.s, H = s.hands, day = this.day(), clean = this.clean(), key = `${s.seed}|${day}|${H ? H.step : 9}|${clean}`; if (this._hz?.key !== key) this._hz = { key, list: clean || (H && H.step < 4) ? [] : hazards(s.seed, day, H ? 3 : 8, H ? 1 : 3) }; return this._hz.list; }
  _paxOpen() { const h = this.s.now / HOUR % 24; return h >= D.PAX_HOURS[0] && h < D.PAX_HOURS[1]; }
  _immune(b) { return b.refit === 'hull' || b.skipper.trait === 'stormhand' || this.level('lighttower') > 0 && !GL.on(this); }          // the Great Storm is too strong for the light
  // What fish pays in a storm, and how many fishing boats are damaged in it.
  stormFish() { return GL.on(this) ? D.GALE.fish : D.STORM.fish; }
  _stormHurt() { return GL.on(this) ? D.GALE.hurt : D.STORM.hurt; }
  // Fishing boats work through a storm: paid in full, at their own risk.
  _braves(route) { return !!D.ROUTES[route].lots; }
  // When she would tie up again, with the usual wait at the entrance.
  _homeAt(b, routeId) { return this.s.now + this._minutes(b, routeId) + QUEUE; }
  // The first storm the forecast shows between now and `spare` minutes after her return, or null.
  _stormFor(b, routeId, spare = 0) {
    const from = this.s.now, home = this._homeAt(b, routeId) + spare;
    for (const w of this.forecast()) if (w.state === 'storm' && w.from < home && w.to > from) return { from: Math.max(w.from, from), sure: w.sure };
    return null;
  }
  // The next storm that is certain.
  stormAhead() { return this.forecast().find(w => w.sure && w.state === 'storm' && w.from > this.s.now) || null; }
  roughAhead() { return this.forecast().find(w => w.sure && w.state === 'rough' && w.from > this.s.now && w.from - this.s.now <= 12 * HOUR) || null; }
  // What a trip would bring if she left now. notes: the reasons behind the number, the weightiest first.
  quote(boatId, routeId) {
    const b = this.boat(boatId), r = has(D.ROUTES, routeId) ? D.ROUTES[routeId] : null, s = this.s;
    if (!b || !r || !D.BOATS[b.type].routes.includes(routeId)) return { route: routeId, label: r ? r.label : '', why: 'This boat cannot sail that route.', minutes: 0, seconds: 0, home: 0, pay: [0, 0], bonus: 1, fuelCost: 0, wearCost: 0, net: [0, 0], perHour: 0, demand: 0, free: 0, grow: 0, storm: null, risk: 0, riskWord: 'Low', notes: [] };
    const minutes = this._minutes(b, routeId), home = this._homeAt(b, routeId), there = s.now + this._leg(b, r.dest, 'out') + 10, state = (this.forecast().find(w => w.to > there) || this.wx()).state;
    const storm = this._immune(b) ? null : this._stormFor(b, routeId), free = this.free(routeId, b), demand = this.demand(routeId, b), bonus = this._bonus(routeId, b), f = this._payFactor(b, routeId, state) * demand * bonus * (storm && storm.sure && !this._braves(routeId) ? D.STORM.pay : 1);
    const base = r.lots ? r.lots.map(n => n * this.fishPrice()) : [r.pay, r.pay], pay = [round10(base[0] * f * 0.95), round10(base[1] * f * 1.05)];
    const fuelCost = Math.round(this._fuelUse(b, routeId) * this._fuelFor(b.berth)), wearCost = Math.round((this._wearUse(b, routeId, state) + (storm && storm.sure && !this._braves(routeId) ? D.STORM.wear : 0)) * this._pointPrice(b)), brave = storm && this._braves(routeId);
    const net = [pay[0] - fuelCost - wearCost, pay[1] - fuelCost - wearCost], risk = this._risk(b, state), notes = [], pct = v => `${Math.round(v * 100)}%`;
    if (this._guards(b) && home > this._guardStart(b)) notes.push('She will not be back for the guard');
    if (this._crowds(b, routeId)) notes.push('She takes the place of your guard there');
    if (brave && storm.sure) notes.push(`${storm.from <= s.now ? 'Storm' : `Storm at ${this.at(storm.from)}`}: one boat in ${GL.on(this) ? 'two' : 'three'} is damaged`); else if (storm) notes.push(storm.from <= this.s.now ? r.pax ? 'No passengers in a storm' : 'She sails into the storm' : storm.sure ? `The storm at ${this.at(storm.from)} catches her` : `A storm may come at ${this.at(storm.from)}`);
    if (demand < 1) notes.push(s.black[routeId] ? 'Vivian is there: half pay' : 'No good trip left: half pay');
    if (this._jobWants(routeId, b)) notes.push('For your contract: full pay');
    if (state === 'rough' && r.lots) notes.push('Rough sea: more breakdowns and damage'); if (this._roughPay(routeId, state) !== 1) notes.push(state === 'storm' ? `Fish in a storm: ${pct(this.stormFish())}` : `Rough sea: ${pct(this._roughPay(routeId, state))}`);
    if (this.resting(routeId)) notes.push('Tomas asked you not to sail there'); const thanks = s.mods.filter(m => m.key === 'thanks' && m.route === routeId).reduce((n, m) => n * m.value, 1); if (thanks > 1) notes.push(`+${pct(thanks - 1)} thanks from the town`);
    if (this.crowd(routeId) > 1 && bonus) notes.push(`+${pct(D.BUSY.pay - 1)} busy place`); if (bonus !== this.crowd(routeId)) notes.push(bonus ? `Promised: ${pct(bonus / this.crowd(routeId))}` : 'A free trip, as promised');
    for (const p of this._frontBy(b.berth, routeId)) notes.push(`+${pct(D.HELP[p.type][p.level - 1] - 1)} ${lower(D.BUILDINGS[p.type].label)} dock`);
    const gift = this._giftPay(routeId) * (r.lots ? this.fishPrice() / s.fish.price : 1); if (r.lots && this.glut()) notes.push(`Vivian sells cheap fish: ${pct(1 - D.RIVAL.fish)} less`); if (gift > 1) notes.push(`+${pct(gift - 1)} thanks to a guest`);
    const next = !storm && this.stormAhead(); if (next && next.from - home < 6 * HOUR && !this._immune(b)) notes.push(`Home at ${this.at(home)}, before the storm`);
    return { route: routeId, label: r.label, why: this.whyNotSend(boatId, routeId), minutes: Math.round(minutes), seconds: Math.round(minutes / N.MIN_PER_SEC), home, pay, bonus, fuelCost, wearCost, net, short: this.short(b, routeId),
      perHour: Math.round(((net[0] + net[1]) / 2 - (brave && storm.sure ? this._stormHurt() * ((D.STORM.hull[0] + D.STORM.hull[1]) / 2 * this._pointPrice(b) + (D.STORM.loss[0] + D.STORM.loss[1]) / 2 * (pay[0] + pay[1]) / 2) : 0)) / ((minutes + D.BOATS[b.type].turn) / HOUR)), demand, free, grow: this.grows(routeId), storm, risk, riskWord: risk < 0.05 ? 'Low' : risk < 0.15 ? 'Medium' : 'High', notes };
  }
  // In the order of the boat's routes, those she cannot sail now last.
  quotes(boatId) { const b = this.boat(boatId); return b ? D.BOATS[b.type].routes.map(r => this.quote(boatId, r)).sort((x, y) => (x.why ? 1 : 0) - (y.why ? 1 : 0)) : []; }
  // What n boats of a type bring in on an ordinary day when they share the good trips of their places, the best trips first.
  _yield(type, n, berth) {
    const T = D.BOATS[type], s = this.s, trips = [], W = C.WEATHER, dock = BERTH[berth].dock, point = T.repair * (1 - this._perk('workshop', 'discount')); if (!n) return 0;
    for (const r of T.routes) {
      const R = D.ROUTES[r]; if (R.tier > Math.max(s.tier, T.tier)) continue; const mid = Math.floor(DESTS[R.dest].slots.length / 2), h = ((N.legMinutes(type, berth, R.dest, mid, 'out') + R.work + N.legMinutes(type, berth, R.dest, mid, 'back')) / (HULLS[type].quick || 1) + T.turn + 30) / HOUR;
      const waves = this._share('rough'), sky = 1 + waves * (this._roughPay(r, 'rough') - 1) - (R.pax ? this._share('storm') / 2 : 0), wear = R.wear * (1 + waves);
      const v = (R.pay || (R.lots[0] + R.lots[1]) / 2 * D.FISH.base) * sky * D.DIFFICULTY[s.difficulty].pay * this._frontPay({ berth }, r) - R.fuel * D.FUEL_PRICE * (this.front('fuel', dock) ? 0 : 1 - this._perk('fuel', 'discount')) - wear * point;
      for (let q = this.grows(r) * D.SEA.use; q > 0; q--) trips.push({ h: R.pax ? h * 24 / 17 : h, v: v * Math.min(1, q), k: Math.min(1, q), wear });
    }
    let left = n * 22, sum = 0, worn = 0; trips.sort((a, b) => b.v / b.h - a.v / a.h);
    for (const t of trips) { if (left <= 0 || t.v <= 0) break; const k = Math.min(1, left / (t.h * t.k)); sum += t.v * k; worn += t.wear * t.k * k; left -= t.h * t.k * k; }
    return sum + (this.front('workshop', dock) ? Math.min(worn, n * D.HELP.workshop[this.level('workshop') - 1]) * point : 0);
  }
  // About how much one more boat of this type would earn a day here, and in how many days she pays for herself (null: never).
  estimate(type, berth = null) {
    if (!has(D.BOATS, type)) return null; const T = D.BOATS[type], n = this.s.boats.filter(b => b.type === type).length, at = berth || this.freeBerth(T.size) || BERTHS.find(b => b.size === T.size).id;
    const perDay = Math.round((this._yield(type, n + 1, at) - this._yield(type, n, at) - T.upkeep - 100 * T.wage) / 50) * 50; return { perDay, days: perDay > 0 ? Math.max(1, Math.round(this.price('boat', type) / perDay)) : null };
  }
  status(boatId) {
    if (this.helm?.boat === boatId) return { key: 'out', text: 'You are at the wheel', left: null, part: null };
    const b = this.boat(boatId), now = this.s.now, R = (key, text, left = null, part = null) => ({ key, text, left: left === null ? null : Math.max(0, left), part: part === null ? null : clamp(part, 0, 1) });
    if (!b) {
      const v = this.visitor(boatId); if (!v) return R('idle', 'At the dock');
      if (v.nav.st === 'berth') return R('idle', 'At the dock', v.leaveAt === null ? null : v.leaveAt - now, v.leaveAt === null ? null : 1 - (v.leaveAt - now) / v.stay);
      return v.nav.st === 'work' ? R('waitback', 'Waiting to come in') : this._legStatus(v, R);
    }
    const t = b.trip, n = b.nav; if (this.tows(b)) return R('back', 'Towing a boat home');
    if (n.st === 'berth') {
      const held = this.held(b); if (held) return R('waiting', HELD[held]);
      if (t) return R('waiting', 'Waiting to leave');
      if (b.busy) {
        const k = b.busy, part = 1 - k.left / (k.total || 1);
        if (k.kind === 'fuel') return R('fuel', 'Refuelling', k.left, part);
        if (k.kind === 'repair') return k.waiting ? R('workshopwait', 'Waiting for the workshop') : R('repair', 'In repair', k.left, part);
        return k.kind === 'refit' ? R('refit', 'Being refitted', k.left, part) : k.kind === 'storm' ? R('refit', 'Damaged by the storm', k.left, part) : k.kind === 'lights' ? R('refit', 'A light for the ships', k.left, part) : R('turn', 'Preparing', k.left, part);
      }
      if (!this.s.hands && b.fuel < 1) return R('idle', 'Needs fuel'); if (!this.s.hands && b.condition < 15) return R('idle', 'Needs a repair');
      if (b.mine) return R('idle', this.steers(b) || this.s.hands ? 'No skipper' : 'Needs a skipper');
      const need = this.needs(b); return this._onDuty(b) ? R('waiting', 'Preparing') : R('idle', need === 'fuel' ? 'Needs fuel' : need === 'repair' ? 'Needs a repair' : 'At the dock');
    }
    if (t && t.trouble && t.trouble.state !== 'limping') return R(t.trouble.state === 'waiting' ? 'trouble' : 'helped', t.trouble.dry ? t.trouble.state === 'waiting' ? 'Out of fuel' : 'Out of fuel, tug on the way' : t.trouble.state === 'waiting' ? 'Broken down' : 'Broken down, tug on the way', t.trouble.until === null ? null : t.trouble.until - now);
    if (t && t.trouble) return n.st === 'back' ? { ...this._legStatus(b, R), text: 'Limping home' } : R('waitback', 'Limping home');
    if (t && t.tow) return n.st === 'back' ? { ...this._legStatus(b, R), text: 'Towed home' } : R('waitback', 'Towed home');
    if (t && t.helps && this.boat(t.helps)?.trip?.tow === b.id) return R('back', 'Towing a boat home');
    if (t && t.slow && n.st === 'back') return { ...this._legStatus(b, R), text: 'Coming home slowly' };
    if (n.st !== 'work') return this._legStatus(b, R);
    if (!t) return R('back', 'Coming home'); if (t.guard && t.workEnd > now) return R('work', 'Standing guard', t.workEnd - now, 1 - (t.workEnd - now) / (t.workEnd - n.t0 || 1));
    if (t.workEnd !== null && t.workEnd <= now) return R('waitback', 'Coming home');
    const left = t.workEnd === null ? null : t.workEnd - now;
    return R(DESTS[n.dest].off ? 'off' : 'work', t.helps ? 'On salvage' : C.WORK_TEXT[t.route], left, left === null ? null : 1 - left / (t.workEnd - n.t0 || 1));
  }
  // Standing orders need somebody who plans: the management office.
  mayRepeat() { return !this.s.hands && this.level('office') > 0; }
  whyNotRepeat() { return this.mayRepeat() ? '' : 'Build a management office first. Until then you send every trip yourself.'; }
  // What keeps a boat on Repeat in port until you see to it: 'fuel', 'repair' or ''. A service contract does it for you.
  needs(b) {
    if (!b.order.repeat || !b.order.route || !this.mayRepeat()) return ''; if (!this.serviceOn('repair') && b.condition < b.order.repairAt) return 'repair';
    return !this.serviceOn('fuel') && this._orderRoutes(b).some(r => b.fuel < this._fuelUse(b, r)) ? 'fuel' : '';
  }
  // A standing order: she sails by herself. With a service contract she also refuels or repairs by herself.
  _onDuty(b) {
    const o = b.order; if (this.helm?.boat === b.id) return false; if (!o.repeat || !o.route || !this.mayRepeat() || this.needs(b)) return false;
    return !(b.condition < 15 && this.whyNotRepair(b.id)) && !(this._orderRoutes(b).some(r => b.fuel < this._fuelUse(b, r)) && this.whyNotRefuel(b.id));
  }
  // Would she take a mooring that the guard needs before noon? Boats that are gone again when the first guard arrives do not count.
  _crowds(b, r) {
    const f = this.s.flag, dest = D.ROUTES[r].dest; if (!f || f.let || !f.boats.length || dest !== D.ROUTES[f.route].dest || f.boats.includes(b.id)) return false;
    const from = f.at - HOUR * (f.boats.length + 2), stays = (x, route, leaves) => leaves + D.ROUTES[route].work / this._pace(x) > from, there = this.s.now + this._leg(b, dest, 'out'); if (there > f.at || !stays(b, r, there)) return false;
    const others = this.s.boats.filter(x => x !== b && x.trip && !x.trip.guard && D.ROUTES[x.trip.route].dest === dest && (x.nav.st === 'work' ? (x.trip.workEnd ?? Infinity) > from : x.nav.st === 'out' ? stays(x, x.trip.route, N.legEnd(x)) : x.nav.st === 'berth' && stays(x, x.trip.route, this.s.now + this._leg(x, dest, 'out')))).length;
    return others + 1 + f.boats.length > DESTS[dest].slots.length;
  }
  _able(b) { return D.BOATS[b.type].routes.filter(r => D.ROUTES[r].tier <= this.s.tier); }
  _orderRoutes(b) { return b.order.route === 'either' ? this._able(b) : [b.order.route]; }
  // Why Repeat does not send her there now.
  _whyWait(b, r) {
    const s = this.s; if (D.ROUTES[r].pax) { if (this.wx().state === 'storm') return 'storm'; if (!this._paxOpen()) return 'night'; }
    if (this._guards(b) && this._homeAt(b, r) + D.BOATS[b.type].turn > this._guardStart(b)) return 'guard';
    if (this._crowds(b, r)) return 'room'; if (this.resting(r)) return 'rest';
    const free = this.free(r, b); if (free < 1 && !this._jobWants(r, b)) return s.black[r] ? 'black' : 'empty';
    return !this._immune(b) && !(this.s.gale?.fish && GL.on(this) && this._braves(r)) && this._stormFor(b, r, HOUR)?.sure ? 'storm' : '';
  }
  // What keeps a boat with orders in port (a key of HELD), or '' when nothing does.
  held(b) {
    if (b.nav.st !== 'berth' || b.busy) return ''; const t = b.trip, storm = this.wx().state === 'storm';
    if (b.then) return storm && D.ROUTES[b.then].pax ? 'storm' : '';
    if (t) return t.helps || t.guard || !D.ROUTES[t.route].pax ? '' : storm ? 'storm' : this._paxOpen() ? '' : 'night';
    if (!this._onDuty(b)) return this._guards(b) ? 'guard' : ''; const why = this._orderRoutes(b).map(r => this._whyWait(b, r)); return why.includes('') ? '' : why[0];
  }
  // The reason when every boat is held and there is nothing to do but wait.
  allHeld() {
    const list = this.s.boats.map(b => this.held(b)); if (!list.length || list.includes('')) return '';
    return ['storm', 'night', 'guard', 'room', 'rest', 'empty', 'black'].find(k => list.includes(k));
  }
  // Every boat lies at her berth and none is about to sail: then the day may end early, whether they have orders or not.
  allHome() { const L = this.s.boats; return !this.s.hands && !this.helm && L.length > 0 && L.every(b => b.nav.st === 'berth' && (!b.trip || !!this.held(b))); }
  // From 20:00 on the day may end early.
  isNight() { const h = this.s.now / HOUR % 24; return h >= 20 || h < 6; }
  nextMorning() { return (Math.floor((this.s.now - 6 * HOUR) / DAY) + 1) * DAY + 6 * HOUR; }
  // What cannot wait until the morning: something urgent, a card that runs out before it, or Vivian who comes before it.
  whyNotDawn(to = this.nextMorning()) {
    const f = this.flag(); if (this.s.hands) return 'Not yet.'; if (this.s.cards.some(c => c.kind === 'urgent' || (c.until && c.until < to))) return 'Answer the open card first.';
    return f && !f.let && f.have < f.n && f.at < to ? 'Vivian comes today. Give her your answer first.' : '';
  }
  whyNotSkip() { return this.s.cards.length ? 'Answer the open card first.' : this.allHeld() ? '' : 'Your boats are not all waiting.'; }
  // Could you send, steer or staff her now?
  _canStart(b) {
    if (b.nav.st !== 'berth' || b.busy || b.trip) return false; if (!b.mine) return this.quotes(b.id).some(q => !q.why);
    return this.s.crew.some(k => !this.whyNotHire(b.id, k.id)) || this.steers(b) && this._able(b).some(r => !this.whyNotSteer(b.id, r));
  }
  // Nothing to do but wait: no boat can leave, and nobody needs an answer. Somebody who learns the game may then run the clock until that changes.
  whyNotAhead() { const s = this.s; return s.hands || this.helm || !s.boats.length ? 'Not yet.' : s.cards.some(c => c.kind === 'urgent' || c.key === 'guest') ? 'Answer the open card first.' : s.boats.some(b => this._canStart(b)) ? 'A boat is ready to leave.' : ''; }
  _legStatus(m, R) {
    const end = N.legEnd(m), start = m.nav.t0, now = this.s.now;
    return R(m.nav.st, m.nav.st === 'out' ? 'Sailing out' : 'Coming home', end - now, (now - start) / (end - start || 1));
  }

  /* ================= weather ================= */
  wx() { return this.s.weather[0]; }
  // Certain is what comes before the next 06:00, and at least the next 12 hours. Further ahead it is a guess that is right four times out of five.
  _certain() { const now = this.s.now; return Math.max(now + 12 * HOUR, Math.floor((now - 6 * HOUR) / DAY) * DAY + DAY + 6 * HOUR); }
  forecast() {
    const s = this.s, key = Math.floor(s.now); if (this._fc && this._fc.key === key && this._fc.first === s.weather[0] && this._fc.level === this.level('office')) return this._fc.list;
    const certain = this._certain(), until = Math.max(certain, s.now + this._perk('office', 'forecast') * HOUR), list = [];
    for (const b of s.weather) {
      if (b.from >= until && !(GL.on(this) && b.from <= s.gale.at)) break;
      const sure = b.from < certain || GL.on(this) && b.from === s.gale.at, state = sure ? b.state : b.guess;
      list.push({ from: b.from, to: b.to, state, guess: b.guess, look: state === b.state ? b.look : state === 'calm' ? 'clear' : state === 'rough' ? 'rain' : state, sure });
    }
    this._fc = { key, first: s.weather[0], level: this.level('office'), list }; return list;
  }
  // How much of the time this weather has at this stage.
  _share(state) { return this.s.tier < (D.SKY[state] || 0) ? 0 : C.WEATHER[state].share; }
  _rollState(from, before) {
    for (;;) {
      let r = this.rand(), state = 'calm';
      for (const k of Object.keys(C.WEATHER)) { if (r < C.WEATHER[k].share) { state = k; break; } r -= C.WEATHER[k].share; }
      if (state === 'storm' && (from < 2 * DAY || before === 'storm')) continue;
      return allowed(state, this.s.tier);
    }
  }
  _guess(state) { return allowed(this.rand() < 0.8 ? state : state === 'rough' ? this.pickOne(['calm', 'storm']) : state === 'fog' ? 'calm' : 'rough', this.s.tier); }
  _extendWeather() {
    const s = this.s, W = s.weather; while (W.length > 1 && W[0].to <= s.now) W.shift();
    while (W[W.length - 1].to < s.now + 72 * HOUR) {
      const last = W[W.length - 1], from = last.to, state = this._rollState(from, last.state), parts = state === 'storm' ? this._int(1, s.tier < 3 ? 1 : 2) : state === 'fog' ? 1 : this._int(2, 4);
      const look = state === 'calm' ? (this.rand() < 0.65 ? 'clear' : 'cloudy') : state === 'rough' ? 'rain' : state;
      W.push({ from, to: Math.floor(from / BLOCK_MIN) * BLOCK_MIN + parts * BLOCK_MIN, state, guess: this._guess(state), look });
    }
  }
  _weather(now) {
    const W = this.s.weather, first = W[0]; if (this.learning()) this._stayCalm(); else if (tame(this.s)) this._fc = null;
    if (W[0].to <= now) {
      this._extendWeather(); const b = W[0];
      if (b !== first) { this._fc = null; this.emit('weather', { state: b.state, look: b.look, soon: false }); if (b.state === 'storm') for (const x of this.s.boats) if (x.trip && x.nav.st !== 'berth') this._caught(x); }
    }
    for (const b of W) if (b.state === 'storm' && b.from - now === 3 * HOUR) { this._log('A storm is three hours away.', 'bad'); this.emit('weather', { state: b.state, look: b.look, soon: true }); }
  }
  _stayCalm() {
    const W = this.s.weather; if (W.every(b => b.state === 'calm' && b.guess === 'calm')) return; const now = W[0].state;
    for (const b of W) if (b.state !== 'calm' || b.guess !== 'calm') { if (b.state !== 'calm') b.look = 'cloudy'; b.state = b.guess = 'calm'; }
    this._fc = null; if (now !== 'calm') this.emit('weather', { state: 'calm', look: W[0].look, soon: false });
  }
  // At sea in a storm: most of the pay is lost, and the hull takes a beating. Fishing boats go on with their work, and only some of them are damaged.
  _caught(b) {
    const t = b.trip; if (t.caught || t.helps || this._immune(b)) return; t.caught = true;
    if (!t.guard && this._braves(t.route)) {
      const part = ([x, y]) => x + this.rand() * (y - x); if (this.rand() >= this._stormHurt()) return this._log(`${b.name} works through the storm.`);
      t.hurt = true; const hull = Math.round(part(D.STORM.hull)), loss = t.lots === null ? 0 : part(D.STORM.loss); this.wearBoat(b, hull); if (loss) t.lots *= 1 - loss; this._mark(-hull * this._pointPrice(b), `The storm damaged ${b.name}.`);
      return this.say(`The storm has damaged ${b.name}: condition -${hull}%.${loss ? ` ${Math.round(loss * 100)}% of her catch went over the side.` : ' She goes on fishing.'}`, 'bad', { boat: b.id });
    }
    if (t.pay !== null) t.pay *= D.STORM.pay; if (t.lots !== null) t.lots *= D.STORM.pay;
    this.wearBoat(b, D.STORM.wear); this.say(`The storm has caught ${b.name}: ${t.guard ? '' : `only ${Math.round(D.STORM.pay * 100)}% of her pay is left, and `}she lost ${D.STORM.wear}% condition.`, 'bad', { boat: b.id });
  }

  /* ================= one game minute ================= */
  _step(now) {
    const s = this.s;
    this._weather(now);
    this._legs(now);
    this._busy();
    this._construction();
    this._timers(now);
    if (now % DAY === 0) this._midnight(now);
    if (now % DAY === 6 * HOUR) this._morning(now);
    if (now % HOUR === 0) this._hourly(now);
    this._guide(); if (this.s !== s) return;
    if (now % DAY === 6 * HOUR && !s.hands) return this.emit('morning', {});       // nobody leaves before the page of the morning has been read
    if (now % 3 === 0) { if (s.flag) this._guardDuty(now); for (const b of s.boats) if (b.then) this._prepare(b); else if (b.order.repeat && this.mayRepeat()) this._auto(b); else this._tend(b); this._dispatch(now); }
  }

  /* ---------- movement ---------- */
  _legs(now) {
    const M = this.movers();
    for (let i = 0; i < M.length; i++) {
      const m = M[i]; if (m.nav.st !== 'out' && m.nav.st !== 'back') continue;
      const end = N.legEnd(m); if (now < end) continue;
      if (m.trip !== undefined) { if (m.nav.st === 'out') this._arriveWork(m, end); else this._moor(m, end); }
      else if (m.nav.st === 'back') this._visitorMoors(m, end);
      else this._visitorGone(m);
    }
  }
  // Work at sea is billed in three parts: 45% of fuel and wear on the way out, 10% at work, 45% on the way home.
  _use(b, part) {
    const t = b.trip; if (!t || t.helps) return;           // rescues are free
    if (t.guard) { b.fuel = Math.max(0, b.fuel - this._guardFuel(b) * part); return this.wearBoat(b, D.RIVAL.wear * part); }
    b.fuel = Math.max(0, b.fuel - this._fuelUse(b, t.route) * part); this.wearBoat(b, this._wearUse(b, t.route, t.wx || 'calm') * part);
  }
  // What the gauges show: fuel and condition between two of those bills, minute by minute. For the eyes only, the rules use b.fuel and b.condition.
  gauge(b) {
    const s = this.s, now = s.now, t = b.trip, n = b.nav, k = b.busy, tank = D.tankOf(b); let fuel = b.fuel, condition = b.condition;
    if (k && !k.waiting) { const p = clamp(1 - k.left / (k.total || 1), 0, 1); if (k.kind === 'fuel') fuel += Math.max(0, clamp(k.to ?? Infinity, 0, tank) - fuel) * p; if (k.kind === 'repair') condition += (100 - condition) * p; }
    if (!t || t.helps || n.st === 'berth') return { fuel, condition };
    const work = n.st === 'work', end = work ? t.workEnd : N.legEnd(b), p = end === null ? 0 : clamp((now - n.t0) / (end - n.t0 || 1), 0, 1) * (work ? 0.1 : 0.45), use = t.guard ? this._guardFuel(b) : this._fuelUse(b, t.route), wear = t.guard ? D.RIVAL.wear : this._wearUse(b, t.route, t.wx || this.wx().state);
    const dry = n.st === 'out' && !t.guard && fuel < use * (t.recalled ? 0.9 : 1) - 0.01; return { fuel: Math.max(0, dry ? fuel * (1 - p / 0.45) : fuel - use * p), condition: clamp(condition - wear * p, 5, 100) };
  }
  _arriveWork(b, end) {
    const s = this.s, t = b.trip, r = t ? D.ROUTES[t.route] : null; let dry = !!t && !t.helps && !t.guard && b.fuel < this._fuelUse(b, t.route) * (t.recalled ? 0.9 : 1) - 0.01; b.nav = { st: 'work', dest: b.nav.dest, slot: b.nav.slot, t0: end, pace: b.nav.pace, still: !!t?.guard }; b.since = null;
    if (!t) return;
    t.wx = this.wx().state;
    if (t.helps) {
      t.workEnd = end + 20; const other = this.boat(t.helps);
      if (other && other.trip && other.trip.trouble && other.trip.trouble.tug === b.id) other.trip.trouble.until = t.workEnd;
      this.emit('work', { id: b.id, dest: b.nav.dest }); return;
    }
    if (t.guard) { t.workEnd = s.flag ? Math.max(end, s.flag.at) : end; this._use(b, 0.45); this.emit('work', { id: b.id, dest: b.nav.dest }); return; }
    const f = this._payFactor(b, t.route, t.wx) * t.demand * t.bonus * (t.caught && !this._braves(t.route) ? D.STORM.pay : 1) * (0.95 + this.rand() * 0.1) * (t.recalled ? 0.3 : 1);
    if (r.lots) { t.lots = (r.lots[0] + this.rand() * (r.lots[1] - r.lots[0])) * f; t.pay = null; } else { t.pay = r.pay * f; t.lots = null; }
    this._use(b, 0.45); if (!t.recalled) this._hit(b); if (t.leak && b.fuel < this._fuelUse(b, t.route) * 0.55 - 0.01) dry = true;
    if (t.recalled) t.workEnd = end;
    else {
      t.workEnd = end + r.work / b.nav.pace * (t.net ? D.HIT.net : 1);
      const scripted = this.onStep('trouble');
      if (!dry && (scripted || !this.guiding() && this.rand() < this._risk(b, t.wx))) this._breakdown(b, scripted);
    }
    if (dry) this._dry(b);
    this.emit('work', { id: b.id, dest: b.nav.dest });
  }
  // A rock, a log or a lost crate. What gets hurt: her tank, her hull, the propeller, the net, or the load and the mood of the passengers. See HIT in data.js.
  _hit(b) {
    const s = this.s, t = b.trip, r = D.ROUTES[t.route]; if (s.now < 2 * DAY || this.guiding() || this.rand() >= this.hitChance(b, t.route, t.wx)) return;
    const what = this.pickOne(['a rock', 'a floating log', 'a lost crate']), part = ([a, b]) => a + this.rand() * (b - a), coin = this.rand(); let lossOf = 0; const rep = r.pax ? ` Reputation -${D.HIT.rep}.` : ''; let text;
    this.wearBoat(b, D.HIT.wear); if (r.pax) this.addRep(-D.HIT.rep); s.stats.hits = (s.stats.hits || 0) + 1;
    if (what === 'a rock' && coin < 0.6) {
      const lost = Math.min(b.fuel, part(D.HIT.leak) * D.tankOf(b)); b.fuel -= lost; t.leak = true; text = `Her tank has a leak, and ${Math.round(lost)} L of fuel are gone.${b.fuel < this._fuelUse(b, t.route) * 0.55 - 0.01 ? ' The rest is not enough for the way home.' : ''}${rep}`;
    } else if (what === 'a rock') { this.wearBoat(b, D.HIT.hull); text = `Her hull is damaged: condition -${D.HIT.wear + D.HIT.hull}%.${rep}`; }
    else if (what === 'a floating log' && r.lots && coin < 0.5) { t.net = true; text = 'The net is torn, so fishing takes half as long again.'; }
    else if (what === 'a floating log') { t.slow = true; text = `The propeller is bent, so she comes home slowly.${rep}`; }
    else {
      const loss = part(D.HIT.loss), pct = `${Math.round(loss * 100)}%`, worth = (t.lots !== null ? t.lots * this.fishPrice() : t.pay) * loss; if (t.lots !== null) t.lots *= 1 - loss; else t.pay *= 1 - loss; lossOf = worth; this._mark(-worth, `${b.name} hit ${what} and lost ${usd(worth)}.`);
      text = r.pax ? `The passengers are not happy and pay ${pct} less.${rep}` : `${pct} of the ${r.lots ? 'catch' : 'freight'} went overboard.`;
    }
    this.emit('hit', { id: b.id, loss: Math.round(lossOf) }); this.say(`${b.name} hit ${what}. ${text}`, 'bad', { boat: b.id });
  }
  // The tank is empty: she lies where she is until a tug comes.
  _dry(b) {
    const s = this.s; s.stats.incidents++; b.fuel = 0; b.nav.still = true; if (s.rescue !== 'ask') return this._ownRescue(b, true);
    const card = this._deal('breakdown', { boat: b.id, dry: true }); this._mark(-card.options[1].cost, `${b.name} ran out of fuel ${this.placeName(b)}.`);
    b.trip.trouble = { state: 'waiting', until: null, tug: null, dry: true }; this._log(`${b.name} ran out of fuel ${this.placeName(b)}.`, 'bad'); this.emit('trouble', { id: b.id, card });
  }
  _breakdown(b, scripted) {
    const s = this.s; s.stats.incidents++; this.wearBoat(b, 20); b.nav.still = true;
    if (!scripted && s.rescue !== 'ask') return this._ownRescue(b);
    const card = this._deal('breakdown', { boat: b.id, scripted }); this._mark(-card.options[1].cost, `${b.name} broke down ${this.placeName(b)}.`);
    b.trip.trouble = { state: 'waiting', until: card.until, tug: null };
    this._log(`${b.name} has broken down ${this.placeName(b)}.`, 'bad'); this.emit('trouble', { id: b.id, card }); if (s.stats.incidents >= 3) this._tip('rescue');
  }
  // Standing order for breakdowns: the answer is given at once, without a card.
  _ownRescue(b, dry = false) {
    b.trip.trouble = { state: 'waiting', until: this.s.now, tug: null, ...(dry && { dry: true }) };
    const rule = C.CARDS.breakdown, card = this._card('breakdown', { boat: b.id, dry }), hire = card.options[1].cost;
    this._mark(-hire, dry ? `${b.name} ran out of fuel ${this.placeName(b)}.` : `${b.name} broke down ${this.placeName(b)}.`);
    const pick = dry ? (this.s.rescue !== 'limp' && rule.tug(this) ? 0 : 1) : this.s.rescue === 'limp' ? 2 : rule.tug(this) ? 0 : this._needMoney(hire) ? 2 : 1; if (pick === 1) this.spend('other', hire, card.title, { boat: b.id });
    rule.apply(this, card, pick, true); this.emit('trouble', { id: b.id, card: null });
    this.say(`${card.title}. ${['Your tug is on the way.', `A hired tug is coming for ${usd(hire)}.`, 'She limps home.'][pick]}`, 'bad', { boat: b.id });
  }
  sendRescue(tug, b) {
    b.trip.trouble = { state: 'tug', until: null, tug: tug.id, ...(b.trip.trouble?.dry && { dry: true }) };
    tug.trip = { ...this._trip('salvage'), helps: b.id }; tug.since = null;
  }
  _moor(b, end) {
    const s = this.s, t = b.trip; if (t) this._use(b, 0.45);
    b.nav = { st: 'berth' }; b.trip = null; b.since = null; let pay = 0;
    if (t) {
      const turn = D.BOATS[b.type].turn;
      b.busy = { kind: 'turn', left: Math.max(1, turn - (s.now - end)), total: turn, waiting: false };
      if (!t.helps && !t.guard) pay = this._settle(b, t);
    } else if (this.guiding()) { if (b.mine) this.heard('crew'); this._log(`${b.name} has come in.`, 'good'); }                       // the box of the guide says what to do with her
    else if (!b.mine || !this._intro('crew')) this.say(b.mine ? this.steers(b) ? `${b.name} has come in. Take the wheel yourself, or hire a skipper for her.` : `${b.name} has come in. She stays in port until you hire a skipper.` : `${b.name} has come in and is ready to work.`, 'good', { boat: b.id });
    this.emit('arrive', { id: b.id, type: b.type, own: true, pay, best: pay > 0 && this._best(pay) });
    if (t && !t.helps && !t.guard && !t.recalled) this._tells(b);
  }
  _settle(b, t) {
    const s = this.s, r = D.ROUTES[t.route]; let cash = 0, worth = 0;
    if (t.lots !== null) {
      worth = t.lots * this.fishPrice(); s.stats.lots += t.lots; this._wished('fish', t.lots); cash = this._land(t.lots, b); this._progress('catch', null, t.lots, b.id);
    } else { worth = round10(t.pay || 0); cash = this.earn('trips', worth, r.label, { boat: b.id }); }
    this._material(); b.earned += worth; b.trips++; this._tally(t.route, worth);
    this._mark(worth, `${b.name} brought in ${usd(worth)} with ${C.tripName(t.route)}.`);
    if (t.caught && !this._braves(t.route)) this._mark(-worth * (1 / D.STORM.pay - 1) - D.STORM.wear * this._pointPrice(b), `The storm caught ${b.name} on ${C.tripName(t.route)}.`);
    else if (t.demand < 1) this._mark(-worth, `${b.name} found no good trip and came home with half the pay.`);
    if (!t.recalled) {
      s.stats.trips++; if (r.big) s.stats.big++; this.addRep(t.route === 'salvage' ? 0.3 : r.pax ? 0.15 : 0.05);
      this._progress('trips', t.route, 1, b.id); if (r.pax) this._wished('tours', 1); if (t.route === 'salvage') this._wished('salvage', 1);
      this.learn(b, this._minutes(b, t.route) / HOUR / 5); if (r.lots) this._netFind(b);
    }
    if (t.caught && !t.hurt && !t.recalled && this._braves(t.route) && this._told.storm !== Math.floor(s.now / DAY)) { this._told.storm = Math.floor(s.now / DAY); this.say(`${b.name} worked through the storm and came home without a scratch.`, 'good', { boat: b.id }); }
    return cash;
  }
  // The dearest trip so far, told once a day at most and not for a hair's breadth. `from`: the day from which on there is enough to compare with.
  _best(pay) { const H = this.s.records, day = Math.floor(this.s.now / DAY), told = pay > H.trip * 1.1 && H.trip > 0 && day >= H.from && this._told.trip !== day; if (pay > H.trip) H.trip = pay; if (told) this._told.trip = day; return told; }
  learn(b, xp) {
    if (b.mine) return; const k = b.skipper; k.xp += xp;
    while (k.level < 5 && k.xp >= LEVEL_XP[k.level + 1]) { k.level++; const up = `${k.name} of ${b.name} is now a level ${k.level} skipper.`; if (this.learning()) this._log(up, 'good'); else this.say(up, 'good', { boat: b.id }); this._tip('skippers'); }
  }
  // Harbor control: everybody who is ready asks for clearance, longest wait first.
  _dispatch(now) {
    if (this.helm && this.s.hands) return;
    const s = this.s, M = this.movers(), Q = [], taken = M.filter(m => !(m.nav.st === 'back' && m.nav.t0 <= now));
    const storm = this.wx().state === 'storm', slot = (dest, still) => N.freeSlot(dest, taken, still);
    const ask = (m, plan) => { if (m.since === null) m.since = now; Q.push({ m, since: m.since, plan }); };
    for (const b of s.boats) {
      const t = b.trip, n = b.nav;
      if (n.st === 'berth') {
        if (!t || b.busy) continue;
        if (t.helps) { const o = this.boat(t.helps); if (o && o.nav.st === 'work') ask(b, () => ({ st: 'out', dest: o.nav.dest, slot: N.rescueSlot(o.nav.slot), t0: now, pace: this._pace(b) })); continue; }
        const r = D.ROUTES[t.route]; if (r.pax && !t.guard && (storm || !this._paxOpen())) { b.since = null; continue; }
        ask(b, () => { const i = slot(r.dest, t.guard && b); return i < 0 ? null : { st: 'out', dest: r.dest, slot: i, t0: now, pace: this._pace(b), still: t.guard }; });
      } else if (n.st === 'work') {
        if (!t && n.dest === 'edge' && n.slot < 0) { const i = slot('edge'); if (i < 0) continue; n.slot = i; }   // bought while the approach was full
        if (t && (t.workEnd === null || t.workEnd > now || (t.trouble && t.trouble.state !== 'limping'))) continue;
        if (t?.helps) {                                                             // your own tug stays with the boat it tows and is home when she is
          const o = this.boat(t.helps); if (o?.trip?.tow === b.id && (o.nav.st === 'work' || (o.nav.st === 'back' && now + N.legMinutes(b.type, b.berth, n.dest, n.slot, 'back', this._pace(b)) < N.legEnd(o)))) continue;
        }
        ask(b, () => this._homeward(b, now));
      }
    }
    for (const v of s.visitors) {
      if (v.nav.st === 'work') ask(v, () => N.backNav(v, now));
      else if (v.nav.st === 'berth' && v.leaveAt !== null && v.leaveAt <= now) ask(v, () => { const i = slot('edge'); return i < 0 ? null : { st: 'out', dest: 'edge', slot: i, t0: now, pace: HULLS[v.type].quick || 1 }; });
    }
    if (Q.length) N.dispatch(Q, now, M, (m, nav) => this._cleared(m, nav, now));
  }
  // The way home at today's pace. The circle already sailed keeps its phase, so the boat does not jump.
  _homeward(b, now) {
    const n = b.nav, pace = b.trip ? this._pace(b) * (b.trip.trouble ? 0.6 : b.trip.tow ? 0.65 : b.trip.slow ? D.HIT.slow : 1) : HULLS[b.type].quick || 1;
    return N.backNav({ type: b.type, berth: b.berth, nav: { ...n, pace, t0: now - (now - n.t0) * n.pace / pace } }, now);
  }
  _cleared(m, nav, now) {
    const own = m.trip !== undefined;
    if (nav.st === 'back' && own && m.trip) this._use(m, 0.1);
    m.nav = nav; m.since = null; const s = this.s, t = own ? m.trip : null;
    if (nav.st === 'out' && t && !t.helps) {
      if (!t.guard) { if (!t.helps && this.resting(t.route)) s.wish.broke = true; t.demand = s.sea[t.route] > 0 || this._jobWants(t.route, m) ? 1 : D.SEA.thin; if (s.sea[t.route] > 0) s.sea[t.route]--; t.bonus = this._takeBonus(t.route); }
      if (this.wx().state === 'storm') this._caught(m);
    }
    if (nav.st === 'out') this.emit('depart', { id: m.id, type: m.type, own });
  }

  /* ---------- service and standing orders ---------- */
  _busy() {
    const s = this.s, bays = Math.max(1, this._perk('workshop', 'bays')); let active = 0, waiting = null;
    for (const b of s.boats) if (b.busy && b.busy.kind === 'repair') { if (!b.busy.waiting) active++; else if (!waiting || (b.since ?? 0) < (waiting.since ?? 0)) waiting = b; }
    if (waiting && active < bays) { waiting.busy.waiting = false; waiting.since = null; this.version++; }
    for (const b of s.boats) {
      const k = b.busy; if (!k || k.waiting) continue;
      k.left--; if (k.left > 0) continue;
      b.busy = null; this.version++;
      if (k.kind === 'fuel') b.fuel = Math.max(b.fuel, clamp(k.to ?? Infinity, 0, D.tankOf(b)));
      if (k.kind === 'repair') b.condition = 100;
      if (k.kind === 'refit') { if (k.refit === 'tank') b.big = true; else b.refit = k.refit; }
      if (k.kind !== 'turn') this.emit('service', { id: b.id, kind: k.kind, done: true });
    }
  }
  _startFuel(b) {
    const cost = this.refuelCost(b.id), t = this.serviceOn('fuel') ? 20 * D.SERVICE.time : 20, H = this.s.hands, to = H?.fueled ? clamp(b.fuel + cost / this._fuelPrice(), B0.CARE.least, D.tankOf(b)) : null;      // in the beginning you fill in what you can pay
    this._service(b, 'fuel', cost, 'Fuel'); b.busy = { kind: 'fuel', left: t, total: t, waiting: false, ...(to !== null && { to }) }; this.emit('service', { id: b.id, kind: 'fuel', done: false });
  }
  _repairTime(b) { return this.s.hands ? B0.CARE.minutes : Math.round((30 + 2 * (100 - b.condition)) * (D.BOATS[b.type].size === 'L' ? 2 : 1) * (this.level('workshop') ? 1 : 2) * (this.serviceOn('repair') ? D.SERVICE.time : 1)); }
  _startRepair(b) {
    const cost = this.repairCost(b.id), t = this._repairTime(b);
    let n = 0; for (const o of this.s.boats) if (o.busy && o.busy.kind === 'repair') n++;
    const waiting = n >= Math.max(1, this._perk('workshop', 'bays'));
    this._service(b, 'repair', cost, 'Repair'); b.busy = { kind: 'repair', left: t, total: t, waiting }; b.since = waiting ? this.s.now : null; this.emit('service', { id: b.id, kind: 'repair', done: false });
  }
  _service(b, kind, cost, reason) { this.spend(kind, cost, reason, { boat: b.id }); b.spent += cost; this._spill(); }
  // Service may use the overdraft. When none of your boats can earn anything, the rest goes on the loan, so nobody is stuck in port.
  _whyNoCredit(cost) {
    const s = this.s; if (cost <= 0 || s.money - cost >= -this._overdraft()) return '';
    if (!s.boats.some(b => b.trip || b.nav.st !== 'berth' || b.busy || ((!b.mine || this.steers(b)) && b.condition >= 15 && D.BOATS[b.type].routes.some(r => D.ROUTES[r].tier <= s.tier && b.fuel >= this._fuelUse(b, r))))) return '';
    return `Your overdraft is used up. You need ${usd(cost - s.money - this._overdraft())} more.`;
  }
  /* service contracts, see SERVICE in data.js */
  serviceOn(kind) { const u = this.s.service[kind]; return u !== null && this.s.now < u; }
  servicePrice(kind) { const S = D.SERVICE; if (kind === 'sea') return Math.max(S.cleanLeast, this.s.boats.length * S.clean); return Math.max(S.least, round10(Math.max(this.s.boats.reduce((n, b) => n + D.BOATS[b.type].price, 0) * S.fleet, this.weekly() * S.share))); }
  // What the harbor earns in as many days as a contract runs, from the last full days.
  weekly() { const L = this.s.ledger.days.slice(0, 7); return L.length ? L.reduce((n, l) => n + Math.max(0, this._result(l)), 0) / L.length * D.SERVICE.days : 0; }
  whyNotBuyService(kind) {
    if (!has(D.SERVICE.needs, kind)) return 'Choose a contract.'; if (this.s.hands) return 'First the dock. The rest comes later.'; const B = D.SERVICE.needs[kind];
    return this._needTier(D.SERVICE.tier) || (!B || this.level(B) ? '' : `Build a ${lower(D.BUILDINGS[B].label)} first.`) || (this.serviceOn(kind) && this.s.service[kind] - this.s.now > DAY ? 'You can renew it on its last day.' : '') || this._needMoney(this.servicePrice(kind));
  }
  buyService(kind) {
    if (this.whyNotBuyService(kind)) return false; const s = this.s, cost = this.servicePrice(kind); this.spend(kind === 'sea' ? 'other' : kind, cost, C.SERVICES[kind].label); s.service[kind] = Math.max(s.now, s.service[kind] ?? 0) + D.SERVICE.days * DAY;
    this._log(`${C.SERVICES[kind].label}: it runs for ${D.SERVICE.days} days.`, 'good'); return this._done();
  }
  _serviceEnds(now) {
    for (const k of Object.keys(D.SERVICE.needs)) {
      const u = this.s.service[k]; if (u === null) continue; const T = C.SERVICES[k];
      if (now >= u) { this.s.service[k] = null; this.say(`${T.label}: it has run out. ${T.over}`, 'bad', { page: 'service' }); } else if (u - now <= DAY && u - now > DAY - HOUR) this.say(`${T.label}: it runs out tomorrow. You can renew it under Contracts.`, 'info', { page: 'service' });
    }
  }
  _auto(b) {
    if (b.mine || this.helm?.boat === b.id || !this._idle(b) || !b.order.route || !this.mayRepeat()) return; const fuel = this.serviceOn('fuel'); if (b.condition < b.order.repairAt && !this.serviceOn('repair')) return; const spare = this._guards(b) ? this._guardStart(b) - this.s.now : Infinity;
    if (b.condition < b.order.repairAt && !this.whyNotRepair(b.id) && this._repairTime(b) < spare) { this._startRepair(b); return; }
    const list = this._orderRoutes(b), route = list.find(r => !this._whyWait(b, r) && (fuel || b.fuel >= this._fuelUse(b, r))), tank = D.tankOf(b);
    if (fuel && (route ? b.fuel < this._fuelUse(b, route) : b.fuel < tank * 0.6) && !this.whyNotRefuel(b.id)) { this._startFuel(b); return; }   // a wait is used to fill up
    if (route && !this.short(b, route) && !this.whyNotSend(b.id, route)) this.startTrip(b, route);       // nobody leaves by herself without enough fuel
    if (!route) this._dryDay(b);
  }
  /* The good trips of her place are used up. The first boat that finds it so asks what to do there today, and the others follow the answer. */
  // The place she waits for, or '' when something else keeps her or nothing does.
  dryFor(b) { if (b.mine || b.trip || b.then || !this._idle(b) || !this._onDuty(b)) return ''; const L = this._orderRoutes(b); return L.every(r => this._whyWait(b, r) === 'empty') ? L[0] : ''; }
  dryBoats(route) { return this.s.boats.filter(b => this.dryFor(b) === route); }
  _dryHow(route) { const X = this.s.dry, d = Math.floor((this.s.now - 6 * HOUR) / DAY); return X.rule !== 'ask' ? X.rule : X.day === d ? X.how[route] || '' : ''; }
  // Where she sails instead, or '': another of her trips at full pay, or the same one for half, as long as it brings something.
  dryTrip(b, how) {
    if (how === 'other') return this.openTrips(b).find(r => !this.resting(r)) || ''; const r = this.dryFor(b);
    return how === 'half' && r && !this.whyNotPrepare(b.id, r) && !(!this._immune(b) && this._stormFor(b, r, HOUR)?.sure) && this.quote(b.id, r).net[0] + this.quote(b.id, r).net[1] > 0 ? r : '';
  }
  _dryDay(b) {
    const r = this.dryFor(b); if (!r) return; const X = this.s.dry, how = this._dryHow(r);
    if (!how) {
      if (this.nextMorning() - this.s.now < 3 * HOUR || !this.dryTrip(b, 'other') && !this.dryTrip(b, 'half')) return;
      const d = Math.floor((this.s.now - 6 * HOUR) / DAY); if (X.day !== d) { X.day = d; X.how = {}; } X.how[r] = 'ask'; this.emit('dry', { route: r, boat: b.id }); return;
    }
    const to = how === 'other' || how === 'half' ? this.dryTrip(b, how) : ''; if (!to) return;
    if (this.short(b, to) || b.fuel < this._fuelUse(b, to)) { if (this.serviceOn('fuel') && !this.whyNotRefuel(b.id)) this._startFuel(b); return; }
    if (!this.whyNotSend(b.id, to)) this.startTrip(b, to);
  }
  // The places where boats wait for an answer.
  dryAsks() { return this.s.dry.rule !== 'ask' ? [] : Object.keys(D.ROUTES).filter(r => this._dryHow(r) === 'ask' && this.dryBoats(r).length > 0); }
  whyNotAnswerDry(route, how) { return !has(D.ROUTES, route) || this._dryHow(route) !== 'ask' ? 'Nobody waits for an answer there.' : how !== 'ask' && DRY.includes(how) ? '' : 'Choose another trip, half pay, or wait.'; }
  // Those who wait now are made ready as if you had pressed the button yourself; the others of today go by themselves.
  answerDry(route, how) {
    if (this.whyNotAnswerDry(route, how)) return false; const L = this.dryBoats(route); this.s.dry.how[route] = how;
    for (const b of L) { const to = this.dryTrip(b, how); if (to) this.prepare(b.id, to); } return this._done();
  }
  whyNotSetDry(rule) { return DRY.includes(rule) ? '' : 'Choose ask, another trip, half pay or wait.'; }
  setDry(rule) { if (this.whyNotSetDry(rule)) return false; this.s.dry.rule = rule; return this._done(); }
  // A service contract looks after every boat with a skipper that lies at the dock, whether she repeats her trips or not.
  _tend(b) {
    if (b.mine || this.s.hands || !this._idle(b)) return; const spare = this._guards(b) ? this._guardStart(b) - this.s.now : Infinity;
    if (this.serviceOn('repair') && b.condition < b.order.repairAt && !this.whyNotRepair(b.id) && this._repairTime(b) < spare) this._startRepair(b);
    else if (this.serviceOn('fuel') && b.fuel < D.tankOf(b) * D.SERVICE.fill && !this.whyNotRefuel(b.id) && spare > 20) this._startFuel(b);
  }
  /* one press: repair her if she is worn, fill the tank if the trip needs it, and send her. You pay the same as by hand */
  // The trip she made last. When no good one is left there, another of hers that has some.
  lastRoute(b) { const L = this._able(b), last = L.includes(b.order.route) ? b.order.route : L[0], good = r => (this.free(r, b) >= 1 || this._jobWants(r, b)) && this.quote(b.id, r).net[1] > 0; return good(last) ? last : L.find(good) || last; }
  // The trip a contract still needs from her, the most pressing contract first, or ''. Boats that are out on it or about to leave count as done. A place that rests for the wish of the town is left alone.
  jobRoute(b, open = this.openTrips(b)) {
    const on = r => this.s.boats.filter(x => x !== b && (x.then === r || x.trip && !x.trip.helps && !x.trip.guard && !x.trip.recalled && x.trip.route === r)).length;
    return this.s.contracts.active.filter(c => open.includes(c.route) && !this.resting(c.route) && on(c.route) < c.need - c.have).sort((x, y) => x.due - y.due)[0]?.route || '';
  }
  // The trips a boat could leave on right now for her full pay, once she has fuel and is in order; the best paid one first. One for a contract counts even when it brings nothing itself, like a free trip somebody was promised. None where a storm would surely catch her.
  openTrips(b) {
    if (b.mine || b.then || !this._idle(b) || this._guards(b)) return []; const shut = this.wx().state === 'storm' || !this._paxOpen();
    return this._able(b).filter(r => !(shut && D.ROUTES[r].pax) && !this.whyNotPrepare(b.id, r)).map(r => this.quote(b.id, r)).filter(q => q.demand >= 1 && (q.net[1] > 0 || this._jobWants(q.route, b)) && (!q.storm?.sure || q.perHour > 0 && this._braves(q.route))).sort((x, y) => y.perHour - x.perHour).map(q => q.route);
  }
  // Your boats that have nothing to do and somewhere to go.
  waiting() {
    const key = `${this.version} ${Math.floor(this.s.now)}`; if (this._waits?.key !== key || this._waits.s !== this.s) this._waits = { key, s: this.s, list: !this.lined() ? [] : this.s.boats.filter(b => !b.mine && this.status(b.id).key === 'idle' && this.openTrips(b).length > 0) }; return this._waits.list;
  }
  careFor(b, route) {
    const at = b.busy?.kind, repair = at !== 'repair' && b.condition < Math.max(b.order.repairAt, 15), fuel = at !== 'fuel' && (this.onStep('again') && b.fuel < D.tankOf(b) * 0.95 || this.short(b, route) || this.tight(b, route) || b.fuel < 1);
    return { repair, fuel, cost: (repair ? this.repairCost(b.id) : 0) + (fuel ? this.refuelCost(b.id) : 0) };
  }
  whyNotPrepare(boatId, route) {
    const b = this.boat(boatId); if (!b) return this._whyBusy(null); if (this.s.hands) return 'First the dock. The rest comes later.'; if (b.mine) return this.whyNotSend(boatId, route);
    if (!this._able(b).includes(route)) return 'This boat cannot sail that route.'; const N = D.BOATS[b.type].needs; if (N && !this.level(N)) return 'Build a passenger terminal first.';
    if (b.nav.st !== 'berth' || b.trip || this.tows(b)) return this._whyBusy(b) || 'She is on her way.'; if (b.then) return 'She is getting ready.'; return this._whyNoCredit(this.careFor(b, route).cost);
  }
  prepare(boatId, route) { if (this.whyNotPrepare(boatId, route)) return false; const b = this.boat(boatId); b.then = route; if (this.onStep('again')) this.s.guide.again = true; this._prepare(b); return this._done(); }
  unprepare(boatId) { const b = this.boat(boatId); if (!b?.then) return false; b.then = null; return this._done(); }
  _prepare(b) {
    if (b.trip || b.nav.st !== 'berth') { b.then = null; return; } if (!this._idle(b)) return; const r = b.then, C0 = this.careFor(b, r);
    if (C0.repair) { if (this.whyNotRepair(b.id)) b.then = null; else { this._startRepair(b); this._cared('repair'); } return; }
    if (C0.fuel && this.refuelCost(b.id) + D.tankOf(b) - b.fuel > 0.5) { if (this.whyNotRefuel(b.id)) b.then = null; else { this._startFuel(b); this._cared('fuel'); } return; }
    if (D.ROUTES[r].pax && this.wx().state === 'storm') return; if (this.whyNotSend(b.id, r)) b.then = null; else this.startTrip(b, r);
  }
  _trip(route) { return { route, demand: 1, wx: null, pay: null, lots: null, workEnd: null, recalled: false, trouble: null, bonus: 1, helps: null, guard: false, caught: false }; }
  startTrip(b, routeId) {
    if (this.onStep('again') && !b.mine) this.s.guide.again = true;
    b.trip = { ...this._trip(routeId), demand: this.demand(routeId, b) }; b.since = null; b.then = null;
    if (!b.order.repeat && b.order.route !== 'either') b.order.route = routeId;
    this.version++;
  }

  /* ---------- buildings, docks, timers ---------- */
  // How many minutes the next level of a building takes.
  buildTime(type, level = 1) { return level === 1 && type === 'fuel' && this.learning() ? D.BUILDING.first : D.BUILDINGS[type].hours[level - 1] * HOUR; }
  // All that is being built, the nearest its end first.
  works() {
    const s = this.s, L = s.plots.flatMap((p, i) => p && p.work ? [{ label: D.BUILDINGS[p.type].label, sel: { kind: 'plot', id: i }, w: p.work }] : []); for (const [id, w] of Object.entries(s.dockWork)) L.push({ label: D.DOCKS[id].label, sel: { kind: 'dock', id }, w });
    if (s.finale.left > 0) L.push({ label: D.FINALE.label, sel: { kind: 'finale' }, w: s.finale }); return L.sort((a, b) => a.w.left - b.w.left);
  }
  _material() { const W = this.works()[0]; if (W) W.w.left = Math.max(1, W.w.left - D.BUILDING.trip); }
  _construction() {
    const s = this.s;
    for (const id of Object.keys(s.dockWork)) {
      const w = s.dockWork[id]; if (--w.left > 0) continue;
      delete s.dockWork[id]; s.docks.push(id); this._log(`${D.DOCKS[id].label} is open.`, 'good'); this.emit('built', { kind: 'dock', id, plot: null, level: 1 });
    }
    for (let i = 0; i < s.plots.length; i++) {
      const p = s.plots[i]; if (!p || !p.work || --p.work.left > 0) continue;
      const w = p.work; p.work = null; p.level = w.to; this._fc = null;
      this._log(w.move ? `${D.BUILDINGS[p.type].label} has moved.` : `${D.BUILDINGS[p.type].label}${w.to > 1 ? `, level ${w.to},` : ''} is ready.`, 'good');
      this.emit('built', { kind: 'building', id: p.type, plot: i, level: p.level }); if (p.type === 'warehouse' && !w.move) this._tip('warehouse');
    }
    const f = s.finale;
    if (f.left > 0 && --f.left <= 0) {
      f.left = 0; f.stage++; this._log(`Stage ${f.stage} of ${D.FINALE.label} is finished.`, 'good'); this.emit('built', { kind: 'finale', id: 'finale', plot: null, level: f.stage });
          }
  }
  _timers(now) {
    const s = this.s; GL.minute(this, now); NL.minute(this, now);
    if (s.sight && now >= s.sight.until) { s.sight = null; this.version++; }
    if (s.show !== null && now >= s.show && !s.sight) { s.show = null; this.show('fireworks'); }
    for (const c of [...s.cards]) if (now >= c.until && s.cards.includes(c)) this._close(c, c.fallback, true);
    for (const b of s.boats) {
      const t = b.trip && b.trip.trouble; if (!t) continue;
      if (t.dry && t.state === 'waiting' && s.cards.some(c => c.ctx.boat === b.id)) continue;
      if (t.dry && t.state === 'waiting') { t.state = 'hired'; t.until = now + 60; continue; }                     // the answer was given or lost: a tug is on the way
      if (t.state === 'waiting' && (t.until === null || now >= t.until)) { t.state = 'limping'; t.until = null; b.trip.workEnd = now; if (b.trip.pay !== null) b.trip.pay *= 0.5; if (b.trip.lots !== null) b.trip.lots *= 0.5; }
      else if (t.state === 'tug' && t.until === null && this.boat(t.tug)?.trip?.helps !== b.id) { t.state = 'hired'; t.until = now + 60; t.tug = null; }
      else if ((t.state === 'hired' || t.state === 'tug') && t.until !== null && now >= t.until) { b.trip.tow = t.tug || 'hired'; b.trip.trouble = null; b.trip.workEnd = t.until; this.version++; }
    }
    for (const c of [...s.contracts.active]) {
      if (c.due !== null && now >= c.due && (now >= c.due + 16 * HOUR || !this._outOn(c).length)) this._failContract(c, `Out of time: "${c.title}".`);      // the client waits for boats that are still out
    }
    if (now % HOUR < 1) for (const c of s.contracts.active) if (c.due > now && !this._warned.has(c.id) && this.failCost(c.id).money > 0 && c.due - now < this._daysOf(c) * DAY / 2) {      // the time is half over, and your boats are behind
      const t = this.jobTime(c); if (t > (c.due - now) * 0.9) { this._warned.add(c.id); this.emit('contract', { id: c.id, state: 'late', title: c.title, left: c.due - now, needs: t, bold: c.bold }); }
    }
    for (let i = s.contracts.offers.length - 1; i >= 0; i--) if (now >= s.contracts.offers[i].expires) { s.contracts.offers.splice(i, 1); this.version++; }
    for (let i = s.mods.length - 1; i >= 0; i--) { const m = s.mods[i]; if ((m.until !== null && now >= m.until) || (m.uses !== null && m.uses <= 0)) { s.mods.splice(i, 1); this.version++; } }
    if (s.flag && now >= s.flag.at) this._noon(now); if (now % HOUR === 0 || s.call && now >= s.call.until) this._callFor(now);
  }
  _hourly(now) {
    const s = this.s; if (s.hands) return B0.hourly(this, now);
    if (now % DAY === 20 * HOUR && !this.learning() && s.boats.length) this.emit('evening', { best: s.marks[0].best?.text || '', next: this.tomorrow()[0].text });
    if (now % DAY === 9 * HOUR) for (const k of Object.keys(C.SETS)) this._setDone(k); this._serviceEnds(now); this._authority(now); GL.hourly(this, now); NL.hourly(this, now); this._checkTier(); this._examTold(); this._intros(now); this._randomEvent(now); this._life(now);
  }
  _midnight(now) {
    const s = this.s; s.ledger.days.unshift(s.ledger.today); if (s.ledger.days.length > 7) s.ledger.days.length = 7;
    s.ledger.today = emptyLedger(Math.floor(now / DAY) + 1); s.marks = [noMarks(), s.marks[0]];
    for (const k of Object.keys(s.tally)) { const a = s.tally[k]; a.unshift(0); if (a.length > 5) a.length = 5; if (!a.some(v => v)) delete s.tally[k]; }
  }
  _morning(now) {
    const s = this.s; let wages = 0, upkeep = this._staff() + this._dockUpkeep();
    for (const b of s.boats) { const w = this._wage(b), u = D.BOATS[b.type].upkeep; wages += w; upkeep += u; b.spent += w + u; }
    if (s.hands) wages = upkeep = 0;                                             // you do everything yourself
    this._bill('wages', wages, 'Wages'); this._bill('upkeep', upkeep, 'Upkeep and staff');
    if (s.loan > 0) {                                      // the bank takes its part, as far as the overdraft goes
      const v = Math.round(Math.min(s.due, s.loan, Math.max(0, s.money + this._overdraft()))); s.loan -= v; if (v) this.spend('interest', v, 'Loan'); if (s.loan < 1) s.loan = s.due = 0;
    }
    // In the guide nobody waits for the second boat longer than one night: what is still missing then comes from the harbor authority.
    const short = this.guiding() && C.GUIDE[s.guide.step].id === 'second' ? Math.ceil(this.guideShort()) : 0;
    if (short > 0 && short <= C.GUIDE_BONUS) { this.earn('other', short, 'Harbor authority bonus', {}, false); this.say(`The harbor authority wants to see a fishing boat here. It adds the missing ${usd(short)}.`, 'good'); }
    const spendPer = (this._perk('fuel', 'sales') + this._perk('restaurant', 'spend')) * (this.friend('bruno') ? D.FRIENDS.bruno : 1);
    let guests = 0; for (const v of s.visitors) if (v.nav.st === 'berth') { const m = Math.round(D.GUESTS.eq[BERTH[v.berth].size] * spendPer * this._club()); v.spent += m; guests += m; }
    this.earn('visitors', guests, 'Guests spending');
    const F = s.fish; F.price = clamp(F.price + (this.rand() * 2 - 1) * D.FISH.drift * D.FISH.base, D.FISH.base * D.FISH.min, D.FISH.base * D.FISH.max); if (F.stock > 0 && this.fishPrice() >= F.sellAbove) this.sellStock(1);
    if (s.rep > D.REP.easy) s.rep -= (s.rep - D.REP.easy) * D.REP.fade;
    this.words.length = 0; this._seaMorning(now); this._dockMorning();
    this._renewCrew(); this._renewOffers(); this._renewAsks(); this._vivian(now); this._nameBusy(now); this._townWeek(now);
    if (s.tomas) this._tomasPicks();
    const ledger = s.ledger.days[0] || s.ledger.today, worst = s.boats.reduce((a, b) => !a || b.condition < a.condition ? b : a, null);
    const net = Math.round(this._result(ledger)), bought = ledger.out.purchases;
    const top = net > s.records.day && s.records.day > 0 && ledger.day > s.records.from; if (top) this._told.top = ledger.day; s.records.day = Math.max(s.records.day, net);
    const text = `Day ${ledger.day}: ${net < 0 ? 'lost' : 'earned'} ${usd(Math.abs(net))}${bought > 0 ? `, invested ${usd(bought)}` : ''}.${worst && worst.condition < 60 ? ` ${worst.name} needs a repair.` : ''}${top ? ' Your best day so far!' : ''}`;
    this._log(text, net < 0 ? 'bad' : 'info'); this.emit('report', { ledger, net, worstBoat: worst ? worst.id : null, text });
  }

  /* ---------- the sea, the docks and the guests ---------- */
  _club() { return this.level('beachclub') ? D.BUILDINGS.beachclub.guests : 1; }
  _seaMorning(now) {
    const s = this.s; if (this.wishFor('rest')) { if (!s.wish.broke) this._wished('rest', 1); s.wish.broke = false; }
    for (const r of Object.keys(D.ROUTES)) {
      const have = s.sea[r], mine = D.ROUTES[r].tier <= s.tier && s.boats.some(b => D.BOATS[b.type].routes.includes(r));
      if (s.black[r]) { if (s.black[r] <= now) { delete s.black[r]; s.sea[r] = this.grows(r); if (mine) this._log(`Vivian has left ${DESTS[D.ROUTES[r].dest].label}. The good trips are back.`, 'good'); } continue; }
      s.sea[r] = have + this._regrow(r, have);
    }
  }
  // What a full trip is worth on an ordinary day.
  _worth(route) { const R = D.ROUTES[route]; return (R.pay || (R.lots[0] + R.lots[1]) / 2 * this.s.fish.price) * D.DIFFICULTY[this.s.difficulty].pay; }
  // What the buildings and the guests do for the boats while everybody sleeps.
  _dockMorning() {
    const s = this.s, home = s.boats.filter(b => b.nav.st === 'berth'), up = (b, v) => { b.condition = Math.min(100, b.condition + v); };
    if (this.friend('mia')) for (const b of home) up(b, D.FRIENDS.mia);
    for (const b of home) { const d = BERTH[b.berth].dock; if (this.front('workshop', d)) up(b, D.HELP.workshop[this.level('workshop') - 1]); }
    for (let i = this.gifts('mend'); i > 0 && home.length; i--) up(home.reduce((a, b) => b.condition < a.condition ? b : a), D.GUESTS.mend);
    for (let i = this.gifts('learn'); i > 0; i--) for (const b of s.boats) this.learn(b, D.GUESTS.learn);
  }
  // Boats that ask for a berth today. The rest of yesterday's sail on.
  _sizes() { return ['S', 'M', 'L'].filter(z => BERTHS.some(b => b.size === z && this._berthOpen(b.id)) && (z !== 'L' || this.level('terminal'))); }
  _ask(size, door = false) {
    const G = D.GUESTS, nights = door ? 1 : this._int(...G.nights), type = this._guestType(size), s = this.s, fee = G.fee[size] * (1 + (this.rand() * 2 - 1) * G.vary) * nights * (G.name[0] + s.rep * G.name[1]) * this._club() * (type === 'liner' && s.invest.verran === 'cruise' ? 1.4 : 1);
    return { id: this._id('a'), type, name: this._guestName(type), livery: this._int(0, 5), size, nights, fee: round10(fee), wish: door ? null : this._wish(size), gift: door ? 'rep' : this.pickOne(G.gifts[size]), door, left: door ? D.RIVAL.waits : 1 };
  }
  // No two guests with the same name in port or at the gate, as long as there are names left.
  _guestName(type) { const s = this.s, used = new Set([...s.visitors, ...s.asks, s.door, s.flag?.door].map(v => v?.name)), free = C.VISITOR_NAMES[type].filter(n => !used.has(n)); return this.pickOne(free.length ? free : C.VISITOR_NAMES[type]); }
  // Most guests wish for something this harbor can give to a boat of their size, some for something else.
  _wish(size) { return this.pickOne(D.GUESTS.wishes.flatMap(w => Array(w && w !== 'alone' && BERTHS.some(b => b.size === size && this._berthOpen(b.id) && this.front(w, b.dock)) ? D.GUESTS.known : 1).fill(w))); }
  // The better the name of the harbor, the more boats to choose from.
  askers() { return this.s.tier < 2 ? 0 : D.GUESTS.asks + Math.floor(this.s.rep / D.GUESTS.fame) + (this.friend('vales') ? 1 : 0) - (this.rivalLevel() === 'strong' ? D.RIVAL.draws : 0); }
  _renewAsks() {
    const s = this.s, G = D.GUESTS, extra = this._extra('guest'); for (const m of s.mods) if (m.key === 'guest' && m.uses) m.uses--;
    s.asks = s.asks.filter(a => a.door && --a.left > 0); if (s.door) s.asks.push(s.door); s.door = null; s.picks = s.tier < 2 ? 0 : G.picks[s.tier] + extra; if (s.tier < 2) return;
    const bag = this._sizes().flatMap(z => Array(G.share[z]).fill(z)); for (let i = 0; bag.length && i < this.askers() + extra; i++) s.asks.push(this._ask(this.pickOne(bag)));
  }
  likes(ask, berthId) {
    const d = BERTH[berthId]?.dock; if (!ask || !d) return false; if (!ask.wish) return false;
    return ask.wish === 'alone' ? !this.s.visitors.some(v => BERTH[v.berth].dock === d) : this.front(ask.wish, d);
  }
  _tomasPicks() { for (const a of this.s.asks.filter(x => !x.door)) { const b = this.freeBerth(a.size); if (b && !this.whyNotWelcome(a.id, b)) this._welcome(a, b); } }
  _welcome(a, berth) {
    const s = this.s, happy = a.door || this.likes(a, berth); s.asks.splice(s.asks.indexOf(a), 1); if (!a.door) s.picks--;
    const v = this.addVisitor(berth, a.type, a.nights); v.name = a.name; v.livery = a.livery; v.happy = happy; v.gift = a.gift; v.wish = a.wish;
    v.fee = this.earn('visitors', round10(a.fee * (happy && !a.door ? D.GUESTS.happy : 1)), 'Berth fee', { visitor: v.id }); this._mark(v.fee, `${v.name} paid ${usd(v.fee)} for ${plural(a.nights, 'night')}.`);
    if (a.gift === 'rep') this.addRep(D.GUESTS.rep); return v;
  }
  _guestType(size) { return size === 'L' ? 'liner' : size === 'M' ? (this.rand() < 0.6 ? 'yacht' : 'sailboat') : (this.rand() < 0.65 ? 'sailboat' : 'motorboat'); }
  // A guest who sails in from the open sea.
  addVisitor(berth, type, days) {
    const slot = N.freeSlot('edge', this.movers()), v = { id: this._id('v'), type, name: this._guestName(type), livery: this._int(0, 5), berth, nav: { st: 'work', dest: 'edge', slot: slot < 0 ? -1 : slot, t0: this.s.now, pace: HULLS[type].quick || 1 },
      since: null, stay: days * DAY, leaveAt: null, fee: 0, spent: 0, gift: null, happy: false, wish: null };
    this.s.visitors.push(v); return v;
  }
  _visitorMoors(v, end) {
    const s = this.s; v.nav = { st: 'berth' }; v.since = null; v.leaveAt = end + v.stay;
    s.stats.visitors++; if (v.happy) { s.stats.happy++; this._wished('happy', 1); }
    this.emit('arrive', { id: v.id, type: v.type, own: false, pay: 0 });
  }
  _visitorGone(v) { this.s.visitors.splice(this.s.visitors.indexOf(v), 1); this.addRep(0.2); this.version++; }

  /* ---------- fish ---------- */
  fishPrice() { return this.s.fish.price * (1 + D.GUESTS.pay * this.gifts('price')) * (this.glut() ? D.RIVAL.fish : 1); }
  _land(lots, b) {
    const s = this.s, cap = this._perk('warehouse', 'lots'), F = s.fish; F.stock += lots;
    if (!cap || this.fishPrice() >= F.sellAbove) return this.sellStock(1, { boat: b.id });
    if (F.stock <= cap) return 0;
    const over = F.stock - cap; F.stock = cap; return this.earn('fish', over * this.fishPrice(), 'Fish sold', { boat: b.id });
  }
  sellStock(factor = 1, ref = {}) { const F = this.s.fish, cash = F.stock * this.fishPrice() * factor; F.stock = 0; return this.earn('fish', cash, 'Fish sold', ref); }

  /* ---------- skippers ---------- */
  // type: a boat she is meant for, so that her two sides matter there.
  newSkipper(level = 1, type = null) {
    const R = type && D.BOATS[type].routes.map(r => D.ROUTES[r]), fits = k => !R || (['charming', 'gruff'].includes(k) ? R.some(r => r.pax) : ['fishnose', 'impatient'].includes(k) ? R.some(r => r.lots) : true);
    const trait = this.pickOne(Object.keys(C.TRAITS).filter(k => fits(k) && (k !== 'stormhand' || this.s.tier >= D.SKY.rough))), flaw = this.pickOne(Object.keys(C.FLAWS).filter(k => fits(k) && !C.CLASH[trait]?.includes(k)));
    const used = new Set([...this.s.boats.map(b => b.skipper.name), ...this.s.crew.map(k => k.name)]), free = C.SKIPPER_NAMES.filter(n => !used.has(n));
    return { id: this._id('k'), name: this.pickOne(free.length ? free : C.SKIPPER_NAMES), level, xp: LEVEL_XP[level], trait, flaw };
  }
  // Stands in for the skipper of a boat that has none.
  _nobody() { return { id: this._id('k'), name: 'You', level: 1, xp: 0, trait: null, flaw: null }; }
  _renewCrew() { const s = this.s; s.crew = []; for (let i = 0; i < 3; i++) s.crew.push(this.newSkipper(this._int(1, Math.min(4, s.tier)))); }

  /* ---------- contracts ---------- */
  _offer(kind, route, need, days, reward, rep, open = 2, aim = null) {
    this.s.contracts.offers.push({ id: this._id('c'), kind, client: C.contractClient(this), title: C.contractTitle(kind, route, need), route, need, have: 0, reward: round10(reward), rep, days, expires: this.s.now + open * DAY, due: null, aim, round: 0, bold: false, fast: null }); const c = this.s.contracts.offers.at(-1); if (aim) c.fast = this._fast(c);
  }
  _easyOffers() {
    const O = this.s.contracts.offers;
    for (const r of ['bay', 'isle']) if (!O.some(c => c.kind === 'trips' && c.route === r)) this._offer('trips', r, 2, 3, this.learning() && !this.s.contracts.done ? C.WELCOME[r] : D.JOBS.pay * 2 * D.ROUTES[r].pay, 2);
  }
  _tripsPerDay(b, routeId) { const h = (this._minutes(b, routeId) + D.BOATS[b.type].turn) / HOUR; return D.ROUTES[routeId].pax ? Math.max(1, Math.floor((D.PAX_HOURS[1] - D.PAX_HOURS[0]) / h + 0.6)) : 22 / h; }
  _fleetTrips(route) { let n = 0; for (const b of this.s.boats) if (!b.lentUntil && D.BOATS[b.type].routes.includes(route)) n += this._tripsPerDay(b, route); return n; }
  _renewOffers() {
    const s = this.s, O = s.contracts.offers; if (this.learning()) return; if (s.tier >= D.PAIR.tier) return this._clientsAsk();
    for (let tries = 0; O.length < D.JOBS.offers && tries < 14; tries++) {
      const ease = s.contracts.done < 4 ? 0.65 : 1;            // the first jobs leave plenty of time to spare
      const kind = this.rand() < 0.7 ? 'trips' : 'catch', fleet = s.boats.filter(b => !b.lentUntil), dup = route => [...O, ...s.contracts.active].some(c => c.kind === kind && c.route === route);
      if (kind === 'trips') {
        const routes = Object.keys(D.ROUTES).filter(x => D.ROUTES[x].tier <= s.tier && fleet.some(b => D.BOATS[b.type].routes.includes(x)) && !dup(x)); if (!routes.length) continue;
        const route = this.pickOne(routes), R = D.ROUTES[route], days = this._int(2, 5), share = 0.3 + this.rand() * 0.3;
        const able = this._fleetTrips(route) * days * 0.4 * ease, need = Math.round(Math.min(this.grows(route) * days * share, able));
        if (need >= 2) this._offer(kind, route, need, days, D.JOBS.pay * need * (R.pay || (R.lots[0] + R.lots[1]) / 2 * D.FISH.base), share < 0.4 ? 2 : share < 0.5 ? 3 : 4);
      } else {
        const n = fleet.filter(b => b.type === 'fishing').length; if (!n || dup(null)) continue;
        const days = this._int(2, 4), need = Math.round((Math.min(n, 4) * 24 + Math.max(0, n - 4) * 14) * days * (0.3 + this.rand() * 0.2) * ease); this._offer(kind, null, need, days, D.JOBS.pay * need * D.FISH.base, 3);
      }
    }
  }
  // Clients of different character ask in the morning, all for boats you have: one in a hurry, a regular, a friend.
  _clientsAsk() {
    const s = this.s, O = s.contracts.offers, fleet = s.boats.filter(b => !b.lentUntil), ease = s.contracts.done < 4 ? 0.65 : 1, dup = (kind, route) => (route && this.resting(route)) || s.contracts.active.some(c => c.kind === kind && c.route === route); O.length = 0;
    const jobs = Object.keys(D.ROUTES).filter(r => D.ROUTES[r].tier <= s.tier && fleet.some(b => D.BOATS[b.type].routes.includes(r)) && !dup('trips', r)).map(route => ({ kind: 'trips', route })); if (fleet.some(b => b.type === 'fishing') && !dup('catch', null)) jobs.push({ kind: 'catch', route: null });
    const make = (j, aim) => {                                    // null when it would be too small to ask for, or cannot be done in time
      const P = D.ASKS[aim], days = this._int(...P.days), part = P.share[0] + this.rand() * (P.share[1] - P.share[0]); let need, worth;
      if (j.kind === 'catch') { const n = fleet.filter(b => b.type === 'fishing').length; need = Math.round((Math.min(n, 4) * 24 + Math.max(0, n - 4) * 14) * days * part * 0.9 * ease); worth = D.FISH.base; }
      else { const R = D.ROUTES[j.route]; need = Math.round(Math.min(this.grows(j.route) * days * part, this._fleetTrips(j.route) * days * P.able * ease)); worth = R.pay || (R.lots[0] + R.lots[1]) / 2 * D.FISH.base; }
      return need < (j.kind === 'catch' ? 5 : 2) ? null : { ...j, aim, need, days, reward: P.pay * need * worth, rep: P.rep };
    };
    const mix = l => { const a = [...l], out = []; while (a.length) out.push(...a.splice(this._int(0, a.length - 1), 1)); return out; }, all = Object.keys(D.ASKS), aims = mix(all); while (aims.length < this.clients()) aims.push(this.pickOne(all));
    let left = mix(jobs); const made = []; for (const aim of aims) { if (made.length >= this.clients()) break; const o = [...left, ...mix(jobs)].map(j => make(j, aim)).find((x, i, l) => x && !made.some(m => m.aim === x.aim && m.kind === x.kind && m.route === x.route)); if (!o) continue; made.push(o); left = left.filter(j => j.kind !== o.kind || j.route !== o.route); }
    for (const o of made.sort((a, b) => b.reward - a.reward)) this._offer(o.kind, o.route, o.need, o.days, o.reward, o.rep, 1, o.aim);
  }
  // What a regular pays, round by round.
  rounds(c) { const R = D.ASKS.steady.rounds; return R.map(k => round10(c.reward / R[c.round] * k)); }
  /* ---------- the wishes of the town ---------- */
  _mySea() { const s = this.s; return Object.keys(D.ROUTES).filter(r => D.ROUTES[r].tier <= s.tier && s.boats.some(b => D.BOATS[b.type].routes.includes(r))); }
  wishFor(kind) { const W = this.s.wish; return !!W && W.pick === kind && !W.done && this.s.now <= W.until; }
  // Places that can be left alone: the boats that sail there have somewhere else to go, and no job is waiting there.
  _restPlaces() { const s = this.s; return this._mySea().filter(r => !s.black[r] && s.flag?.route !== r && !s.contracts.active.some(c => c.route === r) && s.boats.some(b => this._able(b).includes(r)) && s.boats.every(b => !this._able(b).includes(r) || this._able(b).length > 1)); }
  resting(route) { return this.wishFor('rest') && this.s.wish.place === route; }
  wishText(o, W = this.s.wish) { return C.TOWN[o.kind].ask(o.need, o.kind === 'rest' ? lower(C.tripNames(W.place)) : ''); }
  // What you did in the last 7 days, counted each morning.
  lastWeek(kind) { const W = this.s.week.slice(1, D.TOWN.days + 1); return W.length ? W.reduce((n, d) => n + d[kind], 0) * D.TOWN.days / W.length : 0; }
  // How much each of them asks for: a bit more than in your last week. 0 when this harbor cannot do it.
  _wishSize(kind) {
    const s = this.s, T = D.TOWN, last = kind === 'rest' ? 0 : this.lastWeek(kind); if (kind === 'rest') return this._restPlaces().length ? T.rest : 0;
    if (kind === 'happy') return Math.min(D.GUESTS.picks[s.tier] * T.days - 2, Math.max(T.least.happy, Math.round(last) + T.more.happy));
    if (!this._mySea().some(r => kind === 'fish' ? D.ROUTES[r].lots : kind === 'tours' ? D.ROUTES[r].pax : r === 'salvage')) return 0;
    const n = Math.max(T.least[kind], last * T.more[kind]); return kind === 'fish' ? Math.ceil(n / 10) * 10 : Math.ceil(n);
  }
  // The first morning of a week: last week is over, and three people come with a wish. Nobody comes two weeks in a row after you helped them.
  _townWeek(now) {
    const s = this.s, W = s.wish; s.week.unshift(noWeek()); if (s.week.length > D.TOWN.days + 1) s.week.length = D.TOWN.days + 1; if (s.tier < D.TOWN.tier || s.week.length <= D.TOWN.known || (W && now < W.until)) return;
    if (W && W.pick && !W.done) this.say(`The week is over. ${this.wishName(W.pick)} still thanks you for trying.`, 'info');
    const free = Object.keys(C.TOWN).filter(k => W?.pick !== k).map(kind => ({ kind, need: this._wishSize(kind), last: kind === 'rest' ? null : Math.round(this.lastWeek(kind)) })).filter(o => o.need), list = []; while (free.length && list.length < D.TOWN.list) list.push(...free.splice(this._int(0, free.length - 1), 1));
    const places = this._restPlaces(); s.wish = { list, place: places.length ? this.pickOne(places) : null, cash: Math.max(500, Math.round(D.TOWN.thanks.rosa * this.netPerDay() / 100) * 100), broke: false, pick: null, have: 0, until: now + D.TOWN.days * DAY, done: false }; this._tip('town'); this._log('Three people of the town have a wish for this week.');
  }
  wishName(kind) { const T = C.CAST[C.TOWN[kind].who]; return T.short ? T.short[0].toUpperCase() + T.short.slice(1) : T.name; }
  whyNotChooseWish(kind) {
    const W = this.s.wish; if (!W || !W.list.some(o => o.kind === kind)) return 'Nobody wishes for this now.'; return W.pick ? 'You have chosen a wish for this week.' : '';
  }
  chooseWish(kind) { if (this.whyNotChooseWish(kind)) return false; const W = this.s.wish; W.pick = kind; W.have = 0; W.broke = false; if (kind === 'rest') for (const b of this.s.boats) if (b.order.route === W.place) b.order.route = 'either'; return this._done(); }
  _wished(kind, n) {
    if (kind in this.s.week[0]) this.s.week[0][kind] += n; if (!this.wishFor(kind)) return; const W = this.s.wish, need = W.list.find(o => o.kind === kind).need; W.have = Math.min(need, W.have + n); this.version++; if (W.have < need) return;
    W.done = true; this._thank(kind); this.say(`${this.wishText({ kind, need })}: done! ${this.wishName(kind)} ${C.CAST[C.TOWN[kind].who].short ? 'thank' : 'thanks'} you. ${C.TOWN[kind].once ? 'You get' : 'For a week:'} ${C.TOWN[kind].thanks(W.cash)}.`, 'good'); this.emit('wish', { kind });
  }
  // Seven mornings and the days that follow them.
  _thank(kind) {
    const s = this.s, V = D.TOWN.thanks, six = Math.floor((s.now - 6 * HOUR) / DAY) * DAY + DAY + 6 * HOUR, mins = six + (D.TOWN.days - 1) * DAY + HOUR - s.now, all = f => Object.keys(D.ROUTES).filter(r => f(D.ROUTES[r]));
    if (kind === 'fish') this.addMod('guest', null, V.bruno, mins); if (kind === 'salvage') this.earn('other', s.wish.cash, 'Rosa\u2019s find', {}, false);
    if (kind === 'tours') for (const r of all(R => R.lots)) this.addMod('thanks', r, V.mia, mins); if (kind === 'happy') for (const r of all(R => R.pax)) this.addMod('thanks', r, V.vales, mins);
    if (kind === 'rest') for (const r of all(R => R.pax || R.lots)) this.addMod('sea', r, V.tomas, mins);
  }
  _sailsFor(c, b) { return !b.mine && this._couldSail(c, b); }
  _couldSail(c, b) { return c.kind === 'catch' ? b.type === 'fishing' : D.BOATS[b.type].routes.includes(c.route); }
  // Boats that are out on this job now.
  _outOn(c) { return this.s.boats.filter(b => b.trip && !b.trip.helps && !b.trip.guard && !b.trip.recalled && this._sailsFor(c, b) && (c.kind === 'catch' || b.trip.route === c.route)); }
  // '14:00', '14:00 tomorrow' or '14:00 on day 9'.
  at(t) { const d = Math.floor(t / DAY) - Math.floor(this.s.now / DAY); return hhmm(t) + (d === 0 ? '' : d === 1 ? ' tomorrow' : ` on day ${Math.floor(t / DAY) + 1}`); }
  _boatFor(c) { return lower(D.BOATS[Object.keys(D.BOATS).find(t => c.kind === 'catch' ? t === 'fishing' : D.BOATS[t].routes.includes(c.route))].label); }
  // What to do for a contract, in words: how it counts, and how it stands now.
  contractInfo(id) {
    const K = this.s.contracts, c = [...K.active, ...K.offers].find(x => x.id === id); if (!c) return { how: '', now: '' };
    const out = this._outOn(c).length, late = c.due !== null && this.s.now >= c.due;
    const under = late ? 'Time is up, but the client waits for the boat that is still out.' : out ? `${plural(out, 'boat')} out on this job now.` : '';
    if (c.kind === 'trips') return { how: `Send a ${this._boatFor(c)} on "${D.ROUTES[c.route].label}" ${plural(c.need, 'time')}. These trips always pay in full. A trip counts when the boat is back at her dock.`, now: under || (this.contractWorking(c) ? 'Your boat is getting ready for the next trip.' : 'No boat is out on this job.') };
    return { how: 'Send fishing boats out, inshore or deep-sea. The fish counts when the boat is back at her dock.', now: under || (this.contractWorking(c) ? 'Your boats are getting ready for the next trip.' : 'No fishing boat is out.') };
  }
  // Boats on Repeat already do this job, so there is nothing left to press.
  contractWorking(c) { return this.mayRepeat() && !this._workers(c).length && this.s.boats.some(b => this._sailsFor(c, b)); }
  // Nobody works on this contract although something could be done.
  contractIdle(c) { return !this._outOn(c).length && !this.s.boats.some(b => this._works(c, b)) && !this.whyNotWorkContract(c.id); }
  // She does this job by herself: she repeats its trip, or any trip when only the fish counts.
  _works(c, b) { return this._sailsFor(c, b) && b.order.repeat && this.mayRepeat() && (c.kind === 'catch' || b.order.route === c.route); }
  // Without an office: the trip for this job on which she could leave right now.
  _ready(c, b) { return (c.route ? [c.route] : this._able(b)).find(r => !this.whyNotSend(b.id, r) && !this.short(b, r)); }
  _workers(c) {
    if (!this.mayRepeat()) return this.s.boats.filter(b => this._sailsFor(c, b) && this._ready(c, b)).slice(0, c.kind === 'catch' ? 26 : Math.max(0, Math.ceil(c.need - c.have) - this._outOn(c).length));
    const free = this.s.boats.filter(b => this._sailsFor(c, b) && !this._works(c, b) && !(b.trip && b.trip.helps)), busy = this.s.boats.filter(b => this._works(c, b)).length;
    return free.sort((a, b) => (this._idle(b) ? 1 : 0) - (this._idle(a) ? 1 : 0) || (a.order.repeat ? 1 : 0) - (b.order.repeat ? 1 : 0)).slice(0, c.kind === 'catch' ? free.length : Math.max(0, Math.min(3, Math.ceil(c.need - c.have)) - busy));
  }
  // What the same job looks like when more speed is promised.
  boldTerms(c) { const B = D.BOLD, safe = c.bold ? c.reward / B.pay : c.reward; return { reward: round10(safe * B.pay), days: c.fast ?? c.days, rep: c.bold ? c.rep : c.rep * B.rep, cost: round10(safe * B.late), lose: B.lose, guests: B.guests }; }
  mayBold(c) { return c.fast !== null && !c.bold && this.s.contracts.done >= D.BOLD.after; }
  // How many days there are for a promise of speed. null when your boats could not do it.
  _fast(c) { const B = D.BOLD, t = this.jobTime(c), k = B.slack[0] + this.rand() * (B.slack[1] - B.slack[0]), most = c.days * DAY * B.time; return t > most ? null : clamp(Math.round(t * k / HOUR) * HOUR, B.least * HOUR, most) / DAY; }
  _daysOf(c) { return c.bold ? c.fast : c.days; }
  // About how many minutes your boats need for what is left of a job when they do nothing else: trip after trip from now on, passengers only by day. Infinity without a boat for it.
  jobTime(c) {
    const s = this.s, now = s.now, catch_ = c.kind === 'catch', out = new Set(this._outOn(c)), L = s.boats.filter(b => !b.lentUntil && this._sailsFor(c, b)); if (!L.length) return Infinity;
    const stock = {}, day = Math.floor(now / DAY), routes = b => catch_ ? D.BOATS[b.type].routes.filter(r => D.ROUTES[r].tier <= s.tier) : [c.route], mean = r => (D.ROUTES[r].lots[0] + D.ROUTES[r].lots[1]) / 2 * 0.97;
    const Q = L.map(b => { const at = Math.max(now, this._readyAt(b)); return { b, at, first: out.has(b) ? at - D.BOATS[b.type].turn : 0 }; }); let left = c.need - c.have, end = now;
    for (const q of Q) if (q.first && left > 0) { left -= catch_ ? (q.b.trip.lots ?? mean(q.b.trip.route)) : 1; end = Math.max(end, q.first); }
    const next = q => {                                       // her next trip: when she would be home, and what it brings
      let best = null; for (const r of routes(q.b)) {
        const R = D.ROUTES[r], long = this._minutes(q.b, r); let from = q.at; if (R.pax) { const h = from % DAY; if (h < D.PAX_HOURS[0] * HOUR) from += D.PAX_HOURS[0] * HOUR - h; else if (h > D.PAX_HOURS[1] * HOUR) from += DAY + D.PAX_HOURS[0] * HOUR - h; }
        stock[r] ??= this.sea(r).free; const good = stock[r] + (Math.floor(from / DAY) - day) * this.grows(r) >= 1, n = catch_ ? mean(r) * (good ? 1 : D.SEA.thin) : 1, home = from + long; if (!best || n / (home - q.at) > best.n / (best.home - q.at)) best = { r, home, n };
      } return best;
    };
    for (let i = 0; i < 400 && left > 1e-6; i++) {
      let q = null, t = null; for (const k of Q) { const x = next(k); if (!t || x.home < t.home) { q = k; t = x; } }
      left -= t.n; stock[t.r]--; end = Math.max(end, t.home); q.at = t.home + D.BOATS[q.b.type].turn + 20;                                  // and a while for fuel
    }
    return end - now;
  }
  _paidCost(c) { if (c.aim === 'exam') return 0; if (c.bold) return this.boldTerms(c).cost; return this.s.contracts.done < 3 ? 0 : c.reward * (D.ASKS[c.aim]?.late ?? D.JOBS.late); }
  _paidRep(c) { if (c.aim === 'exam') return 0; if (c.bold) return D.BOLD.lose; return this.s.contracts.done < 3 ? 0 : D.ASKS[c.aim]?.lose ?? D.JOBS.rep; }
  // What failing or dropping a contract costs. The first jobs are for learning and cost nothing.
  failCost(id) { const A = this.s.contracts, c = [...A.active, ...A.offers].find(x => x.id === id); return c ? { money: this._paidCost(c), rep: this._paidRep(c) } : { money: 0, rep: 0 }; }
  _progress(kind, route, amount, by = null) {
    const A = this.s.contracts;
    for (const c of [...A.active]) {
      if (c.kind !== kind || c.route !== route) continue;
      c.have += amount; if (c.have < c.need) { this.emit('contract', { id: c.id, state: 'progress', reward: c.reward, title: c.title }); continue; }
      const R = D.ASKS.steady.rounds, again = c.aim === 'steady' && c.round < R.length - 1, guest = c.aim === 'guest' || c.aim === 'friend', pay = c.reward, more = guest && c.bold ? D.BOLD.guests : 1, early = c.due - this.s.now, H = this.s.records; this._undo = null; A.row++; H.row = Math.max(H.row, A.row);
      if (again) { const next = this.rounds(c)[c.round + 1]; c.round++; c.have = 0; c.reward = next; if (c.bold) c.fast = this._fast(c) ?? c.days * D.BOLD.time; c.due = this.s.now + this._daysOf(c) * DAY; } else { c.have = c.need; A.active.splice(A.active.indexOf(c), 1); }
      if (!again) { A.done++; this.s.stats.contracts++; if (this.s.tier >= 5) this.s.finale.contracts++; }           // a regular counts once, when he has come for the last time
      this.earn('contracts', pay, c.title, { contract: c.id }); this.addRep(c.rep); if (guest) this.addMod('guest', null, more, null, 1); this._log(`Contract done: ${c.title}. ${usd(pay)} from ${c.client}.${guest ? more > 1 ? ` ${more} more guests next morning.` : ' One more guest next morning.' : again ? ` The client comes back and pays ${usd(c.reward)} this time.` : ''}`, 'good'); this._mark(pay, `Contract done: ${c.title}, ${usd(pay)}.`);
      this.emit('contract', { id: c.id, state: 'done', reward: pay, title: c.title, guest: guest && more, again, bold: c.bold, row: A.row, early, boat: by }); if (this.s.flag?.kind === 'job' && this.s.flag.ref === c.id) this._tooLate(); if (c.aim === 'exam') this._examPart();
    }
  }
  _failContract(c, text) {
    if (c.aim === 'exam') return this._examOver(text); const A = this.s.contracts, was = this.s.rep; const cost = this._paidCost(c); A.active.splice(A.active.indexOf(c), 1); A.failed++; A.row = 0; if (cost) this._bill('other', cost, 'Contract penalty'); if (this._paidRep(c)) this.addRep(-this._paidRep(c)); this._log(text, 'bad'); this._mark(-c.reward, text);
    this.emit('contract', { id: c.id, state: 'failed', reward: c.reward, title: c.title, bold: c.bold, cost, rep: was - this.s.rep }); if (this.s.flag?.kind === 'job' && this.s.flag.ref === c.id) { for (const id of [...this.s.flag.boats]) this._offGuard(this.boat(id)); this.s.flag = null; } this._taunt('failed');
  }

  /* ---------- cards and random events ---------- */
  _card(key, ctx = {}) {
    const m = C.CARDS[key].make(this, ctx), now = this.s.now;
    return { id: this._id('q'), key, kind: m.kind || 'decision', title: m.title, text: m.text, options: m.options, fallback: m.options.length - 1, from: now, until: Math.max(now + 1, m.until || now + (m.minutes || 360)), at: m.at || null, ctx: m.ctx || {} };
  }
  // What has been said already, so that it is not said twice. Not worth saving.
  _fresh() { this._warned = new Set(); this._told = {}; }
  // Stories that lie open in a saved game are told in the words of today, also when the save is from an older version.
  _freshWords() {
    const s = this.s, rng = s.rng; for (const c of s.cards) if (['tale', 'moment', 'rare'].includes(c.key) && !C.CARDS[c.key].why?.(this, c)) {
      const m = C.CARDS[c.key].make(this, c.ctx), n = m.options.length; if (c.key !== 'rare' || typeof C.RARE[c.ctx.what].text === 'string') { c.title = m.title; c.text = m.text; } if (n > 1 && n < 4) { c.options = m.options; c.fallback = n - 1; }
    } s.rng = rng;
  }
  _deal(key, ctx) { const card = this._card(key, ctx); this.s.cards.push(card); this.emit('card', { card }); return card; }
  // The answers as they stand now: some prices and counts change while a card is open.
  cardOptions(card) { const rule = C.CARDS[card.key]; return rule.live ? rule.live(this, card) : card.options; }
  _close(card, option, auto) {
    const s = this.s, rule = C.CARDS[card.key], i = s.cards.indexOf(card); if (i < 0) return; s.cards.splice(i, 1);
    const cost = this.cardOptions(card)[option].cost; if (cost) this.spend(rule.costKind || 'other', cost, card.title);
    rule.apply(this, card, option, auto); if (C.EVENTS[card.key] && !auto) this._log(`${card.title}: ${lower(card.options[option].label)}.`);
    this.emit('cardClosed', { id: card.id, option, auto });
  }
  _randomEvent(now) {
    const s = this.s, h = now / HOUR % 24; if (now < D.START.minute + DAY || h < 7 || h > 19 || now - s.lastEvent < 20 * HOUR || this.learning()) return;
    if (s.cards.some(c => C.EVENTS[c.key]) || this.rand() > 0.14) return;
    const list = Object.keys(C.EVENTS).filter(k => C.EVENTS[k].when(this)); if (!list.length) return;
    s.lastEvent = now; this._deal(this.pickOne(list));
  }

  /* ---------- people, sights and the collection ---------- */
  _life(now) {
    const s = this.s, h = now / HOUR % 24, day = this.day(); if (this.learning()) return;
    // something to see
    if (!s.sight && s.show === null && now - s.lastSight > (s.people.ingrid?.picks.length ? 28 : 44) * HOUR && this.rand() < 0.2) {
      const w = this.wx(), list = Object.keys(C.SIGHTS).filter(k => { const q = C.SIGHTS[k]; return !q.asked && day >= (q.from || 0) && q.ok(w) && [h, h + 24].some(t => t >= q.hours[0] && t < q.hours[1]); });
      const fresh = list.filter(k => s.album[k] === undefined); if (list.length) this.show(this.pickOne(fresh.length && this.rand() < 0.7 ? fresh : list));
    }
    if (h < 8 || h >= 20 || s.cards.filter(c => c.kind !== 'urgent').length > 1) return;
    if (GL.on(this)) return; if (this._stories(now)) return;
    // rare things, and moments with your own skippers
    if (now - s.lastRare > 40 * HOUR && !s.cards.some(c => c.key === 'rare' || c.key === 'moment') && this.rand() < 0.15) {
      const rested = k => s.told[k] === undefined || now - s.told[k] > 20 * DAY, crew = s.boats.filter(b => !b.lentUntil && !b.mine), b = crew.length ? this.pickOne(crew) : null;
      const rare = Object.keys(C.RARE).filter(k => rested(k) && C.RARE[k].when(this)), mine = b ? Object.keys(C.MOMENTS).filter(k => rested(k) && (!C.MOMENTS[k].when || C.MOMENTS[k].when(b.skipper))) : [];
      const own = mine.length && (!rare.length || this.rand() < 0.45), what = own ? this.pickOne(mine) : rare.length ? this.pickOne(rare) : null; if (!what) return;
      s.lastRare = s.told[what] = now; if (own) this._deal('moment', { what, boat: b.id, skipper: b.skipper.id }); else this._deal('rare', { what });
    }
  }
  /* ---------- who comes next with a story ---------- */
  // The chapter that somebody can tell at this minute, or -1.
  _chapter(who, at) { const T = C.CAST[who], p = this.s.people[who], k = p ? p.picks.length : 0, t = T.tale[k]; return t && (p ? at >= p.next : T.when(this)) && (!t.when || t.when(this, p)) ? k : -1; }
  // One chapter at a time. s.lead says who comes next: first a skipper has something to say about them (leads.js), some hours later or the next morning they come themselves.
  // When no boat brings the word in time, they come without it. True when somebody has come.
  _stories(now) {
    const s = this.s, L = s.lead; if (s.cards.some(c => c.key === 'tale')) return false;
    if (L) { if (this._chapter(L.who, Math.max(now, L.from)) !== L.step) s.lead = null; else if (now >= L.due) { this._comes(L.who, L.step); return true; } return false; }
    if (now - s.lastTale < 5 * HOUR || this.rand() > 0.5) return false;
    const till = this.nextMorning() + 4 * HOUR, open = Object.values(s.people).filter(p => p.picks.length < 4).length, list = Object.keys(C.CAST).filter(k => (s.people[k] || open < 3) && this._chapter(k, till) >= 0); if (!list.length) return false;
    const who = this.pickOne(list), p = s.people[who], step = p ? p.picks.length : 0, from = Math.max(now, s.lastTale + 16 * HOUR, p?.next || 0); s.lead = { who, step, told: 0, by: null, from, due: this._byDay(from + (C.leadOf(who, step).ride ? 12 : 6) * HOUR) };      // for a passenger the boats get half a day more
    if (p?.heard) Object.assign(s.lead, { told: now, due: this._byDay(from) }); return false;                                     // put off before: the word is out already
  }
  // The same time, or 8 in the morning when that is at night.
  _byDay(t) { const h = t / HOUR % 24; return h < 8 ? t + (8 - h) * HOUR : h >= 19 ? t + (32 - h) * HOUR : t; }
  // A boat is back. When her skipper has heard of the one who comes next, she says so; when that one is on board, both come at once.
  _tells(b) {
    const s = this.s, now = s.now, L = s.lead, X = L && !L.told && C.leadOf(L.who, L.step), h = now / HOUR % 24; if (!X || b.mine || this.learning() || s.cards.some(c => c.key === 'tale')) return;
    if (X.ride) { if (now >= L.from && h >= 7 && h < 20 && this._chapter(L.who, now) === L.step) { this._log(`${b.skipper.name}: ${X.text}`); this._comes(L.who, L.step, b); } return; }
    L.told = now; L.by = b.skipper.name; L.due = this._byDay(Math.max(L.from, now + 5 * HOUR)) + Math.floor(this.rand() * 100); this._log(`${L.by}: ${X.text}`); this.emit('lead', { who: L.who, step: L.step, by: L.by, text: X.text, boat: b.id });
  }
  // Somebody stands on the quay (or calls, or writes) with a story. b: the boat she came with.
  _comes(who, step, b = null) { const s = this.s, p = s.people[who] ??= { picks: [], next: 0, later: false, heard: false }; if (s.lead?.who === who) s.lead = null; s.lastTale = s.now; p.later = false; p.heard = true; this._deal('tale', { who, step, ...(b && { by: b.skipper.name, berth: b.berth }) }); }
  // What can be said about the one who comes next, without telling the story.
  comes(L = this.s.lead) { const T = L && C.CAST[L.who], far = T?.tale[L.step].far; return !T ? '' : L.who === 'marta' ? 'The man from the bank comes to the quay.' : this.s.people[L.who]?.picks.length ? far ? `There is news from ${T.short || T.name}.` : `${T.short ? `${T.short[0].toUpperCase()}${T.short.slice(1)}` : T.name} ${T.short ? 'come' : 'comes'} to the quay.` : far ? 'Somebody calls you on the radio.' : 'Somebody new comes to the quay.'; }
  // What tomorrow brings: only what is certain, and the thing most worth staying for first.
  tomorrow() {
    const s = this.s, L = [], from = this.nextMorning(), to = from + DAY, in_ = t => t >= from && t < to, F = this.flag(), add = (key, text) => L.push({ key, text });
    if (s.lead && s.lead.due < to) add('lead', this.comes());
    if (F && !F.let && !F.deal && in_(F.at)) add('flag', F.have >= F.n ? `Vivian comes to ${F.place} at noon, and your boats are there to meet her.` : `Vivian comes to ${F.place} at noon.`);
    for (const c of s.contracts.active) if (in_(c.due)) add('job', `The last day for a job: ${c.title}, ${Math.floor(c.have)} of ${c.need} done.`);
    const storm = this.forecast().find(w => w.state === 'storm' && w.sure !== false && w.to > from && w.from < from + 14 * HOUR); if (storm) add('storm', storm.from > from ? `A storm comes at ${this.at(storm.from)}, so the morning counts.` : `The storm is over at ${this.at(storm.to)}.`);
    const work = [...s.plots.filter(p => p?.work && !p.work.move).map(p => [p.work.left, D.BUILDINGS[p.type].label]), ...Object.entries(s.dockWork).map(([k, w]) => [w.left, D.DOCKS[k].label])].filter(([left]) => s.now + left < to); if (work.length) add('built', `${work[0][1]} will be ready.`);
    if (s.busy && in_(s.busy.from)) add('busy', `${DESTS[D.ROUTES[s.busy.route].dest].label} is a busy place, and trips there pay more.`);
    const G = this.goal(); if (G && G.tier < 6 && G.items.filter(i => i.done).length === G.need - 1) add('goal', 'One more goal, and the harbor grows.');
    const sky = this.forecast().filter(w => w.to > from && w.from < from + 12 * HOUR), kind = sky.some(w => w.state === 'fog') ? 'fog' : sky.some(w => w.state !== 'calm') ? 'rough' : 'calm'; if (!storm) add(kind, { calm: 'It looks like a calm sea.', rough: 'It looks like a rough sea.', fog: 'It looks like fog.' }[kind]);
    return L;
  }
  // A story can wait: they come back after so many days, and until then one can call them from the page of the locals.
  whyNotPostpone(id, days = 1) { const c = this.s.cards.find(c => c.id === id); return !c || c.key !== 'tale' ? 'There is no story to put off.' : days >= 1 && days <= 30 ? '' : 'Choose 1 to 30 days.'; }
  postpone(id, days = 1) {
    if (this.whyNotPostpone(id, days)) return false; const s = this.s, c = s.cards.find(c => c.id === id), p = s.people[c.ctx.who]; s.cards.splice(s.cards.indexOf(c), 1);
    p.next = s.now + days * DAY; p.later = p.heard = true; this.emit('cardClosed', { id, option: null, auto: true }); return this._done();
  }
  whyNotCall(who) { const p = this.s.people[who], t = p && C.CAST[who].tale[p.picks.length]; return !t || !p.later ? 'Nobody is waiting to tell you something.' : this.s.cards.some(c => c.key === 'tale') ? 'Somebody else is at your door. Hear them out first.' : t.when && !t.when(this, p) ? 'This story has to wait a little.' : ''; }
  call(who) { if (this.whyNotCall(who)) return false; this._comes(who, this.s.people[who].picks.length); return this._done(); }
  // Rare things and small moments may simply pass, as they do when nobody answers.
  whyNotPass(id) { const c = this.s.cards.find(c => c.id === id); return c && ['rare', 'moment'].includes(c.key) ? '' : 'This needs an answer.'; }
  pass(id) { if (this.whyNotPass(id)) return false; const c = this.s.cards.find(c => c.id === id); this._close(c, c.fallback, true); return this._done(); }
  // What is said about an answer before it is given. Stories keep to themselves what they bring.
  note(card, o) { return ['tale', 'moment', 'rare'].includes(card.key) ? C.hint(o) : o.note; }
  faceName(face) { return face.startsWith('k:') ? face.slice(2) : C.CAST[face]?.name || ''; }
  // Who speaks on a card: a name from the cast, 'k:' and the name of a skipper, or null.
  cardFace(card) { return card.key === 'tale' ? card.ctx.who : card.key === 'moment' ? (b => b ? `k:${b.skipper.name}` : null)(this.boat(card.ctx.boat)) : null; }
  _taunt(kind) { const s = this.s; if (s.people.vivian?.picks.length && s.rival && !s.rival.gone && this.rand() < 0.7) this.emit('word', { face: 'vivian', name: C.CAST.vivian.name, text: this.pickOne(C.TAUNTS[kind]), about: kind }); }
  show(kind) { const s = this.s, q = C.SIGHTS[kind]; s.lastSight = s.now; s.sight = { kind, from: s.now, until: s.now + q.minutes, seen: false }; this._log(q.text); this.emit('sight', { kind }); }
  showTonight() { const s = this.s, at = Math.floor(s.now / DAY) * DAY + 21 * HOUR + 10; s.show = at > s.now ? at : at + DAY; }
  whyNotLook() { return this.s.sight ? '' : 'It is gone.'; }
  look() {
    if (this.whyNotLook()) return false; const s = this.s, v = s.sight;
    if (!v.seen) { const Q = C.SIGHTS[v.kind], n = s.sea[Q.trip]; v.seen = true; this.addRep(0.5); this.find(v.kind); if (Q.trip) this.addSea(Q.trip, 1); if (s.sea[Q.trip] > n) this.say(`${Q.title}: everybody wants to go and look. 1 more good trip to ${DESTS[D.ROUTES[Q.trip].dest].label} today.`, 'good'); }
    return this._done();
  }
  _netFind(b) {
    const s = this.s; if (this.learning() || s.now - (s.told.net ?? -DAY) < 14 * HOUR || this.rand() > 0.09) return;
    const left = Object.keys(C.FINDS).filter(k => C.FINDS[k][0] === 'net' && s.album[k] === undefined); if (!left.length) return;
    s.told.net = s.now; this.find(this.pickOne(left), { boat: b.id });
  }
  find(key, at = null) {
    const s = this.s, F = C.FINDS[key]; if (!F || s.album[key] !== undefined) return; s.album[key] = s.now;
    this._log(`New in your collection: ${F[1]}. People come to look at it: reputation +${+this.repGain(1).toFixed(1)}.`, 'good'); this.addRep(1); this.emit('found', { key, set: F[0], label: F[1], text: F[2], at });
    this._setDone(F[0]);
  }
  // A full set brings its prize, once.
  _setDone(set) {
    const s = this.s, Q = C.SETS[set]; if (s.sets.includes(set) || Object.keys(C.FINDS).some(k => C.FINDS[k][0] === set && s.album[k] === undefined)) return;
    s.sets.push(set); const pay = this.earn('other', C.purse(this) * Q.pay, Q.label, {}, false); this.addRep(Q.rep); this.say(`${Q.label}: complete! ${Q.prize} ${usd(pay)}.`, 'good'); this.showTonight();
  }

  /* ---------- Vivian ---------- */
  // Now and then she names a place in the morning: tomorrow at noon she comes there with n boats.
  _vivian(now) {
    const s = this.s; if (s.tier < 2 || s.rival?.gone) return;
    if (!s.rival) { s.rival = { strength: D.RIVAL.strength, next: now + D.RIVAL.first * DAY, gone: false, deals: 0, glut: 0 }; return; }
    const R = s.rival; R.strength = clamp(R.strength + D.DIFFICULTY[s.difficulty].rival, 0, 100); if (s.flag || now < R.next || GL.on(this) || NL.on(this)) return;                            // one big danger at a time
    const open = FLAGGED.filter(r => D.ROUTES[r].tier <= s.tier && !s.black[r] && !(s.busy && s.busy.route === r && s.busy.to > now) && s.boats.some(b => D.BOATS[b.type].routes.includes(r))); if (!open.length) return;
    const stakes = open.map(r => this._stake(r)), top = Math.max(...stakes.map(x => x.worth)), [big, small] = D.RIVAL.matters.map(k => k * top), spare = this.rand() < 0.5 ? 0 : 1, main = open.filter((r, i) => stakes[i].worth >= big), side = open.filter((r, i) => stakes[i].worth < big && stakes[i].worth >= small), route = this.pickOne(spare && side.length ? side : main);
    const plan = this._plan(open, route, now, top);
    s.flag = { ...plan, n: clamp(D.RIVAL.boats[s.tier] + (!spare && s.tier >= D.RIVAL.muchTier ? D.RIVAL.much : 0) + { weak: -1, normal: 0, strong: D.RIVAL.more }[this.rivalLevel()] - (this.friend('vivian') ? 1 : 0), 1, DESTS[D.ROUTES[plan.route].dest].slots.length - 1), boats: [], at: now + 30 * HOUR, let: false, deal: false, price: null, door: null }; s.flag.door = this._doorGuest(s.flag, D.RIVAL.odds[spare]);
    R.next = now + (D.RIVAL.every + (R.strength < D.RIVAL.weak ? 1 : R.strength > D.RIVAL.strong ? -1 : 0)) * DAY; const F = this.flag(); this.say(F.kind === 'place' ? `${C.RIVAL_NAME} comes to ${F.place} at noon tomorrow with ${plural(F.n, 'boat')}.` : `${C.RIVAL_NAME} comes at noon tomorrow with ${plural(F.n, 'boat')}. ${F.wants}`, 'bad'); this.emit('rival', { kind: 'flag', text: this.s.log[0].text }); if (s.tips.includes('flag')) this._taunt('move');
  }
  // What she is after this time. The first time it is always a place. She meets you where your boats sail anyway.
  _plan(open, route, now, top) {
    const s = this.s, at = now + 30 * HOUR, place = { kind: 'place', ref: null, route }, list = [place]; if (!s.tips.includes('flag')) return place;
    const near = open.includes('bay') ? 'bay' : route, fishy = open.filter(r => D.ROUTES[r].lots); if (fishy.length) list.push({ kind: 'fish', ref: null, route: this.pickOne(fishy) });
    const best = (l, f) => l.reduce((a, b) => !a || f(b) > f(a) ? b : a, null), v = best(s.visitors.filter(v => v.fee > 0 && (v.leaveAt ?? now + v.stay) > at + DAY / 2), v => this._refund(v, at)), c = best(s.contracts.active.filter(c => c.due > at && c.aim !== 'exam'), c => c.reward);
    if (v) list.push({ kind: 'guest', ref: v.id, route: near }); if (c) list.push({ kind: 'job', ref: c.id, route: c.route && open.includes(c.route) ? c.route : near });
    return this.pickOne(list.flatMap(p => p.ref ? [p, p] : [p]).filter(p => p === place || this._stakeOf({ ...p, at }).worth >= D.RIVAL.least * top));
  }
  // What a guest gets back when she leaves at that time.
  _refund(v, at) { return round10(v.fee * clamp(((v.leaveAt ?? at + v.stay) - at) / v.stay, 0, 1)); }
  glut() { const R = this.s.rival; return !!R && !R.gone && R.glut > this.s.now; }
  _stakeOf(f) {
    if (f.kind === 'place') return this._stake(f.route); const s = this.s;
    if (f.kind === 'fish') { const W = s.week.slice(1, 5), lots = W.length ? W.reduce((n, d) => n + d.fish, 0) / W.length : s.week[0].fish; return { trips: 0, worth: round10(lots * D.RIVAL.days * s.fish.price * (1 - D.RIVAL.fish)) }; }
    if (f.kind === 'guest') { const v = s.visitors.find(x => x.id === f.ref); return { trips: 0, worth: v ? this._refund(v, f.at) : 0 }; }
    const c = s.contracts.active.find(x => x.id === f.ref); return { trips: 0, worth: c ? round10(c.reward * D.RIVAL.half) : 0 };
  }
  // A deal has its price, and every deal makes the next one dearer.
  _dealPrice(worth) { return round10(worth * (D.RIVAL.deal.price + D.RIVAL.deal.step * this.s.rival.deals)); }
  // weak, normal or strong; '' when there is no rival.
  rivalLevel() { const R = this.s.rival; return !R || R.gone ? '' : R.strength < D.RIVAL.weak ? 'weak' : R.strength > D.RIVAL.strong ? 'strong' : 'normal'; }
  // What a place brings while she would sit there: the good trips of those mornings, as many as your boats can really sail, and the last one that stands there now, at what your crews and docks make of them.
  _stake(route) {
    const grow = this.grows(route), L = this.s.boats.filter(b => D.BOATS[b.type].routes.includes(route)), can = L.reduce((n, b) => n + this._tripsPerDay(b, route) / this._able(b).length, 0), R = D.ROUTES[route], sky = 1 + this._share('rough') * (this._roughPay(route, 'rough') - 1);
    const trips = Math.max(1, Math.round((D.RIVAL.days - 1) * Math.min(grow, can) + 1)); return { trips, worth: round10(trips * sky * (R.pay || (R.lots[0] + R.lots[1]) / 2 * this.fishPrice()) * L.reduce((n, b) => n + this._payFactor(b, route, 'calm'), 0) / Math.max(1, L.length)) };
  }
  // What the boats that can be spared most easily would earn that morning.
  _guardCost(n) {
    const each = {}, list = this.s.boats.map(b => { each[b.type] ??= this._yield(b.type, 1, b.berth); return { n: b.type === 'tug' ? D.RIVAL.tug : 1, v: each[b.type] * D.RIVAL.morning + this._guardFuel(b) * this._fuelFor(b.berth) + D.RIVAL.wear * this._pointPrice(b) }; }).sort((a, b) => a.v / a.n - b.v / b.n);
    let sum = 0; for (const x of list) { if (n <= 0) break; sum += x.v; n -= x.n; } return round10(sum);
  }
  // Her guest pays clearly less or clearly more than a guard would leave you: then also what her berth would have brought. A small sum comes in a small boat, a large one never does, even if you have to make room first.
  _doorGuest(f, [a, b]) {
    const { worth } = this._stakeOf(f), G = D.GUESTS, all = this._sizes(), pay = Math.max(worth - this._guardCost(f.n), worth * 0.2) * (a + this.rand() * (b - a)), fit = all.filter(z => pay < G.fee[z] * D.RIVAL.rich), sizes = fit.length ? fit : all.slice(-1), room = sizes.filter(z => this.freeBerth(z)), far = z => Math.abs(Math.log(pay / G.fee[z] / 3)), size = (room.length ? room : sizes).reduce((p, z) => far(z) < far(p) ? z : p);
    return { ...this._ask(size, true), fee: Math.max(100, round10(pay + (a > 1 ? 2 * G.fee[size] : 0))) };
  }
  // Her plan and what hangs on it. trips = good trips you lose if she stays, worth = what those would bring, cost = what the guards would earn that morning, lasting = what stays when she turns back.
  flag() {
    const s = this.s, f = s.flag; if (!f) return null; const { trips, worth } = this._stakeOf(f), name = f.kind === 'guest' ? s.visitors.find(v => v.id === f.ref)?.name || '' : f.kind === 'job' ? s.contracts.active.find(c => c.id === f.ref)?.title || '' : '';
    return { kind: f.kind, name, price: f.deal && f.price !== null ? f.price : this._dealPrice(worth), wants: { place: '', fish: 'She wants to flood the market with cheap fish.', guest: `She wants to take your guest ${name}.`, job: `She wants the client of your job: ${name}.` }[f.kind], route: f.route, place: DESTS[D.ROUTES[f.route].dest].label, n: f.n, have: Math.min(f.n, this._guardOf(f.boats.map(id => this.boat(id)))), boats: [...f.boats], at: f.at, let: f.let, deal: f.deal, level: this.rivalLevel(), strength: Math.round(s.rival.strength), door: f.door, days: D.RIVAL.days, trips, worth, cost: this._guardCost(f.n), lasting: f.kind === 'guest' ? `${name} stays and speaks well of you` : f.kind === 'job' ? `The client pays ${Math.round(D.RIVAL.thanks * 100)}% more for that` : `${C.tripNames(f.route)} pay ${Math.round(D.RIVAL.proud * 100)}% more, for good` };
  }
  // A tug is strong enough to count for two.
  _guardOf(list) { return list.reduce((n, b) => n + (b?.type === 'tug' ? D.RIVAL.tug : 1), 0); }
  _guards(b) { return !!this.s.flag && this.s.flag.boats.includes(b.id) && !b.trip?.guard; }
  // When a guard has to leave, with two hours to spare for the queue at the entrance.
  _guardStart(b) { const f = this.s.flag, i = f.boats.indexOf(b.id); return f.at - this._leg(b, D.ROUTES[f.route].dest, 'out') - HOUR * (2 + (i < 0 ? f.boats.length : i)); }
  _guardFuel(b) { return D.BOATS[b.type].tank * D.RIVAL.fuel; }
  // When she is ready to leave again, as far as anybody can tell.
  _readyAt(b) {
    const now = this.s.now, t = b.trip, n = b.nav, turn = D.BOATS[b.type].turn; if (n.st === 'berth') return now + (b.busy ? b.busy.left + (b.busy.waiting ? 120 : 0) : t ? (t.helps ? 6 * HOUR : this._minutes(b, t.route) + turn) : 0);
    if (n.st === 'back') return N.legEnd(b) + turn; const back = this._leg(b, n.dest, 'back') + turn; if (n.st === 'work') return Math.max(now, t && t.workEnd !== null ? t.workEnd : now + 2 * HOUR) + back;
    return N.legEnd(b) + (t && !t.helps ? D.ROUTES[t.route].work / this._pace(b) : 20) + back;
  }
  whyNotGuard(boatId, on = true) {
    const f = this.s.flag, b = this.boat(boatId); if (!b) return this._whyBusy(null); if (!f) return 'Vivian has not named a place.';
    if (on && b.mine) return 'She has no skipper. Hire one first.';
    if (!on) return f.boats.includes(boatId) ? '' : 'She does not stand guard.'; if (f.boats.includes(boatId)) return 'She already stands guard.'; if (this.flag().have >= f.n) return 'Enough boats stand guard.';
    if (b.condition < 15) return 'She is too worn to sail. Repair her first.'; return this._readyAt(b) > this._guardStart(b) + 40 ? 'She cannot be there by noon.' : '';
  }
  // Puts a boat on guard or takes her off. She works until it is time, sails there by herself and comes home after noon.
  guard(boatId, on = true) {
    if (this.whyNotGuard(boatId, on)) return false; const f = this.s.flag; f.let = f.deal = false; if (on) f.boats.push(boatId); else this._offGuard(this.boat(boatId)); return this._done();
  }
  _offGuard(b) { const f = this.s.flag; if (f && f.boats.includes(b.id)) f.boats.splice(f.boats.indexOf(b.id), 1); if (b.trip?.guard) { if (b.nav.st === 'berth') { b.trip = null; b.since = null; } else if (b.nav.st === 'work') b.trip.workEnd = this.s.now; } }
  whyNotLetGo() { return !this.s.flag ? 'Vivian has not named a place.' : this.s.flag.let && !this.s.flag.deal ? 'You have already decided to let her have it.' : ''; }
  letGo() { if (this.whyNotLetGo()) return false; for (const id of [...this.s.flag.boats]) this._offGuard(this.boat(id)); this.s.flag.let = true; this.s.flag.deal = false; return this._done(); }
  // The third answer: the place stays yours without guards and she keeps away for some days, but she gets much stronger. Until noon you can still change your mind.
  whyNotDeal() { const f = this.s.flag; return !f ? 'Vivian has not named a place.' : f.deal ? 'You have already made a deal.' : this.rivalLevel() === 'strong' ? 'She is too strong to need a deal. Turn her back first.' : ''; }
  deal() { if (this.whyNotDeal()) return false; for (const id of [...this.s.flag.boats]) this._offGuard(this.boat(id)); this.s.flag.price = this.flag().price; this.s.flag.let = this.s.flag.deal = true; return this._done(); }
  _guardDuty(now) {
    const f = this.s.flag;
    for (const b of this.s.boats) {
      if (!this._guards(b) || !this._idle(b) || now < this._guardStart(b)) continue;
      if (b.fuel < this._guardFuel(b) && !this.whyNotRefuel(b.id)) { this._startFuel(b); continue; }
      b.trip = { ...this._trip(f.route), guard: true }; b.since = now - 2 * HOUR; this.version++;        // guards go first
    }
  }
  _noon(now) {
    const s = this.s, f = s.flag, R = s.rival, F = this.flag(), there = s.boats.filter(b => b.trip?.guard && b.nav.st === 'work'); for (const b of there) b.trip.workEnd = now;
    s.flag = null;
    if (f.deal) {
      s.stats.deals++; R.strength = clamp(R.strength + D.RIVAL.deal.strength, 0, 100); R.next = Math.floor(now / DAY) * DAY + 6 * HOUR + D.RIVAL.deal.days * DAY; if (F.price) this._bill('other', F.price, 'Deal with Vivian'); R.deals++; this._mark(F.worth, `Your deal with Vivian cost ${usd(F.price)}.`);
      this._log(`Vivian keeps the deal and keeps away for ${D.RIVAL.deal.days} days. It cost ${usd(F.price)}, she is stronger now, and the next deal costs more.`, 'good'); this.emit('rival', { kind: 'deal', text: s.log[0].text }); return;
    }
    if (this._guardOf(there) >= f.n) {
      s.stats.turned++; R.strength = clamp(R.strength - D.RIVAL.turned, 0, 100); R.deals = Math.max(0, R.deals - 1); this.addRep(f.kind === 'guest' ? 1 + D.RIVAL.name : 1); this._mark(F.worth, `Vivian turned back at ${F.place}.`);
      const P = s.mods.find(m => m.key === 'perk' && m.route === f.route), c = f.kind === 'job' && s.contracts.active.find(x => x.id === f.ref); if (c) c.reward = round10(c.reward * (1 + D.RIVAL.thanks)); else if (f.kind === 'guest') ; else if (P) P.value *= 1 + D.RIVAL.proud; else this.addMod('perk', f.route, 1 + D.RIVAL.proud);
      this._log(`Vivian saw your boats at ${F.place} and turned back. She is weaker now. ${F.lasting}.`, 'good'); this.emit('rival', { kind: 'won', text: s.log[0].text }); this._taunt('won'); return;
    }
    if (f.kind !== 'place') return this._takes(f, F, there.length, now);
    s.black[f.route] = Math.floor(now / DAY) * DAY + D.RIVAL.days * DAY + 6 * HOUR; s.sea[f.route] = 0; s.door = f.door; R.strength = clamp(R.strength + D.RIVAL.stayed, 0, 100); this._mark(-F.worth, `Vivian took ${F.place}.`);
    this.say(`Vivian sits at ${F.place} for ${D.RIVAL.days} days.${there.length ? ' Your guard was too small.' : ''} One of her guests comes to you tomorrow.`, 'bad'); this.emit('rival', { kind: 'stays', text: s.log[0].text }); this._taunt('took');
  }

  // She stays, and gets what she came for.
  _takes(f, F, there, now) {
    const s = this.s, R = s.rival; s.door = f.door; R.strength = clamp(R.strength + D.RIVAL.stayed, 0, 100); let text;
    if (f.kind === 'fish') { R.glut = Math.floor(now / DAY) * DAY + D.RIVAL.days * DAY + 6 * HOUR; text = `Vivian sells cheap fish. For ${D.RIVAL.days} days your fish brings ${Math.round((1 - D.RIVAL.fish) * 100)}% less.`; }
    if (f.kind === 'guest') { const v = s.visitors.find(x => x.id === f.ref); if (v) { this._bill('other', F.worth, 'Paid back to a guest'); v.fee = Math.max(0, v.fee - F.worth); v.leaveAt = now; } text = `${F.name} moves to Vivian. You paid back ${usd(F.worth)}.`; }
    if (f.kind === 'job') { const c = s.contracts.active.find(x => x.id === f.ref); if (c) c.reward = round10(c.reward * D.RIVAL.half); text = `Vivian talked to your client. The job "${F.name}" pays only half now.`; }
    this._mark(-F.worth, text); this.say(`${text}${there ? ' Your guard was too small.' : ''} One of her guests comes to you tomorrow.`, 'bad'); this.emit('rival', { kind: 'stays', text: s.log[0].text }); this._taunt('took');
  }
  // The job she wanted is finished before she comes: nothing is left for her to take.
  _tooLate() {
    const s = this.s, f = s.flag; for (const id of [...f.boats]) this._offGuard(this.boat(id)); s.flag = null; s.stats.turned++; s.rival.deals = Math.max(0, s.rival.deals - 1); s.rival.strength = clamp(s.rival.strength - D.RIVAL.stayed, 0, 100);
    this.say('The job is done before Vivian comes. She stays at home, and that counts as kept away.', 'good'); this.emit('rival', { kind: 'won', text: s.log[0].text });
  }

  /* ---------- tiers, guide, safety net ---------- */
  goal() {
    const s = this.s, item = (key, label, have, need) => ({ key, label, have: Math.floor(have), need, done: have >= need });
    if (s.tier < 5) {
      const T = D.TIERS[s.tier + 1], have = { earned: s.earned, boats: s.boats.length, jobs: s.contracts.done, lots: s.stats.lots, happy: s.stats.happy, big: s.stats.big, built: this.worthNew(), turned: s.stats.turned + s.stats.deals * D.RIVAL.deal.goal };
      return { tier: s.tier + 1, name: T.name, need: Math.min(D.DIFFICULTY[s.difficulty].goals, Object.keys(T.goals).length - 1), items: Object.keys(T.goals).map(k => item(k, C.GOALS[k][0], have[k], T.goals[k])) };
    }
    if (s.finale.stage >= D.FINALE.stages) return null;
    const items = [item('stages', 'Stages finished', s.finale.stage, D.FINALE.stages)];
    if (!s.finale.left) items.push(item('money', 'Money for the next stage', Math.max(0, s.money), D.FINALE.stage));
    items.push(item('jobs', `Contracts as a ${D.TIERS[5].name}`, s.finale.contracts, D.FINALE.contracts)); return { tier: 6, name: D.FINALE.label, need: items.length, items };
  }
  // Everything that stands or lies here at the price of new, also what is being built. Selling and pulling down count back.
  worthNew() {
    const s = this.s, levels = (p, n) => D.BUILDINGS[p.type].cost.slice(0, n).reduce((a, b) => a + b, 0);
    return s.boats.reduce((n, b) => n + (b.lentUntil ? 0 : D.BOATS[b.type].price * (1 + (b.refit ? 0.25 : 0) + (b.big ? D.BIG_TANK.price : 0))), 0) + s.docks.reduce((n, k) => n + D.DOCKS[k].cost, 0) + Object.keys(s.dockWork).reduce((n, k) => n + (s.docks.includes(k) ? 0 : D.DOCKS[k].cost), 0) + s.plots.reduce((n, p) => n + (p ? levels(p, p.level + (p.work && !p.work.move ? 1 : 0)) : 0), 0);
  }

  /* ---------- the test of the town ---------- */
  // Two jobs at once, cut to what your boats can do now: one for the passenger boats and one for the fishing boats, or both for those you have.
  examJobs() {
    const s = this.s, E = D.EXAM[s.tier + 1]; if (!E) return null; const L = s.boats.filter(b => !b.mine && !b.lentUntil), sea = Object.keys(D.ROUTES).filter(r => D.ROUTES[r].tier <= s.tier && !s.black[r] && !this.resting(r)), ease = E.ease ** Math.min(5, s.exam?.tries || 0);
    const has_ = r => L.some(b => D.BOATS[b.type].routes.includes(r)), pax = sea.filter(r => D.ROUTES[r].pax && has_(r)).sort((a, b) => D.ROUTES[b].pay - D.ROUTES[a].pay), fish = sea.some(r => D.ROUTES[r].lots) && L.some(b => b.type === 'fishing'), kinds = [...pax.slice(0, fish ? 1 : 2), ...(fish ? [null] : [])]; if (!kinds.length) return null;
    const same = kinds.length === 2 && !fish, need = (r, n) => this.jobTime({ kind: r ? 'trips' : 'catch', route: r, need: n, have: 0 }) / HOUR, fit = hours => kinds.map(r => { const step = r ? 1 : 5, least = r ? 2 : 10; let n = 0; for (let i = least; i <= (r ? 30 : 400) && need(r, i) <= hours * ease / (same ? 2 : 1); i += step) n = i; return { route: r, need: n }; });
    let jobs = fit(E.work); if (jobs.some(j => !j.need)) jobs = fit(E.night); if (jobs.some(j => !j.need)) return null; const T = jobs.map(j => need(j.route, j.need)), takes = same ? T[0] + T[1] : Math.max(...T);
    return { jobs: jobs.map(j => ({ ...j, title: C.contractTitle(j.route ? 'trips' : 'catch', j.route, j.need), reward: round10(D.JOBS.pay * j.need * (j.route ? D.ROUTES[j.route].pay : D.FISH.base)) })), takes, hours: Math.max(E.least, Math.ceil(takes * E.slack)), gift: E.gift };
  }
  // Only one goal is missing: then the test can stand in for it.
  examOpen() { const s = this.s, g = !s.hands && D.EXAM[s.tier + 1] && this.goal(); return !!g && !s.exam?.passed && g.items.filter(i => i.done).length === g.need - 1; }
  whyNotExam() {
    const s = this.s; if (!this.examOpen()) return 'The town offers no test now.'; if (s.exam?.on) return 'The test is running.'; if (s.exam && s.now < s.exam.next) return `The town gives you another try from ${this.at(s.exam.next)}.`;
    const w = this.stormAhead(); if (GL.on(this) || this.wx().state === 'storm' || w && w.from - s.now < 14 * HOUR) return 'A storm is on its way. The test waits until it is over.'; return s.boats.some(b => !b.mine && !b.lentUntil) ? '' : 'You need a boat with a skipper for this.';
  }
  startExam() {
    if (this.whyNotExam()) return false; const s = this.s, P = this.examJobs(), E = D.EXAM[s.tier + 1]; if (!P) return false; s.exam = { tries: 0, told: true, passed: '', ...s.exam, on: true, next: s.now, from: s.now, due: s.now + P.hours * HOUR };
    for (const j of P.jobs) s.contracts.active.push({ id: this._id('c'), kind: j.route ? 'trips' : 'catch', client: 'the town', title: j.title, route: j.route, need: j.need, have: 0, reward: j.reward, rep: E.rep, days: P.hours / 24, expires: s.now, due: s.exam.due, aim: 'exam', round: 0, bold: false, fast: null });
    this._log(`The test for ${D.TIERS[s.tier + 1].name} has begun: ${P.jobs.map(j => j.title).join(', ')}.`); this.emit('exam', { state: 'on' }); return this._done();
  }
  _examTold() { const s = this.s; if (s.exam?.told || s.now / HOUR % 24 < 7 || s.now / HOUR % 24 > 20 || this.whyNotExam()) return; s.exam = { tries: 0, next: s.now, on: false, passed: '', from: s.now, due: s.now, ...s.exam, told: true }; this.emit('exam', { state: 'open' }); }
  _examPart() {
    const s = this.s, X = s.exam; if (!X?.on) return; const left = s.contracts.active.filter(c => c.aim === 'exam'); if (left.length) return void this.emit('exam', { state: 'part', title: left[0].title, left: X.due - s.now });
    const E = D.EXAM[s.tier + 1]; X.on = false; X.passed = X.due - s.now >= E.best * (X.due - X.from) ? 'best' : 'good'; if (X.passed === 'best') this.earn('other', E.gift, 'Gift of the town', {}, false); this._log(`The test for ${D.TIERS[s.tier + 1].name}: passed.`, 'good'); this.emit('exam', { state: 'passed', best: X.passed === 'best' }); this._checkTier();
  }
  _examOver(text) {
    const s = this.s, A = s.contracts, X = s.exam; A.active = A.active.filter(c => c.aim !== 'exam'); if (!X?.on) return; X.on = false; X.tries++; X.told = false; X.next = s.now + D.EXAM[s.tier + 1].wait * HOUR; this._log(`${text} The test is over for today.`, 'bad'); this.emit('exam', { state: 'failed', next: X.next });
  }
  _checkTier() {
    const s = this.s; if (s.tier >= 5) return; const g = this.goal(), test = s.exam?.passed || ''; if (g.items.filter(i => i.done).length < g.need && !test) return;
    s.tier++; s.exam = null; const T = D.TIERS[s.tier]; this.earn('other', T.grant, 'Grant', {}, false); this._log(`You now run a ${T.name}.`, 'good');
    this.emit('tier', { tier: s.tier, name: T.name, grant: T.grant, test }); this.showTonight(); this._taunt('tier');
    if (s.tier === 2 && !s.rival) s.rival = { strength: D.RIVAL.strength, next: (Math.floor(s.now / DAY) + D.RIVAL.first) * DAY + 6 * HOUR, gone: false, deals: 0, glut: 0 };
    if (s.tier === 3) this._tip('investments'); if (s.tier === 4) this._tip('verran'); if (s.tier === 5) { this._tip('finale'); this._tip('buyout'); }
  }
  // While the guide runs nothing goes wrong by chance: the one breakdown it teaches comes by itself.
  guiding() { const s = this.s, G = s.guide; return !s.hands && !G.off && G.step < C.GUIDE.length && s.tier === 1; }
  // The beginning and the guide. Until both are over the weather is calm, stories, events and sights wait, and nobody sends a message that has nothing to do with the step.
  learning() { return !!this.s.hands || this.guiding(); }
  // Which step of the guide it is, and whether the line at the bottom has been taught or is being taught now.
  onStep(id) { const G = this.s.guide; return !this.s.hands && !G.off && C.GUIDE[G.step]?.id === id; }
  lined() { return !this.learning() || !this.s.hands && this.s.guide.step >= AGAIN; }
  // The guide is over: life begins. What the sky does within twelve hours stays as it is, the first story comes next day at the earliest.
  _lifeBegins() {
    this.s.contracts.offers.length = 0; this._renewOffers(); const s = this.s, W = s.weather, end = Math.ceil((s.now + 12 * HOUR) / BLOCK_MIN) * BLOCK_MIN; s.lastEvent = s.lastTale = s.lastRare = s.lastSight = s.now;
    while (W.length > 1 && W[W.length - 1].from >= end) W.pop(); const last = W[W.length - 1]; if (last.to > end && last.from < end) last.to = end; this._fc = null; this._extendWeather();
  }
  guideStepDone(id) {
    const G = this.s.guide; if (G.off || G.step >= C.GUIDE.length || C.GUIDE[G.step].id !== id) return;
    this.emit('guide', { step: G.step, id, done: true }); G.step++;
    if (id === 'contract') { this.earn('other', C.GUIDE_BONUS, 'Harbor authority bonus', {}, false); this._log(`The harbor authority welcomes you with ${usd(C.GUIDE_BONUS)}.`, 'good'); }
    if (G.step >= C.GUIDE.length) { this._lifeBegins(); this._log(C.GUIDE_DONE, 'good'); this.emit('guide', { step: G.step, id: 'done', done: true }); return; }
    if (C.GUIDE[G.step].id === 'guest') this._deal('guest');
    if (C.GUIDE[G.step].id === 'contract') this._easyOffers();
    this.emit('guide', { step: G.step, id: C.GUIDE[G.step].id, done: false });
  }
  _guide() {
    const s = this.s; if (s.hands) return;
    for (let i = 0; i < C.GUIDE.length && !s.guide.off && s.guide.step < C.GUIDE.length - 1; i++) {
      const id = C.GUIDE[s.guide.step].id;
      const done = id === 'send' ? s.stats.trips > 0 || s.boats.some(b => b.trip) : id === 'fuel' ? !!this.building('fuel') : id === 'income' ? s.stats.trips > 0 : id === 'guest' ? !s.cards.some(c => c.key === 'guest')
        : id === 'contract' ? s.contracts.active.some(c => this._outOn(c).length || s.boats.some(b => this._works(c, b))) || s.contracts.done > 0 : id === 'again' ? s.guide.again || !s.boats.some(b => !b.mine) : id === 'second' ? s.boats.length >= 2 : s.guide.fuel && s.guide.repair;
      if (!done) { if (id === 'contract' && !s.contracts.offers.length && !s.contracts.active.length) this._easyOffers(); return; }
      this.guideStepDone(id);
    }
  }
  _authority(now) {
    const s = this.s, price = this.price('boat', 'motorboat');
    for (const b of [...s.boats]) {
      if (b.lentUntil === null || now < b.lentUntil || !this._idle(b)) continue;
      if (s.boats.length < 2 && s.money < price) { b.lentUntil = now + 2 * DAY; this.say(`The harbor authority lets you keep ${b.name} for two more days.`, 'info', { boat: b.id }); continue; }
      this._offGuard(b); s.boats.splice(s.boats.indexOf(b), 1); this._dropCards(b.id); this.say(`${b.name} has gone back to the harbor authority.`, 'info');
    }
    if (s.boats.length || s.money >= price) return;
    if (s.lentAt !== null && now - s.lentAt < 15 * DAY && s.money + (this.whyNotLoan() ? 0 : this.loanOffer().get) >= price) return;   // the bank can still help
    let berth = this.freeBerth('S'); if (!berth) { const b = BERTHS.find(x => x.size === 'S' && this._berthOpen(x.id) && !this._visitorAt(x.id)); if (!b) return; berth = b.id; }
    const b = this._makeBoat('motorboat', berth, true); b.condition = 75; b.lentUntil = now + 5 * DAY; b.nav = { st: 'berth' }; s.boats.push(b); s.lentAt = now; this.addRep(-5);
    this.say(`The harbor authority lends you ${b.name} for five days. That costs 5 reputation.`, 'info', { boat: b.id });
  }
  _dropCards(boatId) { for (const c of [...this.s.cards]) if (c.ctx.boat === boatId) this._close(c, c.fallback, true); }
  // crewed: with a skipper. A boat you buy has none.
  _makeBoat(type, berth, crewed = false) {
    const s = this.s, names = D.NAMES[type], used = new Set(s.boats.map(b => b.name)); let name = names.find(n => !used.has(n)), i = 2;
    while (!name) { name = names.map(n => `${n} ${i}`).find(n => !used.has(n)); i++; }
    const slot = N.freeSlot('edge', this.movers());
    return { id: this._id('b'), type, name, livery: this._int(0, 5), berth, nav: { st: 'work', dest: 'edge', slot, t0: s.now, pace: HULLS[type].quick || 1 }, condition: 100, fuel: D.BOATS[type].tank, refit: null, big: false, skipper: crewed ? this.newSkipper(1, type) : this._nobody(),
      trip: null, busy: null, order: { route: null, repeat: false, repairAt: 60 }, then: null, since: null, earned: 0, spent: 0, trips: 0, boughtAt: s.now, lentUntil: null, mine: !crewed };
  }
  // Why she lies at the dock although you wait for her, in the beginning and during the guide: { kind, text, left, part, at } or null.
  readiness() {
    const s = this.s, b = s.boats[0], H = s.hands; if (!b || this.helm || b.nav.st !== 'berth' || (!H && (s.guide.off || s.guide.step >= C.GUIDE.length)) || H?.scene) return null; const k = b.busy;
    if (k) return { kind: k.kind, left: k.left, part: 1 - k.left / (k.total || 1), at: k.waiting ? null : s.now + k.left, text: k.waiting ? 'Waiting for the workshop' : k.kind === 'turn' ? (H ? 'Tomas ties her up and cleans the deck' : 'The crew gets her ready for the next trip') : k.kind === 'fuel' ? 'The hose is on. She takes fuel' : k.kind === 'repair' ? 'She is being repaired' : k.kind === 'storm' ? 'The storm has damaged her. She is out of work' : k.kind === 'lights' ? 'Her lamp shows the ships the way' : 'She is being refitted' };
    const night = H ? B0.night(this) : D.BOATS[b.type].routes.every(r => D.ROUTES[r].pax) && !this._paxOpen(); if (night) return { kind: 'night', left: null, part: null, at: (Math.floor(s.now / DAY) + (s.now % DAY >= 6 * HOUR ? 1 : 0)) * DAY + 6 * HOUR, text: H ? 'It is dark. Nobody sails now' : 'Passengers sleep now' };
    if (this.wx().state === 'storm') { const w = this.forecast().find(x => x.state === 'storm'); return { kind: 'storm', left: null, part: null, at: w ? w.to : null, text: 'She stays in port until the storm is over' }; }
    return null;
  }
  // later: cards that have not been shown yet, so the line does not speak of them.
  hint(later = null) {
    const s = this.s, urgent = s.cards.find(c => c.kind === 'urgent'); if (urgent) return `${urgent.title}. Decide what happens next.`;
    if (s.hands) return B0.STEPS[s.hands.step].goal;
    if (!s.guide.off && s.guide.step < C.GUIDE.length) return this.guideText();
    if (!s.boats.length) return 'Buy a boat to start earning.';
    const job = s.contracts.active.find(c => this.contractIdle(c)); if (job) return `Nobody works on your contract: ${job.title}.`;
    const idle = s.boats.filter(b => this.status(b.id).key === 'idle'), alone = idle.find(b => b.mine), now = this.waiting(); if (alone) return this.steers(alone) ? `${alone.name} has no skipper. Take the wheel, or hire one.` : `${alone.name} needs a skipper before she can sail.`; if (now.length === 1) return `${now[0].name} is waiting for orders.`; if (now.length) return `${now.length} boats are waiting for orders.`;
    const card = s.cards.find(c => !later?.has(c.id)); if (card) return `${card.title}: give your answer.`;
    const flag = this.flag(); if (flag && !flag.let && flag.have < flag.n && (s.boats.length > flag.have)) return `Vivian comes to ${flag.place} at noon ${flag.at - s.now > 12 * HOUR ? 'tomorrow' : 'today'}. Her yacht lies outside.`;
    if (s.asks.length && !s.tomas && s.asks.some(a => (a.door || s.picks > 0) && this.freeBerth(a.size))) return 'Guests wait outside the breakwater. Choose who may come in.';
    if (s.call) return `${C.CAST[C.CALLS[s.call.route].who].name} asks for you at the wheel.`;
    const wait = this.allHeld(); if (wait) return { storm: `Your boats wait for the storm to pass, until ${this.at((this.forecast().find(w => w.state === 'storm') || this.wx()).to)}.`, night: 'Passengers sleep now. Your boats leave at 06:00.' }[wait] || 'No good trips are left for your boats today. New ones come at 06:00.';
    if (idle.length) { const k = this.wx().state === 'storm' ? 'storm' : !this._paxOpen() ? 'night' : ''; if (k) return k === 'night' ? 'Passengers sleep now. The boats can leave again at 06:00.' : `Your boats wait for the storm to pass, until ${this.at((this.forecast().find(w => w.state === 'storm') || this.wx()).to)}.`; }
    if (!this.whyNotExam()) return `The town offers a test for ${D.TIERS[s.tier + 1].name}.`;
    if (this.jobsTaken() < this.contractSlots() && s.contracts.offers.length) return s.contracts.offers[0].aim ? `Choose a contract. ${plural(s.contracts.offers.length, 'client')} ${s.contracts.offers.length > 1 ? 'ask' : 'asks'} today.` : `Take a contract. ${plural(s.contracts.offers.length, 'offer')} open.`;
    const g = this.goal(); if (!g) return !NL.on(this) ? 'The Grand Harbor is finished. Sail on.' : NL.out(this) ? 'The Night of Lights is here.' : `The Night of Lights is ${s.lights.at - s.now > 20 * HOUR || Math.floor(s.lights.at / DAY) > Math.floor(s.now / DAY) ? 'tomorrow' : 'today'} at ${this.at(s.lights.at)}.`;
    if (g.tier === 6) return s.finale.left ? `Stage ${s.finale.stage + 1} of ${D.FINALE.label} is being built.` : s.finale.stage === D.FINALE.stages - 1 && s.finale.contracts < D.FINALE.contracts ? `${D.FINALE.label}: ${plural(D.FINALE.contracts - s.finale.contracts, 'more contract')} needed.` : this.whyNotBuildFinale() ? `${D.FINALE.label}: save ${usd(D.FINALE.stage)} for the next stage.` : `Build the next stage of ${D.FINALE.label}.`;
    const done = g.items.filter(x => x.done).length; return done >= g.need ? `${g.name} is within reach.` : `Next: ${g.name}. ${done} of ${g.need} goals reached, and you choose which.`;
  }

  /* ---------- the page of the morning ---------- */
  // Everything there is to know at 06:00. weather covers 48 hours; state is null where nobody can tell yet.
  /* the Great Storm, see gale.js */
  gale() { return GL.view(this); }
  galeOn() { return GL.on(this); }
  whyNotProtect(key) { return GL.whyNotProtect(this, key); }
  protect(key) { return GL.protect(this, key); }
  whyNotHireTeam() { return GL.whyNotHire(this); }
  hireTeam() { return GL.hire(this); }
  whyNotGaleFish() { return GL.whyNotFish(this); }
  galeFish(v) { return GL.setFish(this, v); }
  galeSeen() { return GL.seen(this); }
  /* the Night of Lights, see lights.js */
  lights() { return NL.view(this); }
  lightsOn() { return NL.on(this); }
  whyNotLight(key) { return NL.whyNotLight(this, key); }
  light(key) { return NL.light(this, key); }
  lightsSeen() { return NL.seen(this); }
  whyNotMend(plot) { return GL.whyNotMend(this, plot); }
  mend(plot) { return GL.mend(this, plot); }
  today() {
    const s = this.s, L = s.ledger.days[0], M = s.marks[1], end = s.now + 48 * HOUR, seen = this.forecast(), weather = seen.map(w => ({ from: Math.max(w.from, s.now), to: Math.min(w.to, end), state: w.state, look: w.look, sure: w.sure })).filter(w => w.from < w.to);
    const last = weather[weather.length - 1]; if (last.to < end) weather.push({ from: last.to, to: end, state: null, look: null, sure: false });
    return {
      day: this.day(), yesterday: L ? { day: L.day, net: Math.round(this._result(L)), invested: Math.round(L.out.purchases), in: { ...L.in }, top: this._told.top === L.day, costs: Math.round(Object.entries(L.out).reduce((n, [k, v]) => n + (k === 'purchases' ? 0 : v), 0)), best: M.best?.text || '', worst: M.worst?.text || '' } : null, weather,
      sea: Object.keys(D.ROUTES).filter(r => D.ROUTES[r].tier <= s.tier && s.boats.some(b => D.BOATS[b.type].routes.includes(r))).map(r => this.sea(r)),
      asks: s.asks.map(a => ({ ...a, wishText: a.wish ? C.WISHES[a.wish] : '', giftText: C.giftText(a.gift), happyFee: a.door ? a.fee : round10(a.fee * D.GUESTS.happy), berths: this.freeBerths(a.size).map(b => ({ id: b, dock: BERTH[b].dock, likes: this.likes(a, b) })) })),
      picks: s.picks, tomas: s.tomas, flag: this.flag(), words: this.words,
      jobs: s.contracts.active.filter(c => c.due - s.now < 36 * HOUR && c.aim !== 'exam').map(c => ({ id: c.id, title: c.title, have: c.have, need: c.need, due: c.due, reward: c.reward })),
    };
  }

  /* ================= actions ================= */
  _needMoney(cost) { const m = Math.floor(this.s.money); return m >= cost ? '' : `You need ${usd(cost - m)} more.`; }
  _needTier(tier) { return this.s.tier >= tier ? '' : `You need to be a ${D.TIERS[tier].name} first.`; }

  /* ---------- boats ---------- */
  whyNotSend(boatId, routeId) {
    const b = this.boat(boatId), r = has(D.ROUTES, routeId) ? D.ROUTES[routeId] : null; if (!b) return this._whyBusy(null);
    return b.mine && !this.s.hands ? this.helm?.boat === b.id ? 'You are at the wheel.' : 'She has no skipper. Hire one first.' : this._whySail(b, routeId, r);
  }
  _whySail(b, routeId, r = D.ROUTES[routeId]) {
    if (!r || !D.BOATS[b.type].routes.includes(routeId)) return 'This boat cannot sail that route.';
    const tier = this._needTier(r.tier); if (tier) return tier;
    if (D.BOATS[b.type].needs && !this.level(D.BOATS[b.type].needs)) return 'Build a passenger terminal first.';
    const busy = this._whyBusy(b); if (busy) return busy;
    if (b.condition < 15) return 'She is too worn to sail. Repair her first.';
    if (b.fuel < 1) return 'Her tank is empty. Refuel her first.';
    if (r.pax && this.wx().state === 'storm') return 'No passengers in a storm. Wait until it has passed.';
    return '';
  }
  // A small boat without a skipper: you take the wheel yourself.
  steers(b) { return !!b && b.mine && !this.s.hands && D.BOATS[b.type].size === 'S'; }
  // Somebody asks for you in person: then a small boat with a skipper is yours for one trip.
  callBoats() { const c = this.s.call; return c ? this.s.boats.filter(b => D.BOATS[b.type].size === 'S' && D.BOATS[b.type].routes.includes(c.route) && !b.lentUntil).sort((a, b) => !!this.whyNotSteer(a.id, c.route) - !!this.whyNotSteer(b.id, c.route)) : []; }
  whyNotDropCall() { return this.s.call ? '' : 'Nobody asks for you.'; }
  dropCall() { if (this.whyNotDropCall()) return false; this.s.call = null; return this._done(); }
  _called(b, routeId) { return !!this.s.call && this.s.call.route === routeId && D.BOATS[b.type].size === 'S' && !this.s.hands; }
  _callFor(now) {
    const s = this.s, h = now / HOUR % 24; if (s.call && now >= s.call.until) { s.call = null; this.version++; }
    if (s.call || s.hands || this.helm || s.tier < D.CALL.tier || h < 8 || h >= 12 || now - s.lastCall < D.CALL.every * DAY || this.wx().state === 'storm') return;
    const open = Object.keys(C.CALLS).filter(r => !s.black[r] && s.boats.some(b => D.BOATS[b.type].size === 'S' && D.BOATS[b.type].routes.includes(r))); if (!open.length) return;
    const route = this.pickOne(open), Q = C.CALLS[route]; s.lastCall = now; s.call = { route, until: now + D.CALL.open * HOUR }; this._log(`${C.CAST[Q.who].name}: ${Q.title}.`); this.emit('call', { route, who: Q.who }); this.version++;
  }
  whyNotSteer(boatId, routeId) {
    const b = this.boat(boatId); if (this.s.hands) return 'Not yet.'; if (!b) return this._whyBusy(null); const called = this._called(b, routeId); if (!called && !b.mine) return 'Her skipper sails her.'; if (!called && !this.steers(b)) return 'She is too big for one pair of hands. Hire a skipper.';
    if (this.helm) return 'You are already at sea.'; const w = this._whySail(b, has(D.ROUTES, routeId) ? routeId : ''); if (w) return w; if (b.trip) return 'She is about to leave.';
    if (this.wx().state === 'storm') return 'Not in a storm. She is too small.'; return D.ROUTES[routeId].pax && !this._paxOpen() ? 'Passengers sleep now. They come from 06:00 to 20:00.' : '';
  }
  steer(boatId, routeId) {
    if (this.whyNotSteer(boatId, routeId)) return false; const s = this.s, b = this.boat(boatId), took = s.sea[routeId] > 0; if (this.resting(routeId)) s.wish.broke = true;
    const t = { ...this._trip(routeId), demand: this.demand(routeId, b), bonus: this._takeBonus(routeId) }; if (took) s.sea[routeId]--; b.since = null;
    this.helm = { job: B0.ROUTE_JOB[routeId], route: routeId, boat: b.id, trip: t, took, clean: this.serviceOn('sea'), call: this._called(b, routeId) }; this.emit('sail', { job: this.helm.job, id: b.id }); return this._done();
  }
  // result: { hearts: 0..3, towed, reached: she got to her place, used: litres }.
  _landOwn({ hearts = 0, towed = false, reached = false, used = 0 }) {
    const h = this.helm, s = this.s, b = this.boat(h.boat), r = D.ROUTES[h.route], t = h.trip; this.helm = null; if (!b) return; hearts = clamp(Math.floor(hearts) || 0, 0, 3); t.wx = this.wx().state;
    b.fuel = Math.max(0, b.fuel - Math.max(0, num(used) ? used : 0)); const storm = t.wx === 'storm' && !this._immune(b); this.wearBoat(b, this._wearUse(b, h.route, t.wx) * (reached ? 1 : 0.5) + (3 - hearts) * 2 + (storm ? (r.lots ? D.STORM.hull[0] : D.STORM.wear / 2) : 0));
    b.busy = { kind: 'turn', left: D.BOATS[b.type].turn, total: D.BOATS[b.type].turn, waiting: false }; let cost = 0, worth = 0;
    if (towed && !(h.tug === undefined ? C.CARDS.breakdown.tug(this) : h.tug)) { cost = this.towCost(b, b.fuel < 1); this.spend('other', cost, 'Tug', { boat: b.id }); b.spent += cost; this._spill(); }
    if (reached) {
      const f = this._payFactor(b, h.route, t.wx) * t.demand * t.bonus * (0.95 + this.rand() * 0.1) * (1 + D.HELM.hearts[hearts]) * (storm && !r.lots ? D.HELM.storm : 1), was = b.earned;
      if (r.lots) t.lots = (r.lots[0] + this.rand() * (r.lots[1] - r.lots[0])) * f; else t.pay = r.pay * f; this._settle(b, t); worth = Math.round(b.earned - was); if (r.pax && hearts < 2) this.addRep(-D.HIT.rep);
    } else if (h.took) s.sea[h.route]++;
    let extra = 0; if (h.call && reached && s.call) { extra = this.earn('other', round10(C.purse(this) * D.CALL.pay[hearts]), C.CALLS[h.route].title, {}, false); this.addRep(D.CALL.rep[hearts]); s.call = null; }
    this.emit('landed', { job: h.job, id: b.id, route: h.route, pay: worth, hearts, towed, cost, reached, extra, storm: storm && reached && !r.lots, rep: reached && r.pax && hearts < 2 ? D.HIT.rep : 0 });
    if (reached && !towed) this._tells(b);
  }
  send(boatId, routeId) { if (this.whyNotSend(boatId, routeId)) return false; this.startTrip(this.boat(boatId), routeId); return this._done(); }
  whyNotRecall(boatId) {
    const b = this.boat(boatId); if (!b) return this._whyBusy(null); const t = b.trip;
    if (!t) return 'She is not on a trip.'; if (t.helps) return 'She is helping another boat.'; if (t.guard) return t.workEnd !== null && t.workEnd <= this.s.now ? 'She is already coming home.' : ''; if (t.trouble) return 'She is in trouble and cannot turn home.';
    if (t.recalled || b.nav.st === 'back' || (b.nav.st === 'work' && t.workEnd !== null && t.workEnd <= this.s.now)) return 'She is already coming home.';
    return '';
  }
  _recall(b) {
    const t = b.trip; if (t.guard) return this._offGuard(b); if (b.nav.st === 'berth') { b.trip = null; b.since = null; if (b.order.repeat) b.order.repeat = false; return; }
    t.recalled = true; if (b.nav.st === 'work') { const k = this._part(b); t.workEnd = this.s.now; if (t.pay !== null) t.pay *= k; if (t.lots !== null) t.lots *= k; }
  }
  recall(boatId) { if (this.whyNotRecall(boatId)) return false; this._recall(this.boat(boatId)); return this._done(); }
  // What she would bring home if she turned back now: it grows while she works, and all of it is on board on the way home. null: nothing to speak of.
  aboard(b) {
    const t = b.trip; if (!t || t.helps || t.guard || (t.pay === null && t.lots === null)) return null; const all = t.lots !== null ? t.lots * this.fishPrice() : t.pay; return b.nav.st === 'work' && !t.trouble ? all * this._part(b) : b.nav.st === 'berth' ? null : all;
  }
  _part(b) { const t = b.trip, n = b.nav; return n.st !== 'work' || t.workEnd === null || t.workEnd <= n.t0 ? 1 : 0.3 + 0.7 * clamp((this.s.now - n.t0) / (t.workEnd - n.t0), 0, 1); }
  // Those a storm would cost most of their pay. Fishing boats stay out.
  _shy() { return this._canRecall().filter(b => !this._braves(b.trip.route) || b.trip.guard); }
  _canRecall() { return this.s.boats.filter(b => b.nav.st !== 'berth' && !this.whyNotRecall(b.id)); }
  whyNotRecallAll() { return this._canRecall().length ? '' : 'No boat is out that could turn home.'; }
  recallShy() { for (const b of this._shy()) this.recall(b.id); }
  recallAll() { if (this.whyNotRecallAll()) return false; for (const b of this._canRecall()) this._recall(b); return this._done(); }
  whyNotSetOrder(boatId, order) {
    const b = this.boat(boatId); if (!b) return this._whyBusy(null); if (!order || typeof order !== 'object') return 'Choose an order first.';
    if (order.route !== undefined && order.route !== null && order.route !== 'either') { if (!D.BOATS[b.type].routes.includes(order.route)) return 'This boat cannot sail that route.'; const t = this._needTier(D.ROUTES[order.route].tier); if (t) return t; }
    if (order.repeat && !this.mayRepeat()) return this.whyNotRepeat(); if (order.repeat && b.mine) return 'She has no skipper. Hire one first.';
    if (order.repairAt !== undefined && !(num(order.repairAt) && order.repairAt >= 15 && order.repairAt <= 95)) return 'Choose a repair limit between 15% and 95%.';
    return '';
  }
  setOrder(boatId, order) {
    if (this.whyNotSetOrder(boatId, order)) return false; const b = this.boat(boatId), o = b.order; if (order.repeat) b.then = null;
    if (order.route !== undefined) o.route = order.route; if (order.repairAt !== undefined) o.repairAt = order.repairAt; if (order.repeat !== undefined) o.repeat = !!order.repeat;
    if (o.repeat && !o.route) o.route = b.trip && !b.trip.helps && !b.trip.guard ? b.trip.route : this._able(b).length > 1 ? 'either' : this._able(b)[0];
    return this._done();
  }
  whyNotSetRescue(mode) { return RESCUE.includes(mode) ? '' : 'Choose ask, tow or limp.'; }
  setRescue(mode) { if (this.whyNotSetRescue(mode)) return false; this.s.rescue = mode; return this._done(); }
  _whyNoCare(b) { return b?.mine && this.s.hands ? B0.whyNotCare(this) : this._whyBusy(b); }
  _cared(kind) { this.s.guide[kind] = true; if (this.s.hands) this.s.hands[kind === 'fuel' ? 'fueled' : 'mended'] = true; }
  whyNotRefuel(boatId) { return this._noFuel(this.boat(boatId)) || (this.s.hands ? B0.notYet(this, 'fuel') : ''); }
  _noFuel(b) { const boatId = b?.id, busy = this._whyNoCare(b); if (busy) return busy; if (b.fuel >= D.tankOf(b) - 0.5) return 'Her tank is full.'; if (this.s.hands) return this.s.hands.fueled && this.refuelCost(boatId) < 1 && b.fuel >= B0.CARE.least ? this._needMoney(1) : ''; return this._whyNoCredit(this.refuelCost(boatId)); }
  refuel(boatId) { if (this.whyNotRefuel(boatId)) return false; this._startFuel(this.boat(boatId)); this._cared('fuel'); return this._done(); }
  whyNotRepair(boatId) { return this._noMend(this.boat(boatId)) || (this.s.hands ? B0.notYet(this, 'repair') : ''); }
  _noMend(b) { const boatId = b?.id, busy = this._whyNoCare(b); if (busy) return busy; if (b.condition >= 99.5) return 'She is in perfect condition.'; if (this.s.hands) return this._needMoney(this.repairCost(boatId)); return this._whyNoCredit(this.repairCost(boatId)); }
  repair(boatId) { if (this.whyNotRepair(boatId)) return false; this._startRepair(this.boat(boatId)); this._cared('repair'); return this._done(); }
  _needService(kind, below) { return this.s.boats.filter(b => this._idle(b) && (kind === 'fuel' ? b.fuel < D.tankOf(b) * below / 100 - 0.5 : b.condition < Math.min(below, 99.5))); }
  whyNotServiceAll(kind, below = 100) {
    if (kind !== 'fuel' && kind !== 'repair') return 'Choose fuel or repair.'; const list = this._needService(kind, num(below) ? below : 100);
    if (!list.length) return kind === 'fuel' ? 'No boat in port needs fuel.' : 'No boat in port needs a repair.';
    const why = list.map(b => kind === 'fuel' ? this.whyNotRefuel(b.id) : this.whyNotRepair(b.id)); return why.every(Boolean) ? why[0] : '';
  }
  serviceAll(kind, below = 100) {
    if (this.whyNotServiceAll(kind, below)) return false; this._cared(kind);
    for (const b of this._needService(kind, num(below) ? below : 100)) if (kind === 'fuel') { if (!this.whyNotRefuel(b.id)) this._startFuel(b); } else if (!this.whyNotRepair(b.id)) this._startRepair(b);
    return this._done();
  }
  whyNotRefit(boatId, kind) {
    const b = this.boat(boatId), busy = this._whyBusy(b); if (busy) return busy; if (!has(C.REFITS, kind)) return 'Choose a refit.';
    if (b.refit === kind || (kind === 'tank' && b.big)) return 'She already has this refit.'; if (b.lentUntil !== null) return 'She belongs to the harbor authority.'; if (this._guards(b) && this.s.now + 360 > this._guardStart(b)) return 'She stands guard first.'; return this._needMoney(this._refitCost(b, kind));
  }
  refit(boatId, kind) {
    if (this.whyNotRefit(boatId, kind)) return false; const b = this.boat(boatId), cost = this._refitCost(b, kind);
    this.spend('purchases', cost, `${C.REFITS[kind].label} refit`, { boat: b.id }); b.spent += cost; b.busy = { kind: 'refit', left: 360, total: 360, waiting: false, refit: kind };
    this.emit('service', { id: b.id, kind: 'refit', done: false }); return this._done();
  }
  whyNotBuyBoat(type, berthId = null) {
    if (this.s.hands) return 'You cannot sail two boats. Hire a skipper first.';
    if (!has(D.BOATS, type)) return 'There is no such boat.'; const T = D.BOATS[type], tier = this._needTier(T.tier); if (tier) return tier; if (type !== 'fishing' && this.guiding() && this.s.boats.length < 2) return 'First comes the fishing boat. She sails at night too.';
    if (T.needs && !this.level(T.needs)) return 'Build a passenger terminal first.';
    if (berthId !== null) {
      const b = has(BERTH, berthId) ? BERTH[berthId] : null; if (!b || !this._berthOpen(berthId)) return 'This berth is not open.';
      if (b.size !== T.size) return `This boat needs a ${SIZE_NAME[T.size]} berth.`; if (!this._free(b)) return 'This berth is taken.';
    } else if (!this.freeBerth(T.size)) return `No free ${SIZE_NAME[T.size]} berth. Build a dock, or wait until a guest leaves.`;
    return this._needMoney(this.price('boat', type));
  }
  buyBoat(type, berthId = null) {
    if (this.whyNotBuyBoat(type, berthId)) return null; const cost = this.price('boat', type), b = this._makeBoat(type, berthId || this.freeBerth(D.BOATS[type].size));
    this.s.boats.push(b); this.spend('purchases', cost, D.BOATS[type].label, { boat: b.id }); this._log(`You bought ${b.name}, a ${lower(D.BOATS[type].label)}.`, 'good');
    this.emit('bought', { id: b.id, type }); this._done(); return b;
  }
  whyNotSellBoat(boatId) {
    const b = this.boat(boatId), busy = this._whyBusy(b); if (busy) return busy; if (b.lentUntil !== null) return 'She belongs to the harbor authority.';
    if (this.s.boats.filter(x => x.lentUntil === null).length === 1 && this.s.money + this.resale(boatId) < this.price('boat', 'motorboat')) return 'She is your last boat, and you could not afford another.';
    return '';
  }
  sellBoat(boatId) {
    if (this.whyNotSellBoat(boatId)) return false; const b = this.boat(boatId), cash = this.resale(boatId); this._offGuard(b); this.s.boats.splice(this.s.boats.indexOf(b), 1); this._dropCards(b.id);
    this.earn('other', cash, `${b.name} sold`, {}, false); this._log(`You sold ${b.name} for ${usd(cash)}.`); this.emit('sold', { id: b.id, type: b.type }); return this._done();
  }
  whyNotMoveBoat(boatId, berthId) {
    const b = this.boat(boatId), busy = this._whyBusy(b); if (busy) return busy; const t = has(BERTH, berthId) ? BERTH[berthId] : null;
    if (!t || !this._berthOpen(berthId)) return 'This berth is not open.'; if (berthId === b.berth) return 'She is already there.'; if (t.size !== D.BOATS[b.type].size) return `She needs a ${SIZE_NAME[D.BOATS[b.type].size]} berth.`;
    return this._free(t) ? '' : 'This berth is taken.';
  }
  moveBoat(boatId, berthId) { if (this.whyNotMoveBoat(boatId, berthId)) return false; this.boat(boatId).berth = berthId; return this._done(); }
  whyNotRename(boatId, name) { if (!this.boat(boatId)) return this._whyBusy(null); const n = typeof name === 'string' ? name.trim() : ''; return !n ? 'A boat needs a name.' : n.length > 20 ? 'Use at most 20 characters.' : ''; }
  rename(boatId, name) { if (this.whyNotRename(boatId, name)) return false; this.boat(boatId).name = name.trim(); return this._done(); }
  hireCost(boatId, skipperId) { const b = this.boat(boatId), k = this.s.crew.find(x => x.id === skipperId); return b && k ? 5 * this._wageOf(b.type, k) : 0; }
  whyNotHire(boatId, skipperId) {
    const b = this.boat(boatId); if (!b) return this._whyBusy(null); if (!this.s.crew.some(k => k.id === skipperId)) return 'This skipper is no longer looking for work.';
    if (b.mine && this.s.hands) return 'You sail her yourself.'; if (this.helm?.boat === b.id) return 'You are at the wheel.'; if (b.nav.st !== 'berth' && !b.mine) return 'Wait until the boat is in port.'; return this._needMoney(this.hireCost(boatId, skipperId));
  }
  hire(boatId, skipperId) {
    if (this.whyNotHire(boatId, skipperId)) return false; const s = this.s, b = this.boat(boatId), i = s.crew.findIndex(k => k.id === skipperId), cost = this.hireCost(boatId, skipperId);
    const old = b.skipper; b.skipper = s.crew[i]; if (b.mine) { b.mine = false; s.crew[i] = this.newSkipper(this._int(1, Math.min(4, s.tier))); } else s.crew[i] = old; b.spent += cost;      // the old skipper looks for work until tomorrow; for a boat without one a new candidate comes
    this.spend('wages', cost, `Hired ${b.skipper.name}`, { boat: b.id }); return this._done();
  }

  /* ---------- docks, buildings, berths ---------- */
  whyNotBuildDock(dockId) {
    if (this.s.hands) return 'First the dock you have.';
    if (!has(D.DOCKS, dockId)) return 'There is no such dock.'; if (this.s.docks.includes(dockId)) return 'This dock is already open.'; if (this.s.dockWork[dockId]) return 'This dock is being built.';
    return this._needTier(D.DOCKS[dockId].tier) || this._needMoney(D.DOCKS[dockId].cost);
  }
  buildDock(dockId) {
    if (this.whyNotBuildDock(dockId)) return false; this.spend('purchases', D.DOCKS[dockId].cost, D.DOCKS[dockId].label); const t = D.DOCKS[dockId].hours * HOUR; this.s.dockWork[dockId] = { left: t, total: t };
    this.emit('started', { kind: 'dock', id: dockId, plot: null, level: 1 }); return this._done();
  }
  whyNotMothball(dockId, closed) {
    const s = this.s; if (!has(D.DOCKS, dockId) || !s.docks.includes(dockId)) return 'This dock is not built yet.'; if (s.closed.includes(dockId) === !!closed) return closed ? 'This dock is already closed.' : 'This dock is already open.';
    if (!closed) return ''; if (this.movers().some(m => BERTH[m.berth].dock === dockId)) return 'Boats or guests still use this dock.';
    return s.docks.length - s.closed.length <= 1 ? 'Your last open dock has to stay open.' : '';
  }
  mothball(dockId, closed) {
    if (this.whyNotMothball(dockId, closed)) return false; const s = this.s;
    if (closed) s.closed.push(dockId); else s.closed.splice(s.closed.indexOf(dockId), 1);
    return this._done();
  }
  whyNotBuild(type, plot) {
    if (this.s.hands) return 'First the dock. The rest comes later.';
    if (!has(D.BUILDINGS, type)) return 'There is no such building.'; const B = D.BUILDINGS[type], P = this.s.plots; if (!Number.isInteger(plot) || plot < 0 || plot >= P.length) return 'Choose a plot.';
    if (this.building(type)) return 'You already have one.'; if (B.special) { const o = P.find(p => p && D.BUILDINGS[p.type].special); if (o) return `Only one special building fits. Demolish the ${lower(D.BUILDINGS[o.type].label)} first.`; }
    return (P[plot] ? 'This plot is taken.' : '') || this._needTier(B.tier) || this._needMoney(B.cost[0]);
  }
  build(type, plot) {
    if (this.whyNotBuild(type, plot)) return false; const cost = D.BUILDINGS[type].cost[0], t = this.buildTime(type); this.s.plots[plot] = { type, level: 0, spent: cost, hurt: 0, work: { to: 1, left: t, total: t, cost } };
    this.spend('purchases', cost, D.BUILDINGS[type].label, { plot }); this.emit('started', { kind: 'building', id: type, plot, level: 1 }); return this._done();
  }
  _plot(plot) { return Number.isInteger(plot) ? this.s.plots[plot] || null : null; }
  whyNotUpgrade(plot) {
    const p = this._plot(plot); if (!p) return 'There is no building here.'; if (p.work) return 'Work is still going on here.'; if (p.hurt) return 'Repair it first.'; const cost = D.BUILDINGS[p.type].cost[p.level];
    if (cost === undefined) return 'This is the highest level.'; return this._needTier(D.LEVEL_TIER[p.level]) || this._needMoney(cost);
  }
  upgrade(plot) {
    if (this.whyNotUpgrade(plot)) return false; const p = this.s.plots[plot], cost = D.BUILDINGS[p.type].cost[p.level], t = this.buildTime(p.type, p.level + 1); p.spent += cost; p.work = { to: p.level + 1, left: t, total: t, cost };
    this.spend('purchases', cost, `${D.BUILDINGS[p.type].label}, level ${p.level + 1}`, { plot }); this.emit('started', { kind: 'building', id: p.type, plot, level: p.level + 1 }); return this._done();
  }
  whyNotMoveBuilding(plot, toPlot) {
    const p = this._plot(plot); if (!p) return 'There is no building here.'; if (p.work) return 'Work is still going on here.'; if (p.hurt) return 'Repair it first.'; if (!Number.isInteger(toPlot) || toPlot < 0 || toPlot >= this.s.plots.length) return 'Choose a plot.';
    return this.s.plots[toPlot] ? 'This plot is taken.' : this._needMoney(Math.round(p.spent * D.MOVE_COST));
  }
  moveBuilding(plot, toPlot) {
    if (this.whyNotMoveBuilding(plot, toPlot)) return false; const P = this.s.plots, p = P[plot], cost = Math.round(p.spent * D.MOVE_COST), t = D.BUILDING.move; P[toPlot] = p; P[plot] = null; p.work = { to: p.level, left: t, total: t, cost, move: true };
    this.spend('purchases', cost, `${D.BUILDINGS[p.type].label} moved`, { plot: toPlot }); this.emit('started', { kind: 'building', id: p.type, plot: toPlot, level: p.level }); return this._done();
  }
  // What demolishing gives back: everything in the first 30 minutes of a first build, later half of all levels.
  refund(plot) { const p = this._plot(plot); if (!p) return 0; return p.level === 0 && p.work && p.work.total - p.work.left <= 30 ? p.spent : Math.round(p.spent * 0.5); }
  whyNotDemolish(plot) { const p = this._plot(plot); if (!p) return 'There is no building here.'; return p.type === 'terminal' && this.s.boats.some(b => b.type === 'ferry') ? 'Your ferries need the terminal. Sell them first.' : ''; }
  demolish(plot) {
    if (this.whyNotDemolish(plot)) return false; const s = this.s, p = s.plots[plot], cash = this.refund(plot); if (p.type === 'warehouse' && s.fish.stock > 0) this.sellStock(1); s.plots[plot] = null; this._fc = null;
    this.earn('other', cash, `${D.BUILDINGS[p.type].label} demolished`, { plot }, false); return this._done();
  }
  whyNotWelcome(askId, berthId) {
    const s = this.s, a = s.asks.find(x => x.id === askId); if (!a) return 'She has sailed on.'; if (!a.door && s.picks < 1) return 'You have welcomed enough guests for today.';
    const b = has(BERTH, berthId) ? BERTH[berthId] : null; if (!b || !this._berthOpen(berthId)) return 'This berth is not open.'; if (b.size !== a.size) return `She needs a ${SIZE_NAME[a.size]} berth.`; return this._free(b) ? '' : 'This berth is taken.';
  }
  welcome(askId, berthId) { if (this.whyNotWelcome(askId, berthId)) return false; this._welcome(this.s.asks.find(a => a.id === askId), berthId); return this._done(); }
  whyNotSetTomas() { return this._needTier(2); }
  // Tomas takes the first boats on the list and gives them the first free berths.
  setTomas(on = true) { if (this.whyNotSetTomas()) return false; this.s.tomas = !!on; if (on) this._tomasPicks(); return this._done(); }
  whyNotSetSellAbove(price) { const lo = Math.round(D.FISH.base * D.FISH.min), hi = Math.round(D.FISH.base * D.FISH.max); return num(price) && price >= lo && price <= hi ? '' : `Choose a price between ${usd(lo)} and ${usd(hi)}.`; }
  setSellAbove(price) { if (this.whyNotSetSellAbove(price)) return false; const F = this.s.fish; F.sellAbove = price; if (F.stock > 0 && this.fishPrice() >= price) this.sellStock(1); return this._done(); }
  whyNotSellFish() { return this.s.fish.stock > 0 ? '' : 'There is no fish in stock.'; }
  sellFish() { if (this.whyNotSellFish()) return false; this.sellStock(1); return this._done(); }

  /* ---------- contracts, cards, big projects, money ---------- */
  whyNotAcceptContract(id) {
    if (this.s.hands) return 'First the dock. The rest comes later.';
    const K = this.s.contracts; if (!K.offers.some(c => c.id === id)) return 'This offer is no longer open.';
    return this.jobsTaken() >= this.contractSlots() ? `You can run ${plural(D.JOBS.slots, 'contract')} at once. Finish one first.` : '';
  }
  // bold: twice the pay for a good part less time, see BOLD in data.js.
  acceptContract(id, bold = false) {
    if (this.whyNotAcceptContract(id)) return false; const K = this.s.contracts, i = K.offers.findIndex(c => c.id === id), all = [...K.offers], c = K.offers.splice(i, 1)[0]; if (c.aim) { K.offers.length = 0; this._undo = { job: c, offers: all, expires: c.expires, safe: { reward: c.reward, rep: c.rep } }; } if (bold && this.mayBold(c)) { const T = this.boldTerms(c); this.heard('bold'); c.reward = T.reward; c.rep = T.rep; c.bold = true; } c.due = this.s.now + this._daysOf(c) * DAY; K.active.push(c);
    this.emit('contract', { id, state: 'accepted', reward: c.reward, title: c.title, bold: c.bold }); return this._done();
  }
  // A wrong click can be taken back: the job goes, and the other clients of the morning are there again. Only before anything came of it.
  whyNotUndoContract(id) {
    const U = this._undo, c = this.s.contracts.active.find(x => x.id === id);
    return U && c && U.job === c && c.have === 0 && this.s.now < U.expires && !this.s.contracts.offers.length ? '' : 'It is too late to take this back.';
  }
  undoContract(id) {
    if (this.whyNotUndoContract(id)) return false; const K = this.s.contracts, U = this._undo; K.active.splice(K.active.indexOf(U.job), 1); U.job.due = null; Object.assign(U.job, U.safe, { bold: false }); K.offers.push(...U.offers); this._undo = null; return this._done();
  }
  // Puts the right boats on the job: they repeat its trip, refuel and repair by themselves.
  whyNotWorkContract(id) {
    const c = this.s.contracts.active.find(x => x.id === id); if (!c) return 'This contract is not active.';
    if (!this.s.boats.some(b => this._sailsFor(c, b))) return `You need a ${this._boatFor(c)} for this.`;
    if (this._workers(c).length) return ''; if (this.mayRepeat()) return 'Your boats are already working on this. They leave by themselves.';
    if (this._outOn(c).length) return 'Your boats are out on this job. Send them again when they are back.'; const b = this.s.boats.find(x => this._sailsFor(c, x)); const r = c.route || this._able(b)[0]; return this.whyNotSend(b.id, r) || (this.short(b, r) ? 'Not enough fuel. Refuel her first.' : 'Not now.');
  }
  workContract(id) {
    if (this.whyNotWorkContract(id)) return false; const c = this.s.contracts.active.find(x => x.id === id);
    if (!this.mayRepeat()) { for (const b of this._workers(c)) this.startTrip(b, this._ready(c, b)); return this._done(); }
    for (const b of this._workers(c)) { b.order.route = c.route || b.order.route || 'either'; b.order.repeat = true; } return this._done();
  }
  whyNotDropContract(id) { return this.s.contracts.active.some(c => c.id === id) ? '' : 'This contract is not active.'; }
  dropContract(id) { if (this.whyNotDropContract(id)) return false; const c = this.s.contracts.active.find(x => x.id === id); this._failContract(c, `You dropped "${c.title}".`); return this._done(); }
  whyNotAnswer(cardId, option) {
    const c = this.s.cards.find(x => x.id === cardId); if (!c) return 'This has already been decided.'; if (!Number.isInteger(option) || !c.options[option] || !this.cardOptions(c)[option]) return 'Choose one of the answers.';
    const rule = C.CARDS[c.key], why = rule.why ? rule.why(this, c, option) : '', cost = this.cardOptions(c)[option].cost; return why || (cost > 0 && !c.ctx.dry ? this._needMoney(cost) : '');
  }
  answer(cardId, option) { if (this.whyNotAnswer(cardId, option)) return false; this._close(this.s.cards.find(c => c.id === cardId), option, false); return this._done(); }
  whyNotInvest(place, choice) {
    const V = has(C.INVEST, place) ? C.INVEST[place] : null; if (!V || !has(V.choices, choice)) return 'There is no such investment.'; if (this.s.invest[place]) return 'You have already invested here.';
    return this._needTier(V.tier) || this._needMoney(V.cost);
  }
  invest(place, choice) { if (this.whyNotInvest(place, choice)) return false; this.spend('purchases', C.INVEST[place].cost, C.INVEST[place].label); this.s.invest[place] = choice; this._log(`You invested in ${C.INVEST[place].label}.`, 'good'); return this._done(); }
  whyNotBuyRival() { const R = this.s.rival; if (!R) return 'There is no rival yet.'; if (R.gone) return `${C.RIVAL_NAME} is already yours.`; return this._needTier(5) || (R.strength > 20 ? 'Weaken her to a strength of 20 first.' : '') || this._needMoney(C.BUYOUT); }
  buyRival() {
    if (this.whyNotBuyRival()) return false; const s = this.s, R = s.rival; this.spend('purchases', C.BUYOUT, C.RIVAL_NAME); R.gone = true; for (const id of [...(s.flag?.boats || [])]) this._offGuard(this.boat(id)); s.flag = null;
    this._log(`${C.RIVAL_NAME} now belongs to you.`, 'good'); this.emit('rival', { kind: 'gone', text: `${C.RIVAL_NAME} now belongs to you.` }); return this._done();
  }
  whyNotBuildFinale() {
    const f = this.s.finale, F = D.FINALE; if (f.stage >= F.stages) return `${F.label} is finished.`; const tier = this._needTier(5); if (tier) return tier; if (f.left > 0) return 'A stage is being built.';
    if (f.stage === F.stages - 1 && f.contracts < F.contracts) return `Finish ${plural(F.contracts - f.contracts, 'more contract')} first.`; return this._needMoney(F.stage);
  }
  buildFinale() { if (this.whyNotBuildFinale()) return false; const f = this.s.finale; this.spend('purchases', D.FINALE.stage, D.FINALE.label); f.left = D.FINALE.minutes; this.emit('started', { kind: 'finale', id: 'finale', plot: null, level: f.stage + 1 }); return this._done(); }
  whyNotLoan() { return this.s.hands ? 'The bank wants its money first.' : this.s.loan > 0 ? `You still owe the bank ${usd(this.s.loan)}. One loan at a time.` : ''; }
  // One loan at a time: get the money now, pay it back in equal parts, one every morning.
  takeLoan() { if (this.whyNotLoan()) return false; const o = this.loanOffer(), s = this.s; s.money += o.get; s.loan = o.back; s.due = o.part; this._log(`The bank lent you ${usd(o.get)}. You pay back ${usd(o.part)} every morning, ${o.parts} times.`); this.emit('money', { amount: o.get, reason: 'Loan' }); return this._done(); }

  /* ---------- from nothing ---------- */
  sceneLine() { return B0.sceneLine(this); }
  whyNotNext(option = 0) { const L = B0.sceneLine(this); return !L ? 'Nobody is talking.' : L.options && !(Number.isInteger(option) && L.options[option]) ? 'Choose one of the answers.' : ''; }
  // Returns the reply to an answer, '' for the next line, or false.
  next(option = 0) { if (this.whyNotNext(option)) return false; const r = B0.next(this, option); this._done(); return r; }
  whyNotWork() { return B0.whyNotStep(this); }
  work() { if (this.whyNotWork()) return false; B0.doStep(this); return this._done(); }
  whyNotSail(job) { return B0.whyNotSail(this, job); }
  sail(job) { if (this.whyNotSail(job)) return false; this.helm = { job, boat: this.s.boats[0].id }; this.emit('sail', { job }); return this._done(); }
  whyNotLand() { return this.helm ? '' : 'You are not at sea.'; }
  land(result) { if (this.whyNotLand()) return false; if (this.s.hands) B0.land(this, result || {}); else this._landOwn(result || {}); return this._done(); }
  whyNotSleep() { return !this.s.hands ? 'The harbor never sleeps now.' : this.s.hands.scene ? 'Listen first.' : this.helm ? 'Not at the wheel.' : B0.night(this) ? B0.notYet(this, 'sleep') : 'It is still day.'; }
  sleep() {
    if (this.whyNotSleep()) return false; const s = this.s, day = Math.floor(s.now / DAY) * DAY, to = s.now % DAY < 6 * HOUR ? day + 390 : day + DAY + 390;
    while (s.now < to && !s.hands.scene) this.advance(Math.min(30, to - s.now)); return this._done();
  }
  whyNotSkipHands() { return this.s.hands ? '' : 'The beginning is already over.'; }
  skipHands() { if (this.whyNotSkipHands()) return false; B0.skip(this, D.START.money); return this._done(); }
  // What is missing for the fishing boat of the guide and her skipper, 0 when there is enough.
  guideShort() { return Math.max(0, this.price('boat', 'fishing') + Math.min(...this.s.crew.map(k => 5 * this._wageOf('fishing', k)), 500) - this.s.money); }
  // The present step of the guide in words, as things stand now.
  guideText() {
    const s = this.s, G = C.GUIDE[s.guide.step], name = s.boats[0]?.name || 'your boat'; if (!G) return '';
    if (G.id === 'contract' && s.contracts.active.length) return `Your job: ${s.contracts.active[0].title}. Send ${name}, and again when she is back.`;
    if (G.id === 'income' && s.boats[0]?.trip) return `${name} is back at about ${this.at(this._readyAt(s.boats[0]) - D.BOATS[s.boats[0].type].turn)}. A trip pays when the boat is at the dock again.`;
    if (G.id === 'care') return s.guide.fuel ? `Now press Repair on her panel. Every trip wears ${name} down, and below 60% she breaks down more often.` : `Every trip uses fuel. Click ${name} at the dock and press Refuel.`;
    if (G.id === 'again') { const b = this.waiting()[0]; return b ? `${b.name} is back. This button does it all in one press: it fills her tank, repairs her if she needs it, and sends her again.` : `When ${name} is back, one press gets her ready and sends her again. The button appears when she is ready.`; }
    if (G.id === 'second' && this.guideShort() > 0) return `Next comes a fishing boat, which sails at night too. You need ${usd(Math.ceil(this.guideShort()))} more for her and a skipper. Keep ${name} sailing until then.`;
    const alone = G.id === 'trouble' && this.alone(); if (alone) return `${alone.name} has come in, and she needs a skipper. Each has a strong side and a weak one. Or take the wheel yourself.`;
    return G.text;
  }
  whyNotSkipGuide() { return this.s.guide.off || this.s.guide.step >= C.GUIDE.length ? 'The guide is already finished.' : ''; }
  skipGuide() {
    if (this.whyNotSkipGuide()) return false; const s = this.s; s.guide.off = true; this._lifeBegins(); const c = s.cards.find(x => x.key === 'guest'); if (c) this._close(c, c.fallback, true);
    this.emit('guide', { step: s.guide.step, id: 'skipped', done: true }); return this._done();
  }
}

/* ================= reading a save =================
   Returns the state, or null when anything in it is missing, of the wrong type, out of range or unknown. */
const int = v => num(v) && Number.isInteger(v), str = (max = 80) => v => typeof v === 'string' && v.length <= max, bool = v => typeof v === 'boolean';
const range = (a, b) => v => num(v) && v >= a && v <= b, irange = (a, b) => v => int(v) && v >= a && v <= b, nul = f => v => v === null || f(v), key = o => v => typeof v === 'string' && has(o, v), one = (...l) => v => l.includes(v);
const arr = (f, max, min = 0) => v => Array.isArray(v) && v.length <= max && v.length >= min && v.every(x => f(x));
const map = (k, f) => v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(x => k(x) && f(v[x]));
const obj = shape => v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(shape).every(k => has(v, k) && shape[k](v[k]));
const id = p => v => typeof v === 'string' && v.length < 20 && v[0] === p && /^\d+$/.test(v.slice(1));
const NAV = v => !!v && typeof v === 'object' && (v.st === 'berth' || (one('out', 'work', 'back')(v.st) && key(DESTS)(v.dest) && int(v.slot) && v.slot < DESTS[v.dest].slots.length && v.slot >= -DESTS[v.dest].slots.length && num(v.t0) && range(0.2, 5)(v.pace) && (v.st !== 'back' || num(v.w0))));
const SKIPPER = obj({ id: id('k'), name: str(), level: irange(1, 5), xp: range(0, 1e9), trait: nul(key(C.TRAITS)), flaw: nul(key(C.FLAWS)) });
const TROUBLE = obj({ state: one('waiting', 'hired', 'tug', 'limping'), until: nul(num), tug: nul(id('b')) });
const TRIP = obj({ route: key(D.ROUTES), demand: range(0, 1), wx: nul(key(C.WEATHER)), pay: nul(num), lots: nul(num), workEnd: nul(num), recalled: bool, trouble: nul(TROUBLE), bonus: range(0, 100), helps: nul(id('b')), guard: bool, caught: bool });
const BUSY = v => obj({ kind: one('turn', 'fuel', 'repair', 'refit', 'storm', 'lights'), left: range(-1, 1e5), total: range(0, 1e5), waiting: bool })(v) && (v.to === undefined || range(0, 1e5)(v.to)) && (v.kind !== 'refit' || key(C.REFITS)(v.refit));
const BOAT = obj({ id: id('b'), type: key(D.BOATS), name: str(40), livery: irange(0, 5), berth: key(BERTH), nav: NAV, condition: range(5, 100), fuel: range(0, 1e5), refit: nul(one('engine', 'hull', 'comfort')), big: bool, skipper: SKIPPER, trip: nul(TRIP), busy: nul(BUSY),
  then: nul(key(D.ROUTES)), order: obj({ route: nul(v => v === 'either' || key(D.ROUTES)(v)), repeat: bool, repairAt: range(0, 100) }), since: nul(num), earned: num, spent: num, trips: irange(0, 1e9), boughtAt: num, lentUntil: nul(num), mine: bool });
const GIFT = v => has(C.GIFTS, v) || has(D.ROUTES, v);
const VISITOR = obj({ id: id('v'), type: key(HULLS), name: str(40), livery: irange(0, 5), berth: key(BERTH), nav: NAV, since: nul(num), stay: range(1, 1e5), leaveAt: nul(num), fee: num, spent: num, gift: nul(GIFT), happy: bool, wish: nul(key(C.WISHES)) });
const ASK = obj({ id: id('a'), type: key(HULLS), name: str(40), livery: irange(0, 5), size: one('S', 'M', 'L'), nights: irange(1, 30), fee: range(0, 1e9), wish: nul(key(C.WISHES)), gift: GIFT, door: bool, left: irange(1, 9) });
const FLAG = obj({ kind: one('place', 'fish', 'guest', 'job'), ref: nul(str()), route: one(...FLAGGED), n: irange(1, 5), boats: arr(id('b'), 5), at: num, let: bool, deal: bool, price: nul(range(0, 1e9)), door: ASK });
const noWeek = () => ({ fish: 0, tours: 0, salvage: 0, happy: 0 });
const MARK = nul(obj({ v: num, text: str(300) })), MARKS = obj({ best: MARK, worst: MARK }), byRoute = f => map(key(D.ROUTES), f);
const GROUP = v => NL.GROUPS.includes(v), LIGHTS = v => obj({ at: num, to: num, base: irange(1, 999), need: obj({ cruise: irange(1, 999), fish: irange(1, 999), vivian: irange(1, 999) }), cash: range(0, 1e12), boats: nul(irange(0, 999)), picks: arr(GROUP, 3), first: arr(GROUP, 3), more: nul(GROUP), turned: bool, seen: bool, over: bool, out: nul(arr(obj({ key: GROUP, ok: bool, left: bool, v: num }), 3)) })(v)
  && v.to > v.at && new Set(v.picks).size === v.picks.length && (!v.over || v.out?.length === 3);
const PLOT = obj({ type: key(D.BUILDINGS), level: irange(0, 3), spent: range(0, 1e9), hurt: range(0, 1e9), work: nul(obj({ to: irange(1, 3), left: range(-1, 1e5), total: range(1, 1e5), cost: num })) });
const THING = v => typeof v === 'string' && (v === 'lamp' || /^(boats|guests):/.test(v) && has(D.DOCKS, v.split(':')[1]) || /^house:/.test(v) && has(D.BUILDINGS, v.split(':')[1]));
const GALE = v => obj({ at: num, to: num, base: range(1, 1e12), price: range(0, 1e12), list: arr(THING, 4, 3), picks: arr(THING, 4), hired: bool, fish: bool, sent: irange(0, 99), seen: bool, over: bool, out: nul(arr(obj({ key: THING, ok: bool, n: irange(0, 99), hours: range(0, 100), v: num, rep: range(0, 20), who: str(40) }), 4)) })(v)
  && v.to > v.at && new Set(v.list).size === v.list.length && new Set(v.picks).size === v.picks.length && v.picks.every(k => v.list.includes(k)) && (!v.over || !!v.out);
const BLOCK = obj({ from: int, to: int, state: key(C.WEATHER), guess: key(C.WEATHER), look: one('clear', 'cloudy', 'rain', 'storm', 'fog') });
const CONTRACT = obj({ id: id('c'), kind: one('trips', 'catch'), client: str(), title: str(120), route: nul(key(D.ROUTES)), need: range(1, 1e6), have: range(0, 1e6), reward: range(0, 1e9), rep: range(0, 20), days: range(0, 100), expires: num, due: nul(num), aim: nul(one('rush', 'steady', 'friend', 'money', 'guest', 'exam')), round: irange(0, 2), bold: bool, fast: nul(range(0, 100)) });
const CTX = { shoal: ['boat'], rescue: ['boat'], wreck: ['boat'], breakdown: ['boat'], mechanic: ['boats'], tale: ['who'], moment: ['boat', 'skipper', 'what'], rare: ['what'] };
const CARD = v => obj({ id: id('q'), key: key(C.CARDS), kind: one('urgent', 'decision'), title: str(), text: str(300), options: arr(obj({ label: str(), note: str(200), cost: range(0, 1e9) }), 3, 2), fallback: irange(0, 2), from: num, until: num, ctx: map(str(), () => true) })(v)
  && (v.at === null || map(str(), () => true)(v.at)) && v.fallback < v.options.length && (CTX[v.key] || []).every(k => k === 'boats' ? arr(str(20), 40)(v.ctx[k]) : str(20)(v.ctx[k]))
  && (v.key !== 'tale' || (has(C.CAST, v.ctx.who) && !!C.CAST[v.ctx.who].tale[v.ctx.step])) && (v.key !== 'moment' || has(C.MOMENTS, v.ctx.what)) && (v.key !== 'rare' || has(C.RARE, v.ctx.what));
const LEDGER = obj({ day: irange(1, 1e6), in: obj({ trips: num, fish: num, visitors: num, contracts: num, other: num }), out: obj({ fuel: num, repair: num, wages: num, upkeep: num, purchases: num, interest: num, other: num }) });
const STATE = obj({
  v: one(2), seed: int, rng: int, difficulty: key(D.DIFFICULTY), now: range(0, 1e9), money: num, loan: range(0, 1e12), due: range(0, 1e12), earned: num, rep: range(0, 100), tier: irange(1, 5), nextId: irange(1, 1e9),
  boats: arr(BOAT, 26), visitors: arr(VISITOR, 26), docks: arr(key(D.DOCKS), 8, 1), dockWork: map(key(D.DOCKS), obj({ left: range(-1, 1e4), total: range(1, 1e4) })), closed: arr(key(D.DOCKS), 7),
  sea: v => byRoute(irange(0, 1e4))(v) && Object.keys(D.ROUTES).every(r => has(v, r)), black: byRoute(num), asks: arr(ASK, 12), picks: irange(0, 12), tomas: bool, door: nul(ASK), flag: nul(FLAG), marks: arr(MARKS, 2, 2),
  plots: arr(nul(PLOT), PLOTS.length, PLOTS.length), weather: arr(BLOCK, 60, 1), fish: obj({ price: range(1, 1000), stock: range(0, 1e6), sellAbove: range(0, 1000) }),
  contracts: obj({ offers: arr(CONTRACT, 12), active: arr(CONTRACT, 12), done: irange(0, 1e9), failed: irange(0, 1e9), row: irange(0, 1e9) }), records: obj({ trip: range(0, 1e12), day: range(0, 1e12), row: irange(0, 1e9), from: irange(0, 1e6) }), cards: arr(CARD, 60), rescue: one(...RESCUE), dry: obj({ rule: one(...DRY), day: irange(0, 1e6), how: map(key(D.ROUTES), one(...DRY)) }), call: nul(obj({ route: key(C.CALLS), until: num })), lastCall: num, crew: arr(SKIPPER, 3), exam: nul(obj({ tries: irange(0, 1e6), next: num, told: bool, on: bool, passed: one('', 'good', 'best'), from: num, due: num })),
  busy: nul(obj({ route: key(D.ROUTES), from: num, to: num })), wish: nul(obj({ list: arr(obj({ kind: key(C.TOWN), need: irange(1, 1e6), last: nul(irange(0, 1e6)) }), 3), pick: nul(key(C.TOWN)), have: range(0, 1e6), until: num, done: bool, place: nul(key(D.ROUTES)), cash: num, broke: bool })), week: arr(obj({ fish: range(0, 1e6), tours: irange(0, 1e6), salvage: irange(0, 1e6), happy: irange(0, 1e6) }), 8, 1), rival: nul(obj({ strength: range(0, 100), next: num, gone: bool, deals: irange(0, 1000), glut: num })), invest: obj({ gull: nul(one('resort', 'fishery')), verran: nul(one('freight', 'cruise')) }), finale: obj({ stage: irange(0, 4), left: range(0, 1e4), contracts: irange(0, 1e9) }),
  mods: arr(obj({ key: one('fuelprice', 'pay', 'guest', 'perk', 'thanks', 'sea'), route: nul(key(D.ROUTES)), value: range(0, 100), until: nul(num), uses: nul(irange(0, 1000)) }), 60), tally: byRoute(arr(num, 5, 1)),
  ledger: obj({ today: LEDGER, days: arr(LEDGER, 7) }), stats: obj({ trips: irange(0, 1e9), lots: range(0, 1e12), visitors: irange(0, 1e9), happy: irange(0, 1e9), big: irange(0, 1e9), turned: irange(0, 1e9), deals: irange(0, 1e9), incidents: irange(0, 1e9), contracts: irange(0, 1e9) }), guide: obj({ step: irange(0, 9), off: bool, fuel: bool, repair: bool, again: bool }), service: obj({ fuel: nul(num), repair: nul(num), sea: nul(num) }),
  tips: arr(str(20), 80), lentAt: nul(num), lastEvent: num, ended: bool, log: arr(obj({ t: num, text: str(300), kind: one('info', 'good', 'bad') }), 40),
  people: map(key(C.CAST), obj({ picks: arr(irange(0, 2), 5), next: num, later: bool, heard: bool })), album: map(key(C.FINDS), num), sets: arr(key(C.SETS), 4), told: map(k => k === 'net' || has(C.RARE, k) || has(C.MOMENTS, k), num),
  sight: nul(obj({ kind: key(C.SIGHTS), from: num, until: num, seen: bool })), show: nul(num), lastTale: num, lastSight: num, lastRare: num, lead: nul(v => obj({ who: key(C.CAST), step: irange(0, 4), told: num, by: nul(str(40)), from: num, due: num })(v) && !!C.leadOf(v.who, v.step)),
  hands: nul(obj({ step: irange(0, 7), scene: nul(key(B0.SCENES)), line: irange(0, 9), picks: map(k => ['vivian', 'mia', 'nell'].includes(k), irange(0, 1)), trips: irange(0, 1e6), earned: num, due: num, late: bool, fueled: bool, mended: bool })), past: nul(obj({ vivian: irange(0, 1), mia: irange(0, 1), nell: irange(0, 1) })), gale: nul(GALE), nextGale: nul(num), lights: nul(LIGHTS),
});
// Things that are each fine but do not fit together.
function fits(s) {
  const uniq = l => new Set(l).size === l.length, ids = new Set(s.boats.map(b => b.id)), all = [...s.boats, ...s.visitors], open = d => s.docks.includes(d) && !s.closed.includes(d);
  if (!uniq(all.map(m => m.id)) || !uniq(all.map(m => m.berth)) || !uniq(s.docks) || !uniq(s.closed) || !uniq(s.plots.filter(Boolean).map(p => p.type)) || !uniq(s.cards.map(c => c.id))) return false;
  if ([...all, ...s.cards, ...s.crew, ...s.boats.map(b => b.skipper), ...s.contracts.offers, ...s.contracts.active, ...s.asks, ...(s.door ? [s.door] : [])].some(x => +x.id.slice(1) >= s.nextId)) return false;
  if (!uniq(s.asks.map(a => a.id)) || (s.flag && (!uniq(s.flag.boats) || s.flag.boats.length > s.flag.n || s.flag.boats.some(b => !ids.has(b)) || !s.rival))) return false;
  for (const b of s.boats) {
    const T = D.BOATS[b.type], t = b.trip, dest = t && !t.helps ? D.ROUTES[t.route].dest : null;
    if (!open(BERTH[b.berth].dock) || BERTH[b.berth].size !== T.size || b.fuel > D.tankOf(b) || (b.order.route && b.order.route !== 'either' && !T.routes.includes(b.order.route)) || (b.busy && (b.nav.st !== 'berth' || t))) return false;
    if (t && ((!t.guard && !T.routes.includes(t.route)) || (t.helps && !ids.has(t.helps)) || (b.nav.st !== 'berth' && dest && b.nav.dest !== dest) || (b.nav.st === 'work' && t.workEnd === null && !(t.trouble && t.trouble.state !== 'limping')))) return false;
    if (t && b.nav.st === 'berth' && t.trouble) return false;
    if (!t && b.nav.st !== 'berth' && (b.nav.dest !== 'edge' || b.nav.st === 'out')) return false;
    if (t && !t.helps && b.nav.st !== 'berth' && b.nav.slot < 0) return false;
  }
  for (const v of s.visitors) {
    const size = BERTH[v.berth].size; if (!open(BERTH[v.berth].dock) || (size === 'S' && HULLS[v.type].size !== 'S') || (size === 'M' && HULLS[v.type].size === 'L') || (size === 'L') !== (v.type === 'liner')) return false;
    if ((v.nav.st !== 'berth' && v.nav.dest !== 'edge') || (v.nav.st === 'berth' && v.leaveAt === null)) return false;
  }
  if (s.contracts.active.some(c => c.due === null || (c.bold && !c.fast)) || [...s.contracts.active, ...s.contracts.offers].some(c => (c.kind === 'trips') !== (c.route !== null))) return false;
  if (s.hands ? s.boats.length !== 1 || !s.boats[0].mine || s.boats[0].trip || s.boats[0].nav.st !== 'berth' || s.boats[0].berth !== 's1.0' || (s.hands.scene && !B0.SCENES[s.hands.scene][s.hands.line]) : s.boats.some(b => b.mine && (b.trip || b.order.repeat))) return false;
  if (s.cards.some(c => c.key === 'tale' && s.people[c.ctx.who]?.picks.length !== c.ctx.step) || (s.people.vivian && !s.rival)) return false;
  if (s.wish && ((s.wish.pick && !s.wish.list.some(o => o.kind === s.wish.pick)) || (s.wish.done && !s.wish.pick) || (!s.wish.place && s.wish.list.some(o => o.kind === 'rest')) || !uniq(s.wish.list.map(o => o.kind)))) return false;
  const W = s.weather; if (W[0].from > s.now || W[W.length - 1].to <= s.now) return false;
  for (let i = 0; i < W.length; i++) if (W[i].to <= W[i].from || (i && W[i].from !== W[i - 1].to)) return false;
  return s.plots.every(p => !p || (p.level <= D.BUILDINGS[p.type].cost.length && (p.level > 0 || p.work) && (!p.work || p.work.to <= D.BUILDINGS[p.type].cost.length))) && s.ledger.today.day === Math.floor(s.now / DAY) + 1;
}
const OLD_TANKS = { motorboat: 100, fishing: 160, ferry: 900, cargo: 3000 };
// Fields that saves from before they existed do not have.
// Weather that does not come at this stage yet. Also says whether something had to change.
const allowed = (state, tier) => state === 'storm' && tier < D.SKY.storm ? allowed('rough', tier) : state === 'rough' && tier < D.SKY.rough ? 'calm' : state;
function tame(s) {
  let n = 0; if (s.tier >= D.SKY.storm) return false; for (const b of s.weather) { const to = allowed(b.state, s.tier), g = allowed(b.guess, s.tier); if (to !== b.state) { b.state = to; b.look = to === 'rough' ? 'rain' : 'cloudy'; n++; } if (g !== b.guess) { b.guess = g; n++; } } return n > 0;
}
function older(s) {
  if (s.tanks !== 2) { for (const b of s.boats) if (!s.hands) b.fuel *= D.BOATS[b.type].tank / (OLD_TANKS[b.type] || D.BOATS[b.type].tank); s.tanks = 2; }      // from before the bigger tanks: as full as they were
  if (s.service && typeof s.service === 'object') s.service.sea ??= null;       // from before the cleaning contract
  if (!s.service) {                                                   // from before service contracts: a few days to get used to doing it yourself, and an equal place in the guide
    const u = s.tier >= D.SERVICE.tier ? s.now + 3 * DAY : null; s.service = { fuel: u, repair: u, sea: null }; s.guide.fuel = s.guide.repair = s.guide.step > 2; if (s.guide.step > 2 && s.guide.step < 7) s.guide.step++;
    const K = Object.keys(C.FLAWS); for (const k of [...s.boats.filter(b => !b.mine).map(b => b.skipper), ...s.crew]) { const n = +k.id.slice(1) || 0; k.trait ??= ['steady', 'thrifty', 'mechanic'][n % 3]; if (k.flaw === undefined) { const F = K.filter(x => !C.CLASH[k.trait]?.includes(x)); k.flaw = F[n % F.length]; } }
    for (const b of s.boats) if (b.mine) b.skipper.flaw ??= null; if (s.hands) { s.hands.fueled ??= false; s.hands.mended ??= false; }
  }
  for (const k of [...s.boats.map(b => b.skipper), ...s.crew]) k.flaw ??= null;
  for (const k of [...s.boats.map(b => b.skipper), ...s.crew]) if (C.CLASH[k.trait]?.includes(k.flaw)) k.flaw = ['slow', 'dear'][(+k.id.slice(1) || 0) % 2];   // sides that turned out to contradict each other
  s.rescue ??= 'ask'; s.dry ??= { rule: 'ask', day: 0, how: {} }; s.exam ??= null; s.call ??= null; s.lastCall ??= 0; if (!s.people) for (const m of s.mods) if (m.key === 'pay') m.until ??= s.now + 2 * DAY;
  s.people ??= {}; for (const p of Object.values(s.people)) { p.later ??= false; p.heard ??= false; } s.album ??= {}; s.sets ??= []; s.told ??= {}; s.sight ??= null; s.show ??= null; s.lastTale ??= 0; s.lastSight ??= 0; s.lastRare ??= 0; s.lead ??= null;
  if (s.trails) { delete s.trail; delete s.trails; delete s.lastTrail; for (const [k, p] of Object.entries(s.people)) C.CAST[k]?.tale.slice(0, p.picks.length).forEach(t => { if (t.leaves) s.album[t.leaves[0]] ??= s.now; }); }      // from when skippers found things by themselves: what the chapters leave behind by now, for those already told
  for (const b of s.boats) { if (b.trip) b.trip.bonus ??= 1; b.mine ??= false; b.big ??= false; b.then ??= null; } s.hands ??= null; s.past ??= null;
  if (!s.sea) toGoodTrips(s); delete s.strip; for (const v of s.visitors) v.wish ??= null; for (const a of [...s.asks, s.door, s.flag?.door]) if (a) a.left ??= 1;
  for (const c of [...s.contracts.active, ...s.contracts.offers]) { c.aim ??= null; c.round ??= 0; c.bold ??= false; c.fast ??= null; } s.contracts.row ??= 0; s.records ??= { trip: 0, day: 0, row: 0, from: Math.floor(s.now / DAY) + 3 }; if (s.rival) { s.rival.deals ??= 0; s.rival.glut ??= 0; } if (s.flag) { s.flag.kind ??= 'place'; s.flag.ref ??= null; s.flag.price ??= null; } s.busy ??= null; s.wish ??= null; s.week ??= [noWeek()]; s.stats.deals ??= 0; if (s.flag) s.flag.deal ??= false;
  if (s.guide && s.guide.again === undefined) { s.guide.again = false; if (s.guide.step >= AGAIN) s.guide.step++; }
  GL.older(s); NL.older(s); if (s.weather && s.tier) tame(s); return s;
}
// A save from the rules with full-price quotas, rented berths and Blackwater's price wars.
function toGoodTrips(s) {
  s.sea = {}; for (const r of Object.keys(D.ROUTES)) s.sea[r] = D.ROUTES[r].grow; s.black = {}; s.asks = []; s.picks = 0; s.tomas = false; s.door = s.flag = null; s.marks = [noMarks(), noMarks()];
  s.due = Math.ceil(s.loan / D.LOAN.parts); s.stats.happy = s.stats.big = s.stats.turned = 0; delete s.tally.visitors;
  for (const b of s.boats) { if (b.trip) b.trip.guard = b.trip.caught = false; if (b.order.route === 'best') b.order.route = 'either'; }
  for (const v of s.visitors) { v.gift = null; v.happy = false; v.fee ||= 0; }
  if (s.rival) s.rival = { strength: s.rival.strength, next: s.now + D.RIVAL.first * DAY, gone: s.rival.gone };
  s.mods = s.mods.filter(m => m.key !== 'quota' && m.key !== 'visits'); s.cards = s.cards.filter(c => ['guest', 'breakdown', 'tale', 'moment', 'rare'].includes(c.key));
  const K = s.contracts, old = K.active.filter(c => c.kind === 'guests' || c.kind === 'hard'), kept = l => l.filter(c => c.kind === 'trips' || c.kind === 'catch'); K.active = kept(K.active); K.offers = kept(K.offers);
  if (old.length) { K.done += old.length; s.stats.contracts += old.length; if (s.tier > 4) s.finale.contracts += old.length; s.log.unshift({ t: s.now, text: `Closed as done, without reward: ${old.map(c => c.title).join(', ')}.`.slice(0, 300), kind: 'info' }); s.log.length = Math.min(s.log.length, 40); }
}
export function readSave(text) {
  try { const s = older(JSON.parse(text)); return STATE(s) && fits(s) ? s : null; } catch { return null; }
}
