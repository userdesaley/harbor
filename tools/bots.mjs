// Balance check: plays the real rules in several styles. The bots see what a person sees: cards, prices, the page of the morning.
//   node tools/bots.mjs [days=60] [seeds=1,2,3] [styles=day,plan,lazy | all] [difficulty=standard] [stop at tier=6]
//   node tools/bots.mjs check [seed=1] [damaged=120] [all|rules|traffic]    determinism, saves, refused actions, damaged saves; traffic and speed
// Each harbor runs in its own thread, three at a time.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { Sim, usd, readSave } from '../js/sim.js';
import * as D from '../js/data.js';
import * as N from '../js/nav.js';
import { HULLS, BERTHS, BERTH } from '../js/layout.js';
import { EVENTS, INVEST } from '../js/content.js';
import * as C2 from '../js/content.js';

const MAIN = ['fuel', 'workshop', 'office', 'restaurant', 'warehouse', 'terminal'], DAY = 1440, HOUR = 60, ALL = Object.keys(D.BOATS);
// What a boat of each type earns, burns and wears off on an ordinary day.
const PER_DAY = { motorboat: [1300, 200, 240], fishing: [1800, 230, 400], tug: [2500, 300, 500], yacht: [5000, 330, 700], ferry: [15000, 900, 1000], cargo: [16000, 1900, 1500] };

/* How somebody plays.
   dawn: looks once a day, at 06:00, and leaves the rest to Repeat; otherwise looks every half hour and sends the boats by hand.
   orders: 'think' = chooses the trips every morning, 'once' = sets Repeat when a boat is new. guests: best, first, worst, no, tomas. berth: best, any. flag: judge, nodeal, deal (whenever she takes one), all, no. jobs: best, top, no.
   last: leaves the last good trip unless it pays. wx: heeds the forecast. plots: where buildings go (best, worst, or null for the first free plot). boats: types it buys. cards: answers them. extras: refits and better skippers. special: the one special building it chooses. fear: what a stronger Vivian costs, in days of income. skip: a building it never builds. */
const BASE = { bold: 'smart', dawn: false, orders: 'think', guests: 'best', berth: 'best', flag: 'judge', jobs: 'best', last: true, wx: true, plots: 'best', boats: ALL, small: 12, loan: true, cards: true, extras: true, special: 'beachclub', fear: 0.05, busy: 'gsl', guest: 1, town: 'best' };
const without = t => ALL.filter(k => k !== t), CHANGES = {
  worstguests: { guests: 'worst' }, firstguests: { guests: 'first' }, noguests: { guests: 'no' }, anyberth: { berth: 'any' }, badplots: { plots: 'worst' }, lasttrip: { last: false }, guardall: { flag: 'all' }, guardno: { flag: 'no' }, nodeal: { flag: 'nodeal' }, dealall: { flag: 'deal' },
  noyacht: { boats: without('yacht') }, noferry: { boats: without('ferry') }, nocargo: { boats: without('cargo') }, notug: { boats: without('tug') }, motoronly: { boats: without('fishing') }, fishonly: { boats: without('motorboat') }, noloan: { loan: false }, nojobs: { jobs: 'no' }, boldall: { bold: 'always' }, boldno: { bold: 'no' }, blind: { wx: false },
  noexam: { exam: false }, once: { orders: 'once' }, cash: { guest: 0 }, friend: { guest: 99 }, coin: { jobs: 'coin' }, notown: { town: '' }, towncoin: { town: 'coin' }, townidle: { town: 'idle' }, ...Object.fromEntries(['fish', 'tours', 'rest', 'happy', 'salvage'].map(k => ['only' + k, { town: k }])), nobusy: { busy: '' }, go: { busy: 'g' }, spare: { busy: 's' }, save: { busy: 'gS' }, tomas: { guests: 'tomas', berth: 'any' }, topjobs: { jobs: 'top' }, rush: { jobs: 'rush' }, steady: { jobs: 'steady' }, buddy: { jobs: 'friend' }, nocards: { cards: false }, noextras: { extras: false },
  ...Object.fromEntries(MAIN.map(t => ['no' + t, { skip: t }])), light: { special: 'lighttower' }, yard: { special: 'boatyard' }, nospecial: { special: '' },
};
export const STYLES = {
  plan: {}, day: { dawn: true }, lazy: { dawn: true, orders: 'once', guests: 'tomas', berth: 'any', flag: 'no', jobs: 'top', plots: null, cards: false, extras: false },
  // Ways up without Vivian and without guests: one has only fishing boats, tugs and cargo ships, one has every boat.
  fisher: { dawn: true, guests: 'no', flag: 'no', boats: ['fishing', 'tug', 'cargo'], special: 'lighttower' }, trader: { dawn: true, guests: 'no', flag: 'no', special: 'lighttower' },
  reckless: { chaos: true, extras: true }, bankrupt: { chaos: true, until: 30 },
  ...JSON.parse(process.env.EXTRA || '{}'),
  ...Object.fromEntries(Object.keys(CHANGES).flatMap(k => [[k, { dawn: true, ...CHANGES[k] }], ['plan-' + k, CHANGES[k]]])),
};

const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), typeOf = r => ALL.find(t => D.BOATS[t].routes.includes(r));
export class Bot {
  constructor(name, seed, difficulty = 'standard') {
    if (!STYLES[name]) throw new Error('no such style: ' + name); this.name = name; this.o = { ...BASE, ...STYLES[name] }; this.sim = new Sim({ seed }); this.sim.newGame(difficulty, seed); this.r = seed * 7919 | 0;
    this.tiers = [null, 1]; this.finale = null; this.stuck = 0; this.worstStuck = 0; this.bad = ''; this.n = { bold: 0, boldok: 0, lent: 0, caught: 0, thin: 0, flags: 0, guests: 0 }; this.how = [];
    const { sim, n } = this; sim.on('contract', e => { if (e.bold && e.state === 'accepted') n.bold++; if (e.bold && e.state === 'done' && !e.again) n.boldok++; }); sim.on('tier', e => { this.tiers[e.tier] = sim.s.now / DAY; }); sim.on('ending', () => { this.finale = sim.s.now / DAY; });
    sim.on('notice', e => { if (e.text.includes('lends you')) n.lent++; if (e.text.startsWith('The storm has caught')) n.caught++; }); sim.on('depart', e => { if (e.own && sim.boat(e.id).trip.demand < 1) n.thin++; }); sim.on('rival', e => { if (e.kind === 'flag') n.flags++; });
    if (!this.o.cards) sim.setRescue('tow');
  }
  rnd() { this.r = (this.r + 0x6D2B79F5) | 0; let t = Math.imul(this.r ^ this.r >>> 15, 1 | this.r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

  play(days, stop = 6) {
    const { sim } = this, nets = [], earned = [];
    while (sim.day() <= days && sim.s.tier < stop && !(this.finale && sim.s.now / DAY > this.finale + 3)) {
      if (!this.looked || !this.o.dawn || !sim.mayRepeat() || sim.s.boats.some(b => sim.needs(b)) || this.o.often || sim.s.now % DAY === 6 * HOUR) this.look();
      const g = sim.goal(), t = sim.s.tier; sim.advance(30); if (sim.s.tier > t) this.how.push(g.items.filter(i => i.done).map(i => i.key).join('+'));
      if (sim.s.now % HOUR < 30) this.watch();
      if (Math.floor(sim.s.now / DAY) > nets.length) { nets.push(sim.netPerDay()); earned.push(sim.s.earned); }
    }
    const s = sim.s; return { name: this.name, seed: s.seed, tiers: this.tiers, finale: this.finale, nets, earned, days: sim.day(), money: s.money, loan: s.loan, rep: s.rep, stuck: this.worstStuck, bad: this.bad, stats: s.stats, failed: s.contracts.failed, n: this.n, how: this.how, level: MAIN.map(t => sim.level(t)).join(''),
      fleet: Object.entries(s.boats.reduce((a, b) => { a[b.type] = (a[b.type] || 0) + 1; return a; }, {})).map(([k, v]) => `${v} ${k}`).join(', ') };
  }
  // Every hour: is anything NaN, and could the player do anything that leads to income?
  watch() {
    const sim = this.sim, s = sim.s; if (!this.bad && s.now % (6 * HOUR) < HOUR) { const p = nanPath(s); if (p) this.bad = `day ${sim.day()}: ${p}`; }
    const ok = s.boats.some(b => b.trip || b.busy || b.nav.st !== 'berth' || !sim.whyNotRefuel(b.id) || !sim.whyNotRepair(b.id) || D.BOATS[b.type].routes.some(r => !sim.whyNotSend(b.id, r))) || s.visitors.length || !sim.whyNotBuyBoat('motorboat') || !sim.whyNotBuyBoat('fishing');
    this.stuck = ok ? 0 : this.stuck + 1; this.worstStuck = Math.max(this.worstStuck, this.stuck);
  }

  look() {
    if (this.o.until && this.sim.day() > this.o.until) this.o = { ...BASE };
    const { o, sim } = this, six = !o.dawn || !this.looked || sim.s.now % DAY === 6 * HOUR, dawn = !this.looked || sim.s.now % DAY === 6 * HOUR, may = part => o.slow?.includes(part) ? dawn : six || o.often?.includes(part); this.looked = true;
    if (o.cards && may('cards')) this.cards(); if (may('contracts')) this.contracts(); if (o.town && may('town')) this.town(); if (may('vivian')) this.vivian(); this.gale(); this.lights(); if (may('guests')) this.guests(); if (may('guests')) this.arrange(); if (may('grow')) this.grow(); if (may('sail') || !sim.mayRepeat() || sim.s.boats.some(b => sim.needs(b))) this.sail(); if (o.chaos) this.chaos();
  }
  count(type) { return this.sim.s.boats.filter(b => b.type === type && !b.lentUntil).length; }
  able(b) { const { sim } = this, T = D.BOATS[b.type]; return T.needs && !sim.level(T.needs) ? [] : T.routes.filter(r => D.ROUTES[r].tier <= sim.s.tier && !(this.o.town !== 'idle' && sim.resting(r))); }
  crowd(r) { return (this.o.busy || '').includes('g') ? this.sim.crowd(r) : 1; }
  worth(r) { const R = D.ROUTES[r]; return (R.pay || (R.lots[0] + R.lots[1]) / 2 * this.sim.s.fish.price) * D.DIFFICULTY[this.sim.s.difficulty].pay; }
  // Trips a day my boats of this kind can make, and how much of what grows there they really use.
  reach(r) { const t = typeOf(r), T = D.BOATS[t], per = { bay: 3.4, isle: 2.7, shoal: 3.2, deep: 1.7, cove: 1.5, gull: 1.4, salvage: 2, coast: 0.95, ocean: 0.55 }[r]; return this.count(t) * per / T.routes.length; }
  use(r) { return Math.min(1, this.reach(r) / Math.max(1, this.sim.sea(r).grow)); }

  // A boat without a skipper gets the best one there is money for.
  crewUp() { const { sim } = this, s = sim.s; for (const b of s.boats) if (b.mine) { const k = [...s.crew].filter(k => !sim.whyNotHire(b.id, k.id)).sort((x, y) => y.level - x.level).find(k => k.level === 1 || sim.hireCost(b.id, k.id) < s.money * 0.15) || s.crew.find(k => !sim.whyNotHire(b.id, k.id)); if (k) sim.hire(b.id, k.id); } }
  cards() {
    const { sim } = this;
    for (const c of [...sim.s.cards]) {
      let pick = null; const can = i => !sim.whyNotAnswer(c.id, i), cost = sim.cardOptions(c)[0].cost;
      if (this.o.chaos) { pick = Math.floor(this.rnd() * c.options.length); if (!can(pick)) pick = c.fallback; }
      else if (c.key === 'breakdown') pick = can(0) ? 0 : can(1) ? 1 : 2;
      else pick = can(0) && cost < sim.s.money * 0.08 ? 0 : 1;
      sim.answer(c.id, pick);
    }
  }
  // What one more guest is worth: nothing without a berth for her.
  moreGuests() { const { sim } = this, s = sim.s, size = ['L', 'M', 'S'].find(z => sim.freeBerths(z).length > (sim.freeBerths('S').length + sim.freeBerths('M').length + sim.freeBerths('L').length > D.GUESTS.picks[s.tier] ? 0 : 99) && (z !== 'L' || sim.level('terminal'))); return size ? D.GUESTS.fee[size] * 2.6 + this.need('happy') : 0; }
  contracts() {
    if (this.o.exam !== false && !this.sim.whyNotExam() && this.sim.s.now / 60 % 24 < 12 && this.sim.startExam()) for (const c of this.sim.s.contracts.active) if (c.aim === 'exam' && !this.sim.whyNotWorkContract(c.id)) this.sim.workContract(c.id);
    const { sim, o } = this, s = sim.s; if (o.jobs === 'no' && s.guide.step !== 4 && s.tier < 5) return;
    let list = [...s.contracts.offers]; const tight = c => { const can = c.kind === 'catch' ? this.count('fishing') * 26 : Math.min(this.reach(c.route) * 1.5, sim.sea(c.route).grow * 1.3); return c.need / (c.days * can); }, v = c => (['guest', 'friend'].includes(c.aim) ? c.reward + this.moreGuests() * o.guest : c.aim === 'steady' ? sim.rounds(c).reduce((n, x) => n + x, 0) * 0.75 : c.aim === 'rush' ? c.reward * (tight(c) < 0.6 ? 0.95 : tight(c) < 0.8 ? 0.75 : 0.4) : c.reward) + this.need('jobs'); if (o.jobs === 'coin' && s.now / DAY % 2 < 1) list.reverse(); if (o.jobs === 'best') list.sort(list.some(c => c.aim) ? (a, b) => v(b) - v(a) : (a, b) => b.reward / b.days - a.reward / a.days);
    if (['rush', 'steady', 'friend'].includes(o.jobs) && list.some(c => c.aim)) list = list.filter(c => c.aim === o.jobs);
    for (const c of list) {
      // Too much for the boats I have: leave it.
      if (o.jobs === 'best' && c.need > c.days * (c.kind === 'catch' ? this.count('fishing') * 26 : Math.min(this.reach(c.route) * 1.5, sim.sea(c.route).grow * 1.3))) continue;
      if (!sim.whyNotAcceptContract(c.id)) sim.acceptContract(c.id, this.bold(c));
    }
  }

  // Twice the pay for less time: only when my boats need a good part less than there is.
  bold(c) { const { sim, o } = this; return sim.mayBold(c) && (o.bold === 'always' || o.bold === 'smart' && sim.jobTime(c) < sim.boldTerms(c).days * DAY * (o.nerve || 0.7)); }

  // The wish of the week: what the thanks is worth for me, and how sure I am to do it.
  town() {
    const { sim, o } = this, s = sim.s, W = s.wish; if (!W || W.pick || sim.s.now > W.until - 6 * DAY) return; const L = s.ledger.days[0] || s.ledger.today, sails = f => sum(sim._mySea().filter(r => f(D.ROUTES[r])), r => sim.sea(r).grow * this.use(r) * this.worth(r));
    const v = { fish: this.moreGuests(), tours: (D.TOWN.thanks.mia - 1) * sails(R => R.lots), happy: (D.TOWN.thanks.vales - 1) * sails(R => R.pax), salvage: W.cash / 7, rest: sum(sim._mySea().filter(r => D.ROUTES[r].pax || D.ROUTES[r].lots), r => this.worth(r) * Math.max(0, this.use(r) * 1.5 - 0.5)) };
    let k = W.list.map(x => x.kind); this.seen = (this.seen || 0) + 1; if (o.town === 'coin' || o.town === 'idle') k = [k[0]]; else if (o.town !== 'best') k = k.filter(x => x === o.town); else k.sort((a, b) => v[b] - v[a]); if (k.length) sim.chooseWish(k[0]);
  }
  wants(kind) { return this.o.town !== 'idle' && this.sim.wishFor(kind); }

  /* ---------- guests and Vivian ---------- */
  // What a present is worth a day in this harbor.
  present(gift) {
    const { sim } = this, s = sim.s, L = s.ledger.days[0]; if (D.ROUTES[gift]) { const T = typeOf(gift); return D.SEA.gift * this.worth(gift) * 0.8 * Math.min(1, Math.max(0, this.count(T) ? this.use(gift) * 1.3 - 0.3 : 0)); }
    if (gift === 'price') return L ? D.GUESTS.pay * L.in.fish : 0; if (gift === 'charter') return D.GUESTS.pay * this.worth('cove') * 1.4 * this.count('yacht'); if (gift === 'pax') return L ? D.GUESTS.pay * L.in.trips * 0.7 : 0;
    if (gift === 'mend') return D.GUESTS.mend * Math.max(...s.boats.map(b => D.BOATS[b.type].repair)) * 0.6; return gift === 'learn' ? 40 * s.boats.length : 0;
  }
  // What one more happy guest, or one more flag turned back, is worth while that goal is open: a part of a day's result.
  need(key) { return this.sim.goal()?.items.some(i => i.key === key && !i.done) ? Math.max(0, this.sim.netPerDay()) * (key === 'turned' ? 0.4 : 0.25) : key === 'happy' && this.wants('happy') ? Math.max(0, this.sim.netPerDay()) * 0.1 : 0; }
  guests() {
    const { sim, o } = this, s = sim.s; if (s.tier < 2 || o.guests === 'no') return; if (o.guests === 'tomas') { if (!s.tomas) sim.setTomas(true); return; } if (!s.asks.length) return;
    const list = sim.today().asks, goal = this.need('happy'), val = a => { const liked = a.berths.some(b => b.likes) && o.berth === 'best'; return (liked ? a.happyFee + goal : a.fee) + a.nights * this.present(a.gift); };
    if (o.guests === 'best') list.sort((a, b) => val(b) - val(a)); if (o.guests === 'worst') list.sort((a, b) => val(a) - val(b));
    for (const a of list) {
      const free = sim.freeBerths(a.size); if (!free.length || (!a.door && s.picks < 1)) continue;
      const berth = o.berth === 'best' ? free.find(b => sim.likes(a, b)) || free.at(-1) : free[0]; if (sim.welcome(a.id, berth)) this.n.guests++;
    }
  }
  vivian() {
    const { sim, o } = this, s = sim.s, f = sim.flag(); if (!f || f.let || f.have >= f.n || o.flag === 'no') return;
    const crew = []; let have = f.have; for (const b of s.boats.filter(b => !sim.whyNotGuard(b.id)).sort((a, b) => (a.type !== 'tug') - (b.type !== 'tug') || D.BOATS[a.type].price - D.BOATS[b.type].price)) if (have < f.n) { crew.push(b); have += b.type === 'tug' ? D.RIVAL.tug : 1; }
    const loss = f.worth * (f.kind === 'job' ? 1.5 : f.kind === 'guest' ? 1.2 : f.kind === 'fish' ? 1.3 : 1 + D.RIVAL.proud * 6), room = sim.freeBerths(f.door.size).length > 0, cost = f.cost + (room ? f.door.fee + this.need('happy') : 0);
    const calm = sim.whyNotDeal() ? -Infinity : f.worth - f.price + this.need('turned') * D.RIVAL.deal.goal - o.fear * Math.max(0, sim.netPerDay()), stand = have < f.n ? -Infinity : loss + this.need('turned') - f.cost, let_ = room ? f.door.fee + this.need('happy') : 0;
    if ((o.flag === 'deal' && !sim.whyNotDeal()) || (o.flag === 'judge' && calm > Math.max(stand, let_))) { sim.deal(); return; }
    if (have < f.n || (['judge', 'nodeal'].includes(o.flag) && loss + this.need('turned') < cost)) { sim.letGo(); return; } for (const b of crew) sim.guard(b.id);
  }

  // The Night of Lights: as many groups as there are lights for, or by chance.
  lights() { const { sim, o } = this, g = sim.lights(); if (!g?.open || o.gale === 'no') return; for (const x of g.groups) if (o.chaos ? this.rnd() < 0.3 : !x.on) sim.light(x.key); }
  // The Great Storm: the dearest things get the teams, a third team is hired when what it saves is worth more, and what is broken is repaired.
  gale() {
    const { sim, o } = this, g = sim.gale(); for (let i = 0; i < sim.s.plots.length; i++) if (!sim.whyNotMend(i)) sim.mend(i); if (!g?.open || o.gale === 'no') return;
    if (o.chaos) { for (const x of g.things) if (this.rnd() < 0.3) sim.protect(x.key); if (this.rnd() < 0.1) sim.hireTeam(); sim.galeFish(this.rnd() < 0.5); return; }
    const L = g.things.map(x => [x.key, x.gain || x.loss]).sort((a, b) => b[1] - a[1]); if (g.teams < 3 && L[2][1] > g.price * 1.3) sim.hireTeam(); const n = sim.gale().teams, pick = L.slice(0, n).map(x => x[0]);
    for (const x of g.things) if (x.on && !pick.includes(x.key)) sim.protect(x.key); for (const k of pick) if (!sim.gale().things.find(x => x.key === k).on) sim.protect(k); if (o.wx) sim.galeFish(true);
  }

  // Boats that earn more in front of a restaurant, a terminal or a warehouse are moved there when a berth is free.
  arrange() {
    const { sim, o } = this; if (o.berth !== 'best' || !o.plots) return; const pay = (b, at) => sim.estimate(b.type, at).perDay;
    for (const b of sim.s.boats) { const at = this.bestBerth(b.type); if (at && !sim.whyNotMoveBoat(b.id, at) && pay(b, at) > pay(b, b.berth) + 300) sim.moveBoat(b.id, at); }
  }

  /* ---------- trips ---------- */
  sail() {
    const { sim, o } = this, s = sim.s, f = sim.flag(); this.crewUp();
    // Before the office every trip is sent by hand; afterwards the boats repeat, and contracts or the player take care of them.
    const byHand = !sim.mayRepeat(); if (!byHand) for (const k of ['fuel', 'repair']) if (!sim.whyNotBuyService(k) && s.money > sim.servicePrice(k) * 2) sim.buyService(k); for (const b of s.boats) { const n = sim.needs(b); if (n === 'fuel' && !sim.whyNotRefuel(b.id)) sim.refuel(b.id); if (n === 'repair' && !sim.whyNotRepair(b.id)) sim.repair(b.id); }
    if (s.guide.step === 3 && !s.guide.off) { const b = s.boats[0]; if (!s.guide.fuel && !sim.whyNotRefuel(b.id)) sim.refuel(b.id); else if (!s.guide.repair && !sim.whyNotRepair(b.id)) sim.repair(b.id); }
    if (o.orders === 'once' && !byHand) { for (const b of s.boats) if (!b.order.repeat && this.able(b).length) sim.setOrder(b.id, { route: this.able(b).length > 1 ? 'either' : this.able(b)[0], repeat: true }); return; }
    if (o.dawn && !byHand) return this.orders();
    for (const b of s.boats) if (b.order.repeat) sim.setOrder(b.id, { repeat: false });
    for (const b of [...s.boats].filter(x => !x.mine && !x.trip && !x.busy && x.nav.st === 'berth').sort((a, b) => b.skipper.level - a.skipper.level)) {
      if (b.condition < (o.chaos ? 20 : 45) && !sim.whyNotRepair(b.id)) { sim.repair(b.id); continue; }
      let best = null, top = 0; const h = s.now / HOUR % 24;
      for (const q of sim.quotes(b.id)) {
        const R = D.ROUTES[q.route]; if (!this.able(b).includes(q.route) || (R.pax && (h < 6 || h >= 20)) || (q.why && !q.why.startsWith('Not enough fuel'))) continue; if (f && f.boats.includes(b.id) && q.home > f.at - 3 * HOUR) continue; if (o.wx && q.storm?.sure) continue;        // she waits in port: in fair weather the same trip pays in full
        const T = D.BOATS[b.type], sea = sim.sea(q.route); let v = (q.net[0] + q.net[1]) / 2 * (o.wx && q.storm && !q.storm.sure ? 0.8 : 1); if (!o.wx) v = this.worth(q.route) * q.demand - q.fuelCost;
        for (const c of s.contracts.active) if (c.route === q.route) v += c.reward / c.need * 0.8; else if (c.kind === 'catch' && R.lots) v += c.reward / c.need * (R.lots[0] + R.lots[1]) / 2 * 0.6;
        const per = v / (q.minutes / HOUR + T.turn / HOUR); if (per > top) { top = per; best = q; }
      }
      if (best && !best.why && (!best.short || o.chaos)) sim.send(b.id, best.route); else if (best) sim.refuel(b.id); else if (b.condition < 80 && !sim.whyNotRepair(b.id)) sim.repair(b.id); else if (b.fuel < D.BOATS[b.type].tank * 0.6 && !sim.whyNotRefuel(b.id)) sim.refuel(b.id);
    }
  }
  // Once a day: which trips shall the boats of each type repeat today?
  orders() {
    const { sim, o } = this, s = sim.s, f = sim.flag(), today = sim.forecast().filter(w => w.from < s.now + 14 * HOUR), rough = sum(today.filter(w => w.state === 'rough'), w => Math.min(w.to, s.now + 14 * HOUR) - Math.max(w.from, s.now)) / (14 * HOUR);
    for (const type of ALL) {
      const mine = s.boats.filter(b => b.type === type); if (!mine.length) continue; const routes = this.able(mine[0]); if (!routes.length) continue;
      const jobs = s.contracts.active.filter(c => routes.includes(c.route)), v = r => { const q = sim.quote(mine[0].id, r), R = D.ROUTES[r], sky = o.wx ? 1 + rough * (sim._roughPay(r, 'rough') - 1) : 1; return (this.worth(r) * sky * this.crowd(r) - q.fuelCost - q.wearCost) / (q.minutes + D.BOATS[type].turn); };
      const order = [...routes].sort((a, b) => v(b) - v(a)); let left = [...mine];
      for (const c of jobs) for (let i = Math.min(left.length, Math.ceil((c.need - c.have) / Math.max(1, (c.due - s.now) / DAY) / 2.5)); i > 0; i--) this.repeat(left.pop(), c.route);
      if (o.wx && sim.forecast().some(w => w.state === 'storm' && (type === 'cargo' ? w.from > s.now + 13 * HOUR && w.from < s.now + 34 * HOUR : w.sure))) { for (const b of left) this.repeat(b, type === 'cargo' || routes.length < 2 ? routes[0] : 'either'); continue; }
      if (o.wx && rough > 0.5 && this.rests(routes[0])) { for (const b of left) if (b.order.repeat) sim.setOrder(b.id, { repeat: false }); continue; }
      if (routes.length === 1) { for (const b of left) this.repeat(b, routes[0]); continue; }
      if (routes.some(r => s.black[r] || (f && f.let && f.kind === 'place' && f.route === r && f.at - s.now < 8 * HOUR))) { for (const b of left) this.repeat(b, 'either'); continue; }        // Vivian sits at one of them
      const per = { bay: 3.4, isle: 2.7, shoal: 3.2, deep: 1.7, coast: 0.95, ocean: 0.55 }, a = order[0], rich = o.wx && rough > 0.5 && a === 'deep' && D.ROUGH.fish >= 1.7 ? a : '', n = Math.min(left.length, Math.max(1, Math.round(Math.max(0, sim.sea(a).free - (rich === a ? 0 : 1)) / per[a])));
      left.forEach((b, i) => this.repeat(b, i < n ? a : left.length > n + 1 && i === n ? order[1] : 'either'));
    }
    // A busy place: spare its good trips the day before if the boats could sail more than there will be, and take the last one on its last day.
    const B = o.busy && s.busy; if (B && s.now < B.from) {
      const type = typeOf(B.route), T = D.BOATS[type], sea = sim.sea(B.route), other = T.routes.find(r => r !== B.route && D.ROUTES[r].tier <= s.tier), cap = this.reach(B.route) * T.routes.length;
      if (o.busy.includes('S') || (o.busy.includes('s') && cap * 2 > sea.free + 2 * sea.grow - 1 && sea.free + sea.grow <= sea.max + 1)) for (const b of s.boats) if (b.type === type && b.order.repeat && !s.contracts.active.some(c => c.route === b.order.route)) { if (other) this.repeat(b, other); else sim.setOrder(b.id, { repeat: false }); }
    }
  }
  // Rough sea on a far passenger trip: is it better to stay in port and to have more good trips tomorrow?
  rests(r) {
    const { sim } = this, R = D.ROUTES[r]; if (!R.pax || !R.far || sim._roughPay(r, 'rough') === 1) return false; const T = D.BOATS[typeOf(r)], sea = sim.sea(r), cap = this.reach(r), run = have => { let n = 0; for (let i = 0; i < 2; i++) { have = Math.min(sea.max, have + sea.grow); const c = Math.min(cap, Math.max(0, have - 1)); n += c; have -= c; } return n; };
    const now = Math.min(cap, Math.max(0, sea.free - 1)), full = this.worth(r) * (this.front(r) || 1), cost = R.fuel + R.wear * T.repair; return now * (full * D.ROUGH.pax - cost - R.wear * T.repair) < (run(sea.free) - run(sea.free - now)) * (full - cost);
  }
  // What the docks add to the pay of this trip for my boats, on average.
  front(r) { const L = this.sim.s.boats.filter(b => D.BOATS[b.type].routes.includes(r)); return L.length ? sum(L, b => this.sim._frontPay(b, r)) / L.length : 1; }
  repeat(b, route) { if (!b.order.repeat || b.order.route !== route || b.order.repairAt !== 60) this.sim.setOrder(b.id, { route, repeat: true, repairAt: 60 }); }

  /* ---------- growth: buy whatever returns most per dollar ---------- */
  bestBerth(type) {
    const { sim, o } = this, free = sim.freeBerths(D.BOATS[type].size); if (o.berth !== 'best' || !o.plots) return free[0] || null;
    return free.reduce((a, b) => !a || sim.estimate(type, b).perDay > sim.estimate(type, a).perDay ? b : a, null);
  }
  // What a berth kept free for guests brings a day: the last one of its size, or the one before it.
  roomValue(size, last = true) { const s = this.sim.s; return s.tier < 2 || this.o.guests === 'no' || this.o.guests === 'tomas' || (size === 'L' && !this.sim.level('terminal')) ? 0 : D.GUESTS.fee[size] * (last ? 0.85 : 0.35); }
  // What a building brings on a plot, by the docks in front of it: today with the boats that lie there (now), or later when they are full.
  plotValue(t, i, now = false) {
    const s = this.sim.s, helps = k => t === 'fuel' ? PER_DAY[k][1] : t === 'workshop' ? PER_DAY[k][2] : D.HELP[t] ? PER_DAY[k][0] * (D.HELP[t][0] - 1) * (t === 'office' ? 0.35 : +this.sim._helps(t, D.BOATS[k].routes[0])) : 0; let sum = 0;
    for (const d of Object.keys(D.FRONT)) {
      if (!D.FRONT[d].includes(i)) continue; const L = BERTHS.filter(b => b.dock === d);
      if (now) { if (s.docks.includes(d)) sum += s.boats.filter(b => D.BOATS[b.type].size === L[0].size && (BERTH[b.berth].dock === d || this.sim._frontPay(b, D.BOATS[b.type].routes[0]) === 1)).map(b => helps(b.type) * 0.7).sort((a, b) => b - a).slice(0, L.length - 1).reduce((a, b) => a + b, 0); continue; }
      if (D.DOCKS[d].tier > Math.max(3, s.tier)) continue; const fit = ALL.filter(k => D.BOATS[k].size === L[0].size && D.BOATS[k].tier <= Math.max(s.tier, 3) && this.o.boats.includes(k));
      sum += (Math.max(0, ...fit.map(helps)) * 0.6 + this.roomValue(L[0].size) * 0.08) * L.length * (s.docks.includes(d) ? 1 : s.tier >= D.DOCKS[d].tier ? 0.5 : 0.05);
    }
    return sum;
  }
  plot(t) { const free = this.sim.s.plots.map((p, i) => p ? -1 : i).filter(i => i >= 0), v = i => (this.plotValue(t, i, true) + this.plotValue(t, i) * 0.35) * (this.o.plots === 'worst' ? -1 : 1); return this.o.plots ? free.reduce((a, b) => v(b) > v(a) ? b : a) : free[0]; }
  wishes() {
    const { sim, o } = this, s = sim.s, W = [], add = (gain, cost, run, tag, price = cost) => { if (cost > 0 && gain > 0) W.push({ gain, cost, run, tag, price }); };
    const small = this.count('motorboat') + this.count('fishing'), gain = (t, berth) => sim.estimate(t, berth).perDay, types = o.boats.filter(t => D.BOATS[t].tier <= s.tier && (!D.BOATS[t].needs || sim.level(D.BOATS[t].needs)));
    for (const t of types) {
      const T = D.BOATS[t]; if (T.size === 'S' && small >= o.small) continue; const berth = this.bestBerth(t);
      if (berth) add(gain(t, berth) - (s.tier === 1 && s.boats.length < D.TIERS[2].goals.boats ? Math.min(0, gain(t, berth)) - 0.03 * T.price : sim.freeBerths(T.size).length < 3 ? this.roomValue(T.size, sim.freeBerths(T.size).length < 2) : 0), sim.price('boat', t), () => !!sim.buyBoat(t, berth), t);
    }
    for (const id of Object.keys(D.DOCKS)) {
      if (s.docks.includes(id) || s.dockWork[id] || D.DOCKS[id].tier > s.tier || Object.keys(s.dockWork).some(d => d[0] === id[0])) continue; const L = BERTHS.filter(b => b.dock === id), size = L[0].size, fit = types.filter(t => D.BOATS[t].size === size);
      if (sim.freeBerths(size).length > 1 || !fit.length) continue; const t = fit.reduce((a, b) => gain(b, L[0].id) / D.BOATS[b].price > gain(a, L[0].id) / D.BOATS[a].price ? b : a);
      add(Math.max(gain(t, L[0].id) * (L.length - 1) * 0.8, 0) + this.roomValue(size) - D.DOCKS[id].upkeep, D.DOCKS[id].cost + (L.length - 1) * sim.price('boat', t), () => sim.buildDock(id), id, D.DOCKS[id].cost);
    }
    const last = s.ledger.days.slice(0, 3), avg = k => last.length ? sum(last, l => l.out[k]) / last.length : 100, eq = sum(s.visitors, v => D.GUESTS.eq[BERTH[v.berth].size]);
    for (const t of [...MAIN, o.special]) {
      if (!t || t === o.skip) continue; const B = D.BUILDINGS[t], b = sim.building(t), l = b ? b.level : 0; if (b && s.plots[b.plot].work) continue; if (!B.cost[l] || Math.max(B.tier, l ? D.LEVEL_TIER[l] : 1) > s.tier || (B.special && s.plots.some(p => p && D.BUILDINGS[p.type].special))) continue;
      const p = l ? 0 : this.plot(t), step = a => a[l] - (l ? a[l - 1] : 0); let g = -B.staff + (l && t !== 'workshop' && D.HELP[t] ? this.plotValue(t, b.plot, true) * step(D.HELP[t]) / (D.HELP[t][0] - 1) : 0);
      if (t === 'fuel') g += avg('fuel') * step(B.discount) + eq * step(B.sales) + (l ? 0 : this.plotValue(t, p, true)); if (t === 'workshop') g += avg('repair') * step(B.discount) + s.boats.length * 12 + (l ? 0 : this.plotValue(t, p, true)); if (t === 'office') g += [250, 700, 1500][l] * s.tier / 2 + (l ? 0 : this.plotValue(t, p, true));
      if (t === 'restaurant') g += eq * step(B.spend) + (this.count('yacht') ? this.worth('cove') * step(B.coveQ) * this.use('cove') : 0) + (l ? 0 : 150 * s.tier + this.plotValue(t, p, true));
      if (t === 'warehouse') g += (this.count('cargo') ? this.worth('coast') * step(B.coastQ) * this.use('coast') + this.worth('ocean') * step(B.oceanQ) * this.use('ocean') * 0.5 : 0) + (l ? 0 : this.plotValue(t, p, true));
      if (t === 'terminal') g += this.worth('gull') * step(B.gullQ) * this.use('gull'); if (t === 'beachclub') g += (last.length ? sum(last, l => l.in.visitors) / last.length : 0) * (B.guests - 1); if (t === 'lighttower') g += (last.length ? sum(last, l => l.in.trips) / last.length : 0) * 0.12 + 1000; if (t === 'boatyard') g += (1 - B.buy) * 25000;
      if (s.tier === 1 && t === 'fuel') g = Math.max(g, 0) + 250;
      if (t === 'terminal' && !l) { const quay = sim.freeBerths('L').length ? 0 : D.DOCKS.q1.cost, all = B.cost[0] + quay + D.BOATS.ferry.price; if (!o.boats.includes('ferry')) continue; add(gain('ferry', 'q1.0') + this.plotValue(t, p, true) - B.staff, all, () => sim.build(t, p), 'terminal1', B.cost[0]); continue; }
      add(g, B.cost[l], () => b ? sim.upgrade(b.plot) : sim.build(t, p), `${t}${l + 1}`);
    }
    if (o.plots === 'best') for (const t of MAIN) {                 // a building in a better place, for a tenth of its price
      const b = sim.building(t); if (!b || !b.level || s.plots[b.plot].work) continue; const p = s.plots.map((q, i) => q ? -1 : i).filter(i => i >= 0).reduce((a, i) => a < 0 || this.plotValue(t, i, true) > this.plotValue(t, a, true) ? i : a, -1);
      const g = p < 0 ? 0 : this.plotValue(t, p, true) - this.plotValue(t, b.plot, true); if (g > 500) add(g, s.plots[b.plot].spent * D.MOVE_COST, () => sim.moveBuilding(b.plot, p), 'move');
    }
    if (s.tier >= 3 && !s.invest.gull && (this.count('yacht') > 1 || this.count('fishing') > 3)) { const c = this.count('yacht') > 1 ? 'resort' : 'fishery'; add(c === 'resort' ? this.worth('cove') * this.use('cove') : 2 * this.worth('deep') * this.use('deep'), INVEST.gull.cost, () => sim.invest('gull', c), 'gull'); }
    if (s.tier >= 4 && !s.invest.verran && (this.count('cargo') || this.count('ferry'))) { const f = this.worth('coast') * this.use('coast'), c = this.count('cargo') ? this.worth('coast') * this.use('coast') : 0, g = this.count('ferry') ? this.worth('gull') * this.use('gull') : 0; add(Math.max(c, g, f) * 0.8, INVEST.verran.cost, () => sim.invest('verran', c >= g ? 'freight' : 'cruise'), 'verran'); }
    if (o.extras && s.tier >= 2) for (const b of s.boats) if (!b.refit && !sim.whyNotRefit(b.id, 'comfort')) { const d = (s.now - b.boughtAt) / DAY; if (d > 3 && b.trips > 4) add(b.earned / d * 0.16, sim._refitCost(b), () => sim.refit(b.id, 'comfort'), 'refit'); }
    if (s.tier === 5) { if (!sim.whyNotBuildFinale()) add(1e9, D.FINALE.stage, () => sim.buildFinale(), 'finale'); else if (s.finale.stage < 4 && !s.finale.left && (s.finale.stage < 3 || s.finale.contracts >= D.FINALE.contracts)) add(0.03 * D.FINALE.stage, D.FINALE.stage, () => sim.buildFinale(), 'finale'); }
    return W.sort((a, b) => b.gain / b.cost - a.gain / a.cost);
  }
  grow() {
    const { sim, o } = this, s = sim.s, keep = sim.dailyCost() * 0.2; if (s.money === this.seen && s.now % DAY !== 6 * HOUR) return;        // nothing new in the till
    for (let i = 0; i < 12; i++) {
      let did = false;
      for (const w of this.wishes()) {
        if (w.gain / w.cost < 0.012) break;
        if (s.money - w.price < keep && o.loan && !sim.whyNotLoan() && w.gain / w.cost > 0.06 && s.stats.trips > 2) sim.takeLoan();
        if (s.money - w.price >= keep) { did = w.run(); if (did) break; } else if (w.price < s.money + Math.max(500, sim.netPerDay()) * 4 && !o.chaos) break;        // worth waiting for
      }
      if (!did) break;
    }
    this.seen = s.money;
    if (s.guide.step === 5 && s.boats.length < 2) for (const t of o.boats) if (!sim.whyNotBuyBoat(t)) { sim.buyBoat(t); break; }
    if (o.extras && s.tier >= 2) for (const k of [...s.crew]) if (k.level >= 2 && (k.trait || k.level >= 3)) { const b = s.boats.find(x => x.nav.st === 'berth' && x.skipper.level + (x.skipper.trait ? 1 : 0) < k.level && D.BOATS[x.type].price >= 8000); if (b && sim.hireCost(b.id, k.id) < s.money * 0.04) sim.hire(b.id, k.id); }
    if (s.rival && !sim.whyNotBuyRival() && s.money > 900000) sim.buyRival();
  }
  // Foolish things a player might do.
  chaos() {
    const { sim } = this, s = sim.s, r = () => this.rnd();
    if (r() < 0.05 && s.boats.length) sim.sellBoat(s.boats[Math.floor(r() * s.boats.length)].id); if (r() < 0.04) sim.demolish(Math.floor(r() * 8)); if (r() < 0.05) sim.recallAll(); if (r() < 0.02) sim.takeLoan();
    if (r() < 0.04 && s.contracts.active[0]) sim.dropContract(s.contracts.active[0].id); if (r() < 0.1) for (const t of ['cargo', 'ferry', 'yacht', 'tug']) if (!sim.whyNotBuyBoat(t)) { sim.buyBoat(t); break; }
  }
}
function nanPath(o, p = '') {
  if (typeof o === 'number') return Number.isFinite(o) ? '' : p; if (o === undefined) return p + ' undefined'; if (!o || typeof o !== 'object') return '';
  for (const k in o) { const r = nanPath(o[k], p + '.' + k); if (r) return r; } return '';
}

/* ================= output ================= */
if (!isMainThread) {
  if (workerData?.job) { const j = workerData.job; parentPort.postMessage(new Bot(j.name, j.seed, j.difficulty).play(j.days, j.stop)); }
} else if (process.argv[1] !== fileURLToPath(import.meta.url)) { /* imported */ }
else if (process.argv[2] === 'check') await check(+process.argv[3] || 1, +process.argv[4] || 120, process.argv[5]);
else {
  const days = +process.argv[2] || 60, seeds = (process.argv[3] || '1,2,3').split(',').map(Number), names = !process.argv[4] ? ['day', 'plan', 'lazy'] : process.argv[4] === 'all' ? Object.keys(STYLES) : process.argv[4].split(','), difficulty = process.argv[5] || 'standard', stop = +process.argv[6] || 6;
  const jobs = names.flatMap(name => seeds.map(seed => ({ name, seed, days, difficulty, stop }))), out = [];
  const next = async () => { let job; while ((job = jobs.shift())) out.push(await new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { job } }); w.once('message', ok); w.once('error', no); })); };
  await Promise.all(Array.from({ length: 3 }, next));
  const f = (v, w = 6) => (v == null ? '-' : v.toFixed(1)).padStart(w), mean = (L, k) => { const v = L.map(k); return v.some(x => x == null) ? null : sum(v, x => x) / v.length; };
  console.log('style            day of tier 2   3     4     5   finale | against day | tier 5 by seed | earned by day 7, 14, 21, 28 ($1,000) | trips thin caught guests happy flags turned jobs failed bold rep stuck | fleet of the first seed'); let bad = 0;
  // Later or earlier than the style 'day' on the same seeds, with the standard error.
  const base = new Map(out.filter(r => r.name === 'day').map(r => [r.seed, r.tiers[5]])), against = L => { const v = L.map(r => r.tiers[5] / base.get(r.seed) * 100 - 100); if (v.some(x => !Number.isFinite(x)) || v.length < 2) return '-'; const a = sum(v, x => x) / v.length; return `${a >= 0 ? '+' : ''}${a.toFixed(1)}% \u00b1${Math.sqrt(sum(v, x => (x - a) ** 2) / (v.length - 1) / v.length).toFixed(1)}`; };
  for (const name of names) {
    const L = out.filter(r => r.name === name).sort((a, b) => a.seed - b.seed), m = k => mean(L, k);
    console.log(`${name.padEnd(17)} ${[2, 3, 4, 5].map(t => f(m(r => r.tiers[t]))).join('')}${f(m(r => r.finale))} | ${against(L).padEnd(11)} | ${L.map(r => f(r.tiers[5], 4)).join(' ')} | ${[7, 14, 21, 28].map(d => f(m(r => (r.earned[d - 1] ?? r.earned.at(-1)) / 1000), 5)).join(' ')} | ${[r => r.stats.trips, r => r.n.thin, r => r.n.caught, r => r.stats.visitors, r => r.stats.happy, r => r.n.flags, r => r.stats.turned, r => r.stats.contracts, r => r.failed, r => r.n.bold, r => r.rep, r => r.stuck].map(k => m(k).toFixed(0).padStart(4)).join(' ')} | ${L[0].fleet} ${L[0].level}${L.some(r => r.bad) ? '  BAD ' + L.find(r => r.bad).bad : ''}`);
    if (process.env.HOW) for (const r of L) console.log(`    seed ${r.seed}: ${r.how.join(' | ')}`); bad += L.filter(r => r.bad || r.stuck >= 72).length;
  }
  if (bad) { console.log(`${bad} harbors broke a rule`); process.exitCode = 1; }
}

/* ================= check ================= */
async function check(seed, damaged = 120, part = 'all') {
  let fails = 0; const test = (name, ok, more = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
  const text = s => s.exportText();

  let r = seed; const R = n => { r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff; return (r >>> 8) % n; };
  if (part !== 'traffic') {
  // 1. Same seed, same calls, same state.
  const a = new Bot('plan', seed), b = new Bot('plan', seed); a.play(18); b.play(18); test('same seed gives the same harbor after 18 days', text(a.sim) === text(b.sim));
  const c = new Bot('plan', seed + 1); c.play(10); const d = new Bot('plan', seed); d.play(10); test('another seed gives another harbor', text(c.sim) !== text(d.sim));

  // 2. Single rules. A calm harbor at 06:00, one minute before the page of the morning, with two boats of each small type.
  {
    const n25 = S => { const r = S.s.rep, a = S.askers(); S.s.rep = r + D.GUESTS.fame; const b = S.askers(); S.s.rep = r; return b === a + 1; };
    const calm = (tier = 3, fill = true) => {
      const S = new Sim({ seed }); S.newGame('standard', seed); S.skipGuide(); const s = S.s; Object.assign(s, { tier, money: 1e6, earned: 3e5, rep: 50, lastEvent: 1e8, lastTale: 1e8, lastSight: 1e8, lastRare: 1e8, now: 5 * DAY + 6 * HOUR - 1 }); s.cards.length = 0; s.rival = { strength: 50, next: 1e8, gone: false, deals: 0, glut: 0 };
      s.weather = [{ from: 0, to: 60 * DAY, state: 'calm', guess: 'calm', look: 'clear' }]; s.ledger.today.day = 6; s.docks = ['s1', 's2', 'm1', 'q1']; s.contracts.offers.length = 0; s.plots[7] = { type: 'office', level: 1, spent: 14000, work: null }; s.service = { fuel: 1e8, repair: 1e8, sea: null };
      if (fill) for (const [t, at] of [['motorboat', 's1.1'], ['fishing', 's1.2'], ['fishing', 's2.0'], ['yacht', 'm1.0'], ['yacht', 'm1.1']]) S.buyBoat(t, at); for (const x of s.boats) { x.mine = false; x.skipper.name = 'Ada Finch'; x.skipper.trait = x.skipper.flaw = null; x.skipper.level = 1; x.fuel = D.BOATS[x.type].tank; x.condition = 100; x.busy = null; x.nav = { st: 'berth' }; } return S;
    }, storm = (S, from, to, sure = 'storm') => { const W = S.s.weather[0]; S.s.weather = [{ ...W, to: from }, { ...W, from, to, state: 'storm', guess: sure, look: 'storm' }, { ...W, from: to }]; }, home = (S, id) => { for (let i = 0; i < 3000 && (S.boat(id).trip || S.boat(id).nav.st !== 'berth'); i++) S.advance(1); };
    let S = calm(), s = S.s; const [M1, M2, F1, F2, Y1] = s.boats;
    s.sea.bay = 3; s.sea.isle = 0; s.sea.shoal = 5; S.advance(1); test('every place grows in the morning, never above twice its number, and an empty one a little less', s.sea.bay === 3 + S.grows('bay') && s.sea.isle === 2 && S._regrow('bay', 0) < S._regrow('bay', 1) && s.sea.shoal === S.seaMax('shoal'), JSON.stringify(s.sea));
    s.sea.bay = 1; const full = S.quote(M1.id, 'bay'); S.send(M1.id, 'bay'); const half = S.quote(M2.id, 'bay'); test('a trip pays half when no good one is left', full.demand === 1 && half.demand === 0.5 && Math.abs(half.pay[1] / full.pay[1] - 0.5) < 0.02 && half.notes.some(n => n.includes('half pay')), `${full.pay[1]} and ${half.pay[1]}`); S.recall(M1.id);
    s.contracts.active.push({ id: 'c900000', kind: 'trips', client: 'x', title: 'x', route: 'bay', need: 1, have: 0, reward: 100, rep: 1, days: 3, expires: 0, due: s.now + 4000 }); s.sea.bay = 0; const job = S.demand('bay'); S.startTrip(M1, 'bay'); test('a contract pays in full only for the trips it still needs', job === 1 && S.demand('bay', M2) === 0.5); S.recall(M1.id); s.contracts.active.length = 0;
s.sea.bay = 1; S.setOrder(M1.id, { route: 'bay', repeat: true }); S.advance(10); test('Repeat takes every good trip and then waits', M1.trip?.route === 'bay' && !!S.setOrder(M2.id, { route: 'bay', repeat: true }) && S.held(M2) === 'empty'); S.advance(DAY); for (const x of [M1, M2]) S.setOrder(x.id, { repeat: false });
    S.setOrder(F1.id, { route: 'either', repeat: true }); home(S, F1.id); s.sea.shoal = 0; s.sea.deep = 3; for (let i = 0; i < 200 && !F1.trip; i++) S.advance(1); test('either trip: the other one when the first has no good trip to take', F1.trip?.route === 'deep', F1.trip?.route); S.setOrder(F1.id, { repeat: false });

    S = calm(4); s = S.s; { const [m, , f, , y] = s.boats; storm(S, s.now + 4 * HOUR, s.now + 10 * HOUR); y.refit = 'hull'; const q = S.quote(f.id, 'deep'), short = S.quote(m.id, 'bay'); S.send(f.id, 'deep'); S.send(y.id, 'cove');  S.advance(4 * HOUR + 5);
      test('a storm finds a fishing boat at work, not one with a strong hull', q.storm?.sure && q.notes[0].includes('one boat in three') && !!short.storm === short.home > s.weather[0].from && f.trip?.caught && f.condition > 60 && y.trip && !y.trip.caught, `${S.whyNotSend(f.id, 'deep')} ${q.notes.join(' / ')}, condition ${Math.round(f.condition)}`); }
    S = calm(4); s = S.s; { const y = s.boats[4]; storm(S, s.now + 2 * HOUR, s.now + 10 * HOUR); S.send(y.id, 'cove'); S.advance(2 * HOUR + 5); test('a passenger boat at sea pays for it', y.trip?.caught && y.condition < 65, `condition ${Math.round(y.condition)}`); }
    S = calm(4); s = S.s; { const f = s.boats[2], fair = S.quote(f.id, 'deep'), near = S.quote(f.id, 'shoal'); storm(S, s.now, s.now + 20 * HOUR); S._fc = null; const q = S.quote(f.id, 'deep'), n = S.quote(f.id, 'shoal'); let hurt = 0; for (let i = 0; i < 600; i++) { f.condition = 100; f.trip = { route: 'deep', lots: null, caught: false }; S._caught(f); if (f.condition < 100) hurt++; } f.trip = null;
      test('fishing in a storm pays in full and more, and one boat in three is damaged', q.storm?.sure && q.net[0] > 0 && n.net[0] > 0 && Math.abs(q.pay[1] / fair.pay[1] - D.STORM.fish) < 0.02 && Math.abs(n.pay[1] / near.pay[1] - D.STORM.fish) < 0.02 && q.risk > fair.risk && Math.abs(hurt / 600 - D.STORM.hurt) < 0.07, `${q.net} ${n.net}, ${hurt} of 600`); }
    S = calm(4); s = S.s; { s.money = 1e6; s.guide.off = true; const free = s.plots.findIndex(p => !p), t = Object.keys(D.BUILDINGS).find(k => !S.building(k) && !S.whyNotBuild(k, free)), ok = S.build(t, free), w = s.plots[free].work, full = w.left; S._material(); const less = full - w.left; S.advance(w.left + 1); const open = s.plots[free].level === 1, up = !S.whyNotUpgrade(free) && S.upgrade(free);
      test('building takes its hours, a trip brings material, and an old level goes on working', ok && full === D.BUILDINGS[t].hours[0] * HOUR && less === D.BUILDING.trip && open && (!up || s.plots[free].level === 1 && s.plots[free].work.left === D.BUILDINGS[t].hours[1] * HOUR), `${t} ${full} ${less} ${open} ${up}`); }
    { const old = (step, off) => { const S = new Sim({}); S.newGame ? S.newGame('standard') : 0; if (S.s.hands) S.skipHands(); S.s.guide.step = step; S.s.guide.off = off; const o = JSON.parse(S.exportText()), g = (o.s || o.state || o).guide; delete g.again; const T = new Sim({}), why = T.importText(JSON.stringify(o)); return why || T.s.guide.step; };
      test('a save from before the step "again" goes on at its own step', old(3, false) === 3 && old(5, false) === 5 && old(6, false) === 7 && old(7, false) === 8 && old(8, false) === 9, `${[3, 5, 6, 7, 8].map(n => old(n, false))}`); }
    { let bad = 0; const seen = {}; for (let tier = 1; tier <= 5; tier++) { const S = calm(tier); S.s.weather = [{ from: 0, to: S.s.now + HOUR, state: 'calm', guess: 'calm', look: 'clear' }]; for (let i = 0; i < 40; i++) { S.advance(12 * HOUR); for (const w of S.s.weather) for (const x of [w.state, w.guess]) { (seen[tier] ||= {})[x] = 1; if (tier < (D.SKY[x] || 0)) bad++; } } } test('rough sea and storms wait for their stage', !bad && seen[3].rough && seen[4].storm, JSON.stringify(seen)); }
    S = calm(4); s = S.s; { const f = s.boats[2]; storm(S, s.now + 5 * HOUR, s.now + 11 * HOUR); S.setOrder(f.id, { route: 'deep', repeat: true }); S.advance(30); test('Repeat waits in port for a storm that would catch her', !f.trip && S.held(f) === 'storm'); S.advance(11 * HOUR); test('and leaves when it is over', f.trip?.route === 'deep'); }
    S = calm(); s = S.s; { s.weather[0].state = 'rough'; const y = s.boats[4], f = s.boats[2], q = x => S.quote(x[0].id, x[1]).pay[1], rough = [[y, 'cove'], [f, 'deep'], [f, 'shoal']].map(q); s.weather[0].state = 'calm'; S._fc = null; const fair = [[y, 'cove'], [f, 'deep'], [f, 'shoal']].map(q); test('rough sea: passengers pay less far out, fish pays more, near places stay the same', Math.abs(rough[0] / fair[0] - D.ROUGH.pax) < 0.02 && Math.abs(rough[1] / fair[1] - D.ROUGH.fish) < 0.02 && rough[2] === fair[2], rough.map((v, i) => (v / fair[i]).toFixed(2)).join(' ')); }

    S = calm(); s = S.s; { s.plots[5] = { type: 'restaurant', level: 1, spent: 1, work: null }; s.plots[4] = { type: 'workshop', level: 1, spent: 1, work: null }; S.advance(1); const n = s.asks.length === S.askers() && n25(S), ask = (id, over) => ({ id, type: 'sailboat', name: 'x', livery: 0, size: 'S', nights: 2, fee: 1000, wish: 'restaurant', gift: 'price', door: false, ...over }); s.asks = [ask('a900001'), ask('a900002'), ask('a900003', { door: true, wish: null, fee: 2000 })]; s.nextId = 1e6;
      const money = s.money, price = S.fishPrice(), cannot = S.whyNotWelcome('a900001', 's2.0'); S.welcome('a900001', 's2.1'); const second = S.whyNotWelcome('a900002', 's2.2'), door = S.whyNotWelcome('a900003', 's1.3'); S.welcome('a900003', 's1.3');
      test('guests: one a day, Vivian\u2019s guest on top, a wish that is met pays half as much again', n && cannot && second && !door && s.money - money === 1500 + 2000 && !S.fishPrice(0) === !price, `${s.money - money}`); S.advance(9 * HOUR); test('her present works while she lies here', S.gifts('price') === 2 && s.stats.happy === 2 && S.fishPrice() > price, `${S.gifts('price')}`);
      const m = s.boats[1], base = S.quote(s.boats[0].id, 'bay').pay[1]; S.moveBoat(m.id, 's2.3'); test('in front of the restaurant passengers pay more', Math.abs(S.quote(m.id, 'bay').pay[1] / base - D.HELP.restaurant[0]) < 0.02 && S.front('restaurant', 's2') && !S.front('restaurant', 's1') && S.frontOf('s1').join() === 'workshop', `${S.whyNotMoveBoat(m.id, 's2.3')} ${S.quote(m.id, 'bay').pay[1]} instead of ${base}`); s.service.repair = null; s.boats[0].condition = 40; S.advance(DAY - 9 * HOUR); test('in front of the workshop they are mended overnight', s.boats[0].condition === 40 + D.HELP.workshop[0], `${s.boats[0].condition}`); }
    S = calm(); s = S.s; { S.setTomas(true); S.advance(1); test('Tomas chooses when you ask him to', s.picks === 0 && s.visitors.length === 1); }

    S = calm(4); s = S.s; { const m = s.boats[0], y = s.boats[4], sea = s.sea.isle, fair = S.quote(y.id, 'cove').pay[1], pick = k => { s.people[k] = { picks: [0, 0, 0, 0], next: 0 }; }, g = S.grows('shoal'), a = S.askers(); pick('tomas'); pick('vales'); pick('mia'); m.condition = 50; S.show('whale'); const rep = s.rep; S.look(); const trip = s.sea.isle - sea, more = s.rep - rep; S.advance(1);
      test('friends, finds and sights help the harbor', S.grows('shoal') === g + 1 && S.askers() === a + 1 && m.condition === 50 + D.FRIENDS.mia && trip === 1 && more > 1, `${trip} trip, reputation +${more.toFixed(1)}`);
      s.plots[2] = { type: 'lighttower', level: 1, spent: 1, work: null }; s.weather[0].state = 'rough'; S._fc = null; const light = S.quote(y.id, 'cove').pay[1]; s.weather[0].state = 'calm'; storm(S, s.now + HOUR, s.now + 9 * HOUR); S._fc = null; S.send(y.id, 'cove'); S.advance(2 * HOUR); test('with a harbor light rough sea costs half as much and no storm catches her', light < fair && light > fair * D.ROUGH.pax * 1.3 && y.trip && !y.trip.caught);
      const full = S.price('boat', 'yacht'), refit = S._refitCost(y); s.plots[2] = { type: 'boatyard', level: 1, spent: 1, work: null }; test('a boatyard makes boats and refits cheaper', S.price('boat', 'yacht') < full && S._refitCost(y) < refit); }

    const flag = tier => { const S = calm(tier); S.s.rival.next = 0; S.s.sea.cove = S.seaMax('cove'); S.advance(1); return S; };
    S = flag(3); s = S.s; { const f = S.flag(), sea = s.sea[f.route]; for (const x of [...s.boats].filter(x => !S.whyNotGuard(x.id)).slice(0, f.n)) S.guard(x.id); const have = S.flag().have; S.advance(30 * HOUR + 1); test('enough guards turn Vivian back', f.at - s.now === -1 && have === f.n && s.stats.turned === 1 && !s.black[f.route] && s.rival.strength < 50, `${f.place}, ${f.n} boats, ${sea} good trips there`); S.advance(DAY); test('the guards come home', !s.boats.some(x => x.trip)); }
    S = flag(3); s = S.s; { const f = S.flag(), tug = S.buyBoat('tug', 'm1.2'); tug.mine = false; tug.nav = { st: 'berth' }; S.guard(tug.id); const have = S.flag().have; S.guard(tug.id, false); test('a tug counts for two on guard', have === Math.min(f.n, D.RIVAL.tug) && S.flag().have === 0); }
    S = flag(3); s = S.s; { const f = S.flag(), one = s.boats.find(x => !S.whyNotGuard(x.id)); S.guard(one.id); S.letGo(); const none = S.flag().have === 0 && S.flag().let; S.advance(30 * HOUR + 1); const dark = s.sea[f.route] === 0 && !!s.black[f.route], q = S.quote(s.boats.find(x => D.BOATS[x.type].routes.includes(f.route)).id, f.route); S.advance(18 * HOUR); const guest = s.asks.find(x => x.door); S.advance(2 * DAY); test('letting her have it: three dark days, and one of her guests in the morning', none && dark && q.demand < 1 && !!guest && !s.black[f.route] && s.sea[f.route] >= S.grows(f.route), `${f.place}, guest pays ${guest?.fee}`); }

    S = flag(3); s = S.s; { const f = S.flag(), one = s.boats.find(x => !S.whyNotGuard(x.id)), was = s.rival.strength; S.guard(one.id); S.deal(); const free = S.flag().have === 0 && S.whyNotLetGo() === ''; S.advance(30 * HOUR + 1); const goal = S.goal().items.find(i => i.key === 'turned')?.have, away = s.rival.next - s.now; test('a deal keeps the place, counts half, and makes Vivian stronger', free && !s.black[f.route] && s.stats.deals === 1 && goal === 0 && s.rival.deals === 1 && s.rival.strength > was + 10 && away > 7 * DAY, `strength ${was} to ${s.rival.strength}`); }
    // What else she may want: fish, a guest or a job. Each answer is played, and the harbor can be saved in between.
    for (const kind of ['fish', 'guest', 'job']) for (const how of ['stay', 'guard', 'deal']) {
      const S = flag(3), s = S.s; if (!s.visitors.length) { s.asks.push(S._ask('S')); const at = S.freeBerth('S'); S._welcome(s.asks.at(-1), at); } S.advance(1); const v = s.visitors.at(-1); v.nav = { st: 'berth' }; v.fee = 6000; v.stay = 5 * DAY; v.leaveAt = s.now + 5 * DAY;
      s.contracts.active = []; S._offer('trips', 'bay', 90, 5, 8000, 3, 2, 'steady'); const c = s.contracts.offers.pop(); c.due = s.now + 5 * DAY; s.contracts.active.push(c); for (const d of s.week) d.fish = 40;
      Object.assign(s.flag, { kind, ref: { fish: null, guest: v.id, job: c.id }[kind], n: 1, let: false, deal: false }); const F = S.flag(), price = S.fishPrice() / s.fish.price, rep = s.rep, turned = s.stats.turned, ok = new Sim({ seed: 1 }).importText(S.exportText()) === '';
      if (how === 'guard') S.guard(s.boats.find(b => !S.whyNotGuard(b.id)).id); if (how === 'deal') S.deal(); let bill = 0; S.on('money', e => { if (/Deal with Vivian|Paid back/.test(e.reason)) bill -= e.amount; }); while (s.flag) S.advance(1);
      const after = { fish: S.fishPrice() / s.fish.price < price, guest: !s.visitors.includes(v) || v.leaveAt <= s.now, job: c.reward < 8000 }[kind], good = how === 'stay' ? after && !Object.keys(s.black).length && !!s.door && (kind !== 'guest' || bill === F.worth) : how === 'guard' ? !after && s.stats.turned === turned + 1 && (kind !== 'job' || c.reward === 10000) : !after && bill === F.price && F.price > 0 && s.stats.deals === 1 && S._dealPrice(1000) > 150;
      test(`Vivian wants ${kind}: ${how}`, ok && F.worth > 0 && F.price > 0 && good && new Sim({ seed: 1 }).importText(S.exportText()) === '', `worth ${F.worth}, deal ${F.price}, bill ${bill}`);
    }
    { const S = flag(3), s = S.s; s.contracts.active = []; S._offer('trips', 'bay', 2, 3, 1000, 1, 2, 'steady'); const c = s.contracts.offers.pop(); c.due = s.now + 4 * DAY; s.contracts.active.push(c); Object.assign(s.flag, { kind: 'job', ref: c.id }); const done = s.contracts.done, turned = s.stats.turned, got = [];
      S.on('contract', e => { if (e.state === 'done') got.push(e.reward); }); S._progress('trips', 'bay', 2); const gone = !s.flag && s.stats.turned === turned + 1; S._progress('trips', 'bay', 2); const mid = s.contracts.done === done && c.round === 2; S._progress('trips', 'bay', 2);
      test('a regular comes three times and counts once; a job done early sends Vivian home', gone && mid && got.join() === '1000,1500,2000' && s.contracts.done === done + 1 && !s.contracts.active.length, got.join()); }
    S = calm(3); s = S.s; { const n = S.askers(); s.rival.strength = 80; const m = S.askers(); s.rival.next = 0; S.s.sea.cove = S.seaMax('cove'); S.advance(1); test('a strong Vivian takes a guest and no deal', m === n - D.RIVAL.draws && !!S.flag() && !!S.whyNotDeal() && !S.deal()); }
    S = calm(); s = S.s; { const o = S.loanOffer(), money = s.money; S.takeLoan(); const got = s.money - money, again = S.whyNotLoan(); let paid = 0; S.on('money', e => { if (e.reason === 'Loan') paid -= e.amount; }); S.advance(10 * DAY); test('a loan is paid back in ten equal parts', got === o.get && !!again && s.loan === 0 && s.due === 0 && Math.abs(paid - o.back) <= 10, `${o.get} now, ${paid} back`); }
    S = calm(1, false); s = S.s; { const g = S.goal(), keys = Object.keys(D.TIERS[2].goals); s.contracts.done = 3; s.stats.lots = 1e4; s.earned = 0; s.boats.length = 1; S.advance(61); const two = s.tier; s.earned = 1e6; S.advance(61); test('three goals are enough, whichever they are', g.need === 3 && keys.length > 3 && two === 1 && s.tier === 2); }
    S = calm(3); s = S.s; { const m = s.boats[0], was = S.whyNotSteer(m.id, 'bay'); s.lastCall = -9 * DAY; s.call = null; for (let i = 0; i < 2 * DAY && !s.call; i++) S.advance(1); const r = s.call?.route; test('somebody asks for you at the wheel', !!r && !!was, r); s.call = { route: 'bay', until: s.now + DAY }; s.now = Math.floor(s.now / DAY) * DAY + 9 * HOUR; home(S, m.id); m.busy = null; m.fuel = 100; m.condition = 90;
      const no = S.whyNotSteer(m.id, 'isle'), go = S.steer(m.id, 'bay'), stay = S.whyNotSend(m.id, 'bay'); const cash = s.money; S.land({ hearts: 3, reached: true, used: 10 }); test('then her skipper hands you the wheel for that one trip', !!no && go && !!stay && s.money > cash + 1000 && !s.call && !!S.whyNotSteer(m.id, 'bay'), `${no} | ${stay}`); s.call = { route: 'bay', until: s.now + 5 }; S.advance(10); test('nobody waits for ever', !s.call); }
    { // a contract serves every boat with a skipper, with and without the office and Repeat; and one press gets a boat ready and sends her
      const S = calm(), s = S.s, m = s.boats[0], off = () => { for (const p of s.plots) if (p?.type === 'office') s.plots[s.plots.indexOf(p)] = null; s.service = { fuel: null, repair: null, sea: s.now + 9 * DAY }; for (const b of s.boats) { b.order.repeat = false; b.trip = b.busy = b.then = null; } }; off(); s.money = 1e5;
      m.fuel = 40; m.condition = 50; S.advance(30); test('without a contract nobody looks after her', m.fuel === 40 && !m.busy && !S.mayRepeat()); s.service.fuel = s.service.repair = s.now + 5 * DAY; S.advance(6); test('a repair contract works without the office', m.busy?.kind === 'repair', m.busy?.kind);
      S.advance(240); test('and the fuel contract too', m.condition === 100 && m.fuel === D.BOATS.motorboat.tank && !m.trip, `${m.condition} ${m.fuel}`);
      off(); m.fuel = 5; m.condition = 40; const c = S.careFor(m, 'bay'), money = s.money, out = () => s.ledger.today.out.fuel + s.ledger.today.out.repair, o0 = out(); test('one press starts the round', c.repair && c.fuel && S.prepare(m.id, 'bay') && m.busy?.kind === 'repair' && !!S.whyNotPrepare(m.id, 'bay'));
      const copy = new Sim({ storage: null }); test('and it is saved', !copy.importText(S.exportText()) && copy.s.boats[0].then === 'bay'); let k = 0; while (!m.trip && k++ < 900) S.advance(1); test('then she leaves, repaired and with fuel, at the price of doing it by hand', m.trip?.route === 'bay' && !m.then && m.condition > 90 && m.fuel > 100 && Math.abs(out() - o0 - c.cost) <= 1, `${k} ${out() - o0} ${c.cost}`);
      off(); m.nav = { ...m.nav, st: 'berth' }; m.condition = 40; S.prepare(m.id, 'bay'); S.unprepare(m.id); S.advance(400); test('it can be cancelled', !m.trip && m.condition === 100); s.money = -1e6; m.condition = 40; s.loan = 0; test('without money it says why', !!S.whyNotPrepare(m.id, 'bay') || s.boats.length < 2, S.whyNotPrepare(m.id, 'bay')); }
    S = calm(); s = S.s; { const m = s.boats[0], f = s.boats[2]; s.service = { fuel: null, repair: null, sea: null }; S.setOrder(m.id, { route: 'bay', repeat: true }); m.fuel = 5; S.advance(60); test('without a contract an empty boat waits for you', !m.trip && !m.busy && m.fuel === 5 && S.needs(m) === 'fuel'); S.refuel(m.id); S.advance(40); test('and leaves by herself once she is refuelled', m.trip?.route === 'bay' || S.held(m) !== '', S.status(m.id).text);
      S.setOrder(f.id, { route: 'shoal', repeat: true }); f.trip = null; f.condition = 50; f.nav = { st: 'berth' }; S.advance(60); test('a worn boat waits for you', !f.trip && !f.busy && S.needs(f) === 'repair'); test('a contract needs its building', !S.buyService('fuel') && !S.buyService('repair'));
      s.plots[0] = { type: 'fuel', level: 1, spent: 0, work: null }; s.plots[1] = { type: 'workshop', level: 1, spent: 0, work: null }; const before = s.money; test('contracts can be bought', S.buyService('fuel') && S.buyService('repair') && s.money < before && !S.buyService('fuel')); S.advance(5); test('then she goes to repair by herself', f.busy?.kind === 'repair');
      S.advance((D.SERVICE.days + 0.1) * DAY); test('contracts run out', !S.serviceOn('fuel') && !S.serviceOn('repair') && s.service.fuel === null); test('and can be bought again', S.whyNotBuyService('fuel') === '', S.whyNotBuyService('fuel')); s.plots[7] = null; test('no Repeat without an office', !S.setOrder(m.id, { repeat: true }) && !S.mayRepeat()); }
    S = calm(); s = S.s; { const m = S.buyBoat('motorboat', 's2.1'), y = S.buyBoat('yacht', 'm1.2'); m.nav = { st: 'berth' }; y.nav = { st: 'berth' }; S.advance(120); const big = S.whyNotSteer(y.id, 'cove');
      test('a new boat has no skipper, costs no wage and cannot be sent', m.mine && y.mine && S.wage(y.id) === 0 && !S.send(m.id, 'bay') && !S.send(y.id, 'cove') && !S.setOrder(m.id, { route: 'bay', repeat: true }) && /skipper/.test(big), big); test('and is loaded that way', new Sim({ seed: 1 }).importText(S.exportText()) === '');
      const was = s.money, left = s.sea.bay; test('you can steer a small one', S.whyNotSteer(m.id, 'bay') === '' && S.steer(m.id, 'bay') && s.sea.bay === left - 1 && !S.refuel(m.id) && S.status(m.id).text === 'You are at the wheel', S.whyNotSteer(m.id, 'bay')); S.land({ hearts: 3, reached: true, used: 40 }); const full = s.money - was; test('and are paid for it', full > 500 && m.fuel === D.BOATS.motorboat.tank - 40 && m.trips === 1 && !S.helm, `$${Math.round(full)}`);
      m.busy = null; m.condition = 100; const w2 = s.money; S.steer(m.id, 'bay'); S.land({ hearts: 0, reached: true, used: 40 }); test('less after three hits', s.money - w2 < full * 0.75, `$${Math.round(s.money - w2)}`); m.busy = null; const w3 = s.money, l3 = s.sea.bay; S.steer(m.id, 'bay'); S.land({ hearts: 3, towed: true, reached: false, used: 5 }); test('nothing without reaching the place, and the tug costs', s.money < w3 && s.sea.bay === l3);
      const k = s.crew[0], n = s.crew.length; test('hiring gives her a skipper', S.hire(y.id, k.id) && !y.mine && y.skipper === k && s.crew.length === n && S.send(y.id, 'cove')); }
    S = calm(); s = S.s; { S.advance(1); const f = s.boats[2]; f.fuel = 30; const q = S.quote(f.id, 'shoal'); test('a low tank is marked, not a ban', q.why === '' && q.short && S.fuelLow(f) && S.send(f.id, 'shoal')); s.money = 100; let n = 0; while (!f.trip?.trouble && n++ < 600) S.advance(1); const c = s.cards.find(c => c.ctx.dry); test('then she lies there and only a tug helps', !!c && c.options.length === 2 && f.fuel === 0 && f.nav.st === 'work' && S.status(f.id).text === 'Out of fuel', S.status(f.id).text); test('a save in that state loads', new Sim({ seed: 1 }).importText(S.exportText()) === '');
      S.advance(120); const stay = f.nav.st === 'work' && !!f.trip.trouble; const loan = s.loan + 0; test('a tug can be hired without money', stay && S.whyNotAnswer(c.id, 1) === '' && S.answer(c.id, 1), S.whyNotAnswer(c.id, 1)); S.advance(600); test('and brings her home', f.nav.st === 'berth' && !f.trip && f.trips === 1); void loan;
      const g = s.boats[3]; g.fuel = 30; s.money = 1e5; S.setRescue('limp'); S.send(g.id, 'shoal'); n = 0; while (!g.trip?.trouble && n++ < 600) S.advance(1); test('she never limps home without fuel', g.trip.trouble.state === 'hired' && S.status(g.id).text === 'Out of fuel, tug on the way', g.trip?.trouble?.state); const h = s.boats[2]; h.busy = null; h.fuel = 20; s.service.fuel = null; S.setOrder(h.id, { route: 'shoal', repeat: true }); S.advance(120); test('and nobody leaves by herself with a low tank', !h.trip); }
    {
      const S = calm(4), s = S.s, b = s.boats[1]; s.service.sea = null; const many = S.hazards().length, m = s.money, price = S.servicePrice('sea'), other = s.ledger.today.out.other; test('there are hazards without the cleaning contract', many > 8 && S.hitChance(b, 'shoal') > 0);
      test('the cleaning contract can be bought and is paid', S.buyService('sea') && s.money === m - price && s.ledger.today.out.other === other + price && !S.buyService('sea')); test('then nothing is left to hit', S.hazards().length === 0 && S.hitChance(b, 'shoal', 'storm') === 0);
      const o = new Sim({ storage: null }); test('it is saved', !o.importText(S.exportText()) && o.clean()); const old = JSON.parse(JSON.stringify(s.service)); delete old.sea; s.service.sea = s.now + 30; S.advance(120); test('when it ends the hazards are back', s.service.sea === null && S.hazards().length > 8 && S.hitChance(b, 'shoal') > 0);
    }
    {
      const S = calm(4), b = S.s.boats[1], bad = []; for (const [type, T] of Object.entries(D.BOATS)) for (const r of T.routes) {
        const x = { ...b, type, trip: null, nav: { st: 'berth' }, order: { ...b.order, repeat: true, route: r }, skipper: { ...b.skipper, trait: null, flaw: 'thirsty' }, fuel: T.tank }; if (S._fuelUse(x, r) > T.tank * 0.8 || S.tight(x, r) || S.fuelLow(x)) bad.push(`${type} ${r}`);
      }
      test('a full tank is never low and lasts for every trip with every skipper', !bad.length, bad.join());
      const f = S.s.boats[2]; f.skipper.flaw = 'thirsty'; f.fuel = D.BOATS.fishing.tank; f.order.repeat = false; let low = false, dry = false; S.s.service.repair = null; S.send(f.id, 'deep'); for (let i = 0; i < 3000 && f.trip; i++) { S.advance(1); low ||= !!f.trip && S.fuelLow(f); dry ||= !!f.trip?.trouble?.dry; } test('a thirsty fishing boat comes home from the deep water', !f.trip && !dry && !low && f.fuel > 20, `${f.fuel.toFixed(0)} L left`);
    }
    {
      const S = calm(4), b = S.s.boats[2], T = D.BOATS.fishing.tank, m = S.s.money; b.refit = 'comfort'; const cost = S._refitCost(b, 'tank'); test('a bigger tank can be bought', S.refit(b.id, 'tank') && S.s.money === m - cost && cost < S._refitCost(b, 'engine')); S.s.service.fuel = null; S.advance(380);
      test('it comes on top of the other refit, once', b.big && b.refit === 'comfort' && D.tankOf(b) === T * 1.5 && !S.refit(b.id, 'tank')); if (b.busy) S.advance(120); b.fuel = 100; test('she can be filled up to it', S.refuel(b.id)); S.advance(30); test('and it is saved', b.fuel === T * 1.5 && !new Sim({ storage: null }).importText(S.exportText()), `${b.fuel}`);
    }
    {
      const S = calm(4), b = S.s.boats[2]; b.order.repeat = false; S.s.service.repair = S.s.service.fuel = null; S.rand = () => 0.999; S.send(b.id, 'deep'); let was = S.gauge(b), worst = 0, up = 0, changes = 0; const begin = was;
      for (let i = 0; i < 3000 && b.trip; i++) { S.advance(1); const g = S.gauge(b); worst = Math.max(worst, was.fuel - g.fuel); if (g.fuel > was.fuel + 0.01 || g.condition > was.condition + 0.01) up++; if (b.nav.st !== 'berth' && g.fuel !== was.fuel) changes++; was = g; }
      test('the gauges fall minute by minute and end at the true values', worst < 3 && !up && changes > 200 && Math.abs(was.fuel - b.fuel) < 0.01 && begin.fuel - b.fuel > 100, `at most ${worst.toFixed(2)} L a minute, ${changes} steps`);
      b.busy = null; S.refuel(b.id); const f0 = S.gauge(b).fuel; S.advance(10); const f1 = S.gauge(b).fuel; test('and rise while she refuels', f1 > f0 + 20 && f1 < D.tankOf(b));
    }
    {
      const S = calm(4), b = S.s.boats[2], kinds = {}, T = D.BOATS.fishing.tank, one = (route, fuel, type = b) => { S.hitChance = () => 1; type.trip = { ...S._trip(route), wx: 'calm', lots: D.ROUTES[route].lots ? 10 : null, pay: D.ROUTES[route].lots ? null : 1000 }; type.fuel = fuel; type.condition = 90; S._hit(type); const t = type.trip, k = t.leak ? 'leak' : t.net ? 'net' : t.slow ? 'slow' : type.condition < 80 ? 'hull' : 'load'; kinds[k] = (kinds[k] || 0) + 1; type.trip = null; return k; };
      for (let i = 0; i < 400; i++) { const k = one('deep', T * 0.7); if (k === 'leak' && (T * 0.7 - b.fuel < T * 0.1 - 0.01 || T * 0.7 - b.fuel > T * 0.2 + 0.01)) kinds.wrong = 1; } test('a hit hurts the tank, the hull, the propeller, the net or the load', ['leak', 'hull', 'slow', 'net', 'load'].every(k => kinds[k] > 20) && !kinds.wrong, JSON.stringify(kinds));
      const trip = (fuel, id) => { const Q = calm(4), x = Q.s.boats[id]; Q.setRescue('ask'); Q.s.service.fuel = Q.s.service.repair = null; x.order.repeat = false; x.skipper.flaw = 'thirsty'; x.fuel = fuel(D.tankOf(x), Q._fuelUse(x, id === 2 ? 'deep' : 'bay')); Q.hitChance = () => 1; Q.pickOne = l => l[0]; Q._risk = () => 0; const R = Q._hit.bind(Q); Q._hit = y => { Q.rand = () => 0.59; R(y); }; Q.send(x.id, id === 2 ? 'deep' : 'bay'); let dry = false; for (let i = 0; i < 3000 && x.trip && !dry; i++) { Q.advance(1); dry = !!x.trip?.trouble?.dry; } return { dry, Q, x }; };
      const tight = trip((t, u) => u + 2, 2), full = trip(t => t, 2); test('a leak strands a boat that left with just enough, never one with a full tank', tight.dry && !full.dry && full.x.fuel >= 0 && !tight.x.trip.slow); test('and that can be saved', !new Sim({ storage: null }).importText(tight.Q.exportText()) && tight.Q.s.cards.some(c => c.text.includes('rock')));
    }
    { const S = calm(4); let n = 0, hit = 0; const count = l => { hit = 0; for (let i = 0; i < 3000; i++) { const b = S.s.boats[1]; b.skipper.level = l; b.condition = 100; b.trip = { ...S._trip('shoal'), lots: 10, pay: null, wx: 'calm' }; S.s.ledger.today.day = 1; const was = S.s.stats.hits || 0; b.fuel = 200; S._hit(b); hit += (S.s.stats.hits || 0) - was; if (b.trip.lots < 10) { if (b.trip.lots < 6.4 || b.trip.lots > 8.6) n++; } b.trip = null; } return hit / 3000; }; const one = count(1), five = count(5); test('beginners hit things far more often', one > 0.09 && one < 0.15 && five < 0.02 && n === 0, `${one.toFixed(3)} and ${five.toFixed(3)}`); }
    test('every skipper has a strong and a weak side that do not contradict', Array.from({ length: 200 }, (_, i) => S.newSkipper(1, ALL[i % ALL.length])).every(k => C2.TRAITS[k.trait] && C2.FLAWS[k.flaw] && !C2.CLASH[k.trait]?.includes(k.flaw)));
    S = calm(3); s = S.s; { S.advance(1); const e = D.BOATS[ALL[0]] && ALL.map(t => S.estimate(t)); test('the estimate is a number for every boat', e.every(x => Number.isFinite(x.perDay) && (x.days === null || x.days > 0)), e.map(x => x.perDay).join(' ')); const T = S.today(); test('the page of the morning is complete', T.weather.at(-1).to === s.now + 2 * DAY && T.sea.length > 3 && T.asks.every(x => x.giftText) && !nanPath({ ...T, weather: [], yesterday: 0 })); }
    { const S = calm(), p = S.s.boats[0]; S.addMod('pay', 'bay', 0, 2 * DAY, 1); const free = S.quote(p.id, 'bay').pay; S.send(p.id, 'bay'); const next = S.quote(S.s.boats[1].id, 'bay').pay; S.advance(3 * DAY); S.addMod('pay', 'bay', 0, 2 * DAY, 1); S.advance(3 * DAY); test('a free school trip is one trip, and an unused one runs out', free[1] === 0 && next[0] > 0 && !S.s.mods.some(m => m.key === 'pay')); }
    { const S = calm(), s = S.s; s.rep = 90; S.addRep(5); const high = s.rep; s.rep = 30; S.addRep(5); test('good news counts less at a high reputation', high < 91.1 && s.rep === 35); const z = s.boats[0]; z.trip = { ...S._trip('bay'), wx: 'calm', pay: 100, workEnd: s.now + 60 }; z.nav = { st: 'work', dest: 'bay', slot: 0, t0: s.now, pace: 1 }; S.setRescue('tow'); S._breakdown(z, false); test('a standing order for breakdowns needs no card', !s.cards.length && z.trip.trouble?.state === 'hired' && S.status(z.id).text === 'Broken down, tug on the way'); }
    // A save from the rules before good trips: rented berths, prices, a contract for guests, a loan with interest.
    { const o = JSON.parse(text(a.sim)); for (const k of ['due', 'sea', 'strip', 'black', 'asks', 'picks', 'tomas', 'door', 'flag', 'marks']) delete o[k]; for (const k of ['happy', 'big', 'turned']) delete o.stats[k]; Object.assign(o, { rent: { 's1.3': true }, nextVisit: { 's1.3': o.now + 50 }, price: 1.2, policy: 'normal', recent: { bay: [o.now - 5] }, loan: 4000 }); for (const x of o.boats) { x.policy = null; x.skipper.raise = null; if (x.order.route === 'either') x.order.route = 'best'; if (x.trip) { delete x.trip.guard; delete x.trip.caught; } } for (const v of o.visitors) { delete v.gift; delete v.happy; }
      for (const x of o.contracts.offers) x.size = null; for (const x of o.contracts.active) x.size = null; const done = o.contracts.done; o.contracts.active.push({ id: 'c0', kind: 'guests', client: 'x', title: 'Host 5 guests', route: null, need: 5, have: 1, reward: 900, rep: 2, days: 3, expires: 0, due: o.now + 3000, size: null }); const x = new Sim({ seed: 1 }), e = x.importText(JSON.stringify(o)), part = x.s.due; if (!e) x.advance(10 * DAY); test('a save from before these rules loads and goes on', !e && !x.s.contracts.active.some(k => k.kind === 'guests') && x.s.contracts.done >= done + 1 && part === 400 && !nanPath(x.s), e || `${x.s.contracts.done} jobs after ${done}, loan ${x.s.loan}, money ${Math.round(x.s.money)}`); }
  }

  // 3. Save in every state of a trip, load, go on: must equal the harbor that was never saved.
  const live = new Bot('plan', seed), seen = new Set(); let same = 0, wrong = 0;
  while (live.sim.day() <= 22) {
    if (live.sim.s.now % 30 < 5) live.look();
    live.sim.advance(5); const s = live.sim.s, keys = [...s.boats.map(x => live.sim.status(x.id).key + (x.trip?.helps ? ' rescue' : '') + (x.trip?.guard ? ' guard' : '') + (x.trip?.caught ? ' caught' : '') + (x.trip?.trouble ? ' ' + x.trip.trouble.state : '')), ...s.visitors.map(v => 'visitor ' + v.nav.st), ...s.cards.map(k => 'card ' + k.key), ...(s.flag ? [s.flag.let ? 'flag let' : 'flag ' + s.flag.boats.length] : []), ...(s.door ? ['door'] : []), ...Object.keys(s.black).map(() => 'dark place')], fresh = keys.filter(k => !seen.has(k));
    if (!fresh.length) continue; fresh.forEach(k => seen.add(k));
    const t = text(live.sim), x = new Sim({ seed: 1 }), y = new Sim({ seed: 2 }), e1 = x.importText(t), e2 = y.importText(t); if (e1 || e2 || text(x) !== t) { wrong++; console.log('  refused with', fresh.join(', '), e1); continue; }
    x.advance(700); for (let i = 0; i < 700; i++) y.advance(1); const strip = z => JSON.stringify({ ...z.s, now: Math.round(z.s.now * 100) / 100 }); if (strip(x) === strip(y)) same++; else wrong++;
  }
  test('export, import and going on', !wrong, `${same} saves, states seen: ${[...seen].sort().join(', ')}`);

  // 4. Every action has its whyNot, a refused action changes nothing, and nonsense never throws.
  const whyOf = n => n === 'takeLoan' ? 'whyNotLoan' : 'whyNot' + n[0].toUpperCase() + n.slice(1), acts = ['send', 'look', 'recall', 'recallAll', 'setOrder', 'dropCall', 'setRescue', 'refuel', 'repair', 'serviceAll', 'buyService', 'steer', 'refit', 'buyBoat', 'sellBoat', 'moveBoat', 'rename', 'hire', 'buildDock', 'mothball', 'build', 'upgrade', 'moveBuilding', 'demolish', 'welcome', 'setTomas', 'guard', 'letGo', 'deal', 'setSellAbove', 'sellFish', 'acceptContract', 'workContract', 'undoContract', 'chooseWish', 'dropContract', 'answer', 'invest', 'buyRival', 'buildFinale', 'takeLoan', 'skipGuide'];
  const sim = live.sim, junk = [undefined, null, '', 'x', '__proto__', 'constructor', -1, 0, 3, 99, 1.5, NaN, Infinity, {}, [], true, false]; let missing = acts.filter(n => typeof sim[n] !== 'function' || typeof sim[whyOf(n)] !== 'function'), changed = [], threw = [], tried = 0, disagree = [];
  const pool = () => { const s = sim.s; return [...junk, ...s.boats.map(x => x.id), ...s.crew.map(x => x.id), ...s.cards.map(x => x.id), ...s.asks.map(x => x.id), ...s.contracts.offers.map(x => x.id), ...s.contracts.active.map(x => x.id), ...Object.keys(D.ROUTES), ...ALL, ...Object.keys(D.BUILDINGS), ...Object.keys(D.DOCKS), ...BERTHS.map(x => x.id), 0, 1, 2, 3, 4, 5, 6, 7, 1000, 'tow', 'ask', 'engine', 'comfort', 'fuel', 'repair', 'gull', 'resort', { route: 'bay', repeat: true }, { route: 'either', repeat: true }]; };
  for (let i = 0; i < 12000; i++) {
    const name = acts[R(acts.length)]; if (['recallAll', 'letGo', 'deal', 'sellBoat'].includes(name) && i % 20) continue; const P = pool(), args = [P[R(P.length)], P[R(P.length)]], before = text(sim), why = whyOf(name);
    try { const w = sim[why](...args); if (typeof w !== 'string') disagree.push(name + ' returned no text'); if (text(sim) !== before) changed.push(why); const res = sim[name](...args); tried++; if (!!res !== !w) disagree.push(name); if (w && text(sim) !== before) changed.push(name); } catch (e) { threw.push(`${name}(${JSON.stringify(args)}): ${e.message}`); }
    if (i % 5 === 0) sim.advance(7);
  }
  test('every action has a whyNot', !missing.length, missing.join()); test('refused actions change nothing', !changed.length, [...new Set(changed)].join() || `${tried} random calls`); test('checks agree with actions', !disagree.length, [...new Set(disagree)].join()); test('nonsense never throws', !threw.length, threw.slice(0, 3).join(' | '));
  test('no NaN after random play', !nanPath(sim.s), nanPath(sim.s)); { const x = new Sim({ seed: 1 }); test('the harbor after random play can still be loaded', x.importText(text(sim)) === ''); }
  for (const id of [...sim.s.boats.map(x => x.id), 'nope', undefined]) { sim.status(id); sim.quotes(id); sim.resale(id); sim.refuelCost(id); sim.sea(id); sim.estimate(id); sim.front(id, id); sim.frontOf(id); sim.placement(id, 3); sim.likes(id, id); } sim.hint(); sim.goal(); sim.forecast(); sim.berths(); sim.today(); sim.flag(); sim.loanOffer();

  { const x = new Bot('day', seed), X = x.sim, seen = [], bad = []; let was = null; const m = X._morning.bind(X); X._morning = n => { m(n); const B = X.s.busy; if (B && (!was || B.from !== was.from)) { seen.push(B.route); if (B.from !== n + 1440) bad.push('named late'); if (was && (B.route === was.route || B.from < was.to + 1440)) bad.push('too soon or the same'); if (X.s.black[B.route] || (X.s.flag && !X.s.flag.deal && X.s.flag.route === B.route)) bad.push('Vivian is there'); if (X.crowd(B.route) !== 1) bad.push('pays too early'); was = { ...B }; } if (B && n === B.from && X.crowd(B.route) !== D.BUSY.pay) bad.push('does not pay'); if (B && n >= B.to && B === X.s.busy && X.crowd(B.route) !== 1) bad.push('pays too long'); if (X.s.flag && B && B.to > n && X.s.flag.route === B.route && !X.s.flag.deal) bad.push('Vivian comes there'); };
    x.play(25, 6); test('busy places', seen.length >= 3 && !bad.length, `${seen.length} in 25 days: ${seen.join(', ')}${bad.length ? ', ' + bad.join('; ') : ''}`); }

  { const x = new Bot('day', seed), X = x.sim, bad = []; let mornings = 0, guests = 0; const m = X._morning.bind(X), acc = X.acceptContract.bind(X), pro = X._progress.bind(X); let due = 0;
    X._morning = n => { const extra = X.s.mods.filter(q => q.key === 'guest').length; m(n); const O = X.s.contracts.offers; if (X.s.tier < 2) return; mornings++; if (O.length > X.clients() || O.some(c => !c.aim)) bad.push('wrong offers'); if (O.length > 1 && new Set(O.map(c => c.aim)).size < 2) bad.push('no choice'); if (O.some(c => O.some(d => d !== c && d.kind === c.kind && d.route === c.route && d.aim === c.aim))) bad.push('the same twice'); if (due && X.s.picks < D.GUESTS.picks[X.s.tier] + due) bad.push('no extra guest'); if (due) guests++; due = 0; };
    X.acceptContract = id => { const aim = X.s.contracts.offers.find(c => c.id === id)?.aim, ok = acc(id); if (ok && aim && X.s.contracts.offers.length) bad.push('the others stay'); return ok; }; X._progress = (...a) => { const g = X.s.mods.filter(q => q.key === 'guest' && q.uses).length; pro(...a); due += X.s.mods.filter(q => q.key === 'guest' && q.uses).length - g; };
    x.play(25, 6); test('clients to choose from', mornings > 10 && guests > 0 && !bad.length, `${mornings} mornings, ${guests} with an extra guest${bad.length ? ', ' + [...new Set(bad)].join('; ') : ''}`); }

  // Bold contracts: the same job for twice the pay and less time, and what is on board on the way.
  {
    const fresh = (aim = 'friend', done = 3) => { const S = new Sim({ seed }); S.newGame('standard', seed); S.skipGuide(); const s = S.s; Object.assign(s, { tier: 3, money: 1e5, rep: 50, lastEvent: 1e8, lastTale: 1e8, lastSight: 1e8, lastRare: 1e8 }); s.cards.length = 0; s.weather = [{ from: 0, to: 60 * DAY, state: 'calm', guess: 'calm', look: 'clear' }]; s.contracts.done = done; s.contracts.offers.length = 0; for (const x of s.boats) { x.mine = false; x.skipper.name = 'Ada Finch'; x.skipper.trait = x.skipper.flaw = null; x.fuel = D.BOATS[x.type].tank; x.condition = 100; }
      S._offer('trips', 'bay', 3, 4, 1000, 4, 1, aim); return [S, s, s.contracts.offers[0]]; }, B = D.BOLD, near = (x, y) => Math.abs(x - y) < 1e-6;
    { const [S, s, c] = fresh(), safe = { reward: c.reward, rep: c.rep, days: c.days }, need = S.jobTime(c), T = S.boldTerms(c); S.acceptContract(c.id, true); const a = s.contracts.active[0], ok = a.bold && a.reward === safe.reward * B.pay && near(a.due - s.now, c.fast * DAY) && c.fast < safe.days && c.fast * DAY >= Math.min(need, safe.days * DAY * B.time) && S.failCost(a.id).money === safe.reward * B.late && S.failCost(a.id).rep === B.lose && T.cost === safe.reward * B.late;
      S.undoContract(a.id); const o = s.contracts.offers[0]; test('a bold contract pays twice for less time, and Undo gives the old one back', ok && !o.bold && o.reward === safe.reward && o.rep === safe.rep && o.due === null && S.mayBold(o), `${safe.days} days or ${Math.round(c.fast * 24)} h, your boats need ${Math.round(need / 60)} h`); }
    { const [S, s, c] = fresh(), paid = s.money; let e = null; S.on('contract', x => { e = x; }); S.acceptContract(c.id, true); const pay = c.reward; S._progress('trips', 'bay', 3, s.boats[0].id); test('done in time: the pay, two guests, and one more in the row', e.state === 'done' && e.bold && e.guest === B.guests && e.row === 1 && e.boat === s.boats[0].id && s.money - paid === pay && s.mods.some(m => m.key === 'guest' && m.value === B.guests) && s.records.row === 1); }
    { const [S, s, c] = fresh('steady'), rep = s.rep; let late = 0, failed = null; S.on('contract', x => { if (x.state === 'late') late++; if (x.state === 'failed') failed = x; }); S.acceptContract(c.id, true); s.contracts.row = 4; const cost = S.failCost(c.id).money, due = c.due; S.advance(due - s.now + 5); test('too late: a warning first, then the penalty, also from a regular', late === 1 && failed?.cost === cost && cost > 0 && failed.rep > 0 && s.rep < rep && s.contracts.row === 0, `${late} warnings, ${failed?.cost}`); }
    { const [S, s, c] = fresh('rush', 2); test('nothing bold during the first jobs', !S.mayBold(c) && S.acceptContract(c.id, true) && !c.bold && S.failCost(c.id).money === 0); }
    { const [S, s] = fresh(), b = s.boats[0], seen = []; s.contracts.offers.length = 0; S.send(b.id, 'bay'); for (let i = 0; i < 600 && b.nav.st !== 'work'; i++) S.advance(1); for (let i = 0; i < 12; i++) { seen.push(S.aboard(b)); S.advance(2); } const up = seen.every((v, i) => !i || v >= seen[i - 1]) && seen.at(-1) > seen[0], had = S.aboard(b), m = s.money; S.recall(b.id); for (let i = 0; i < 600 && b.trip; i++) S.advance(1); test('what is on board grows, and a boat called home brings just that', up && Math.abs(s.money - m - had) <= 10, `${Math.round(seen[0])} to ${Math.round(had)}, brought ${Math.round(s.money - m)}`); }
    { const [S] = fresh(), o = JSON.parse(S.exportText()); delete o.records; delete o.contracts.row; for (const c of o.contracts.offers) { delete c.bold; delete c.fast; } const X = new Sim({ seed: 1 }), why = X.importText(JSON.stringify(o)); test('a harbor from before the bold contracts still opens', !why && X.s.contracts.offers[0].bold === false && !X.mayBold(X.s.contracts.offers[0]) && X.s.records.from >= 3, why); }
  }

  // 5. Damaged saves: refused, or accepted and playable without errors.
  const good = JSON.parse(text(a.sim)); let refused = 0, played = 0, broke = []; const paths = []; const walk = (o, p) => { for (const k of Object.keys(o)) { paths.push([...p, k]); if (o[k] && typeof o[k] === 'object') walk(o[k], [...p, k]); } }; walk(good, []);
  const errs = console.error; let listenerErrors = 0; console.error = () => { listenerErrors++; };
  for (let i = 0; i < damaged; i++) {
    const s = JSON.parse(JSON.stringify(good)), p = paths[R(paths.length)]; let o = s; for (const k of p.slice(0, -1)) o = o[k]; const k = p.at(-1), v = [undefined, null, 'x', -5, 1e300, 0, {}, [], 7.5, true, 'b1', 'bay'][R(12)]; if (v === undefined) delete o[k]; else o[k] = v;
    const x = new Sim({ seed: 1 }); if (x.importText(JSON.stringify(s))) { refused++; continue; }
    try { x.advance(500); x.serviceAll('fuel'); for (const q of x.s.boats) { x.status(q.id); x.quotes(q.id); } x.goal(); x.hint(); x.today(); x.advance(1000); const n = nanPath(x.s); if (n) broke.push(p.join('.') + '=' + JSON.stringify(v) + ' -> ' + n); else played++; } catch (e) { broke.push(p.join('.') + '=' + JSON.stringify(v) + ' -> ' + e.message); }
  }
  console.error = errs; test('damaged saves', !broke.length && !listenerErrors, `${refused} refused, ${played} accepted and played one day${broke.length ? ', broke: ' + broke.slice(0, 5).join(' | ') : ''}`);
  const mem = t => { const m = new Map(t ? [['harbor-save-v2', t]] : []); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
  { const st = mem('{"v":2,'), x = new Sim({ storage: st }); test('a broken save is kept aside', !x.hasSave && st.m.get('harbor-save-v2-broken') === '{"v":2,'); const st2 = mem(text(a.sim)); test('a good save loads', new Sim({ storage: st2 }).hasSave); const bad = { getItem() { throw 1; }, setItem() { throw 1; } }, y = new Sim({ storage: bad }); let n = 0; y.on('notice', () => n++); y.save(); y.save(); test('blocked storage gives one notice', n === 1); }

  }
  if (part !== 'rules') {
  // 6. Traffic on the real rules: hulls never touch, no vessel jumps, rescues and guards included. 7. Speed at 4x with 26 berths in use.
  const t = new Bot('plan', seed), T = t.sim; T.skipGuide(); T.s.money = 2e7; T.s.tier = 5; T.s.earned = 3e6; T.s.docks = Object.keys(D.DOCKS); T.s.now += 2880; T._extendWeather(); T.s.ledger.today.day = T.day(); T.s.plots[7] = { type: 'terminal', level: 3, spent: 1, work: null }; T.s.plots[0] = { type: 'workshop', level: 3, spent: 1, work: null };
  const want = { S: ['motorboat', 'fishing', 'fishing', null], M: ['yacht', 'tug', 'yacht', null], L: ['cargo', 'ferry', null] }; const k = { S: 1, M: 0, L: 0 }; for (const x of BERTHS) if (x.id !== 's1.0') { const y = want[x.size][k[x.size]++ % want[x.size].length]; if (y) { const b = T.buyBoat(y, x.id); if (b) b.mine = false; } }
  let overlaps = 0, jumps = 0, rescues = 0, guards = 0, guests = 0; const first = [], last = new Map(), pose = []; T.on('work', e => { const x = T.boat(e.id); if (x && x.trip && x.trip.helps) { rescues++; checkSave('tug at work'); } }); T.on('depart', e => { const x = T.boat(e.id); if (x?.trip?.helps) checkSave('tug on the way'); if (x?.trip?.guard) guards++; });
  let queueWorst = 0, rescueSaves = 0, rescueWrong = 0; const checkSave = () => { if (rescueSaves >= 6) return; rescueSaves++; const t = text(T), x = new Sim({ seed: 3 }); if (x.importText(t) || text(x) !== t) rescueWrong++; else { x.advance(1500); if (x.s.boats.some(y => y.trip && y.trip.helps && y.nav.st === 'berth' && !x.boat(y.trip.helps)?.trip)) rescueWrong++; } }; const start = T.day();
  T.s.plots[T.s.plots.findIndex(p => p?.type === 'office') < 0 ? T.s.plots.lastIndexOf(null) : 0] ??= { type: 'office', level: 1, spent: 14000, work: null }; T.s.service = { fuel: 1e8, repair: 1e8, sea: null };
  for (const x of T.s.boats) if (x.type !== 'tug') T.setOrder(x.id, { route: D.BOATS[x.type].routes[x.livery % D.BOATS[x.type].routes.length], repeat: true, repairAt: 30 });
  while (T.day() < start + 30) {
    T.advance(1); const s = T.s; if (Math.floor(s.now) % 30 === 0) { for (const q of [...s.cards]) { if (q.key === 'breakdown') T.answer(q.id, !T.whyNotAnswer(q.id, 0) ? 0 : R(2) + 1); else if (EVENTS[q.key]) T.answer(q.id, 0); } for (const a of [...s.asks]) { s.picks = Math.max(s.picks, 1); const at = T.freeBerth(a.size); if (at && T.welcome(a.id, at)) guests++; } if (s.flag) for (const x of s.boats) T.guard(x.id); for (const p in D.ROUTES) if (!s.black[p]) s.sea[p] = Math.max(s.sea[p], 2); } if (s.money < 1e6) s.money = 1e7;
    const M = T.movers(); for (let i = 0; i < M.length; i++) { pose[i] = N.poseAt(M[i], T.s.now, pose[i] || {}); const l = last.get(M[i].id), p = pose[i]; if (l && l.vis && p.vis && Math.hypot(l.x - p.x, l.z - p.z) > 12.5 * (HULLS[M[i].type].quick || 1)) { jumps++; if (first.length < 6) first.push(`${M[i].type} jumps ${Math.hypot(l.x - p.x, l.z - p.z).toFixed(0)} m, ${l.st} to ${p.st}`); } last.set(M[i].id, { x: p.x, z: p.z, vis: p.vis, st: p.st }); if (M[i].since !== null && M[i].nav.st !== 'berth') queueWorst = Math.max(queueWorst, T.s.now - M[i].since); }
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) { const p = pose[i], q = pose[j]; if (!p.vis || !q.vis || (p.st === 'berth' && q.st === 'berth') || Math.hypot(p.x - q.x, p.z - q.z) > 75) continue; if (N.hullGap(p, M[i].type, q, M[j].type) < 1) { overlaps++; if (first.length < 6) first.push(`${M[i].type} ${p.st} ${M[i].nav.dest} / ${M[j].type} ${q.st} ${M[j].nav.dest} at ${p.x | 0},${p.z | 0}`); } }
  }
  test('30 days of full traffic without hull overlaps', !overlaps, `${overlaps} overlaps, ${rescues} tug rescues, ${guards} guards, ${guests} guests, ${T.s.stats.trips} trips, ${T.s.stats.incidents} breakdowns, longest wait at sea ${Math.round(queueWorst)} min ${first.join(' | ')}`); test('saves during a rescue', !rescueWrong && rescueSaves > 0, `${rescueSaves}`); test('no vessel jumps', !jumps, `${jumps}`);
  T.setSpeed(4); let worst = 0, sum = 0, slow = 0; const frames = 12000; for (let i = 0; i < frames; i++) { const t0 = performance.now(); T.tick(1 / 60); const dt = performance.now() - t0; sum += dt; if (dt > 4) slow++; worst = Math.max(worst, dt); } test('tick at 4x with full berths', sum / frames < 0.5, `average ${(sum / frames).toFixed(3)} ms, worst ${worst.toFixed(1)} ms, ${slow} of ${frames} frames above 4 ms`);
  }
  console.log(fails ? `${fails} checks failed` : 'all checks passed'); process.exitCode = fails ? 1 : 0;
}
