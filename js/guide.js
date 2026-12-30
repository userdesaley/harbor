// Shows the way while somebody learns the game: a yellow ring around the thing to press now, with a few words, and a slow scroll to it when it lies further down.
// While the boats are out and there is nothing to press, it has something to look at (LOOKS), and then the button that runs the clock until a boat is back.
// It only looks at the page and at the rules. What the steps ask is in content.js (GUIDE) and begin.js (STEPS).
import * as D from './data.js';
import { GUIDE, LOOKS } from './content.js';
import { JOBS, lesson, night } from './begin.js';
import { tr } from './lang.js';
import { usd } from './sim.js';

const WAIT = 0.8, TIME = 1.5, REST = [2, 5], EACH = 2, SEEN = 8, LEAST = 45, READ = 5;           // seconds before the first and the next thing to look at, how many for each wait, after how long one counts as read, the game minutes it needs, and the seconds for a page
const byKey = (root, key) => root && [...root.querySelectorAll('*')].find(n => n.__key === `${n.localName} ${key}`) || null;
const free = b => !!b && b.getAttribute('aria-disabled') !== 'true' && !b.disabled;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// What there is to look at while nothing can be pressed. at: what the ring marks, done: the player has found it.
const LOOK = {
  follow:  { when: g => !!g.out(), at: g => g.inBox('go'), done: ({ ui }) => ui.app.following || ui.app.riding },
  pace:    { at: g => g.speeds(), done: ({ ui, from }) => !ui.app.holds && !ui.app.autoSpeed && ui.sim.speed !== from.speed },
  map:     { at: g => g.page('map'), done: ({ ui }) => ui.drawer === 'map' },
  view:    { at: () => null, done: ({ ui, from }) => ui.app.cam.moves > from.moves + 12 },
  weather: { at: ({ ui }) => ({ el: ui.$bar.querySelector('.wx') }), done: ({ ui }) => ui.dialogs.some(d => d.name === 'today') },
  goals:   { at: ({ ui }) => ui.drawer !== 'goals' && { el: ui.$bar.querySelector('.to-next') }, done: ({ ui }) => ui.drawer === 'goals' },
};
// The thing itself on the page that the first words and the help have opened (SHOW in ui.js).
const THING = {
  turn: ({ ui }) => ({ el: ui.$chip.querySelector('.turn .main') }),
  send: g => g.inPanel(p => [...p.querySelectorAll('.route button')].find(b => b.__key === 'button send' && free(b))), care: g => g.inPanel(p => p.querySelector('.meter button')),
  repeat: g => g.ui.sim.mayRepeat() ? g.inPanel(p => [...p.querySelectorAll('.route button')].find(b => b.__key === 'button rep' && free(b))) : g.inDrawer('build', 'office', 'go'), office: g => g.inDrawer('build', 'office', 'go'),
  crew: g => g.inPanel(p => [...p.querySelectorAll('.noskipper .item button')].find(free)), skipper: g => g.inPanel(p => p.querySelector('.noskipper .item button') || g.fold(p, 'skipper')), refit: g => g.inPanel(p => g.fold(p, 'refit') || g.fold(p, 'more')),
  dock: g => g.inDrawer('build', null, null), service: g => g.inDrawer('contracts', 'fuel', 'buy'), clean: g => g.inDrawer('contracts', 'sea', 'buy'), rocks: g => g.inDrawer('contracts', 'sea', 'buy'), pace: g => g.speeds(),
};

export class Guide {
  constructor(ui) {
    this.ui = ui; this.clock = 1; this.T = null; this.shown = new Set(); this.move = null; this.text = '';
    this.look = null; this.from = null; this.time = this.age = this.quiet = this.told = this.reads = 0; this.calm = false; this.asked = null;
    this.ring = document.createElement('div'); this.ring.id = 'mark'; this.ring.hidden = true; this.ring.setAttribute('aria-hidden', 'true'); this.note = document.createElement('div'); this.note.id = 'mark-note'; this.note.hidden = true; this.note.setAttribute('aria-hidden', 'true'); document.body.append(this.ring, this.note);
    for (const e of ['pointerdown', 'wheel', 'keydown']) document.addEventListener(e, () => { this.move = null; this.clock = 1; }, { capture: true, passive: true });
    document.addEventListener('click', e => { this.clock = 1; if (this.asked && this.T?.el?.contains(e.target)) this.asked = null; });
  }
  reset() { this.shown.clear(); this.move = this.T = this.look = this.asked = null; this.told = this.quiet = 0; this.calm = false; this.clock = 1; }

  /* ---------- what to press now: { el } on the page or { boat } in the harbor, say: a few words, id: what is meant, top: what the scroll brings to the top ---------- */
  target() {
    const want = this.want; this.want = null; const T = this.find(); if (this.want !== want) this.ui.dirty = true; return T;
  }
  find() {
    const { ui } = this, { sim, app } = ui, s = sim.s; this.calm = false; if (!app.playing || app.photo || ui.dialogs.length || ui.confirm || ui.renaming || app.skipping) return null;
    if (s.hands) return this.first(); if (ui.scene() || app.wheel?.on) return null; if (this.asked) { const T = this.asked.at?.(this); if (free(T?.el)) return { id: `ask-${this.asked.id}`, say: '', ...T }; } if (!this.on) return null; if (ui.looking && ui.halted()) { const T = this.inBox('run'); return T && { id: 'run', ...T }; }
    const urgent = s.cards.find(c => c.kind === 'urgent');
    if (this.steps) { const id = GUIDE[s.guide.step].id, T = urgent ? this.card(urgent) : app.placement ? this.place(app.placement, id) : this[id]?.(); if (T) return T; }
    if (urgent || app.placement || sim.whyNotAhead()) return null; this.calm = true;                       // nothing to press, and nothing to miss
    if (!sim.speed && !app.holds && !app.autoSpeed && this.look !== 'pace' && !ui.drawer) { const el = this.inBox('run')?.el || byKey(ui.$bar.querySelector('.speeds'), 'pace') || byKey(ui.$bar.querySelector('.speeds'), `s${app.lastSpeed}`); return el && { el, id: 'paused', say: 'The clock stands still. Press here' }; }
    if (ui.drawer && this.look) { const T = LOOK[this.look].at(this); if (this.seen(T?.el)) return { id: `look-${this.look}-in`, ...T }; }          // the way goes on inside the page
    if (ui.drawer) return this.reads > READ && (this.steps || this.look) ? { ...this.shut(), id: 'back', say: 'Back to the harbor' } : null;
    if (!this.look) { const T = this.waits && this.inBox('ahead'); return T ? { id: 'ahead', ...T } : null; }
    const T = LOOK[this.look].at(this), S = this.seen(T?.el) ? T : this.look === 'view' ? null : this.inBox('go'); return S ? { id: `look-${this.look}`, ...S } : null;       // the thing itself, or the button in the box when a panel covers it
  }
  // The steps still run. After them what has not been looked at yet still comes, in the first stage.
  get steps() { const G = this.ui.sim.s.guide; return !G.off && G.step < GUIDE.length; }
  get on() { const s = this.ui.sim.s; return !s.hands && !s.guide.off && (this.steps || s.tier === 1 && s.tips.includes('pace')); }

  /* ---------- meanwhile: one thing to look at, at most two for each wait. None of them holds anything up ---------- */
  meanwhile(dt) {
    const { ui } = this, { sim, app } = ui; this.reads = ui.drawer && ui.drawer === this.page0 ? this.reads + dt : 0; this.page0 = ui.drawer; if (!this.on) { this.look = null; return; }
    if (this.look) {
      if (LOOK[this.look].done(this)) return this.learn(); if (ui.drawer) this.went = true; else if (this.went) return this.learn();                 // opened a page and closed it again: never sent there twice
      if (this.calm) { this.age += dt; return; }
      if (!ui.dialogs.length && !ui.drawer) { if (this.age > SEEN) this.learn(); else { this.look = null; ui.dirty = true; } } return;                       // a boat is back: that comes first
    }
    if (!this.calm) { this.quiet = 0; if (!app.skipping && !ui.dialogs.length && sim.whyNotAhead()) this.told = 0; return; }
    if (ui.drawer || this.told >= EACH || (this.quiet += dt) < REST[this.told ? 1 : 0] || this.left() < LEAST || sim.s.boats.some(b => b.trip && b.nav.st === 'berth' && !sim.held(b))) return;       // she casts off in a moment
    this.look = Object.keys(LOOKS).find(k => !sim.s.tips.includes(k) && (!LOOK[k].when || LOOK[k].when(this))) || null; if (!this.look) { this.told = EACH; ui.dirty = true; return; }
    this.age = 0; this.went = false; this.from = { speed: sim.speed, moves: app.cam.moves }; this.clock = 1; ui.dirty = true;
  }
  learn() { if (!this.look) return; this.ui.sim.heard(this.look); this.look = null; this.told++; this.quiet = 0; this.clock = 1; this.ui.dirty = true; }
  // Everything for this wait has been shown: now the clock may run until a boat is back.
  get waits() { return this.calm && this.steps && !this.look && this.told >= EACH; }
  // Minutes until a boat can leave again. In a night or a storm in port nobody can say.
  left() { const { sim } = this.ui, L = sim.s.boats.filter(b => b.nav.st !== 'berth' || b.busy || b.trip).map(b => sim._readyAt(b) - sim.s.now); return L.length ? Math.min(...L) : Infinity; }
  // The boat that is out and can be seen.
  out() { const { sim, app } = this.ui; return sim.s.boats.find(b => b.nav.st !== 'berth' && app.fleet.pose(b.id)?.vis) || null; }
  inBox(key) { const el = byKey(this.ui.$chip, key); return free(el) ? { el } : null; }
  speeds() { const { ui } = this, B = ui.$bar.querySelector('.speeds'); return { el: byKey(B, 'pace') || byKey(B, ui.sim.speed === 2 ? 's4' : 's2') }; }
  page(name, tab = null) { const { ui } = this; return ui.drawer !== name ? { el: ui.$nav.querySelector(`[data-d=${name}]`) } : tab && ui.askTab !== tab ? { el: byKey(ui.$drawer.querySelector('.seg'), tab) } : null; }

  /* ---------- "Show me": the page is open, and the ring stays on the thing itself for a while ---------- */
  show(id) { this.asked = { id, at: THING[id], left: 25 }; this.shown.delete(`ask-${id}`); this.clock = 1; }
  inPanel(find) { const { ui } = this, el = !ui.drawer && ui.app.selection && find(ui.$inspector); return el ? this.panel({ el }) : null; }
  fold(p, id) { const el = byKey(p, `fold-${id}`); return el && [...el.querySelectorAll('.item button')].find(free) || el?.querySelector('.fold-b'); }
  inDrawer(name, key, what) { const { ui } = this; if (ui.drawer !== name) return null; const body = ui.$drawer.querySelector('.d-body'), card = key ? byKey(body, key) : [...body.querySelectorAll('.card:not(.have)')].find(c => free(c.querySelector('.c-end button'))), el = card && (what ? byKey(card, what) : card.querySelector('.c-end button')); return el ? { el, card } : null; }
  // The beginning: the box at the top, and the lever on the first trip.
  first() {
    const { ui } = this, { sim, app } = ui, H = sim.s.hands, chip = ui.$chip, W = app.wheel;
    if (W?.on) { const h = W.H; return H.trips === 0 && ui.finger && !W.T && h.phase === 'sail' && h.i === 0 && Math.abs(h.v) < 1 && !W.pads.go ? { el: ui.$wheel.querySelector('.lever.go'), id: 'lever', say: 'Push this up to sail' } : null; }
    if (ui.scene() || chip.hidden) return null; const L = lesson(sim), care = chip.querySelectorAll('.care .meter button');
    if (L === 'fuel' && free(care[0])) return { el: care[0], id: 'h-fuel', say: 'First fuel' }; if (L === 'repair' && free(care[1])) return { el: care[1], id: 'h-repair', say: 'Now repair her' };
    const work = byKey(chip, 'do'), sleep = byKey(chip, 'sleep'); if (free(work)) return { el: work, id: `h-do${H.step}` }; 
    const b = sim.s.boats[0], dry = b.fuel < 50 || Object.keys(JOBS).some(k => byKey(chip, k) && sim.whyNotSail(k).startsWith('Not enough fuel')); if (dry && free(care[0])) return { el: care[0], id: 'h-fuel2', say: 'Fill her tank' }; if (b.condition < 60 && free(care[1])) return { el: care[1], id: 'h-repair2', say: 'Repair her first' };
    if (night(sim) && free(sleep)) return { el: sleep, id: 'h-sleep' };
    const jobs = ['deep', 'isle', 'fish', 'tour', 'mia'].map(k => byKey(chip, k)).filter(free); return jobs.length ? { el: jobs[0], id: `h-trip${H.step}`, say: jobs.length > 1 ? 'This trip pays best' : '' } : null;
  }

  /* ---------- the steps ---------- */
  send() { return this.sail(this.ui.sim.s.boats[0], true); }
  fuel() { const { sim } = this.ui, i = sim.s.plots.findIndex(p => !p); return sim.whyNotBuild('fuel', i) ? null : this.menu('build', 'buildings', 'fuel', 'go', 'Fuel costs less with your own station'); }
  income() { return null; }                                 // she is on her way: see meanwhile()
  care() {
    const { ui } = this, { sim } = ui, b = sim.s.boats[0], fuel = !sim.s.guide.fuel; if (!b || (fuel ? sim.whyNotRefuel(b.id) : sim.whyNotRepair(b.id))) return null; if (ui.app.selection?.id !== b.id) return this.boat(b);
    const el = ui.$inspector.querySelectorAll('.meter button')[fuel ? 0 : 1]; return free(el) ? this.panel({ el, id: fuel ? 'refuel' : 'mend', say: fuel ? 'Fill her tank' : 'A worn boat breaks down' }) : null;
  }
  guest() { const c = this.ui.sim.s.cards.find(c => c.key === 'guest'); return c && this.card(c); }
  contract() {
    const { ui } = this, { sim } = ui, C = sim.s.contracts, c = C.active[0]; if (c) return sim.whyNotWorkContract(c.id) || !ui.drawer && ui.app.selection?.kind === 'boat' ? this.earn(c.route) : this.menu('contracts', 'clients', c.id, 'work', 'Your boats sail for this client');
    const best = C.offers.filter(c => !sim.whyNotAcceptContract(c.id)).sort((a, b) => this.worth(b) - this.worth(a) || a.need - b.need)[0]; return best ? this.menu('contracts', 'clients', best.id, '.main', this.can(best) ? 'Your boat can do this one' : '') : null;
  }
  can(c) { return this.ui.sim.s.boats.some(b => c.kind === 'catch' ? b.type === 'fishing' : D.BOATS[b.type].routes.includes(c.route)) ? 1 : 0; }
  // Rough sea takes most of the pay of a long trip: then the job close by comes first.
  worth(c) { const { sim } = this.ui; return this.can(c) * (c.route ? sim._roughPay(c.route, sim.wx().state) : 1); }
  // The line at the bottom: one press for fuel, repair and the next trip.
  again() { const { ui } = this, b = ui.sim.waiting()[0]; return b ? this.line() || this.shut() : null; }
  line() { const { ui } = this, el = ui.$chip.querySelector('.turn .main'); return free(el) && this.seen(el) ? { el, id: `turn-${ui.turn.id}` } : null; }
  second() {
    const { ui } = this, { sim } = ui; if (sim.guideShort() > 0) return this.earn();
    const best = Object.keys(D.BOATS).filter(t => !ui.later(D.BOATS[t].tier) && !sim.whyNotBuyBoat(t)).map(t => ({ t, day: sim.estimate(t).perDay || 0 })).sort((a, b) => b.day - a.day)[0];
    return best ? this.menu('build', 'boats', best.t, 'button', `Would earn about ${usd(best.day)} a day`) : this.earn();
  }
  trouble() { return this.earn(); }

  /* ---------- pieces ---------- */
  // Keep the boats earning: the first one that can leave.
  earn(route = null) {
    const T = this.line(); if (T) return T; const { sim } = this.ui, L = sim.s.boats.filter(b => b.nav.st === 'berth' && !b.busy && !b.trip && !b.order.repeat), b = L.find(b => !b.mine) || L[0]; if (!b) return null;
    if (b.mine) { if (this.ui.app.selection?.id !== b.id) return this.boat(b); const k = this.suits(b), item = k && byKey(this.ui.$inspector, k.id), el = item && [...item.querySelectorAll('button')].find(free), wheel = !k && [...this.ui.$inspector.querySelectorAll('.route button')].find(b => b.__key === 'button send' && free(b)); return el ? this.panel({ el, card: item, id: `hire-${b.id}`, say: k.fits ? 'A strong side that suits this boat' : 'A skipper sails her for you' }) : wheel ? this.panel({ el: wheel, id: `wheel-${b.id}`, say: 'Until you can pay a skipper, you steer' }) : null; }
    return this.sail(b, false, route);
  }
  // Who should sail her: somebody whose strong side counts on her trips and whose weak side does not, otherwise the cheapest.
  suits(b) {
    const { sim } = this.ui, fish = D.BOATS[b.type].routes.some(r => D.ROUTES[r].lots), good = fish ? ['fishnose', 'steady', 'mechanic', 'thrifty'] : ['charming', 'steady', 'mechanic', 'thrifty'], bad = fish ? ['impatient'] : ['gruff'];
    return sim.s.crew.filter(k => !sim.whyNotHire(b.id, k.id)).map(k => ({ id: k.id, fits: good.includes(k.trait) && !bad.includes(k.flaw), v: (good.includes(k.trait) ? 4 - good.indexOf(k.trait) : 0) - (bad.includes(k.flaw) ? 3 : 0) + k.level })).sort((x, y) => y.v - x.v)[0] || null;
  }
  sail(b, first, route = null) {
    const { ui } = this, { sim } = ui; if (!b || b.nav.st !== 'berth' || b.busy || b.trip) return null; const all = sim.quotes(b.id), Q = all.filter(q => !q.why && !q.short && !(q.storm && q.storm.sure)), low = all.some(q => q.short) && (first || !Q.length || route && Q.every(q => q.route !== route)), need = low && !sim.whyNotRefuel(b.id) ? 0 : b.condition < 60 && !sim.whyNotRepair(b.id) ? 1 : -1;      // never send her out with too little in the tank
    if (!Q.length && need < 0) return null; if (ui.app.selection?.id !== b.id) return this.boat(b);
    if (need >= 0) return this.panel({ el: ui.$inspector.querySelectorAll('.meter button')[need], id: `care${need}-${b.id}`, say: need ? 'Repair her first' : 'Fill her tank' });
    const v = q => (q.net[0] + q.net[1]) / q.minutes, top = Q.reduce((a, q) => v(q) > v(a) ? q : a), job = Q.find(q => q.route === route), best = first ? Q[0] : job && v(job) > v(top) / 2 ? job : top, el = byKey(byKey(ui.$inspector, best.route), 'send');
    return free(el) ? this.panel({ el, id: first ? 'send' : `send-${b.id}`, top: first ? ui.$inspector.querySelector('.routes') : null, say: first ? 'Send her from here' : best === top ? 'This trip pays best now' : 'This one counts for your job' }) : null;
  }
  // A thing in the panel of what is selected. When the panel is made small, first the button that opens it.
  panel(T) { const { ui } = this; if (ui.drawer && ui.small) return this.shut(); const fold = document.body.classList.contains('folded') && byKey(ui.$inspector, 'short'); return fold ? { el: fold, id: 'unfold', say: 'Open her panel' } : T; }
  // A boat in the harbor, or the button in the box when she cannot be seen from here.
  boat(b) {
    const { ui } = this, p = ui.app.fleet.pose(b.id), go = byKey(ui.$chip, 'go'), say = 'Press her'; if (p?.vis && ui.project({ ...p, top: 1 }, 0)) { const hit = document.elementFromPoint(ui.sx, ui.sy); const x = ui.sx, y = ui.sy, at = ui.app.input?.pickNear?.(x, y); if (hit && hit.id === 'view' && (!at || at.id === b.id)) return { boat: b.id, id: `boat-${b.id}`, say }; }
    this.want = b.id; return this.seen(go) ? { el: go, id: 'go' } : this.shut();
  }
  shut() { const { ui } = this, x = [...(ui.drawer ? ui.$drawer : ui.$inspector).querySelectorAll('.p-head .x')].at(-1); return this.seen(x) ? { el: x, id: 'shut', say: 'Close this first' } : null; }
  // A card in a drawer: first the button that opens it, then its tab, then the card.
  menu(drawer, tab, key, what, say) {
    const { ui } = this, build = drawer === 'build', now = build ? ui.tab : ui.askTab;
    if (ui.drawer !== drawer) { const nav = ui.$nav.querySelector(`[data-d=${drawer}]`); return this.seen(nav) ? { el: nav, id: `nav-${drawer}` } : this.shut(); }
    if (now !== tab) return { el: byKey(ui.$drawer.querySelector('.seg'), tab), id: `tab-${tab}` };
    const card = byKey(ui.$drawer.querySelector('.d-body'), key), el = card && (what === 'button' || what[0] === '.' ? card.querySelector(what) : byKey(card, what)); return free(el) ? { el, card, id: `${drawer}-${key}-${what}`, say } : null;
  }
  // Where to build: the best plot, and then the button.
  place(p, id) {
    const { ui } = this; if (id !== 'fuel' || p.type !== 'fuel') return null; if (p.pick !== null) return { el: byKey(ui.$strip, 'go'), id: 'build-it', say: p.pick === p.best || p.best === null ? 'A good place. Build it here' : 'This works too. Build it here' };
    const el = p.best !== null && ui.$strip.querySelector('.site.best'), name = ui.sim.s.boats[0]?.name; return el ? { el, id: 'plot', say: `Best place: right in front of ${name}` } : null;
  }
  card(c) {
    const { ui } = this, { sim } = ui, box = byKey(ui.$alerts, c.id), O = box ? [...box.querySelectorAll('.opt-b')] : []; if (!box || ![box.querySelector('.a-head'), ...O].some(e => this.seen(e))) return ui.drawer || ui.app.selection ? this.shut() : null;            // on a low screen the head of the card may have been scrolled away
    if (!O.length) return { el: box.querySelector('.a-head'), id: `head-${c.id}` };
    const i = c.key === 'breakdown' ? [0, 1, 2].find(i => O[i] && !sim.whyNotAnswer(c.id, i)) : 0; return free(O[i]) ? { el: O[i], id: `card-${c.id}`, say: c.key === 'guest' ? 'She pays for the night' : c.key === 'breakdown' ? i < 2 ? 'With a tug she keeps her full pay' : 'Slow, but it costs nothing' : '' } : null;
  }
  // Is the middle of it on the screen, with nothing over it?
  seen(el) { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (!r.width) return false; const x = r.x + r.width / 2, y = r.y + r.height / 2, hit = document.elementFromPoint(x, y); return !!hit && (el.contains(hit) || hit.contains(el)); }

  /* ---------- drawing ---------- */
  frame(dt) {
    this.time += dt; if (this.asked && (this.asked.left -= dt) <= 0) this.asked = null;
    this.clock += dt; if (this.clock >= 0.2) { this.clock = 0; let T = null; try { this.meanwhile(this.time); this.time = 0; T = this.target(); } catch (e) { console.warn('Harbor: the guide has lost its way.', e); } if (T && !T.el && !T.boat) T = null; if (T && T.id !== this.T?.id) this.begin(T); if (!T) this.move = null; this.T = T; }
    const { ui, T } = this; if (!T || (T.el && !T.el.isConnected)) return this.hide(); if (this.move) this.scroll(dt);
    let x, y, w, h, off = 0;
    if (T.boat) { const p = ui.app.fleet.pose(T.boat); if (!p?.vis || !ui.project({ ...p, top: 1 }, 0)) return this.hide(); w = h = 64; x = ui.sx - 32; y = ui.sy - 32; }
    else {
      const r = T.el.getBoundingClientRect(), box = this.box(T.el), q = box?.getBoundingClientRect(); if (!r.width) return this.hide(); x = r.x - 4; y = r.y - 4; w = r.width + 8; h = r.height + 8;
      if (q) { const head = this.head(box), mid = r.y + r.height / 2; off = T.el.closest('.p-head') ? 0 : mid > Math.min(q.bottom, innerHeight) - 8 ? 1 : mid < q.y + head ? -1 : 0; if (off) { w = h = 44; x = q.x + q.width / 2 - 22; y = off > 0 ? Math.min(q.bottom, innerHeight) - 58 : q.y + head + 10; } }
    }
    const R = this.ring, N = this.note, cls = `${T.boat ? 'round' : ''}${off ? ` way ${off > 0 ? 'down' : 'up'}` : ''}`; if (R.className !== cls) R.className = cls; R.hidden = false; R.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; R.style.width = `${w}px`; R.style.height = `${h}px`;
    const say = off ? '' : tr(T.say || ''); if (say !== this.text) { this.text = N.textContent = say; } N.hidden = !say; if (!say) return;
    const A = T.el?.closest('#strip, #chip, .alert, .card, .route')?.getBoundingClientRect(), nw = N.offsetWidth, nh = N.offsetHeight, bar = ui.$bar.offsetHeight + 2, near = y - nh - 6, up = A && A.y - nh - 6 > bar && A.y > y - 160 ? A.y - nh - 6 : near, below = y + h + 6, high = !T.boat && up > bar; N.style.transform = `translate(${clamp(x + w / 2 - nw / 2, 6, innerWidth - nw - 6).toFixed(1)}px,${(high ? up : Math.min(below, innerHeight - nh - 4)).toFixed(1)}px)`;
  }
  hide() { if (!this.ring.hidden) this.ring.hidden = true; if (!this.note.hidden) { this.note.hidden = true; } }
  // What scrolls around it, and how much of that a head covers that stays in place.
  box(el) { for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n; return null; }
  head(box) { const h = box.id === 'inspector' && box.querySelector('.p-head'); return h ? h.offsetHeight : 0; }
  // The first time something is meant the panel moves to it by itself, slowly enough to be seen. A touch, the wheel or a key stops it.
  begin(T) { this.move = null; if (!T.el || this.shown.has(T.id)) return; this.shown.add(T.id); this.move = { t: 0, el: T.el, top: T.top || null, from: null }; }
  scroll(dt) {
    const M = this.move, box = this.box(M.el); if (!box) { this.move = null; return; } M.t += Math.min(dt, 0.05); if (M.t < WAIT) return;
    if (M.from === null) {
      const q = box.getBoundingClientRect(), r = (M.top || this.T.card || M.el).getBoundingClientRect(), b = M.el.getBoundingClientRect(), head = this.head(box); M.from = box.scrollTop; const room = box.scrollHeight - box.clientHeight;
      if (!M.top && b.y - 40 >= q.y + head && b.bottom + 8 <= Math.min(q.bottom, innerHeight)) { this.move = null; return; }
      M.end = clamp(box.scrollTop + r.y - q.y - head - (M.top ? 6 : 44), 0, room); if (Math.abs(M.end - M.from) < 6) { this.move = null; return; }
    }
    const k = this.ui.app.settings.reduce ? 1 : Math.min(1, (M.t - WAIT) / TIME); box.scrollTop = M.from + (M.end - M.from) * k * k * (3 - 2 * k); if (k >= 1) this.move = null;
  }
}
