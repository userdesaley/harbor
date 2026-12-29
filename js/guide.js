// Shows the way while somebody learns the game: a yellow ring around the thing to press now, with a few words, and a slow scroll to it when it lies further down.
// It only looks at the page and at the rules. What the steps ask is in content.js (GUIDE) and begin.js (STEPS).
import * as D from './data.js';
import { GUIDE } from './content.js';
import { JOBS, lesson, night } from './begin.js';
import { tr } from './lang.js';
import { usd } from './sim.js';

const WAIT = 0.8, TIME = 1.5;
const byKey = (root, key) => root && [...root.querySelectorAll('*')].find(n => n.__key === `${n.localName} ${key}`) || null;
const free = b => !!b && b.getAttribute('aria-disabled') !== 'true' && !b.disabled;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Guide {
  constructor(ui) {
    this.ui = ui; this.clock = 1; this.T = null; this.shown = new Set(); this.move = null; this.text = '';
    this.ring = document.createElement('div'); this.ring.id = 'mark'; this.ring.hidden = true; this.ring.setAttribute('aria-hidden', 'true'); this.note = document.createElement('div'); this.note.id = 'mark-note'; this.note.hidden = true; this.note.setAttribute('aria-hidden', 'true'); document.body.append(this.ring, this.note);
    for (const e of ['pointerdown', 'wheel', 'keydown']) document.addEventListener(e, () => { this.move = null; this.clock = 1; }, { capture: true, passive: true });
    document.addEventListener('click', () => { this.clock = 1; });
  }
  reset() { this.shown.clear(); this.move = this.T = null; this.clock = 1; }

  /* ---------- what to press now: { el } on the page or { boat } in the harbor, say: a few words, id: what is meant, top: what the scroll brings to the top ---------- */
  target() {
    const want = this.want; this.want = null; const T = this.find(); if (this.want !== want) this.ui.dirty = true; return T;
  }
  find() {
    const { ui } = this, { sim, app } = ui, s = sim.s; if (!app.playing || app.photo || ui.dialogs.length || ui.confirm || ui.renaming || app.skipping) return null;
    if (s.hands) return this.first(); if (ui.scene() || app.wheel?.on || s.guide.off || s.guide.step >= GUIDE.length) return null;
    const id = GUIDE[s.guide.step].id, urgent = s.cards.find(c => c.kind === 'urgent'); if (urgent) return this.card(urgent);
    if (app.placement) return this.place(app.placement, id); return this[id]?.() || null;
  }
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
  income() { const { ui } = this, b = ui.sim.s.boats[0]; if (!b || ui.app.following || ui.app.riding) return null; const go = byKey(ui.$chip, 'go'); return b.nav.st === 'berth' ? null : this.seen(go) ? { el: go, id: 'follow', say: 'Watch her on the way' } : null; }
  care() {
    const { ui } = this, { sim } = ui, b = sim.s.boats[0], fuel = !sim.s.guide.fuel; if (!b || (fuel ? sim.whyNotRefuel(b.id) : sim.whyNotRepair(b.id))) return null; if (ui.app.selection?.id !== b.id) return this.boat(b);
    const el = ui.$inspector.querySelectorAll('.meter button')[fuel ? 0 : 1]; return free(el) ? this.panel({ el, id: fuel ? 'refuel' : 'mend', say: fuel ? 'Fill her tank' : 'A worn boat breaks down' }) : null;
  }
  guest() { const c = this.ui.sim.s.cards.find(c => c.key === 'guest'); return c && this.card(c); }
  contract() {
    const { ui } = this, { sim } = ui, C = sim.s.contracts, c = C.active[0]; if (c) return sim.whyNotWorkContract(c.id) ? this.earn(c.route) : this.menu('contracts', 'clients', c.id, 'work', 'Your boats sail for this client');
    const best = C.offers.filter(c => !sim.whyNotAcceptContract(c.id)).sort((a, b) => this.can(b) - this.can(a) || a.need - b.need)[0]; return best ? this.menu('contracts', 'clients', best.id, '.main', this.can(best) ? 'Your boat can do this one' : '') : null;
  }
  can(c) { return this.ui.sim.s.boats.some(b => c.kind === 'catch' ? b.type === 'fishing' : D.BOATS[b.type].routes.includes(c.route)) ? 1 : 0; }
  second() {
    const { ui } = this, { sim } = ui; if (sim.guideShort() > 0) return this.earn();
    const best = Object.keys(D.BOATS).filter(t => !ui.later(D.BOATS[t].tier) && !sim.whyNotBuyBoat(t)).map(t => ({ t, day: sim.estimate(t).perDay || 0 })).sort((a, b) => b.day - a.day)[0];
    return best ? this.menu('build', 'boats', best.t, 'button', `Would earn about ${usd(best.day)} a day`) : this.earn();
  }
  trouble() { return this.earn(); }

  /* ---------- pieces ---------- */
  // Keep the boats earning: the first one that can leave.
  earn(route = null) {
    const { sim } = this.ui, L = sim.s.boats.filter(b => b.nav.st === 'berth' && !b.busy && !b.trip && !b.order.repeat), b = L.find(b => !b.mine) || L[0]; if (!b) return null;
    if (b.mine) { if (this.ui.app.selection?.id !== b.id) return this.boat(b); const el = [...this.ui.$inspector.querySelectorAll('.noskipper .item button')].find(free); return el ? this.panel({ el, id: `hire-${b.id}`, say: 'A skipper sails her for you' }) : null; }
    return this.sail(b, false, route);
  }
  sail(b, first, route = null) {
    const { ui } = this, { sim } = ui; if (!b || b.nav.st !== 'berth' || b.busy || b.trip) return null; const all = sim.quotes(b.id), Q = all.filter(q => !q.why && !q.short && !(q.storm && q.storm.sure)), low = all.some(q => q.short) && (first || !Q.length || route && Q.every(q => q.route !== route)), need = low && !sim.whyNotRefuel(b.id) ? 0 : b.condition < 60 && !sim.whyNotRepair(b.id) ? 1 : -1;      // never send her out with too little in the tank
    if (!Q.length && need < 0) return null; if (ui.app.selection?.id !== b.id) return this.boat(b);
    if (need >= 0) return this.panel({ el: ui.$inspector.querySelectorAll('.meter button')[need], id: `care${need}-${b.id}`, say: need ? 'Repair her first' : 'Fill her tank' });
    const best = first ? Q[0] : Q.find(q => q.route === route) || Q.reduce((a, q) => (q.net[0] + q.net[1]) / q.minutes > (a.net[0] + a.net[1]) / a.minutes ? q : a), el = byKey(byKey(ui.$inspector, best.route), 'send');
    return free(el) ? this.panel({ el, id: first ? 'send' : `send-${b.id}`, top: first ? ui.$inspector.querySelector('.routes') : null, say: first ? 'Send her from here' : 'This trip pays best now' }) : null;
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
    const { ui } = this, { sim } = ui, box = byKey(ui.$alerts, c.id); if (!box || !this.seen(box.querySelector('.a-head'))) return ui.drawer || ui.app.selection ? this.shut() : null; const O = [...box.querySelectorAll('.opt-b')]; if (!O.length) return { el: box.querySelector('.a-head'), id: `head-${c.id}` };
    const i = c.key === 'breakdown' ? [0, 1, 2].find(i => O[i] && !sim.whyNotAnswer(c.id, i)) : 0; return free(O[i]) ? { el: O[i], id: `card-${c.id}`, say: c.key === 'guest' ? 'She pays for the night' : c.key === 'breakdown' ? i < 2 ? 'With a tug she keeps her full pay' : 'Slow, but it costs nothing' : '' } : null;
  }
  // Is the middle of it on the screen, with nothing over it?
  seen(el) { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (!r.width) return false; const x = r.x + r.width / 2, y = r.y + r.height / 2, hit = document.elementFromPoint(x, y); return !!hit && (el.contains(hit) || hit.contains(el)); }

  /* ---------- drawing ---------- */
  frame(dt) {
    this.clock += dt; if (this.clock >= 0.2) { this.clock = 0; let T = null; try { T = this.target(); } catch (e) { console.warn('Harbor: the guide has lost its way.', e); } if (T && !T.el && !T.boat) T = null; if (T && T.id !== this.T?.id) this.begin(T); if (!T) this.move = null; this.T = T; }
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
