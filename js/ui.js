// All panels, cards, tags and dialogs. Panels are described as small trees and patched into the page in place,
// so buttons keep their focus and are never rebuilt under the pointer. Text always goes in as text, never as HTML.
import { CLEANERS } from './cleaners.js';
import * as D from './data.js';
import * as L from './layout.js';
import * as C from './content.js';
import * as B0 from './begin.js';
import { readSave, usd } from './sim.js';
import { legPath } from './nav.js';
import { flat, h, portrait, icon, patchKids, clamp, pct, plus, range, many, listed, hm, hrs, at, dayOf, lower, SIZE, TYPE, place } from './dom.js';
import { Guide } from './guide.js';
import { HUSH, Teller } from './teller.js';
import { murmur } from './murmur.js';
import { Turn } from './turn.js';
import { Till } from './till.js';
import { news } from './news.js';
import { askPanel, guestsTab, rivalPanel, todayBox } from './today.js';
import { galeBox } from './galepage.js';
import { endingBox, lightsBox } from './lightspage.js';
import { lang, languages, setLang, tr } from './lang.js';
import { installed, lever } from './phone.js';
import { fetchFaces } from './faces.js';

// What a building does for the whole harbor. What it does for the dock in front of it is in C.FRONT_TEXT.
const FACTS = {
  fuel: (B, i) => `Fuel is ${pct(B.discount[i])} cheaper. Every guest spends ${usd(B.sales[i])} a day here.`,
  workshop: (B, i) => `Repairs are ${pct(B.discount[i])} cheaper and twice as fast, ${many(B.bays[i], 'boat')} at once.`,
  office: (B, i) => `${B.clients[i]} clients to choose from every morning, and the forecast sees ${B.forecast[i]} hours ahead. Boats can repeat a trip by themselves.`,
  restaurant: (B, i) => `Every guest spends ${usd(B.spend[i])} a day. ${many(B.coveQ[i], 'more good charter')} a day.`,
  warehouse: (B, i) => `Keeps ${B.lots[i]} lots of fish until the price is good.${B.coastQ[i] ? ` ${many(B.coastQ[i], 'more good coastal freight run')} a day${B.oceanQ[i] ? ', and 1 more to the ocean' : ''}.` : ''}`,
  terminal: (B, i) => `Ferries can sail, and cruise ships ask for a berth.${B.gullQ[i] ? ` ${many(B.gullQ[i], 'more good island crossing')} a day.` : ''}`,
  lighttower: B => `No storm catches your boats any more, and they break down ${pct(1 - B.incidents)} less often. In rough sea, passenger trips and freight lose ${pct(1 - B.rough)} less.`, boatyard: B => `New boats cost ${pct(1 - B.buy)} less and refits ${pct(1 - B.refit)} less.`, beachclub: B => `Guests pay and spend ${pct(B.guests - 1)} more.`,
};
const fact = (type, level) => FACTS[type](D.BUILDINGS[type], level - 1), next = (type, level) => `${fact(type, level)}${D.HELP[type] ? ` ${C.frontText(type, level)}.` : ''}`;
const MAIN = Object.keys(D.BUILDINGS);
// Where the first words and the topics of the help lead. The guide then marks the thing itself, when there is one (THING in guide.js).
const SHOW = {
  diary: u => { u.dialog({ name: 'settings' }); u.setTab = 'save'; u.dirty = true; },
  menu: u => u.openMenu(),
  turn: u => { u.closeDrawer(false); u.app.select(null); },
  send: u => u.showBoat(b => !b.mine), care: u => u.showBoat(b => !b.mine), skipper: u => u.showBoat(b => !b.mine), refit: u => { u.fold.add('more'); u.showBoat(b => !b.mine && !b.refit); }, crew: u => u.showBoat(b => b.mine), repeat: u => u.sim.mayRepeat() ? u.showBoat(b => !b.mine && !b.order.repeat) : u.build('buildings'),
  map: u => u.openDrawer('map'), sea: u => u.openDrawer('map'), busy: u => u.openDrawer('map'), trouble: u => u.openDrawer('fleet'), skippers: u => u.openDrawer('fleet'), rescue: u => u.openDrawer('fleet'),
  front: u => u.build('buildings'), office: u => u.build('buildings'), special: u => u.build('buildings'), dock: u => u.build('docks'), project: u => u.build('projects'), investments: u => u.build('projects'), verran: u => u.build('projects'), finale: u => u.build('projects'), buyout: u => u.build('projects'),
  jobs: u => u.openDrawer('clients'), bold: u => u.openDrawer('clients'), aboard: u => u.openDrawer('fleet'), service: u => u.openDrawer('services'), clean: u => u.openDrawer('services'), rocks: u => u.openDrawer('services'), call: u => u.openDrawer('town'), town: u => u.openDrawer('town'), goals: u => u.openDrawer('goals'), exam: u => u.openDrawer('goals'), name: u => u.openDrawer('goals'), stars: u => u.openDrawer('stars'),
  weather: u => u.weather(), rough: u => u.weather(), storm: u => u.weather(), guests: u => u.showGuests(), flag: u => u.sim.s.flag ? u.showRival() : u.build('projects'),
  people: u => u.openDrawer('locals'), finds: u => { u.openDrawer('locals'); u.localTab = 'finds'; u.dirty = true; }, lead: u => u.openDrawer('locals'), money: u => u.openDrawer('money'), loan: u => u.openDrawer('money'), fish: u => u.openDrawer('money'), warehouse: u => u.openDrawer('money'), pace: () => {},
};
const COSTS = { wages: 'wages', upkeep: 'upkeep', fuel: 'fuel', repair: 'repairs', interest: 'bank loan', other: 'other' }, INCOME = { trips: 'Trips', fish: 'Fish', visitors: 'Guests', contracts: 'Contracts' };
const sum = o => { let n = 0; for (const k in o) n += o[k] || 0; return n; };
const UNLOCKS = {
  2: ['Guests ask for a berth every morning, and you may welcome one', 'Small docks 2 and 3, management office and restaurant', 'Second building levels', 'Vivian of Blackwater Marine, who wants your good trips'],
  3: ['Large docks and the first deep quay', 'Service tug, yacht and ferry', 'Warehouse, passenger terminal and one special building', 'An investment on Gull Island', 'Rough sea on some days: far fishing pays most then', 'Weekly wishes of the town, one to choose'],
  4: [`${D.GUESTS.picks[4]} guests a day`, 'Deep quay 2, cargo ships, coastal and ocean freight', 'Third building levels', 'Storms: only fishing boats go out, at a risk', 'A partnership with Port Verran'],
  5: ['Deep quay 3', 'Buying out Blackwater Marine', 'The Grand Harbor, in four stages'],
};
const KEYS = [['Space', 'pause'], ['1 2 3', 'speed'], ['Y', 'Today'], ['B F C G M N L', 'open panels'], ['Tab', 'next alert'], ['W A S D, arrows', 'move'], ['Q E', 'turn'], ['R T', 'tilt'], ['+ -', 'zoom'], ['H', 'whole harbor'], ['O', 'from above'], ['V', 'follow the boat'], ['P', 'photo mode'], ['F3', 'performance'], ['Esc', 'close']];
// The list of requests has a tab for each kind. A name that leads straight to one of them can be opened like a drawer.
const ASKS = [['clients', 'Clients'], ['guests', 'Guests'], ['services', 'Services'], ['town', 'Town'], ['log', 'Log']], ASK_TAB = { contracts: 'clients', clients: 'clients', guests: 'guests', services: 'services', town: 'town' };
const FINGERS = [['One finger', 'moves the view'], ['Two fingers', 'zoom and turn the view'], ['Two fingers up or down', 'tilt the view'], ['A tap', 'chooses a boat, a berth or a building; water, people and the church answer'], ['Two taps', 'go there'], ['A long press on a place', 'sends the chosen boat there'], ['One finger, when you follow a boat', 'looks around her']];
const DRY = { ask: ['Ask me', 'A message asks what the boats there do for the rest of the day.'], other: ['Another trip', 'They sail another trip at full pay, if they can.'], half: ['Half pay', 'They go on for half the pay.'], wait: ['Wait', 'They wait for 06:00.'] };
const RESCUE = { ask: ['Ask me', 'A card stops the clock and asks what to do.'], tow: ['Send a tug', 'Your own tug goes when one is free, otherwise a hired one.'], limp: ['Limp home', 'She comes home at half speed and earns less.'] };
// Four buttons for what is used all the time. The other pages are in the menu at the top; money, stars and weather also open theirs.
const NAV = [['build', 'Build', 'B'], ['fleet', 'Fleet', 'F'], ['contracts', 'Contracts', 'C'], ['map', 'Map', 'M']], MENU = [['today', 'Today', 'Y'], ['locals', 'Locals', 'L'], ['money', 'Money', 'N'], ['note', 'Write a note', ''], ['settings', 'Settings', '']];
const DRAWER_TITLE = { build: 'Build', fleet: 'Fleet', contracts: 'Contracts', goals: 'The next stage', stars: 'Reputation', map: 'Map', money: 'Money', locals: 'Locals', weather: 'Weather' };
const WAITS = { storm: 'Storm: in port', night: 'Waits for 06:00', empty: 'No good trip left', black: 'Waits for Vivian', guard: 'Guards at noon', room: 'Leaves room', rest: 'Rests for Tomas' };   // short, for the Fleet list
const BRIEF = { 'Waiting for the workshop': 'Waits for repair', 'Waiting to come in': 'Waits outside', 'Waiting to leave': 'Waits to leave', 'You are at the wheel': 'You steer her' };
const SHORT = { bay: 'Bay', isle: 'Lighthouse', shoal: 'Inshore', deep: 'Deep sea', cove: 'Charter', gull: 'Island', coast: 'Coast', ocean: 'Ocean', salvage: 'Salvage' };
const LATER = /^\+|^For your|^Promised|free trip/;                              // notes that still hold for the next trip of a boat that is out
const GOOD = /^\+|^For your|^Counts|^Home before|^It goes on|: [1-9]\d0%/, BAD = /^She needs|is damaged|catches|half pay|not be back|breakdown|place of your guard|: [1-9]0%/;
const $ = id => document.getElementById(id);
const QUIET = 9, way20 = ui => { const G = ui.sim.goal(); return G ? Math.floor(ui.way(G) * 20) : 0; };          // seconds without a touch, and the way to the next stage in steps of 5%
const MAX_TAGS = 12, FLOATS = 4, CARD_OPEN = 25;

export class UI {
  constructor(app) {
    this.app = app; this.sim = app.sim; this.dirty = true; this.clock = 0; this.seen = -1; this.held = null;
    this.drawer = null; this.opener = null; this.tab = 'docks'; this.askTab = 'clients'; this.moneyDay = null; this.localTab = 'town'; this.find = null; this.open = new Set(); this.filter = 'all'; this.forBerth = null; this.fleetShown = [];
    this.fold = new Set(); this.confirm = null; this.renaming = null; this.renameWhy = '';
    this.notices = []; this.noticeId = 0; this.openAlert = null; this.alertOrder = []; this.moreAlerts = false;
    this.dialogs = []; this.text = { sure: '', data: '', dataWhy: '' }; this.setTab = 'picture'; this.small = this.tall = this.narrow = false; this.short = false; this.told = false; this.still = 0; this.floats = []; this.todayDue = false; this.time = 0;
    this.v = new app.THREE.Vector3();
    this.teller = new Teller(); this.unseen = new Set(); this.home = new Map(); this.acting = false; this.openFor = 0; this.calm = 0; this.lines = []; this.bubble = null;          // what waits to be told, cards nobody has seen yet, who came home with how much, and how long a card has been open by itself
    const act = () => { this.acting = true; clearTimeout(this.actEnd); this.actEnd = setTimeout(() => { this.acting = false; }, 0); }; for (const n of ['pointerup', 'click', 'change', 'keydown']) window.addEventListener(n, act, true);
    this.queue = []; for (const id of ['scene', 'wheel', 'bar', 'chip', 'alerts', 'inspector', 'drawer', 'strip', 'nav', 'tools', 'toast', 'tip', 'perf', 'dialog', 'live', 'unphoto']) this[`$${id}`] = $(id);
    this.lead = new Guide(this); this.turn = new Turn(this); this.till = new Till(this); this.makeTags(); this.listen();
    this.$unphoto.onclick = () => { if (app.photo) app.togglePhoto(); };
    document.addEventListener('keydown', () => { this.still = 0; }, true); document.addEventListener('pointerdown', e => { this.still = 0; if (this.menuOn && !e.target.closest?.('.menu-box')) this.openMenu(false); this.held = e.target.closest?.('.lever') ? null : e.target.closest?.('.ui') || null; }, true);      // a lever is held for minutes, and the line above it goes on
    const letGo = () => setTimeout(() => { this.held = null; this.dirty = true; }, 0);
    window.addEventListener('pointerup', letGo, true); window.addEventListener('pointercancel', letGo, true);
    document.addEventListener('click', e => { const b = e.target.closest?.('.ui button'); if (b && b.getAttribute('aria-disabled') !== 'true') app.play('click'); }, true);
    this.layout();
  }

  /* ---------- small parts ---------- */
  btn(label, onclick, o = {}) {
    const why = o.why || '';
    return h('button', { key: o.key, class: o.cls || '', 'aria-disabled': why ? 'true' : null, 'aria-pressed': o.pressed === undefined ? null : String(o.pressed), 'aria-expanded': o.expanded === undefined ? null : String(o.expanded),
      'aria-label': o.label || null, title: why || o.title || null, onclick: why ? () => this.refuse(why) : e => { onclick(e); this.dirty = true; } }, o.icon && icon(o.icon), label);
  }
  why(text, key) { return text ? h('p', { class: 'why', key }, text) : null; }
  meter(label, value, part, low, side) {
    return h('div', { class: `meter${low ? ' low' : ''}` }, h('span', { class: 'm-l' }, label), h('span', { class: 'm-v' }, value, low ? ' (low)' : ''), side,
      h('div', { class: 'track', role: 'presentation' }, h('i', { style: `width:${clamp(part * 100, 0, 100).toFixed(1)}%` })));
  }
  head(title, close, extra) { return h('header', { class: 'p-head' }, h('h2', null, title), extra, this.btn('', close, { icon: 'close', cls: 'x', label: `Close ${lower(title)}` })); }
  section(id, title, side, kids) {
    const on = this.fold.has(id);
    return h('section', { class: 'fold', key: `fold-${id}` }, this.btn([h('b', null, title), h('span', null, side)], e => { if (on) this.fold.delete(id); else { this.fold.add(id); this.reveal = e.currentTarget.closest('.fold'); } }, { cls: 'fold-b', expanded: on }), on && h('div', { class: 'fold-in' }, kids()));
  }
  // A button that asks once more before it does something that cannot be undone.
  sure(id, label, question, yes, fn, o = {}) {
    if (this.confirm !== id) return this.btn(label, e => { this.confirm = id; this.reveal = e.currentTarget.closest('.panel, .box'); }, { ...o, key: id });
    return h('div', { class: 'sure', key: `${id}?`, role: 'group' }, h('p', null, question), h('div', { class: 'row' }, this.btn(yes, () => { this.confirm = null; fn(); }, { cls: 'danger' }), this.btn(o.no || 'Keep it', () => { this.confirm = null; })));
  }
  switcher(label, options, value, fn, o = {}) {
    return h('div', { class: 'seg', role: 'group', 'aria-label': label }, options.map(([k, text, why]) => this.btn(text, () => fn(k), { key: String(k), pressed: k === value, why, title: o.titles?.[k] })));
  }
  slider(label, value, min, max, step, text, fn) {
    return h('label', { class: 'slider' }, h('span', null, label), h('output', null, text(value)),
      h('input', { type: 'range', min, max, step, value, 'aria-valuetext': text(value), oninput: e => { const v = +e.target.value; e.target.previousSibling.textContent = tr(text(v)); fn(v); } }));
  }
  put(name, kids, visible = true) {
    const el = this[`$${name}`];
    if (this.held === el && !el.hidden) return;
    if (visible) patchKids(el, flat([kids]));
    if (el.hidden === visible) el.hidden = !visible;
  }

  /* ---------- messages ---------- */
  say(text) { text = tr(text); if (this.$live.textContent === text) this.$live.textContent = ''; this.$live.textContent = text; }
  toast(text, bad = false) { text = tr(text); this.toastLeft = 2.5 + text.length * 0.045; this.$toast.textContent = text; this.$toast.className = `ui${bad ? ' bad' : ''}`; this.$toast.hidden = false; this.say(text); }
  refuse(why) { this.app.diary?.refused(why); this.app.play('error'); this.toast(why, true); return false; }
  onceNoSaving() { if (this.told) return; this.told = true; this.notice({ kind: 'bad', text: 'This browser does not allow saving. Export your harbor from Settings to keep it.', long: true }); }
  // { text, kind: 'info' | 'good' | 'bad' | 'tip', at, key: replaces the notice with the same key, go: function, act: [label, fn], long }
  notice(n) {
    const old = n.key && this.notices.find(q => q.key === n.key);
    const life = n.life || (n.long ? 30 : n.kind === 'tip' ? 14 : n.act ? 12 : clamp(3 + n.text.length * 0.06, 5, 12)); this.teller.told(); this.calm = 0; this.endTalk(); if (n.sound) this.app.play(n.sound);
    if (old) Object.assign(old, n, { left: life }); else this.notices.push({ ...n, id: `n${++this.noticeId}`, left: life });
    if (this.notices.length > 4) { const i = this.notices.findIndex(q => !q.long); this.notices.splice(Math.max(0, i), 1); }
    this.say(n.text); this.dirty = true;
  }
  // News: at once when it answers the player or teaches the game, otherwise when its turn comes. rank and ok: see teller.js.
  tell(n, rank = 2, ok = null) { if (!n.card && (this.direct() || n.key && this.notices.some(q => q.key === n.key))) return this.notice(n); this.teller.offer(n, rank, ok); }
  direct() { return this.acting || !this.app.playing || this.sim.learning(); }
  // What was said or is about to be, by its key or by its words.
  said(key) { return this.notices.find(n => n.key === key) || this.teller.find(n => n.key === key); }
  heard(text) { return this.notices.find(n => n.text === text) || this.teller.find(n => n.text === text); }
  unsay(key) { this.notices = this.notices.filter(n => n.key !== key); this.teller.drop(n => n.key === key); this.dirty = true; }
  // The cards that have been dealt on the page. The rules hold some more that wait for their turn.
  dealt() { return this.sim.s.cards.filter(c => !this.unseen.has(c.id)); }
  deal(id) {
    const c = this.sim.s.cards.find(c => c.id === id); this.unseen.delete(id); this.teller.drop(n => n.card === id); if (!c) return; this.endTalk(); const urgent = c.kind === 'urgent';
    if (urgent || !this.dealt().some(c => c.id === this.openAlert)) { this.openAlert = id; this.openFor = urgent ? -Infinity : 0; }
    this.app.play(urgent ? 'urgent' : 'alert'); this.teller.told(); this.calm = 0; this.say(`${c.title}. ${c.text}`); this.dirty = true;
  }
  closed(id) { this.unseen.delete(id); this.teller.drop(n => n.card === id); if (this.openAlert === id) this.openAlert = null; this.dirty = true; }
  // Is there room for news? The harbor is in sight, the clock runs, and nobody talks, steers or chooses a place.
  free() { const { app } = this; return app.playing && this.sim.speed > 0 && !this.dialogs.length && !this.scene() && !app.wheel?.on && !app.placement && !app.photo && !app.skipping && !(this.small && this.drawer); }
  // On a phone one thing is read at a time: a card that is open, or a message that has not gone yet.
  reading() { return this.small && (this.notices.length > 0 || this.dealt().some(c => c.id === this.openAlert)); }
  // Nothing has happened for a while: somebody in sight says something, a fish jumps, or two boats greet each other. Nothing of it waits for an answer, and the news that follow hardly wait for it.
  quietMoment() {
    const { app, sim } = this, T = app.cam.target, d = app.cam.now.dist, r = Math.random(); if (sim.learning() || app.night) { this.calm = 0; return; }
    const talk = () => app.settings.talk && this.whisper(), fish = () => !app.riding && d < 330 && app.world.jump?.(T.x, T.z, clamp(d / 85, 1, 2.8)), greet = () => { const L = sim.movers().filter(m => ['out', 'back'].includes(m.nav.st) && !m.trip?.trouble && app.fleet.pose(m.id)?.vis).slice(0, 2); if (!L.length) return false; app.audio.greet?.(L.map(m => m.type)); return true; };
    const some = (r < 0.68 ? [talk, fish, greet] : r < 0.88 ? [fish, talk, greet] : [greet, fish, talk]).some(f => f()); this.calm = some ? 0 : HUSH - 6; if (some) this.teller.since = Math.min(this.teller.since, 14);
  }
  // Somebody who can be seen says one line. A boat that is followed speaks first.
  // one: only this person, who has just been touched.
  whisper(one = null) {
    const { app, sim } = this, C = app.camera.position, far = p => Math.hypot(p.x - C.x, p.y - C.y, p.z - C.z), list = [], add = (p, reach, o) => { const d = far(p); if (d < reach && this.clearAt(p, 2)) list.push({ ...o, near: clamp(1.15 - d / reach, 0.1, 1) }); };
    if (one) list.push({ ...one, top: 1.8, person: one, near: 1 });
    else if (app.following || app.riding) { const b = sim.boat(app.selectedBoat); if (b) list.push({ boat: b, near: 1 }); }
    else {
      for (const m of sim.movers()) { const p = app.fleet.pose(m.id); if (p?.vis) add(p, 320, sim.boat(m.id) ? { boat: m } : { visitor: m }); }
      for (const w of (app.world.around?.(app.cam.target.x, app.cam.target.z, 70) || []).sort(() => Math.random() - 0.5).slice(0, 8)) add({ ...w, top: 1.8 }, 120, { person: w });
    }
    const L = murmur(sim, list, this.lines); if (!L) return false; this.lines.push(L.text); if (this.lines.length > 34) this.lines.shift();
    const P = L.place, id = (P.boat || P.visitor)?.id, el = this.$talk, who = L.who || (L.face ? sim.faceName(L.face) : ''); el.replaceChildren(); if (who) { const b = document.createElement('b'); b.textContent = tr(who); el.append(b); } el.append(tr(L.text));
    this.bubble = { t: 0, life: clamp(2.6 + L.text.length * 0.055, 4, 7), lift: id ? 1 : 0.2, up: id ? 27 : 6, at: id ? () => { const p = app.fleet.pose(id); return p?.vis ? p : null; } : () => { const w = P.person.at(); return w && { x: w.x, y: w.y, z: w.z, top: 1.8 }; } };
    app.play('mutter'); return true;
  }
  // Can this point be seen, with no panel and no edge of the screen over it?
  clearAt(p, lift) { if (!this.project(p, lift)) return false; const [bottom, top, left = 0, right = 0] = this.covered(); return this.sx > left + 30 && this.sx < window.innerWidth - right - 30 && this.sy > top + 60 && this.sy < window.innerHeight - Math.max(bottom, this.$nav.offsetHeight) - 24; }
  // On a phone a line of small talk makes room for what comes.
  endTalk() { const B = this.bubble; if (B && this.small) B.life = Math.min(B.life, B.t + 0.4); }
  toSel(a) { return !a ? null : a.boat ? { kind: 'boat', id: a.boat } : a.visitor ? { kind: 'visitor', id: a.visitor } : a.plot !== undefined && a.plot !== null ? { kind: 'plot', id: a.plot } : a.berth ? { kind: 'berth', id: a.berth } : null; }
  goAt(a, select = true) {
    const sel = this.toSel(a); if (!sel || ((a.boat || a.visitor) && !this.sim.mover(sel.id))) return;
    if (select) this.app.select(this.app.resolve(sel));
    if (!this.app.focus(sel) && a.boat) this.app.focusLost(a.boat);
  }

  listen() {
    const { sim, app } = this, on = (n, fn) => sim.on(n, fn); news(this);
    on('change', () => { this.dirty = true; }); on('speed', () => { this.dirty = true; });
    on('reset', () => { this.till.reset(); this.lead.reset(); this.turn.reset(); this.teller.clear(); this.unseen.clear(); this.home.clear(); this.queue.length = 0; this.tale = null; this.notices.length = 0; this.confirm = this.renaming = this.forBerth = null; this.openAlert = null; this.alertOrder = []; for (const f of this.floats) f.id = null; if (app.playing) app.select(null); this.dirty = true; });
    on('morning', () => { if (this.stored('harbor-today') === 'open') { this.todayDue = true; this.morning(); } });
    on('tier', e => { this.dialog({ name: 'tier', data: e }); app.phone?.buzz([40, 60, 40, 60, 120]); });
    on('sold', e => { if (app.selection?.id === e.id) app.select(null); });
    on('scene', () => { this.held = null; this.confirm = null; app.dockView?.(); this.dirty = true; });
    on('step', e => { app.play(e.id === 'hire' || e.id === 'bank' ? 'tier' : 'success'); this.dirty = true; });
    on('landed', e => {
      if (e.route) {
        const n = this.sim.boat(e.id)?.name || 'She', how = !e.hearts && e.towed ? `${n} was hit too often and had to be towed home. ${e.reached ? `${usd(e.pay)} for the trip.` : 'Nobody pays for half a trip.'}` : !e.reached ? `${n} is back without having been there, so nobody pays.` : `${n} is home. ${['A rough trip, and people noticed.', 'Some of the pay is lost.', 'A few scratches cost you a little.', 'Not a scratch, and a little extra for it.'][e.hearts]} ${usd(e.pay)} for the trip.`;
        this.notice({ kind: e.reached && e.hearts > 1 && !e.towed ? 'good' : 'bad', text: `${how}${e.storm ? ' The storm cost you half.' : ''}${e.towed ? e.cost ? ` The tug cost ${usd(e.cost)}.` : ' Your own tug brought you in.' : ''}${e.extra ? ` And ${usd(e.extra)} more, because it was you.` : ''}${e.rep ? ` Reputation -${e.rep}.` : ''}`, long: true }); app.visit({ kind: 'boat', id: e.id }); this.dirty = true; return;
      }
      const text = e.towed ? `Tomas pulls you home. "Everybody needs a rope once." ${e.pay ? `${usd(e.pay)} for the trip.` : ''}` : e.job === 'mia' && !e.pay ? 'Mia jumps ashore and ties the rope herself. After all, she is crew.' : e.job === 'mia' ? 'Mia jumps ashore and pays in coins. Four dollars and a button.' : `${['She is home, more or less.', 'Home, with a few new scratches.', 'Well sailed.', 'Not a scratch. Even Walt looked up.'][e.hearts]} ${usd(e.pay)}${e.tip ? `, with ${usd(e.tip)} as a tip` : ''}.`;
      this.queue.push({ title: 'Back at the dock', text }); app.dockView?.(); this.dirty = true;
    });
    on('handsDone', () => { this.queue.length = 0; this.confirm = null; this.held = null; app.cam.home(); this.dirty = true; });
    on('guide', e => {
      this.dirty = true;
      if (e.id === 'done') this.notice({ kind: 'good', text: C.GUIDE_DONE, long: true, go: () => this.openDrawer('goals') });
      else if (e.id === 'contract' && e.done) this.notice({ kind: 'good', text: `The harbor authority welcomes you with ${usd(C.GUIDE_BONUS)}.` });
      else if (!e.done) app.play('open');
    });
  }
  // Opens what a first word or a topic of the help speaks of, and lets the guide mark the thing itself.
  leads(id) { return !!SHOW[id]; }
  tripName(route) { return this.tall ? SHORT[route] : D.ROUTES[route].label; }          // upright there is room for one word
  showFind(key) {
    this.openDrawer('locals'); this.localTab = 'finds'; this.find = key; this.held = null; this.render(); this.$drawer.querySelector('.album [aria-pressed=true]')?.closest('.card').scrollIntoView({ block: 'nearest' });
  }
  // A job was taken. When a boat that can do it lies at the dock, the view goes to her, with that trip in the line at the bottom; otherwise the page shows how the job goes.
  accepted(id) {
    const { sim, app } = this, c = sim.s.contracts.active.find(c => c.id === id); app.play('open'); const fits = r => c && (c.kind === 'catch' ? !!D.ROUTES[r].lots : r === c.route), b = app.settings.glide && !sim.learning() && sim.waiting().find(b => sim.openTrips(b).some(fits));
    if (!b) return this.openDrawer('contracts'); while (this.dialogs.length && !this.dialogs.at(-1).fixed) this.closeDialog(); this.closeDrawer(false); app.select(null);
    this.turn.id = b.id; this.turn.route = sim.openTrips(b).find(fits); this.turn.begin(); this.turn.look(b); this.notice({ key: 'taken', kind: 'good', text: `${c.title}. ${b.name} can do this job.`, act: ['Undo', () => { if (sim.undoContract(id)) this.toast('The job is given back.'); }], life: 10 });
  }
  show(id) { if (!SHOW[id]) return; SHOW[id](this); this.lead.show(id); this.dirty = true; }
  showBoat(test) { const L = this.sim.s.boats, b = L.find(b => test(b) && b.nav.st === 'berth') || L.find(test) || L[0]; if (!b) return this.build('boats'); this.closeDrawer(false); this.app.visit({ kind: 'boat', id: b.id }); }

  /* ---------- layers: drawer, dialogs, placement, photo ---------- */
  selected() { this.confirm = this.renaming = null; this.short = false; if (this.small && this.app.selection && this.drawer) this.closeDrawer(false); this.$inspector.scrollTop = 0; this.forBerth = null; this.dirty = true; }
  openDrawer(name) {
    const tab = ASK_TAB[name]; if (tab) name = 'contracts';
    if (this.app.wheel?.on) return this.toast('Both hands on the wheel.');
    if (this.sim.s.hands && !['map', 'weather'].includes(name)) return this.toast('First the dock. The rest comes later.');
    if (this.app.placement) this.app.endPlacement();
    const a = document.activeElement; if (!this.drawer) this.opener = a && a.closest?.('.ui') && !a.closest('#drawer') ? a : null;
    const fresh = this.drawer !== name; if (name === 'locals') { this.localTab = 'town'; this.find = null; } const turned = tab && tab !== this.askTab; if (tab) this.askTab = tab; if (fresh) { this.moneyDay = null; this.open.clear(); this.pickFor = null; this.$drawer.scrollTop = 0; this.app.play('open'); }
    if (fresh) this.raised = false; this.drawer = name; this.confirm = null; this.chartKey = ''; this.chartOn = null;
    this.$drawer.setAttribute('aria-label', tr(DRAWER_TITLE[name]));
    this.held = null; this.render(); const body = this.$drawer.querySelector('.d-body'); if ((fresh || turned) && body) body.scrollTop = 0; this.$drawer.focus({ preventScroll: true });
  }
  // Upright: the page over the whole height, or as a sheet with the harbor above it.
  raise(on) { if (this.raised === on) return; this.raised = on; this.dirty = true; }
  closeDrawer(focus = true) {
    if (!this.drawer) return; this.raised = false;
    const name = this.drawer, had = this.$drawer.contains(document.activeElement); this.drawer = null; this.forBerth = null; this.app.fleet.preview(null);
    this.held = null; this.render();
    if (focus && had) (this.opener?.isConnected && !this.opener.closest('[hidden]') ? this.opener : this.$nav.querySelector(`[data-d="${name}"]`))?.focus({ preventScroll: true });
    this.opener = null;
  }
  toggleDrawer(name) { if (this.drawer === name || this.drawer === 'contracts' && ASK_TAB[name] === this.askTab) this.closeDrawer(); else { this.forBerth = null; this.openDrawer(name); } }
  build(tab, berth = null) { this.tab = tab; this.forBerth = berth; this.openDrawer('build'); this.forBerth = berth; this.dirty = true; }

  dialogOpen() { return this.dialogs.length > 0; }
  dialog(d) {
    if (this.dialogs.some(q => q.name === d.name)) return;
    if (this.app.photo) this.app.togglePhoto();
    if (d.name === 'settings') { this.setTab = 'picture'; Object.assign(this.text, { data: '', dataWhy: '', over: '', next: '', sure: '', open: false }); }
    d.back = document.activeElement; this.dialogs.push(d); this.app.hold(); this.held = null; this.confirm = null; this.drawDialog(true);
    if (d.name === 'settings') this.app.play('open');
  }
  closeDialog() {
    const d = this.dialogs.pop(); if (!d) return;
    this.app.unhold(); this.held = null; this.drawDialog(true);
    if (!this.dialogs.length && d.back?.isConnected && d.back !== document.body) d.back.focus({ preventScroll: true });
    this.dirty = true;
  }
  escape() { if (this.menuOn) return this.openMenu(false);
    const { app } = this, d = this.dialogs[this.dialogs.length - 1];
    if (d) { if (!d.fixed) { if (d.onEscape) d.onEscape(); else this.closeDialog(); } return; }
    if (app.photo) return app.togglePhoto(); if (app.placement) return app.cancelPlacement();
    if (this.confirm) { this.confirm = null; this.dirty = true; return; }
    const inDrawer = this.$drawer.contains(document.activeElement);
    if (this.drawer && (inDrawer || !app.selection || this.small)) return this.closeDrawer();
    if (app.selection) { app.select(null); const a = document.activeElement; if (a && this.$inspector.contains(a)) a.blur(); return; }
    if (this.drawer) return this.closeDrawer();
    if (app.following || app.riding) return app.stopFollow();
    document.activeElement?.blur?.();
  }
  // The Back button of a phone. false: nothing was open.
  back() {
    const { app } = this, d = this.dialogs.at(-1); if (this.tale && !d) { this.hush(); this.render(); return true; } if (d?.fixed || (!d && !app.photo && !app.placement && !this.confirm && !this.drawer && !app.selection && (app.wheel?.on || !(app.following || app.riding)))) return false;
    this.escape(); this.render(); return true;
  }
  placing(on) { document.body.classList.toggle('placing', on); if (on) { this.drawer = null; this.hover(null); } this.held = null; this.render(); if (on) this.$strip.focus({ preventScroll: true }); }
  placementCancelled(p) { if (p.from !== null) this.app.select({ kind: 'plot', id: p.from }); else { this.tab = p.mode === 'dock' ? 'docks' : 'buildings'; this.openDrawer('build'); } }
  stripFocus() { return this.$strip.contains(document.activeElement) && document.activeElement !== this.$strip; }
  photoMode(on) { document.body.classList.toggle('photo', on); this.$unphoto.hidden = !on; this.held = null; if (on) { document.activeElement?.blur?.(); this.say('Photo mode. Press P or Escape to leave.'); } this.dirty = true; }
  togglePerf() { this.$perf.hidden = !this.$perf.hidden; this.drawPerf(); }
  nextAlert() {
    const list = [...this.$alerts.querySelectorAll('.a-head')]; if (!list.length || document.body.classList.contains('photo')) return false;
    list[0].focus(); return true;
  }

  /* ---------- page ---------- */
  layout() {
    const rem = this.app.settings.scale / 100, W = window.innerWidth, H = window.innerHeight, w = W / rem, hh = H / rem, cl = document.body.classList, was = this.tall;
    this.small = w < 900 || hh < 500; this.tall = this.small && H > W; this.room = w; this.narrow = this.small && w < 740; this.wide = w >= 1340;
    cl.toggle('small', this.small); cl.toggle('narrow', this.narrow); cl.toggle('tall', this.tall); cl.toggle('flat', this.small && !this.tall); cl.toggle('wide', this.wide && !this.small);
    document.documentElement.style.setProperty('--vh', `${H / 100}px`); this.chartKey = ''; this.dirty = true;                    // a phone browser counts 100vh behind its address bar
    if (was !== this.tall) { this.held = null; if (this.dialogs.length) this.drawDialog(); }
  }
  begin() {
    fetchFaces();
    while (this.dialogs.length) this.dialogs.pop();
    this.held = null; this.notices.length = 0; this.drawer = null; this.openAlert = null; this.todayDue = false; document.body.classList.remove('titled'); this.drawDialog(true); this.dirty = true;
  }
  frame(dt) {
    const { app } = this; this.time += dt; this.clock += dt;
    if (this.toastLeft > 0 && (this.toastLeft -= dt) <= 0) this.$toast.hidden = true;
    if (this.todayDue) this.morning(); this.galeWaits(); this.lightsWait();
    const free = this.free(), told = this.teller.next(dt, free, !this.reading()); if (told) { if (told.card) this.deal(told.card); else this.notice(told); }
    if (!free || this.teller.wait.length) this.calm = Math.min(this.calm, 8); else if ((this.calm += dt) >= (app.following || app.riding ? 26 : HUSH)) this.quietMoment();
    if (this.small && this.openAlert && (this.openFor += dt) > CARD_OPEN && this.openFor < Infinity) { this.openAlert = ''; this.openFor = 0; this.dirty = true; }       // a card nobody answers folds into one line, and the harbor is in sight again
    if (this.notices.length && !this.dialogs.length && !this.alertHover()) { let gone = false; for (const n of this.notices) if (n.ok && !n.ok()) { n.left = 0; gone = true; } else if (!(n.hid || this.small && this.drawer && (n.intro || n.face || n.act || n.acts || n.kind === 'bad')) && (n.left -= dt) <= 0) gone = true; if (gone) { this.notices = this.notices.filter(n => n.left > 0); this.dirty = true; } }
    const changed = this.seen !== this.sim.version || this.sim.speed > 0 || this.notices.length > 0;
    if (this.dirty || (this.clock >= 0.2 && changed) || this.clock >= 1) { this.clock = 0; this.seen = this.sim.version; this.dirty = false; this.render(); }
    this.rest(dt); this.moveTags(dt); this.moveSpot(); this.till.frame(dt); this.lead.frame(dt); this.turn.frame(dt);
  }
  // On a phone what is only looked at now and then goes away while the harbor is left alone, and comes back with the next touch or when it has changed: the stars, the way to the next stage and the button for the view.
  rest(dt) {
    const s = this.sim.s, now = `${Math.round(s.rep / 5)} ${s.tier} ${way20(this)}`; if (now !== this.restAt) { this.restAt = now; this.still = 0; }
    this.still += dt; const free = this.small && this.app.playing && !this.lead.on && !this.sim.learning() && !this.dialogs.length && !this.drawer && !this.menuOn && !this.app.selection && !this.app.wheel?.on, on = free && this.still > QUIET;
    if (on !== !!this.resting) { this.resting = on; document.body.classList.toggle('resting', on); }
  }
  // The last thing used was a finger, which leaves no pointer behind.
  get finger() { return document.body.classList.contains('touch'); }
  alertHover() { return !this.finger && this.$alerts.matches(':hover, :focus-within'); }
  render() {
    const { app, sim } = this, cl = document.body.classList;
    if (this.dialogs.length) this.drawDialog();
    if (!this.$perf.hidden) this.drawPerf();
    if (!app.playing) {
      this.chooseTags(); if (!this.small || this.dialogs.at(-1)?.name !== 'title') return;
      const b = this.$dialog.firstChild, wide = b.offsetWidth; app.cam.setInset(...(this.tall ? [b.offsetHeight, 0] : document.documentElement.dir === 'rtl' ? [0, 0, 0, wide] : [0, 0, wide, 0])); return;                 // the harbor in the part of the screen beside the title
    }
    if (app.selection && !this.exists(app.selection)) { app.select(null); }
    if (app.placement) app.placementCheck();
    const sel = !!app.selection && !app.placement;
    cl.toggle('has-drawer', !!this.drawer); cl.toggle('raised', !!this.drawer && !!this.raised); cl.toggle('has-inspector', sel); cl.toggle('folded', sel && this.small && this.short); cl.toggle('map', this.drawer === 'map' && !sim.s.hands);
    const hands = !!sim.s.hands, talk = this.scene(), wheel = app.wheel?.on; cl.toggle('hands', hands); cl.toggle('guiding', !hands && this.lead.on); cl.toggle('beside', hands && this.small && !this.tall && sim.s.hands.step >= 3 && !talk && !wheel); cl.toggle('steering', !!wheel); cl.toggle('metered', this.metered()); cl.toggle('talk', !!talk); if (talk !== this.lastTalk) { this.lastTalk = talk; if (talk) this.speak(talk); }
    this.put('scene', talk && this.sceneView(talk), !!talk); this.put('wheel', wheel && this.wheelView(), !!wheel && !talk);
    this.put('bar', this.barView()); this.put('nav', this.navView(), !hands && !wheel);
    const chip = hands ? !talk && !wheel && this.stepView() : !talk && !wheel && this.chipView(); this.put('chip', chip, !!chip && !app.placement);
    this.put('alerts', this.alertsView());
    this.put('tools', this.toolsView(), !hands && !wheel);
    this.put('inspector', sel && h('div', { class: 'i-body', key: `${app.selection.kind}-${app.selection.id}` }, this.shortHead(this.inspectorView(app.selection))), sel);
    if (sel && this.short && this.small) document.documentElement.style.setProperty('--fold', `${this.$inspector.offsetHeight}px`);                       // the box of the guide stands above it
    this.put('drawer', this.drawer && this.drawerView(this.drawer), !!this.drawer);
    this.put('strip', app.placement && this.stripView(app.placement), !!app.placement);
    if (this.drawer === 'map') this.drawChart();
    app.cam.setInset(...this.covered());
    if (this.reveal && !this.held) { const el = this.reveal.matches('.fold') ? this.reveal : this.reveal.querySelector('.sure'); el?.scrollIntoView({ block: 'nearest' }); this.reveal = null; }
    this.chooseTags();
  }
  // Pixels at the bottom, the top, the left and the right that panels cover, so that the camera can centre on what is left. The view stays put while only a drawer is open.
  covered() {
    const { app } = this, sel = app.selection && !app.placement, bar = this.$bar.offsetHeight;
    if (this.sheet && !this.raised) { const r = this.$drawer.getBoundingClientRect(); return this.tall ? [window.innerHeight - r.top, bar] : r.left > 8 ? [0, bar, 0, window.innerWidth - r.left] : [0, bar, r.right, 0]; }
    if (this.small) {
      const el = app.placement ? this.$strip : sel && !this.drawer && !this.short ? this.$inspector : document.body.classList.contains('beside') ? this.$chip : null; if (!el) return this.tall && !this.drawer ? [app.wheel?.on ? this.$wheel.querySelector('.pads')?.offsetHeight || 0 : this.sim.s.hands ? Math.max(this.$scene.offsetHeight, this.$chip.offsetHeight) : this.$nav.offsetHeight, bar] : [0, 0];
      if (this.tall) return [el.offsetHeight, bar]; const wide = el.offsetWidth; return document.documentElement.dir === 'rtl' ? [0, bar, wide, 0] : [0, bar, 0, wide];
    }
    if (app.placement) return [this.$strip.offsetHeight, bar];
    if (this.drawer === 'map' && !this.sim.s.hands) return [0, 0];
    return sel && this.drawer ? [window.innerHeight - this.$drawer.getBoundingClientRect().top, bar] : [0, 0];
  }
  // Makes the panel short, so that the harbor can be seen, or long again.
  shorten(on) { this.short = on; this.held = null; this.$inspector.scrollTop = 0; this.dirty = true; }
  shortHead(view) {
    const head = this.small && flat([view])[0]; if (!head || head.tag !== 'header') return view; if (this.tall) head.props.ontouchmove = e => { if (e.cancelable) e.preventDefault(); };
    head.kids.splice(-1, 0, this.btn('', () => this.shorten(!this.short), { key: 'short', cls: 'x', icon: this.tall === this.short ? 'up' : 'down', label: this.short ? 'Show more' : 'Show less', expanded: !this.short }));
    return view;
  }
  // The panel that opens may cover the very thing that was touched: then the view moves there.
  unhide(sel) {
    const { app } = this; if (!this.small || !app.selection) return; this.render(); const v = app.fleet.pose(app.selection.id) ? app.fleet.pose(app.selection.id) : app.world.focusPoint(app.resolve(sel)); if (!v) return;
    const [bottom, top, left = 0, right = 0] = this.covered(), C = app.cam, seen = this.project({ x: v.x, y: v.y, z: v.z, top: 0 }, 1), x = this.sx + C.inset.x - C.insetGoal.x, y = this.sy + C.inset.y - C.insetGoal.y;
    if (!seen || x < left + 24 || x > window.innerWidth - right - 24 || y < top + 30 || y > window.innerHeight - bottom - 10) app.focus(sel);
  }
  // On a small screen a page lies over the whole picture. Then nothing of the harbor has to be drawn, which saves the battery.
  covers() { const d = this.dialogs.at(-1)?.name; return this.small && (!!this.drawer && !(this.sheet && !this.raised) || d === 'today' || d === 'settings'); }
  // Is the page that is open a sheet that leaves a part of the harbor in sight? Upright above it, sideways beside it; not the map, and not where there is no room.
  get sheet() { return this.small && !!this.drawer && (this.tall || !this.narrow) && (this.drawer !== 'map' || !!this.sim.s.hands); }
  exists(sel) { return sel.kind === 'ask' ? this.sim.s.asks.some(a => a.id === sel.id) : sel.kind === 'rival' ? !!this.app.fleet.pose('rival') : sel.kind === 'boat' ? !!this.sim.boat(sel.id) : sel.kind === 'visitor' ? !!this.sim.visitor(sel.id) : true; }

  barView() {
    const { sim, app } = this, s = sim.s, now = sim.wx(), next = sim.forecast().find(b => b.from > s.now && b.state !== now.state), net = sim.netPerDay();
    const W = k => C.WEATHER[k]?.label || k, speed = app.holds ? app.resume : sim.speed, pace = speed || app.lastSpeed;
    const knob = v => this.btn(v ? `${v}x` : '', () => app.setSpeed(v), { key: `s${v}`, pressed: speed === v, icon: v ? null : 'pause', label: v ? `Speed ${v}` : 'Pause', title: v ? `Speed ${v}x` : 'Pause (Space)' });
    const money = this.btn([h('b', { class: s.money < 0 ? 'neg' : '' }, usd(this.till.sum ?? s.money)), h('span', { class: 'opt' }, `${plus(net)}${s.ledger.days.length ? '/day' : ' today'}`)], () => this.toggleDrawer('money'), { cls: 'money two-up', key: 'money', title: 'Money' });
    const when = h('span', { class: 'when', key: 'when' }, h('span', null, `Day ${sim.day()}`), ' ', h('b', null, sim.clock()));
    const gale = sim.galeOn() && now.state !== 'storm' && sim.s.gale, wx = this.btn([icon(gale && this.small ? 'storm' : now.look === 'cloudy' ? 'cloudy' : now.state), h('span', { class: 'two-up' }, h('span', null, W(now.state)), gale ? h('span', { class: 'then' }, `then Great Storm ${dayOf(gale.at) > sim.day() ? 'tomorrow ' : ''}${at(gale.at)}`) : next && h('span', { class: 'then' }, `then ${next.sure === false ? 'maybe ' : ''}${lower(W(next.state))} ${dayOf(next.from) > sim.day() ? 'tomorrow ' : ''}${at(next.from)}`))], () => this.weather(), { cls: 'wx', key: 'wx', label: `Weather: ${W(now.state)}`, title: sim.galeOn() ? 'The Great Storm. Opens the page where you choose what to protect' : 'Weather. Opens the Today page' });
    const speeds = h('div', { class: 'speeds', role: 'group', 'aria-label': 'Speed', key: 'speeds' }, !this.small ? D.SPEEDS.map(knob) : [knob(0), this.btn(`${pace}x`, () => app.setSpeed(speed ? D.SPEEDS[D.SPEEDS.indexOf(pace) + 1] || 1 : pace), { key: 'pace', pressed: speed > 0, label: `Speed ${pace}` })]);      // on a phone one button goes through the speeds
    const menu = s.hands || app.wheel?.on ? this.btn('', () => this.dialog({ name: 'settings' }), { cls: 'menu', key: 'menu', icon: 'menu', label: 'Settings', title: 'Settings' }) : this.menuView();
    // Three groups: what you have, the day, and where it goes. Upright the stars and the way to the next stage stand on a line of their own.
    const fine = this.small && !this.lead.on && !sim.learning() && now.state === 'calm' && (!next || next.from > s.now + 720);
    const zone = (k, ...L) => h('div', { class: `zone ${k}`, key: k }, L);
    return this.tall ? [zone('z-have', money), zone('z-day', when, !fine && wx), zone('z-go', speeds, menu), this.metered() && h('div', { class: 'prog', key: 'prog' }, this.repView(), this.meterView())]
      : [zone('z-have', money, this.repView()), zone('z-day', when, !fine && wx, speeds), zone('z-go', this.meterView(), menu)];
  }
  // The stars and how far the next stage is. Upright they have a line of their own under the bar.
  metered() { return !this.sim.s.hands && !this.app.wheel?.on; }
  starsLine() { return h('span', { class: 'stars', style: `--p:${clamp(this.sim.s.rep, 0, 100)}%`, 'aria-hidden': 'true' }, h('span', null, '\u2605\u2605\u2605\u2605\u2605'), h('span', { class: 'on' }, '\u2605\u2605\u2605\u2605\u2605')); }
  repView() {
    const n = Math.round(this.sim.s.rep), short = this.small && !this.tall;
    return this.btn(short ? h('span', { class: 'one' }, '\u2605 ', String(n)) : this.starsLine(), () => this.toggleDrawer('stars'), { cls: 'rep', key: 'rep', label: `Reputation ${n} of 100. What it does.`, title: `Reputation ${n} of 100. It brings more guests, who pay more` });
  }
  // The share of the way: the goals that are nearest, as many as the stage asks for.
  way(G) { const L = this.nearest(G); return L.reduce((n, i) => n + clamp(i.have / (i.need || 1), 0, 1), 0) / L.length; }
  meterView() {
    const X = this.sim.s.exam, E = X?.on && this.metered() && this.sim.s.contracts.active.filter(c => c.aim === 'exam'); if (E) {
      const p = Math.floor((E.reduce((n, c) => n + clamp(c.have / c.need, 0, 1), 0) + 2 - E.length) / 2 * 100), left = hrs(Math.max(0, X.due - this.sim.s.now));
      return h('button', { type: 'button', class: 'to-next exam', key: 'next-exam', 'aria-pressed': String(this.drawer === 'goals'), 'aria-label': `The test of the town: ${p}% done, ${left} left.`, title: `The test of the town, ${left} left`, onclick: () => this.toggleDrawer('goals') }, h('span', { class: 'n' }, `Test: ${left}`), h('i', { class: 'track' }, h('i', { style: `width:${Math.max(p, 2)}%` })), h('b', null, this.small && !this.tall ? left : `${p}%`));
    }
    const G = this.sim.goal(); if (!G || !this.metered()) return null; const p = Math.min(99, Math.floor(this.way(G) * 100)), done = Math.min(G.need, G.items.filter(i => i.done).length);
    return h('button', { type: 'button', class: 'to-next', key: 'next-stage', 'aria-pressed': String(this.drawer === 'goals'), 'aria-label': `Next: ${G.name}, ${p}% of the way. ${done} of ${G.need} goals done.`, title: `${done} of ${G.need} goals done`, onclick: () => this.toggleDrawer('goals') },
      h('span', { class: 'n' }, `Next: ${G.name}`), h('i', { class: 'track' }, h('i', { style: `width:${Math.max(p, 2)}%` })), h('b', null, `${p}%`));
  }
  openMenu(on = true) { this.menuOn = on; this.held = null; this.dirty = true; if (on) this.app.play('open'); }
  // The pages that are not needed every minute. A dot on the button tells that something is new there.
  menuView() {
    const on = !!this.menuOn, new_ = this.badges(), some = new_.locals, go = k => { this.openMenu(false); if (k === 'today') this.openToday(); else if (k === 'settings') this.dialog({ name: 'settings' }); else if (k === 'note') this.dialog({ name: 'note' }); else this.toggleDrawer(k); };
    return h('div', { class: 'menu-box', key: 'menubox' }, this.btn('', () => this.openMenu(!this.menuOn), { cls: `menu${some ? ' news' : ''}`, key: 'menu', icon: 'menu', expanded: on, label: some ? 'Menu. Something is new.' : 'Menu', title: 'Menu' }),
      on && h('div', { class: 'menu-pop', key: 'pop' }, MENU.filter(([k]) => k !== 'note' || this.app.diary?.on).map(([k, label, key]) => h('button', { key: k, 'data-m': k, onclick: () => go(k) }, icon({ today: 'calm', settings: 'menu', note: 'edit' }[k] || k), h('span', null, label), new_[k] ? h('em', null, String(new_[k])) : key && !this.small && h('kbd', null, key)))));
  }
  // How many requests wait for an answer, by tab.
  asksNew() {
    const { sim } = this, s = sim.s, flag = sim.flag();
    return { clients: sim.jobsTaken() < sim.contractSlots() ? s.contracts.offers.length : 0, guests: (flag && !flag.let && flag.have < flag.n ? 1 : 0) + s.asks.filter(a => a.door && sim.freeBerth(a.size)).length + (s.tomas ? 0 : Math.min(s.picks, s.asks.filter(a => !a.door && sim.freeBerth(a.size)).length)), town: (s.call ? 1 : 0) + (s.wish && !s.wish.pick && s.wish.list.length ? 1 : 0) };
  }
  // The button of the requests opens the tab where somebody waits.
  requests() {
    if (this.drawer === 'contracts') return this.closeDrawer(); const n = this.asksNew(); this.forBerth = null; this.openDrawer(this.sim.learning() ? 'clients' : ['clients', 'guests', 'town'].find(k => n[k]) || 'clients');
  }
  // What is new, for the buttons below and for the menu. On a phone there is room for a number, not for words.
  badges() {
    const { sim } = this, s = sim.s, idle = s.boats.filter(b => b.mine && b.nav.st === 'berth' && !b.busy).length + (sim.learning() ? s.boats.filter(b => !b.mine && sim.status(b.id).key === 'idle').length : sim.waiting().length), free = sim.contractSlots() - sim.jobsTaken(), flag = sim.flag();
    const viv = flag && !flag.let && flag.have < flag.n, asks = this.asksNew().guests - (viv ? 1 : 0);
    const G = sim.goal(), badge = { goals: G ? `${Math.min(G.need, G.items.filter(i => i.done).length)} of ${G.need}` : '', locals: s.sight && !s.sight.seen && this.notices.some(n => n.key === 'sight') ? 'look!' : this.dealt().some(c => c.key === 'tale') ? '1' : '', fleet: idle ? `${idle} idle` : '', contracts: s.call || s.wish && !s.wish.pick && s.wish.list.length || free > 0 && s.contracts.offers.some(c => c.aim) ? 'choose 1' : viv ? 'Vivian' : asks ? many(asks, 'guest') : s.contracts.active.length === 1 ? `${Math.floor(s.contracts.active[0].have)} of ${s.contracts.active[0].need}` : s.contracts.active.length ? `${s.contracts.active.length} jobs` : free > 0 && s.contracts.offers.length ? `${s.contracts.offers.length} new` : '' };
    const jobs = s.contracts.active, brief = this.small && { goals: G ? `${Math.min(G.need, G.items.filter(i => i.done).length)}/${G.need}` : '', locals: badge.locals && badge.locals !== '1' ? '!' : badge.locals, fleet: idle || '', contracts: ['choose 1', 'Vivian'].includes(badge.contracts) ? '!' : asks ? asks : jobs.length === 1 ? pct(jobs[0].have / jobs[0].need) : jobs.length || (badge.contracts ? s.contracts.offers.length : '') };
    return brief || badge;
  }
  press(k) { if (k === 'contracts' && !this.sim.learning()) this.requests(); else this.toggleDrawer(k); }
  navView() {
    const badge = this.badges(), brief = this.small && badge;
    if (brief) return NAV.map(([k, label]) => h('button', { key: k, 'data-d': k, 'aria-pressed': String(this.drawer === k), onclick: () => this.press(k) }, icon(k), h('span', null, label), brief[k] ? h('em', null, String(brief[k])) : null));
    return NAV.map(([k, label, key]) => h('button', { key: k, 'data-d': k, 'aria-pressed': String(this.drawer === k), onclick: () => this.press(k), title: `${label} (${key})` }, icon(k), h('span', null, label), badge[k] ? h('em', null, badge[k]) : h('kbd', null, key)));
  }
  // For fingers, what the keys H and O do, and full screen when the browser was left with its address bar.
  toolsView() {
    const { app } = this, P = app.phone, B = (key, icon, label, fn, o) => this.btn('', fn, { key, icon, label, title: label, ...o });
    return [P?.canFull && !P.isFull && this.small && B('full', 'full', 'Full screen', () => P.full(true)), app.playing && !app.cam.atHome && B('home', 'home', 'Whole harbor', () => { app.select(null); app.home(); })];
  }
  /* ---------- the beginning: who speaks, what to do, the wheel ---------- */
  // The line on the screen: what somebody answered, the end of a trip, a chapter that is being told, or the next line of the beginning.
  scene() { const t = this.tale; return this.app.playing && !this.app.photo ? this.queue[0] || (t ? t.lines[t.at] : this.sim.sceneLine()) : null; }
  // Listens to a chapter, line by line. The clock stands still meanwhile, and the last line asks.
  hear(id) {
    const { app, sim } = this, c = sim.s.cards.find(c => c.id === id), lines = c ? C.linesOf(sim, c) : []; if (!lines.length || this.tale) return;
    const P = this.guestCard()?.id === id && app.world.meetPoint(), F = app.from; if (P) { app.world.hurry(); if (!F || F.moves !== app.cam.moves) app.lookFrom(P); this.framing = 3; }                    // the view goes there while the story begins, and stays when it is there already
    lines.at(-1).ask = id; this.tale = { id, who: c.ctx.who, from: this.comesFrom(c), title: c.title, lines, at: 0, told: false }; this.closeDrawer(false); app.select(null); app.hold(); this.held = null; this.dirty = true;
  }
  // Somebody with a story waits on the quay. The card leads there, and a press on the person opens it. Who calls or writes is heard at once.
  guestCard() { const c = this.dealt().find(c => c.key === 'tale'); return c && !C.scene(c).far && this.app.world.ready ? c : null; }
  meet(id) {
    const { app } = this, c = this.guestCard(); if (c?.id !== id) return this.hear(id); app.world.meet(c.ctx.who, false, ...this.comesFrom(c)); const P = app.world.meetPoint(); if (!P) return this.hear(id);
    this.openAlert = ''; this.closeDrawer(false); app.world.hurry(); app.lookFrom(P); this.framing = 3;
  }
  // The berth of the boat that brought her, if one did, and who of a couple comes, if not both.
  comesFrom(c) { return [c.ctx.berth || null, C.scene(c)?.comes || null]; }
  // How soon there is more to hear of what a skipper has just told.
  moreOf() { const L = this.sim.s.lead; return L ? L.due < this.sim.nextMorning() ? 'You will hear more of this today.' : 'You will hear more of this tomorrow.' : ''; }
  meetText(who) { return who === 'marta' ? 'Meet the man from the bank' : `Meet ${this.sim.faceName(who)}`; }
  tellSpot() { const c = this.guestCard(); if (c) { this.app.play('click'); this.hear(c.id); } }
  // The longest free stretch in the middle of the screen, from top to bottom in pixels.
  strip() {
    const x = innerWidth / 2, H = innerHeight; let best = [0, 0], from = 0;
    for (let y = 2; y < H + 4; y += 4) { const e = y < H && document.elementFromPoint(x, y); if (e && (e.tagName === 'CANVAS' || e.closest('#spot'))) continue; if (y - from > best[1] - best[0]) best = [from, y]; from = y + 4; }
    return best;
  }
  // A mark stands over whoever waits on the quay with a story, and a press on either opens it.
  moveSpot() {
    if (!this.app.world.meet) return; if (this.framing && !--this.framing) { const P = this.app.world.meetPoint(); if (P) this.app.frameOn(P, this.strip(), !!this.tale); }      // once the page is drawn, so that nothing lies over the head
    const next = this.sim.s.lead?.who; if (next && next !== this.expects) this.app.world.expect(this.expects = next);                    // her figure is here before she is
    const { app } = this, el = this.$spot, T = this.tale, c = !T && this.guestCard(), on = app.playing && (c || T && app.world.meetPoint()); app.world.meet(on ? (c ? c.ctx.who : T.who) : '', !!T, ...(c ? this.comesFrom(c) : T?.from || []));
    const open = c && app.playing && !app.photo && !app.placement && !this.scene() && !this.dialogs.length && !(this.small && this.drawer), M = open && app.world.meetPoint(true), Q = M ? Math.hypot(M.x - app.camera.position.x, M.y - app.camera.position.y, M.z - app.camera.position.z) : 1e9;
    this.spot = null; if (!M || Q > 260 || !this.project({ ...M, top: 0 }, 0)) { if (!el.hidden) el.hidden = true; return; }
    const y0 = this.sy, up = this.project({ ...M, top: M.tall }, .15) ? this.sy : y0 - 20; this.spot = { x: this.sx, y: (y0 + up) / 2, r: clamp(1300 / Q, 26, 90) }; if (el.hidden) el.hidden = false; el.style.transform = `translate(${this.sx.toFixed(1)}px,${Math.min(up, y0 - 14).toFixed(1)}px) translate(-50%,-100%)`;
  }
  atSpot(x, y) { const S = this.spot; return !!S && Math.hypot(x - S.x, y - S.y) < S.r; }
  putOff(id, days) { const c = this.sim.s.cards.find(c => c.id === id); if (!c || !this.sim.postpone(id, days)) return; if (this.tale) this.hush(); this.app.play('click'); this.toast(`${this.sim.faceName(c.ctx.who)} comes back ${days === 1 ? 'tomorrow' : `in ${days} days`}.`); this.held = null; this.dirty = true; }
  hush() { if (!this.tale) return; this.tale = null; this.queue.length = 0; this.app.unhold(); this.app.lookBack(); this.held = null; this.dirty = true; }
  sceneNext(i = 0) {
    const { sim, tale: t } = this; if (this.queue.length) { this.queue.shift(); if (t?.told && !this.queue.length) this.hush(); }
    else if (t) { if (!t.lines[t.at].ask) t.at++; else { if (sim.whyNotAnswer(t.id, i)) return; t.told = true; sim.answer(t.id, i); if (!this.queue.length) this.hush(); } }
    else { const L = sim.sceneLine(); if (!L) return; const said = sim.next(i); if (said) this.queue.push({ who: L.who, name: L.name, text: said }); }
    this.app.play('click'); this.held = null; this.dirty = true; this.render();
  }
  sceneKey(code) { const L = this.scene(); if (!L) return; const n = L.ask ? this.sim.cardOptions(this.sim.s.cards.find(c => c.id === L.ask)).length : L.options?.length || 0, i = code.startsWith('Digit') ? +code.slice(5) - 1 : 0; if (n > 1 ? code.startsWith('Digit') && i < n : !code.startsWith('Digit')) this.sceneNext(i); }
  speak(L) { const who = L.name || (L.who ? this.sim.faceName(L.who) : ''); this.say(`${who ? `${who}: ` : ''}${L.text}`); this.app.play(L.letter ? 'open' : L.who === 'vivian' || L.name === 'A voice on the radio' ? 'radio' : L.who ? 'word' : 'open'); }
  sceneView(L) {
    const { sim, tale: t } = this, who = L.name || (L.who ? sim.faceName(L.who) : L.letter ? 'A letter' : L.title || ''), O = L.options, face = L.who || (L.letter ? L.face : t?.who), c = L.ask && sim.s.cards.find(c => c.id === L.ask);
    return h('div', { class: `s-body${L.letter ? ' letter' : L.who ? '' : ' told'}`, key: L.text }, face && portrait(face), h('div', { class: 's-text' }, who && h('b', null, who), h('p', null, L.text), L.gain && h('p', { class: 'gain' }, icon('good'), L.gain), L.hearts !== undefined && this.hearts(L.hearts),
      c ? h('div', { class: 'asks' }, sim.cardOptions(c).map((o, i) => { const why = sim.whyNotAnswer(c.id, i); return h('div', { key: `o${i}` }, this.btn([h('b', null, o.label, o.cost ? `, ${usd(o.cost)}` : ''), sim.note(c, o) && h('span', null, sim.note(c, o))], () => this.sceneNext(i), { why, cls: 'opt-b' }), this.why(why)); }), null)
      : h('div', { class: 'row' }, O ? O.map((o, i) => this.btn(o[0], () => this.sceneNext(i), { key: `o${i}`, cls: O.length === 1 ? 'main' : '' })) : this.btn('Go on', () => this.sceneNext(), { key: 'next', cls: 'main', title: 'Space' })), t && !t.told && this.btn('Another day', () => this.putOff(t.id, 1), { key: 'later', cls: 'later', title: 'They come back tomorrow' })));
  }
  hearts(n) { return h('span', { class: 'hearts', role: 'img', 'aria-label': `${n} of 3 hearts` }, [0, 1, 2].map(i => h('i', { key: `h${i}`, class: i < n ? 'on' : '' }, '\u2665'))); }
  // What the boat waits for at the dock, with the time it ends.
  readyView() {
    const { sim } = this, R = sim.readiness(); if (!R) return null; const left = R.at === null ? null : R.at - sim.s.now;
    return h('div', { class: `ready r-${R.kind}`, key: 'ready' }, icon(R.kind === 'refit' ? 'repair' : R.kind), h('div', null, h('b', null, R.text), left !== null && h('span', null, `Next trip from ${sim.at(R.at)}, in ${hm(left)}`), R.part !== null && h('div', { class: 'track' }, h('i', { style: `width:${clamp(R.part * 100, 0, 100).toFixed(1)}%` }))));
  }
  // Fuel and condition of the first boat, while you still look after her yourself.
  careView() {
    const { sim, app } = this, b = sim.s.boats[0], G = sim.gauge(b), L = B0.open(sim), F = sim.whyNotRefuel(b.id), P = sim.whyNotRepair(b.id), T = D.BOATS[b.type], fc = sim.refuelCost(b.id), pc = sim.repairCost(b.id);
    return h('div', { class: 'care', key: 'care' },
      this.meter('Fuel', `${Math.round(G.fuel)} of ${D.tankOf(b)} L`, G.fuel / D.tankOf(b), G.fuel < 25, this.btn(fc ? `Refuel ${usd(fc)}` : b.fuel < D.tankOf(b) - 0.5 ? 'Refuel for free' : 'Refuel', () => { if (sim.refuel(b.id)) app.play('build'); }, { cls: `small${L === 'fuel' ? ' main' : ''}`, why: F, key: 'rf' })),
      this.meter('Condition', `${Math.round(G.condition)}%`, G.condition / 100, G.condition < 60, this.btn(pc ? `Repair ${usd(pc)}` : 'Repair', () => { if (sim.repair(b.id)) app.play('build'); }, { cls: `small${L === 'repair' ? ' main' : ''}`, why: P, key: 'rp' })));
  }
  stepView() {
    const { sim, app } = this, H = sim.s.hands, T = B0.STEPS[H.step], late = B0.night(sim), days = (H.due - sim.s.now) / 1440, sure = this.confirm === 'skiphands';
    if (sure) return h('div', { class: 'guide', key: 'sure' }, h('p', null, 'Skip the beginning? Nell sails for you at once, and you start with a small harbor and no debt.'), h('div', { class: 'row' }, this.btn('Skip it', () => { this.confirm = null; sim.skipHands(); }, { key: 'y', cls: 'main' }), this.btn('Keep playing', () => { this.confirm = null; }, { key: 'n' })));
    const L = B0.lesson(sim), blue = B0.open(sim), jobs = Object.entries(B0.JOBS).filter(([k, j]) => H.step >= j.from && (j.only === undefined || j.only === H.step));
    return h('div', { class: 'guide steps', key: 'step' }, h('p', null, h('b', null, `Step ${H.step + 1} of ${B0.STEPS.length}. `), L === 'fuel' ? 'First refuel Sandpiper. Without fuel she goes nowhere.' : L === 'repair' ? 'First repair Sandpiper. A worn boat breaks down at sea.' : T.goal, !L && T.earn && h('span', { class: 'sub' }, ` You have ${usd(Math.min(T.earn, H.earned))}.`), !L && ['fuel', 'repair', 'sleep'].includes(blue) ? h('span', { class: 'sub' }, ` ${B0.notYet(sim, 'trip')}`) : !L && T.do && sim._needMoney(T.cost) && h('span', { class: 'sub' }, ` ${sim._needMoney(T.cost)}`)),
      this.readyView(), H.step >= 3 && this.careView(),
      h('div', { class: 'row' }, T.do && this.btn([T.do, T.cost > 0 && h('b', null, ` ${usd(T.cost)}`)], () => { sim.work(); app.play('build'); }, { key: 'do', cls: blue === 'do' ? 'main' : '', why: sim.whyNotWork() }),
        late ? this.btn('Sleep until morning', () => { sim.sleep(); }, { key: 'sleep', cls: blue === 'sleep' ? 'main' : '', why: sim.whyNotSleep() }) : jobs.map(([k, j]) => this.btn([j.label, k !== 'mia' && h('b', null, ` about ${usd(B0.jobPay(H, k))}`)], () => app.wheel?.start(k), { key: k, cls: blue === 'trip' && !sim.whyNotSail(k) ? 'main' : '', why: sim.whyNotSail(k), title: j.text }))),
      h('p', { class: 'sub foot' }, H.step < 7 && `The bank wants ${usd(1000)} ${days < 1 ? 'today' : `in ${Math.ceil(days)} days`}. `, h('button', { class: 'link', key: 'skip', onclick: () => { this.confirm = 'skiphands'; this.dirty = true; } }, 'Skip the beginning')));
  }
  wheelView() {
    const { app } = this, W = app.wheel, I = W.info();
    return [h('div', { class: 'w-info', key: 'info' }, h('b', null, I.text), I.hold !== null ? h('i', { class: 'hold', key: 'hold' }, h('i', { style: `width:${Math.round(I.hold * 100)}%` })) : null,
      h('div', { class: 'row' }, I.hearts !== null && this.hearts(I.hearts), h('span', null, `${I.left} m`), h('span', null, `${I.speed} knots`), I.fuel !== null && h('span', { key: 'fuel', class: I.low ? 'neg' : '' }, `Fuel ${I.fuel} L${I.low ? ' (low)' : ''}`), !I.towed && h('span', { class: 'sub keys', key: 'keys' }, 'W go, S back, A and D turn'), !app.riding && this.btn([icon('eye'), 'Back to the boat'], () => W.ride(), { key: 'back', cls: 'main small', title: 'Puts the view behind the boat again (V)' }), I.towed ? this.btn('Skip to the dock', () => W.skip(), { key: 'skip', cls: 'main small' }) : I.fuel === null ? this.btn('Call for a tow', () => W.tow(), { key: 'tow', cls: 'quiet small', title: 'Tomas pulls you home. Half the pay.' }) : this.towBtn(W, I))),
      !I.towed && h('div', { class: 'pads', key: 'pads' }, lever(W, 'turn', 'Turn', '\u25c0', '\u25b6'), lever(W, 'go', 'Engine', '\u25b2', '\u25bc'))];
  }
  towBtn(W, I) {
    const { sim } = this, b = sim.boat(sim.helm?.boat); if (!b) return null; const own = C.CARDS.breakdown.tug(sim);
    return this.btn(own ? 'Call your tug' : `Call a tug, ${usd(sim.towCost(b, I.dry))}`, () => W.tow(), { key: 'tow', cls: I.dry ? 'main small' : 'quiet small', title: I.dry ? null : 'She is pulled home. You are paid only if you were at your place.' });
  }
  // While the clock stands still a line says so, and its button starts it. After coming back it stands alone, so that nobody wonders why nothing moves.
  chipView() {
    const line = this.lineView(); if (!this.halted()) { if (this.sim.speed) this.looking = false; return line; }
    const { app } = this, first = this.looking, halt = h('div', { class: `halt${first ? ' first' : ''}`, key: 'halt', role: 'status' }, icon('pause'), h('span', null, h('b', null, 'The clock is stopped.'), first && h('small', null, 'No boat sails until you start.')), this.btn(first ? 'Open the harbor' : 'Go on', () => app.setSpeed(app.lastSpeed || 1), { key: 'run', cls: 'main', icon: 'play' }));
    return !line || first ? halt : h('div', { class: 'halts', key: 'halts' }, halt, line);
  }
  halted() { const { app, sim } = this; return app.playing && !sim.speed && !app.holds && !app.autoSpeed && !app.skipping && !app.photo && !app.aboard && !this.dialogs.length && !(this.small && app.selection) && !(this.lead.calm && this.lead.look === 'pace'); }
  lineView() {
    const { sim, app } = this, g = sim.s.guide, sheet = this.small && !!app.selection && (this.tall || this.narrow || !this.short);        // beside an open panel it has to be small
    if (!app.skipping && this.lead.calm && this.lead.look) return this.lookBox(this.lead.look, sheet);
    if (!app.skipping && !g.off && g.step < C.GUIDE.length) {
      const G = C.GUIDE[g.step], go = this.lead.waits ? this.aheadGo() : this.guideGo(), at = C.GUIDE.findIndex(x => x.id === 'contract');
      const line = !sheet && !(this.small && app.selection) && sim.lined() && this.turn.view(), box = h('div', { class: `guide${sheet ? ' line-only' : ''}`, key: 'guide' }, h('p', null, h('b', null, `Step ${g.step + 1} of ${C.GUIDE.length}. `), sim.guideText()), !sheet && this.readyView(), (go || !sheet) && h('div', { class: 'row' }, go && this.btn(go[0], go[1], { key: this.lead.waits ? 'ahead' : 'go', cls: `main${sheet ? ' small' : ''}`, why: go[2], title: go[3] }), !sheet && this.sure('skip', 'Skip guide', g.step <= at ? `Skip the guide? You lose the ${usd(C.GUIDE_BONUS)} you get for step ${at + 1}. You can read everything under Settings, Help.` : 'Skip the guide? You can read everything under Settings, Help.', 'Skip it', () => sim.skipGuide(), { cls: 'quiet', no: 'Keep the guide' })));
      return line ? h('div', { class: 'halts', key: 'taught' }, box, line) : box;                         // from the step that teaches it on, the line stands under the box
    }
    if (app.aboard) return this.aboardView();
    if (app.skipping) return this.btn([icon('info'), h('span', null, this.finger ? 'Skipping ahead. Tap here to stop.' : 'Skipping ahead. Click to stop.')], () => app.endSkip(), { cls: 'next', key: 'skip' });
    const home = sim.allHome() && sim.isNight(), storm = sim.allHome() && ['storm', 'guard'].includes(sim.allHeld()), sleep = home && this.btn('Skip to morning', () => app.toDawn(), { cls: 'main', key: 'sleep', why: sim.whyNotDawn(), title: 'Runs the clock fast until 06:00. It stops when something needs you.' });
    // Everybody is home in the evening: what tomorrow brings, and the button that leads there.
    if (home && !app.night && !this.dealt().length && !sim.waiting().length) return h('div', { class: 'row', key: 'hint' }, this.btn([icon('night'), h('span', null, `Tomorrow: ${sim.tomorrow()[0].text}`)], () => this.openToday(), { cls: 'next', key: 'next' }), sleep);
    if (app.night) return h('div', { class: 'row', key: 'hint' }, this.btn([icon('info'), h('span', null, this.finger ? 'Nothing to decide, so the night runs fast. A touch slows it down.' : 'Nothing to decide, so the night runs fast. Any key or click slows it down.')], () => {}, { cls: 'next', key: 'next' }), sleep);
    if (this.small && app.selection && !app.night) return null;                                         // a panel is open: the line would only say it twice
    const text = sim.hint(this.unseen), turn = !sheet && !sim.s.cards.some(c => c.kind === 'urgent') && !sim.s.boats.some(b => b.mine && b.nav.st === 'berth' && !b.busy) && this.turn.view(); if (turn) return app.selection?.id === this.turn.id ? null : turn;
    const wait = storm && !sim.whyNotSkip(), G = sim.goal(); if (!text) return null;
    const mate = G && text.startsWith('Next:') && this.mate(), goal = G && text.startsWith('Next:'); if (goal && !mate && !wait && !sleep) return null;      // the meter at the top says it
    return h('div', { class: 'row', key: 'hint' }, !(goal && (mate || wait)) && this.btn([icon('info'), h('span', null, text)], () => this.nextStep(), { cls: 'next', key: 'next' }), mate && this.btn('Sail along', () => app.along(mate.id), { key: 'along', cls: 'along', title: `Goes out with ${mate.name}` }), wait && this.btn('Skip ahead', () => app.skip(), { cls: 'main', key: 'ahead', title: 'Runs the clock fast until a boat can leave or something needs you' }), sleep);
  }
  // While everybody is out one can go with them: the boat that has left last and can be seen.
  mate() { const { app, sim } = this; return sim.isNight() ? null : sim.s.boats.filter(b => ['out', 'work'].includes(b.nav.st) && b.trip && !b.trip.trouble && !b.trip.helps && app.fleet.pose(b.id)?.vis).sort((a, b) => (a.nav.st === 'work') - (b.nav.st === 'work') || b.nav.t0 - a.nav.t0)[0] || null; }
  aboardView() {
    const { app, sim } = this, b = sim.boat(app.aboard); if (!b) return null; const n = sim.waiting().length, st = sim.status(b.id), home = b.trip ? sim._readyAt(b) - D.BOATS[b.type].turn : 0;
    return h('div', { class: 'row', key: 'aboard' }, h('div', { class: 'next told', key: 'where' }, h('span', null, h('b', null, `${b.name}: ${lower(st.text)}. `), n ? `${many(n, 'boat')} ${n > 1 ? 'wait' : 'waits'} for you in the harbor.` : b.nav.st !== 'berth' && home > sim.s.now ? `Home at ${sim.at(home)}.` : '')), this.btn('Back to the harbor', () => app.ashore(), { key: 'ashore', cls: 'main' }));
  }
  // The line comes from sim.hint(); this opens the place where it can be done.
  nextStep() {
    const { sim, app } = this, s = sim.s, idle = s.boats.filter(b => sim.status(b.id).key === 'idle'), urgent = s.cards.find(c => c.kind === 'urgent'), flag = sim.flag();
    if (urgent) { this.openAlert = urgent.id; if (urgent.at) this.goAt(urgent.at, false); this.render(); this.nextAlert(); }
    else if (!s.boats.length) this.build('boats'); else if (s.contracts.active.some(c => sim.contractIdle(c))) this.openDrawer('contracts'); else if (sim.waiting().length) { const b = this.turn.boat(); this.app.visit({ kind: 'boat', id: b.id }); } else if (idle.length) this.showIdle();
    else if (this.dealt().length) { this.openAlert = this.dealt()[0].id; this.openFor = 0; this.render(); this.nextAlert(); }
    else if ((flag && !flag.let && flag.have < flag.n) || (!s.tomas && s.asks.some(a => (a.door || s.picks > 0) && sim.freeBerth(a.size))) || sim.allHeld()) { if (flag && !flag.let && flag.have < flag.n) this.showRival(); else if (sim.allHeld()) this.openToday(); else this.showGuests(); }
    else if (sim.jobsTaken() < sim.contractSlots() && s.contracts.offers.length) this.openDrawer('contracts'); else this.toggleDrawer('goals');
  }
  // Something to look at while the boats are out (LOOKS). The button opens it, and the other one closes the box for good.
  lookBox(k, sheet) {
    const { sim, app } = this, L = C.LOOKS[k], b = this.lead.out() || sim.s.boats[0], say = t => typeof t === 'function' ? t(b.name, sim.goal()?.need) : t, small = sheet ? ' small' : '';
    const go = { follow: () => { if (app.selection?.id !== b.id) app.select({ kind: 'boat', id: b.id }); if (!app.following) app.toggleFollow(); }, map: () => this.openDrawer('map'), weather: () => this.weather(), goals: () => this.openDrawer('goals') }[k];
    return h('div', { class: `guide look${sheet ? ' line-only' : ''}`, key: 'look' }, h('p', null, h('b', null, 'Meanwhile. '), say(this.finger && L.touch || L.text)), h('div', { class: 'row' }, go && this.btn(say(L.go), go, { key: 'go', cls: `main${small}` }), sheet && go ? this.btn('', () => this.lead.learn(), { key: 'ok', icon: 'close', cls: 'x', label: 'Got it' }) : this.btn('Got it', () => this.lead.learn(), { key: 'ok', cls: `${go ? 'quiet' : 'main'}${small}` })));
  }
  // Nothing to do but wait: the button that runs the clock until there is. [label, what it does, why not, title]
  aheadGo() {
    const { sim, app } = this, s = sim.s, now = s.now, title = 'Runs the clock fast. It stops when something needs you.'; if (sim.allHome() && sim.isNight()) return ['Skip to morning', () => app.toDawn(), sim.whyNotDawn(), title];
    const out = s.boats.filter(b => b.nav.st !== 'berth').sort((a, b) => sim._readyAt(a) - sim._readyAt(b))[0], busy = s.boats.find(b => b.busy), left = this.lead.left(), text = out ? s.boats.length < 2 ? 'Skip until she is back' : `Skip until ${out.name} is in port` : sim.wx().state === 'storm' ? 'Skip until the storm is over' : busy ? `Skip until ${busy.name} is ready` : 'Skip ahead';
    return left < 30 ? null : [text, () => app.ahead(), sim.whyNotAhead(), title];
  }
  // Only when she cannot be seen from here: the view goes to her, and there the guide marks the boat herself. Everything else is marked where it stands.
  guideGo() { const { app } = this, b = this.sim.boat(this.lead.want); return b ? [`Show ${b.name}`, () => { this.closeDrawer(false); app.stopFollow(); app.select(null); app.focus({ kind: 'boat', id: b.id }); }] : null; }

  /* ---------- alerts ---------- */
  alertsView() {
    const { sim } = this, ids = new Map();
    const cards = this.dealt().sort((a, b) => (b.kind === 'urgent') - (a.kind === 'urgent') || a.from - b.from), all = [...cards.map(c => ({ id: c.id, card: c })), ...[...this.notices].reverse().map(n => ({ id: n.id, n }))];
    for (const a of all) ids.set(a.id, a);
    // While the pointer or the focus is on the alerts nothing changes place; new ones join at the end.
    const order = this.alertHover() ? [...this.alertOrder.filter(i => ids.has(i)), ...all.map(a => a.id).filter(i => !this.alertOrder.includes(i))] : all.map(a => a.id);
    this.alertOrder = order;
    if (this.openAlert && !ids.has(this.openAlert)) this.openAlert = null;
    if (!this.openAlert && cards.length && this.openAlert !== '') this.openAlert = cards[0].id;
    // A phone has room for one thing that is open. A card in one line leaves room for the newest message under it.
    const max = this.small ? cards.length && !cards.some(c => c.id === this.openAlert) ? 2 : 1 : 4, hide = !this.moreAlerts && order.length > max, first = this.small ? [cards.find(c => c.id === this.openAlert)?.id || cards[0]?.id, all.find(a => a.n)?.id].filter(Boolean).slice(0, max) : [...order].sort((a, b) => !!ids.get(b).card - !!ids.get(a).card).slice(0, max - 1), show = hide ? order.filter(i => first.includes(i)) : order;
    for (const n of this.notices) n.hid = !show.includes(n.id);                                      // a first word behind a card waits until it can be read
    const sheet = this.tall && !!this.app.selection && !this.short;                                  // the panel leaves room for the title only
    return [show.map(id => { const a = ids.get(id); return a.card ? this.cardView(a.card, !sheet) : this.noticeView(a.n); }),
      (hide || (this.moreAlerts && order.length > max)) && this.btn(hide ? `${order.length - show.length} more` : 'Show fewer', () => { this.moreAlerts = !this.moreAlerts; }, { key: 'more', cls: 'more', expanded: this.moreAlerts })];
  }
  cardView(c, canOpen) {
    const by = c.ctx.by, who = by ? `k:${by}` : this.sim.cardFace(c), { sim, app } = this, urgent = c.kind === 'urgent', open = canOpen && this.openAlert === c.id, left = Math.max(0, c.until - sim.s.now), total = Math.max(1, c.until - c.from);
    return h('article', { class: `alert ${urgent ? 'urgent' : 'decision'}${who ? ' person' : ''}`, key: c.id },
      h('button', { class: 'a-head', 'aria-expanded': String(open), onclick: () => {
        this.openFor = -Infinity; if (!canOpen) { this.drawer = null; app.select(null); this.openAlert = c.id; } else this.openAlert = open ? '' : c.id;
        if (!open && c.at) this.goAt(c.at, false); this.dirty = true; } }, who && !open ? portrait(who, 'small') : icon(urgent ? 'warn' : 'ask'), h('b', null, c.title), h('span', null, hm(left))),
      open && h('div', { class: 'a-body' }, h('p', { class: who ? 'says' : '' }, who && portrait(who), h('span', null, who && h('b', null, sim.faceName(who)), by ? C.leadOf(c.ctx.who, c.ctx.step).text : c.text)), c.key === 'tale' ? [this.btn(this.guestCard()?.id === c.id ? this.meetText(c.ctx.who) : 'Hear them out', () => this.meet(c.id), { key: 'hear', cls: 'main' }), h('div', { class: 'put-off', key: 'off' }, h('span', null, 'Put it off:'), this.btn('Until tomorrow', () => this.putOff(c.id, 1), { key: 'd1' }), this.btn('In 3 days', () => this.putOff(c.id, 3), { key: 'd3' }))] : sim.cardOptions(c).map((o, i) => {
        const why = sim.whyNotAnswer(c.id, i);
        return h('div', { key: `o${i}` }, this.btn([h('b', null, o.label, o.cost ? `, ${usd(o.cost)}` : ''), sim.note(c, o) && h('span', null, sim.note(c, o))], () => { sim.answer(c.id, i); }, { why, cls: `opt-b${i === c.fallback ? ' fall' : ''}` }), this.why(why));
      }), !sim.whyNotPass(c.id) && this.btn('Not interested', () => sim.pass(c.id), { key: 'pass', cls: 'quiet small', title: 'Closes this. Nothing happens.' }), h('p', { class: 'fine' }, urgent && app.autoSpeed > 0 && !sim.speed && 'The clock waits for your answer. ', c.key === 'tale' ? 'You can also call them from the page of the locals.' : c.key === 'moment' || c.key === 'rare' ? 'If you do nothing, the moment passes.' : `If you do nothing: ${lower(c.options[c.fallback]?.label || 'nothing happens')}.`)),
      h('div', { class: 'timer' }, h('i', { style: `width:${(left / total * 100).toFixed(1)}%` })));
  }
  noticeView(n) {
    const go = n.go || (n.at && this.toSel(n.at) ? () => this.goAt(n.at) : null), I = { good: 'good', bad: 'warn', tip: 'info' }[n.kind] || 'info';
    return h('article', { class: `alert note ${n.kind || 'info'}`, key: n.id },
      h('button', { class: 'a-head', onclick: () => { this.drop(n); go?.(); } }, n.face ? portrait(n.face) : n.art ? h('i', { class: 'art', art: n.art }) : icon(n.icon || I), h('span', { class: 'n-text' }, n.who && h('b', null, n.who), n.face ? `\u201c${n.text}\u201d` : n.text, n.gain && h('small', { class: 'gain' }, n.gain))),
      this.btn('', () => this.drop(n), { icon: 'close', cls: 'n-x', key: 'x', label: 'Close this message' }), n.acts ? h('div', { class: 'n-acts', key: 'acts' }, n.acts.map(([t, fn]) => this.btn(t, () => { this.drop(n); fn(); }, { key: t }))) : n.act ? this.btn(n.act[0], () => { this.drop(n); n.act[1](); }, { cls: 'n-act' }) : null);
  }
  drop(n) { this.notices = this.notices.filter(q => q !== n); this.dirty = true; }

  /* ---------- inspector ---------- */
  inspectorView(sel) { return this[{ boat: 'boatView', visitor: 'visitorView', berth: 'berthView', dock: 'dockView', plot: 'plotView', dest: 'destView', finale: 'finaleView', ask: 'askView', rival: 'rivalView' }[sel.kind]](sel.id); }
  close() { this.app.select(null); }
  askView(id) { return askPanel(this, id); }
  rivalView() { return rivalPanel(this); }
  // Turns to the guests outside the breakwater, or to Vivian.
  asker() { const { sim } = this, s = sim.s; return s.tomas ? s.asks.find(a => a.door) : s.asks.find(a => (a.door || s.picks > 0) && sim.freeBerth(a.size)); }
  // She has got her berth. On to the next boat that asks, as long as one more may come in; then the view goes back to where it was.
  welcomed(v) {
    const { app } = this, next = this.asker(); if (!app.settings.glide || this.sim.learning()) return app.select(v ? { kind: 'visitor', id: v.id } : null);
    app.select(null); if (next && app.fleet.pose(next.id)) this.turn.next({ kind: 'ask', id: next.id }); else { if (v && app.fleet.pose(v.id)?.vis) app.focus({ kind: 'visitor', id: v.id }, 1.4); this.turn.back(4); }
  }
  showGuests() { this.openDrawer('guests'); }
  showRival() { this.closeDrawer(false); if (this.app.fleet.pose('rival')) this.app.visit({ kind: 'rival', id: 'rival' }); else this.openDrawer('guests'); }

  // Good trips waiting at a place: a full dot is there to take, an empty one grows back.
  dots(q) {
    if (q.black) return h('span', { class: 'dots' }, h('i', { class: 'flag' }));
    const n = Math.min(q.free, 12), t = `${many(q.free, 'trip')} at full pay left`; return h('span', { class: 'dots', role: 'img', 'aria-label': t, title: t }, Array.from({ length: Math.min(12, Math.max(q.max, n)) }, (_, i) => h('i', { class: i >= n ? '' : 'on' })));
  }
  // What stands in front of a dock and what that is good for, in words.
  frontLines(dock) {
    const { sim } = this, P = sim.s.plots, name = lower(D.DOCKS[dock].label);
    return D.FRONT[dock].map(i => { const p = P[i], t = p && D.BUILDINGS[p.type]; return h('p', { key: `f${i}`, class: p?.level && C.FRONT_TEXT[p.type] ? 'ok' : '' }, p?.level && C.FRONT_TEXT[p.type] ? [icon('good'), h('span', null, h('b', null, `${t.label}. `), `${C.frontText(p.type, p.level)}.`)] : p ? `${t.label} on plot ${i + 1}${p.level ? ' does nothing for this dock' : ' is being built'}.` : `Plot ${i + 1} in front of ${name} is empty. A building there would help the boats here.`); });
  }
  // What a storm does to a boat that is out now.
  stormText(b) {
    const { sim } = this, t = b.trip, w = sim.stormAhead(); if (b.nav.st === 'berth' || !t) return '';
    if (!t.guard && sim._braves(t.route) && !sim._immune(b)) return t.caught ? 'She works through the storm.' : w && !t.trouble && sim._readyAt(b) - D.BOATS[b.type].turn >= w.from ? `The storm at ${sim.at(w.from)} finds her at work. She is paid in full, but one boat in three is damaged.` : '';
    if (t.caught) return `The storm has caught her. She brings home ${pct(D.STORM.pay)} of her pay.`; if (!w || t.trouble || sim._immune(b)) return '';
    const home = sim._readyAt(b) - D.BOATS[b.type].turn; return home < w.from - 360 ? '' : home < w.from ? `Home at about ${sim.at(home)}, before the storm at ${sim.at(w.from)}.` : `The storm at ${sim.at(w.from)} will catch her: she would bring home ${pct(D.STORM.pay)} of her pay.${sim.whyNotRecall(b.id) ? '' : ' Recall brings her home now, for a small part of it.'}`;
  }
  // Another trip of hers that is home before the storm, as one more sentence, or ''.
  shorter(b) {
    const { sim } = this, r = sim._able(b).find(r => !sim._orderRoutes(b).includes(r) && !sim.whyNotSend(b.id, r) && !sim._whyWait(b, r) && sim.quote(b.id, r).net[0] > 0); if (!r) return '';
    const t = C.tripName(r); return ` ${t[0].toUpperCase()}${t.slice(1)} would bring her home in time.`;
  }
  // Why she lies at the dock, and what ends it.
  waitText(b) {
    const { sim } = this, s = sim.s, O = b.order, k = sim.held(b), route = b.trip?.route || (D.ROUTES[O.route] ? O.route : D.BOATS[b.type].routes[0]), q = sim.sea(route), storm = sim.forecast().find(w => w.state === 'storm'), hand = 'Press Send to';
    if (!s.hands && !b.trip && !b.busy && b.nav.st === 'berth' && (b.fuel < 1 || b.condition < 15)) return b.fuel < 1 ? 'Her tank is empty. Refuel her before the next trip.' : 'She is too worn to sail. Repair her before the next trip.';
    if (b.mine && !s.hands) return b.nav.st !== 'berth' || b.busy ? '' : sim.steers(b) ? 'She has no skipper. Take the wheel yourself, or hire one who sails for you.' : 'She stays in port until you hire a skipper.';
    if (!k) return sim.status(b.id).key !== 'idle' ? '' : sim.needs(b) === 'repair' ? `Below ${O.repairAt}% she waits until you repair her. A repair contract does it for you.` : sim.needs(b) ? 'Her tank is too empty for the next trip. Refuel her. A fuel contract does it for you.' : !sim.mayRepeat() ? 'She has no orders. Press Send at one of her trips.' : O.repeat ? `Repeat is on, but ${b.condition < 15 ? 'she is too worn' : 'her tank is empty'} and there is no money for it.` : 'She has no orders. Send her once, or turn on Repeat.';
    return { storm: storm && storm.from <= s.now ? `${D.ROUTES[route].pax ? 'Passenger boats stay' : 'Boats on Repeat wait'} in port in a storm. It is over at ${sim.at(storm.to)}.` : `The storm at ${storm ? sim.at(storm.from) : 'sea'} would catch her on the way. She waits until it is over.${this.shorter(b)}`,
      night: 'Passengers sleep now. She leaves at 06:00.',
      empty: `No good trip is left today. New ones come at 06:00. ${hand} go for half pay.`, black: `Vivian is there until ${sim.at(q.black || s.now)}. Choose another trip, or let her wait.`, guard: `She waits for noon, to meet Vivian at ${sim.flag()?.place}.` }[k];
  }
  tripCard(b, q) {
    const { sim, app } = this, id = b.id, R = D.ROUTES[q.route], S = sim.sea(q.route), on = this.repeats(b) === q.route, now = b.trip && !b.trip.helps && !b.trip.guard && b.trip.route === q.route, out = !!b.trip || b.nav.st !== 'berth', away = out || !!b.busy, own = sim.steers(b), no = own ? sim.whyNotSteer(id, q.route) : q.why;
    if (R.tier > sim.s.tier) return h('div', { class: 'route off', key: q.route }, h('div', { class: 'r-top' }, h('b', null, R.label), h('span', null, `Opens at ${D.TIERS[R.tier].name}`)));
    const job = R.lots && sim.s.contracts.active.some(c => c.kind === 'catch'), list = out ? q.notes.filter(t => LATER.test(t)) : q.notes, bad = list.filter(t => BAD.test(t)), rest = list.filter(t => !BAD.test(t)).map(t => t.replace(/^Home at .*, before/, 'Home before')); const dry = b.fuel < 1, worn = b.condition < 15, care = away ? '' : dry && worn ? 'She needs fuel and a repair' : dry ? 'She needs fuel' : worn ? 'She needs a repair' : ''; if (care) bad.unshift(care); if (job) rest.unshift('Counts for your contract');
    const hour = sim.s.now / 60 % 24, night = R.pax && (hour < D.PAX_HOURS[0] || hour >= D.PAX_HOURS[1]);
    return h('div', { class: `route${no && !away ? ' off' : ''}${now ? ' now' : ''}`, key: q.route, onpointerenter: () => app.showPath(id, q.route), onfocusin: () => app.showPath(id, q.route) },
      h('div', { class: 'r-top' }, h('b', null, q.label), h('b', { class: !now && q.net[1] < 0 ? 'neg' : '' }, now ? 'Under way' : out && q.storm?.sure ? '' : range(q.net))),
      h('div', { class: 'r-line' }, this.dots(S), h('span', null, away ? `About ${hm(q.minutes)}` : night ? 'Leaves at 06:00' : `Home at ${sim.at(q.home)}`), !away && h('span', { class: `r-fuel${q.short ? ' neg' : ''}` }, `Fuel ${Math.round(sim._fuelUse(b, q.route))} L${q.short ? ' (low)' : sim.tight(b, q.route) ? ' (no reserve)' : ''}`)),
      !now && h('ul', { class: 'notes' }, [...bad, ...rest].slice(0, 3).map(t => h('li', { key: t, class: BAD.test(t) ? 'bad' : GOOD.test(t) ? 'good' : '' }, t))),
      h('div', { class: 'row' }, !away && this.btn(own ? 'Take the wheel' : 'Send', () => own ? app.wheel?.take(id, q.route) : this.send(id, q.route), { key: 'send', why: no, cls: own ? 'main' : '', ...(!own && { label: C.SEND_LABEL[q.route] }) }), !b.mine && this.repeatBtn(b, q.route, on)), !away && !(b.mine && !own) && !dry && b.condition >= 15 && this.why(no));
  }
  // What she repeats, or ''. 'either' means her one trip when she has only one.
  repeats(b) { const able = D.BOATS[b.type].routes.filter(r => D.ROUTES[r].tier <= this.sim.s.tier), o = b.order; return !o.repeat || !this.sim.mayRepeat() ? '' : o.route === 'either' && able.length < 2 ? able[0] : o.route; }
  repeatBtn(b, route, on) {
    const { sim } = this; if (!sim.mayRepeat()) return null; const w = on ? '' : sim.whyNotSetOrder(b.id, { route, repeat: true });
    return this.btn(on ? 'Repeat is on' : 'Repeat', () => sim.setOrder(b.id, on ? { repeat: false } : { route, repeat: true }), { key: 'rep', pressed: on, icon: 'repeat', why: w, label: route === 'either' ? 'Repeat either trip' : `Repeat ${lower(D.ROUTES[route].label)}`, title: on ? 'Click to stop' : null });
  }
  // One press for the whole round: repair, fuel and the trip she made last. Not while the guide teaches the single steps.
  againBtn(b) {
    const { sim } = this, away = b.nav.st !== 'berth' || !!b.trip; if (b.mine || away || sim.learning() || this.repeats(b)) return null; const small = { key: 'again', cls: 'wide again' };
    if (b.then) return h('div', { key: 'ready', class: 'again-on' }, h('span', null, `Then she leaves: ${lower(D.ROUTES[b.then].label)}.`), this.btn('Cancel', () => sim.unprepare(b.id), { cls: 'small quiet', key: 'no' }));
    const r = sim.jobRoute(b) || sim.lastRoute(b), q = sim.careFor(b, r), what = q.repair && q.fuel ? 'Repair, refuel and send' : q.repair ? 'Repair and send' : q.fuel ? 'Refuel and send' : r === b.order.route ? 'Send again' : 'Send her', why = sim.whyNotPrepare(b.id, r);
    return h('div', { key: 'ready' }, this.btn([h('b', null, what, q.cost > 0 && `, ${usd(q.cost)}`), h('span', null, `${D.ROUTES[r].label}, ${many(Math.max(0, Math.floor(sim.sea(r).free)), 'good trip')} left`)], () => { if (sim.prepare(b.id, r)) this.turn.sent(b.id, true); }, { ...small, cls: 'wide again main', why }), this.why(why));
  }
  boatView(id) {
    const { sim, app } = this, s = sim.s, b = sim.boat(id), T = D.BOATS[b.type], st = sim.status(id), trip = b.trip && !b.trip.helps ? b.trip : null, out = b.nav.st !== 'berth';
    const why = { fuel: sim.whyNotRefuel(id), repair: sim.whyNotRepair(id) }, card = b.trip?.trouble && s.cards.find(c => c.at?.boat === id && c.kind === 'urgent'), flag = sim.flag(), guards = flag?.boats.includes(id);
    const naming = this.renaming === id, save = () => {
      let v = this.$inspector.querySelector('#boat-name')?.value ?? ''; if (v === tr(b.name)) v = b.name; this.renameWhy = sim.whyNotRename(id, v);
      if (!this.renameWhy) { sim.rename(id, v); this.renaming = null; } this.dirty = true;
    };
    const title = naming ? h('div', { class: 'naming', key: 'naming' }, h('input', { type: 'text', id: 'boat-name', maxlength: 20, 'aria-label': 'Name of the boat', value: tr(b.name),
      onkeydown: e => { if (e.key === 'Enter') save(); else if (e.key === 'Escape') { e.preventDefault(); this.renaming = null; this.dirty = true; } } }), this.btn('Save', save, { cls: 'main' }))
      : this.btn([b.name, icon('edit')], () => { this.renaming = id; this.renameWhy = ''; this.held = null; this.render(); const i = $('boat-name'); if (i) { i.focus(); i.select(); } }, { cls: 'name', key: 'name', title: 'Rename', label: `${b.name}. Rename.` });
    const routes = sim.quotes(id), able = T.routes.filter(r => D.ROUTES[r].tier <= s.tier), order = b.order, G = sim.gauge(b), tank = G.fuel / D.tankOf(b), again = this.againBtn(b), wait = again && st.key === 'idle' ? '' : this.waitText(b) || this.stormText(b);
    return [
      h('header', { class: 'p-head', key: 'head' }, title, this.btn('', () => this.close(), { icon: 'close', cls: 'x', label: 'Close details' })),
      naming && this.why(this.renameWhy, 'rw'),
      h('p', { class: 'sub', key: 'sub' }, `${T.label}, ${lower(place(b.berth))}${b.lentUntil ? `. Lent by the harbor authority for ${hm(b.lentUntil - s.now)} more` : ''}`),
      h('div', { class: `state s-${st.key}`, key: 'state' }, h('b', null, st.text), h('span', null, st.left ? `${hm(st.left)} left` : ''), st.part !== null && st.part !== undefined && h('div', { class: 'track' }, h('i', { style: `width:${clamp(st.part * 100, 0, 100).toFixed(1)}%` })), wait && h('p', null, wait)),
      card && this.btn('Decide what to do', () => { this.openAlert = card.id; if (this.small) app.select(null); requestAnimationFrame(() => this.nextAlert()); }, { cls: 'danger wide', key: 'decide' }),
      guards && h('div', { class: 'state', key: 'guard' }, h('p', null, `On guard at ${flag.place} at noon ${flag.at - s.now > 720 ? 'tomorrow' : 'today'}. She earns nothing that morning.`), this.btn('Take her off guard', () => sim.guard(id, false), { cls: 'small', why: sim.whyNotGuard(id, false) })),
      again,
      h('div', { class: 'meters', key: 'meters' }, this.meter('Fuel', `${Math.round(G.fuel)} of ${D.tankOf(b)} L`, tank, sim.fuelLow(b.busy ? { ...b, fuel: G.fuel } : b), this.btn(sim.refuelCost(id) ? `Refuel ${usd(sim.refuelCost(id))}` : b.fuel < D.tankOf(b) - 0.5 ? 'Refuel for free' : 'Refuel', () => sim.refuel(id), { cls: 'small', why: why.fuel, key: 'rf' })),
      this.meter('Condition', `${b.trip && b.nav.st !== 'berth' ? G.condition.toFixed(1) : Math.round(G.condition)}%`, G.condition / 100, G.condition < 60, this.btn(sim.repairCost(id) ? `Repair ${usd(sim.repairCost(id))}` : 'Repair', () => sim.repair(id), { cls: 'small', why: why.repair, key: 'rp' }))),
      h('section', { class: 'routes', key: 'routes', onpointerleave: () => app.showPath(null) }, h('h3', null, out || trip ? 'Next trips ' : 'Trips ', h('span', null, 'pay after fuel and wear')), routes.map(q => this.tripCard(b, q)),
        able.length > 1 && !b.mine && sim.mayRepeat() && h('div', { class: `route both${order.repeat && order.route === 'either' ? ' now' : ''}`, key: 'either' }, h('p', null, h('b', null, 'Either trip. '), `${D.ROUTES[able[0]].label} while there is a good one to spare, otherwise ${lower(D.ROUTES[able[1]].label)}.`), this.repeatBtn(b, 'either', order.repeat && order.route === 'either')),
        order.repeat && sim.mayRepeat() && h('div', { key: 'below', class: 'field' }, h('span', null, 'Stops for a repair below'), this.switcher('Stops for a repair below', [40, 60, 80].map(v => [v, `${v}%`]), order.repairAt, v => sim.setOrder(id, { repairAt: v })))),
      h('div', { class: 'row', key: 'look' }, this.btn(app.following ? 'Stop following' : 'Follow', () => app.toggleFollow(), { pressed: app.following, title: 'Follow (V)' }), this.btn(app.riding ? 'Stop the ride' : 'Ride along', () => app.toggleRide(), { pressed: app.riding }),
        (out || trip) && this.btn('Recall', () => sim.recall(id), { why: sim.whyNotRecall(id), title: 'She turns round and brings home what is on board' })),
      b.mine ? h('section', { class: 'noskipper', key: 'skipper' }, h('h3', null, 'No skipper yet'), this.skipperView(b)) : this.section('skipper', 'Skipper', `${b.skipper.name}, level ${b.skipper.level}`, () => this.skipperView(b)),
      this.section('more', 'More', 'Refit, berth, sale', () => [this.section('refit', 'Refit', [b.refit, b.big && 'tank'].filter(Boolean).map(k => C.REFITS[k].label).join(', ') || 'None', () => [h('p', { key: 'one' }, 'One lasting improvement. A new one replaces the old one. The bigger tank comes on top of it.'), Object.entries(C.REFITS).map(([k, r]) => {
        const w = sim.whyNotRefit(id, k);
        return h('div', { class: 'item', key: k }, h('b', null, r.label), h('p', null, r.text), b.refit === k || (k === 'tank' && b.big) ? h('p', { class: 'ok' }, 'Installed') : [this.btn(`Install, ${usd(sim._refitCost(b, k))}`, () => sim.refit(id, k), { why: w }), this.why(w)]);
      })]),
      this.section('berth', 'Berth', place(b.berth), () => {
        const own = b.berth.split('.')[0], docks = [...new Set(sim.freeBerths(T.size).map(q => q.split('.')[0]))].filter(d => d !== own);
        return [this.frontLines(own), docks.length ? docks.map(d => { const to = sim.freeBerths(T.size).find(q => q.startsWith(`${d}.`)), w = sim.whyNotMoveBoat(id, to); return h('div', { key: d, class: 'item' }, h('b', null, D.DOCKS[d].label), this.frontLines(d), this.btn('Move her here', () => sim.moveBoat(id, to), { why: w, label: `Move to ${lower(D.DOCKS[d].label)}` }), this.why(w)); }) : h('p', null, 'No other dock has a free berth of this size.')];
      }),
      this.section('sell', 'Accounts and sale', plus(Math.round(b.earned - b.spent)), () => {
        const w = sim.whyNotSellBoat(id), n = usd(sim.resale(id));
        return [h('p', null, `${many(b.trips, 'trip')}, earned ${usd(b.earned)}, spent ${usd(b.spent)}. Upkeep ${usd(T.upkeep)} a day.`), this.sure(`sell-${id}`, `Sell for ${n}`, b.mine ? `Sell ${b.name} for ${n}?` : `Sell ${b.name} for ${n}? Her skipper leaves too.`, 'Sell her', () => { const name = b.name; if (sim.sellBoat(id)) { app.select(null); this.toast(`${name} is sold for ${n}.`); } }, { why: w }), this.why(w)];
      })]),
    ];
  }
  send(id, route) { if (this.sim.send(id, route)) { this.app.showPath(null); this.say(`${this.sim.boat(id).name}: ${D.ROUTES[route].label}.`); this.turn.sent(id, true); } }
  skipperView(b) {
    const { sim } = this, seen = c => portrait(`k:${c.name}`, 'left'), k = b.skipper, next = [0, 0, 6, 15, 30, 50][k.level + 1], sides = c => h('ul', { class: 'sides' }, c.trait && h('li', { class: 'good', key: 'plus' }, h('b', null, `+ ${C.TRAITS[c.trait].label}`), h('span', null, C.TRAITS[c.trait].text)), c.flaw && h('li', { class: 'bad', key: 'minus' }, h('b', null, `− ${C.FLAWS[c.flaw].label}`), h('span', null, C.FLAWS[c.flaw].text)));
    const far = D.BOATS[b.type].routes.filter(r => D.ROUTES[r].tier <= sim.s.tier).at(-1) || D.BOATS[b.type].routes[0], hits = c => h('p', { key: 'hits' }, sim.clean() ? 'Hits nothing at sea while the cleaning contract runs.' : `Hits something at sea on about ${pct(D.HIT.chance[c.level] * (D.ROUTES[far].far ? D.HIT.far : 1))} of the trips. Experience helps.`);
    return [b.mine ? h('p', { key: 'none' }, sim.steers(b) ? 'You steer her yourself. A skipper sails for you and learns with every trip.' : 'She is too big to steer alone. Hire somebody to sail her.') : [h('p', { class: 'says' }, seen(k), h('span', null, `Wage ${usd(sim.wage(b.id))} a day.`)), sides(k), hits(k)], b.mine ? null : next ? h('p', null, `Experience ${k.xp.toFixed(1)} of ${next} for level ${k.level + 1}. Each level earns ${pct(D.SKILL.pay)} more a trip.`) : h('p', null, 'Highest level reached.'),
      h('h4', null, 'For hire today'), sim.s.crew.length ? null : h('p', null, 'Nobody. New candidates come at 06:00.'),
      sim.s.crew.map(c => {
        const w = sim.whyNotHire(b.id, c.id), cost = sim.hireCost(b.id, c.id), hire = () => sim.hire(b.id, c.id), label = `Hire for ${usd(cost)}`;
        return h('div', { class: 'item', key: c.id }, h('b', null, h('span', { class: 'named' }, seen(c), `${c.name}, level ${c.level}`)), sides(c), h('p', null, b.mine ? `Wage ${usd(cost / 5)} a day.` : `Wage ${usd(cost / 5)} a day. Replaces ${k.name}, level ${k.level}.`),
          !b.mine && (k.level >= 2 || k.trait) ? this.sure(`hire-${c.id}`, label, `${k.name}, level ${k.level}, leaves for good. Hire ${c.name}?`, label, hire, { why: w, no: `Keep ${k.name.split(' ')[0]}` }) : this.btn(label, hire, { why: w }), this.why(w));
      })];
  }
  visitorView(id) {
    const { sim, app } = this, v = sim.visitor(id), here = v.nav.st === 'berth', n = here && v.leaveAt ? Math.max(1, Math.ceil((v.leaveAt - sim.s.now) / 1440)) : Math.round(v.stay / 1440);
    return [this.head(v.name, () => this.close()), h('p', { class: 'sub' }, `${TYPE(v.type)}, your guest at ${lower(place(v.berth))}`),
      h('div', { class: 'state' }, h('b', null, here ? 'At the dock' : v.nav.st === 'out' ? 'Leaving' : 'Sailing in'), h('span', null, v.nav.st === 'out' ? '' : here ? `${many(n, 'night')} left` : `stays ${many(n, 'night')}`)),
      v.gift && h('p', { class: 'ok', key: 'gift' }, icon('good'), v.gift === 'rep' ? `She brought ${lower(C.giftText(v.gift))}.` : `While she lies here: ${lower(C.giftText(v.gift))}.`),
      v.happy ? h('p', { class: 'ok', key: 'happy' }, icon('good'), v.wish ? `She lies where she wished to: ${lower(C.WISHES[v.wish])}. So she paid ${pct(D.GUESTS.happy - 1)} more, and counts as a happy guest.` : 'She is happy here, and counts as a happy guest.') : v.wish && h('p', { key: 'happy' }, `She wished for: ${lower(C.WISHES[v.wish])}. She did not get it, so she paid the plain fee.`),
      h('dl', null, h('dt', null, 'Berth fee'), h('dd', null, usd(v.fee)), h('dt', null, 'Spent on shore'), h('dd', null, usd(v.spent))),
      h('div', { class: 'row' }, this.btn(app.following ? 'Stop following' : 'Follow', () => app.toggleFollow(), { pressed: app.following }), this.btn(app.riding ? 'Stop the ride' : 'Ride along', () => app.toggleRide(), { pressed: app.riding }))];
  }
  berthView(id) {
    const { sim } = this, s = sim.s, B = sim.berths().find(q => q.id === id), v = B.visitor && sim.visitor(B.visitor), asks = s.asks.filter(a => a.size === B.size && (a.door || s.picks > 0)), happy = asks.filter(a => sim.likes(a, id)).length;
    return [this.head('Free berth', () => this.close()), h('p', { class: 'sub' }, `${place(id)}, for ${SIZE[B.size]} boats`), v && h('p', null, `${v.name} is on the way here.`), this.frontLines(B.dock),
      !v && h('p', { key: 'use' }, 'Use it for a boat of your own, or keep it free for guests.'), !v && this.btn('Buy a boat for this berth', () => this.build('boats', id), { cls: 'main wide', key: 'buy' }),
      !v && s.tier > 1 && [h('p', { key: 'g' }, s.tomas ? 'Tomas brings guests to free berths every morning.' : asks.length ? `${many(asks.length, 'boat')} of this size ${asks.length === 1 ? 'asks' : 'ask'} today${happy ? `, and ${happy} would love this berth` : ''}.` : 'New guests come every morning at 06:00 and wait outside the breakwater.'), asks.length > 0 && this.btn('See the guests', () => this.showGuests(), { key: 'today', cls: 'wide' })]];
  }
  // Under a building site: what makes it go faster.
  helped() { return h('p', { class: 'fine', key: 'helped' }, `Every paid trip that comes home brings material and saves ${D.BUILDING.trip} minutes.`); }
  dockView(id) {
    const { sim, app } = this, K = D.DOCKS[id], s = sim.s, work = s.dockWork[id], closed = s.closed.includes(id), all = sim.berths().filter(b => b.dock === id), size = all[0].size;
    const head = [this.head(K.label, () => this.close()), h('p', { class: 'sub' }, `${all.length} berths for ${SIZE[size]} boats. Costs ${usd(K.upkeep)} a day.`)];
    if (work) return [head, this.meter('Under construction', `${hm(work.left)} left`, 1 - work.left / work.total), this.helped(), this.frontLines(id)];
    if (!s.docks.includes(id)) { const w = sim.whyNotBuildDock(id); return [head, this.btn(`Build for ${usd(K.cost)}`, () => { if (sim.buildDock(id)) app.play('build'); }, { cls: 'main wide', why: w }), this.why(w), h('p', null, `Room for more boats and guests. It opens ${hm(K.hours * 60)} after you order it.`), this.frontLines(id)]; }
    const w = sim.whyNotMothball(id, !closed);
    return [head, closed && h('p', { class: 'why' }, 'This dock is closed. It costs nothing and holds no boats.'), !closed && all.map(b => {
      const m = b.boat ? sim.boat(b.boat) : b.visitor ? sim.visitor(b.visitor) : null;
      return this.btn([h('b', null, `Place ${+b.id.split('.')[1] + 1}`), h('span', null, m ? `${m.name}${b.boat ? '' : ', guest'}` : 'Free now')], () => app.visit(m ? { kind: b.boat ? 'boat' : 'visitor', id: m.id } : { kind: 'berth', id: b.id }), { cls: 'line', key: b.id });
    }), !closed && this.frontLines(id), this.btn(closed ? 'Open the dock again' : `Close the dock to save ${usd(D.DOCKS[id].upkeep)} a day`, () => sim.mothball(id, !closed), { why: w, cls: 'wide', key: 'moth' }), this.why(w)];
  }
  notes(type, plot, level = 0) {
    const n = this.sim.placement(type, plot), now = t => level && C.FRONT_TEXT[type] ? t.replace(lower(C.FRONT_TEXT[type]), lower(C.frontText(type, level))) : t;
    return [n.good.map((t, i) => h('p', { class: 'ok', key: `g${i}` }, icon('good'), now(t))), n.bad.map((t, i) => h('p', { class: 'warn', key: `b${i}` }, icon('warn'), t))];
  }
  // Which of your boats lie in front of a plot now.
  lying(plot) { const list = this.sim.s.boats.filter(b => D.FRONT[b.berth.split('.')[0]].includes(plot)).map(b => b.name); return h('p', { key: 'lie' }, list.length ? `${list.length > 4 ? `${list.length} of your boats` : listed(list)} ${list.length === 1 ? 'lies' : 'lie'} there now.` : 'None of your boats lies there now.'); }
  faces(plot) { return Object.keys(D.FRONT).filter(d => D.FRONT[d].includes(plot)).map((d, i) => i ? D.DOCKS[d].label.match(/\d+$/)[0] : lower(D.DOCKS[d].label)).join(' and ').replace('quay 2 and', 'quays 2 and'); }
  unbuilt(plot) { const L = Object.keys(D.FRONT).filter(d => D.FRONT[d].includes(plot) && !this.sim.s.docks.includes(d)).map(d => D.DOCKS[d].label); return L.length ? ` ${L.join(' and ')} ${L.length > 1 ? 'are' : 'is'} not built yet.` : ''; }
  plotView(id) {
    const { sim, app } = this, p = sim.s.plots[id];
    if (!p) {
      const list = MAIN.filter(t => !sim.s.plots.some(q => q?.type === t));
      return [this.head(`Empty plot ${id + 1}`, () => this.close()), h('p', { class: 'sub' }, `It lies in front of ${this.faces(id)}.${this.unbuilt(id)} What shall stand here?`), list.map(t => {
        const w = sim.whyNotBuild(t, id), B = D.BUILDINGS[t];
        return h('div', { class: `item${w ? ' off' : ''}`, key: t }, h('b', null, B.label), h('p', null, fact(t, 1), ' ', `Building takes ${hm(sim.buildTime(t))}.`), this.notes(t, id), this.btn(`Build here, ${usd(sim.price('building', t))}`, () => { if (sim.build(t, id)) app.play('build'); }, { why: w, label: `Build ${lower(B.label)} here for ${usd(sim.price('building', t))}` }), this.why(w));
      })];
    }
    const B = D.BUILDINGS[p.type], top = B.cost.length, w = p.work, up = this.later(D.LEVEL_TIER[p.level] || 0) || sim.whyNotUpgrade(id), spot = sim.s.plots.findIndex(q => !q), mv = spot < 0 ? 'There is no empty plot to move to.' : sim.whyNotMoveBuilding(id, spot), dm = sim.whyNotDemolish(id), first = p.level === 0;
    return [this.head(B.label, () => this.close()), h('p', { class: 'sub' }, `${first ? 'First building work' : top > 1 ? `Level ${p.level} of ${top}` : 'Special building'}, in front of ${this.faces(id)}. ${first ? `Will cost ${usd(B.staff)}` : `Costs ${usd(B.staff * p.level)}`} a day.`),
      w && this.meter(w.move ? 'Moving in' : `Building level ${w.to}`, `${hm(w.left)} left`, 1 - w.left / w.total), w && this.helped(), w && !first && !w.move && h('p', { class: 'fine', key: 'open' }, `Level ${p.level} goes on working meanwhile.`),
      p.hurt > 0 && [h('p', { class: 'warn', key: 'hurt' }, 'The storm has broken it. It does not help you until you repair it.'), this.btn(`Repair it, ${usd(p.hurt)}`, () => { if (sim.mend(id)) app.play('build'); }, { cls: 'main wide', why: sim.whyNotMend(id), key: 'mend' }), this.why(sim.whyNotMend(id))],
      !first && !p.hurt && [h('h3', null, 'Now'), h('p', null, fact(p.type, p.level)), this.notes(p.type, id, p.level)],
      p.level < top && !w && [h('h3', null, `Level ${p.level + 1}`), h('p', null, next(p.type, p.level + 1), ' ', `Building takes ${hm(sim.buildTime(p.type, p.level + 1))}.`), this.btn(`Upgrade for ${usd(sim.price('building', p.type))}`, () => { if (sim.upgrade(id)) app.play('build'); }, { cls: 'main wide', why: up, key: 'up' }), this.why(up)],
      h('div', { class: 'after', key: 'after' }, this.btn(`Move for ${usd(p.spent * D.MOVE_COST)}`, () => app.place('building', p.type, id), { why: mv, key: 'mv', cls: 'wide' }), this.why(mv),
        this.sure(`dem-${id}`, w && first ? 'Cancel the building work' : 'Demolish', w && first ? `Stop building here? You get back ${usd(sim.refund(id))}.` : `Demolish the ${lower(B.label)}? You get back ${usd(sim.refund(id))}.`, w && first ? 'Stop building' : 'Demolish', () => { if (sim.demolish(id)) app.select(null); }, { why: dm, cls: 'wide' }), this.why(dm))];
  }
  destView(id) {
    const { sim, app } = this, s = sim.s, T = L.DESTS[id], list = Object.entries(D.ROUTES).filter(([, r]) => r.dest === id), place = { gull: 'gull', coast: 'verran', ocean: 'verran' }[id], flag = sim.flag();
    return [this.head(T?.label || L.ISLANDS.find(i => i.id === id)?.label || 'Somewhere at sea', () => this.close()), !list.length && h('p', null, 'Nice to look at. No trips go here.'), list.map(([k, r]) => {
      const q = sim.sea(k), open = r.tier <= s.tier, boats = s.boats.filter(b => D.BOATS[b.type].routes.includes(k));
      return h('section', { key: k, class: 'dest' }, h('h3', null, r.label), !open ? h('p', null, `Opens at ${D.TIERS[r.tier].name}.`) : [
        h('div', { class: 'r-line' }, this.dots(q), h('span', null, q.black ? `Vivian is here until ${sim.at(q.black)}` : q.full ? 'Full' : `+${q.tomorrow} tomorrow`)),
        q.busy && h('p', null, h('b', { class: 'busy' }, q.busy.text), ` ${q.busy.why}.`),
        flag?.route === k && !flag.deal && !q.black && h('p', { class: 'warn' }, h('i', { class: 'flag' }), `Vivian comes at noon ${flag.at - s.now > 720 ? 'tomorrow' : 'today'}, with ${many(flag.n, 'boat')}.`),
        h('p', null, q.black ? 'Trips here pay half until she leaves.' : 'Each dot is a trip at full pay. The more you leave, the more come back in the morning.')],
        !boats.length && h('p', null, `Needs a ${Object.values(D.BOATS).filter(b => b.routes.includes(k)).map(b => lower(b.label)).join(' or ')}.`),
        boats.map(b => { const own = sim.steers(b), w = own ? sim.whyNotSteer(b.id, k) : sim.whyNotSend(b.id, k); return h('div', { class: 'pair', key: b.id }, this.btn([h('b', null, b.name), h('span', null, sim.status(b.id).text), sim.short(b, k) && b.nav.st === 'berth' && h('span', { class: 'neg', key: 'low' }, 'Fuel low')], () => app.visit({ kind: 'boat', id: b.id }), { cls: 'line' }), this.btn(own ? 'Take the wheel' : 'Send', () => own ? this.app.wheel?.take(b.id, k) : this.send(b.id, k), { why: w, label: own ? `Take the wheel of ${b.name}: ${r.label}` : `Send ${b.name}: ${r.label}` })); }));
    }), place && this.investView(place)];
  }
  investView(k) {
    const { sim } = this, I = C.INVEST[k], have = sim.s.invest[k];
    if (have) return h('div', { class: 'card done', key: k }, h('b', null, `${I.label}: ${lower(I.choices[have].label)}`), h('p', null, `${I.choices[have].text}.`), h('p', { class: 'ok' }, icon('good'), 'Yours for good'));
    return h('div', { class: 'card wide-card', key: k }, h('b', null, `Investment: ${I.label}`, h('span', null, usd(I.cost))), h('p', null, 'You can choose only one, and it stays.'), h('div', { class: 'two' }, Object.entries(I.choices).map(([o, { label: name, text }]) => {
      const w = sim.whyNotInvest(k, o); return h('div', { key: o }, h('p', null, h('b', null, name), `. ${text}.`), this.sure(`inv-${k}-${o}`, `Choose ${lower(name)}`, `Pay ${usd(I.cost)} for the ${lower(name)}? This rules out the other one.`, 'Invest', () => sim.invest(k, o), { why: w }), this.why(w));
    })));
  }
  finaleView() { return [this.head(D.FINALE.label, () => this.close()), this.finaleCard()]; }
  finaleCard() {
    const { sim } = this, F = sim.s.finale, w = sim.whyNotBuildFinale(), n = D.FINALE.stages;
    return h('div', { class: 'card wide-card', key: 'finale' }, h('b', null, D.FINALE.label, h('span', null, F.stage >= n ? 'Finished' : `${usd(D.FINALE.stage)} for each of ${n} stages`)), h('p', null, F.stage >= n ? sim.s.ended ? 'The landmark of the whole coast.' : 'It is ready. Now comes the opening night.' : 'The old yard in the east becomes a landmark, in ' + `${n} stages of ${D.FINALE.minutes / 60} hours each. The last stage also needs ${D.FINALE.contracts} contracts finished as a ${D.TIERS[5].name}.`),
      this.meter('Stages', `${F.stage} of ${n}`, F.stage / n), F.left > 0 ? [h('p', null, `Building stage ${F.stage + 1}, ${hm(F.left)} left.`), this.helped()] : F.stage < n && [this.btn(`Build stage ${F.stage + 1}`, () => { if (sim.buildFinale()) this.app.play('build'); }, { why: w, cls: 'main' }), this.why(w)], sim.lightsOn() && this.btn('The Night of Lights', () => { this.closeDrawer?.(); this.showLights(); }, { cls: 'main', key: 'lights' }));
  }

  /* ---------- drawers ---------- */
  // On a phone a page hides the alerts, so it says itself when somebody needs help.
  haste() {
    const c = this.small && this.sim.s.cards.find(c => c.kind === 'urgent'); return c && this.btn([icon('warn'), h('span', null, c.title)], () => { this.openAlert = c.id; this.closeDrawer(false); this.app.select(null); if (c.at) this.goAt(c.at, false); }, { key: 'haste', cls: 'danger haste' });
  }
  drawerView(name) { return [h('header', { class: 'p-head', key: 'head' }, h('h2', null, DRAWER_TITLE[name]), this.drawerTools(name), this.btn('', () => this.closeDrawer(), { icon: 'close', cls: 'x', label: `Close ${lower(DRAWER_TITLE[name])}` })), this.haste(), h('div', { class: `d-body d-${name}`, key: name }, this[`${name}Drawer`]())]; }
  drawerTools(name) {
    if (name === 'build') return this.switcher('Group', [['docks', 'Docks'], ['buildings', 'Buildings'], ['boats', 'Boats'], ['projects', 'Projects']], this.tab, k => { this.tab = k; this.$drawer.querySelector('.d-body').scrollTop = 0; });
    if (name === 'map' && this.finger && !this.sim.s.hands) return this.btn('From above', () => { this.closeDrawer(false); this.app.above(); }, { key: 'above', icon: 'above' });
    if (name === 'fleet') return this.switcher('Show', [['all', 'All'], ['idle', 'Idle'], ['sea', 'At sea'], ['care', 'Needs care']], this.filter, k => { this.filter = k; this.fleetShown = []; });
    if (name === 'locals') {
      const s = this.sim.s;
      return this.switcher('Show', [['town', 'Town'], ['finds', `Collection ${Object.keys(s.album).length} of ${Object.keys(C.FINDS).length}`], ['crew', 'Skippers']], this.localTab, k => { this.localTab = k; this.$drawer.querySelector('.d-body').scrollTop = 0; });
    }
    if (name === 'contracts') { const s = this.sim.s, n = this.asksNew(); return this.switcher('Show', ASKS.map(([k, t]) => [k, n[k] ? [t, h('em', { class: 'new' }, String(n[k]))] : t]), this.askTab, k => { this.askTab = k; this.$drawer.querySelector('.d-body').scrollTop = 0; }); }
    return null;
  }
  buildDrawer() { return this[{ docks: 'docksTab', buildings: 'buildingsTab', boats: 'boatsTab', projects: 'projectsTab' }[this.tab]](); }
  card(key, title, price, lines, action, why, cls = '') { return h('div', { class: `card${why ? ' off' : ''} ${cls}`, key }, h('b', null, title, price && h('span', null, price)), lines.map(t => t && (t.tag ? t : h('p', null, t))), h('div', { class: 'c-end' }, action, this.why(why))); }
  // Why this harbor would want a building now, in one line. The figures come from the last three days and from the boats it has.
  wants(t) {
    const { sim } = this, s = sim.s, B = D.BUILDINGS[t], days = s.ledger.days.slice(0, 3), avg = (g, k) => (days.length ? days : [s.ledger.today]).reduce((n, d) => n + d[g][k], 0) / Math.max(1, days.length), about = v => usd(Math.round(v / 10) * 10);
    const of = n => n === s.boats.length ? n === 1 ? 'your boat' : `all ${n} boats` : `${n} of your ${s.boats.length} boats`, sail = f => s.boats.filter(b => D.BOATS[b.type].routes.some(r => D.ROUTES[r].tier <= s.tier && this.helps(f, r))).length, wish = s.asks.filter(a => a.wish === t).length, saves = (k, name) => { const v = avg('out', k); return !s.guide.off && s.guide.step === 1 && t === 'fuel' ? 'a good first building. Every trip needs fuel, and here it costs less.' : v < 10 ? `you have hardly paid for ${name} yet, so there is no hurry.` : `you pay about ${about(v)} a day for ${name}. This saves ${about(v * B.discount[0])}.`; };
    const text = {
      fuel: () => `${saves('fuel', 'fuel')} Boats in front of it pay nothing.`, workshop: () => saves('repair', 'repairs'),
      office: () => `${many(sim.clients(), 'client')} ask you every morning, and with it you choose from ${B.clients[0]}. The forecast ends tomorrow morning.${s.contracts.active.length ? ' Your boats on a contract would earn more in front of it.' : ''}`,
      restaurant: () => { const n = sail('restaurant'); return n ? `day trips or charters are made by ${of(n)}, and they would earn more in front of it.` : 'none of your boats makes day trips or charters, so only guests would use it.'; },
      warehouse: () => { const n = sail('warehouse'); return n ? `a lot of fish sells for ${usd(sim.fishPrice())} today, and for up to ${usd(D.FISH.base * D.FISH.max * sim.fishPrice() / s.fish.price)} on a good day${sim.gifts('price') ? ', while your guest is here' : ''}.` : 'none of your boats brings fish or freight yet, so wait with this.'; },
      terminal: () => s.docks.some(d => L.DOCKS.find(q => q.id === d).size === 'L') ? 'you have a deep quay, so ferries and cruise ships can come.' : 'it needs a deep quay as well, and you have none yet.',
      lighttower: () => { const n = s.boats.filter(b => b.refit !== 'hull' && b.skipper.trait !== 'stormhand').length; return n ? `a storm can catch ${of(n)}. With the light, none can.` : 'no storm can catch your boats anyway.'; },
      boatyard: () => { const k = Object.keys(D.BOATS).filter(q => D.BOATS[q].tier <= s.tier).at(-1), p = sim.price('boat', k); return `good if you still want many boats. A ${lower(D.BOATS[k].label)} costs ${usd(p * B.buy)} then, not ${usd(p)}.`; },
      beachclub: () => { const v = avg('in', 'visitors'); return v < 10 ? 'you have had no guests lately, so wait with this.' : `guests bring you about ${about(v)} a day. This adds about ${about(v * (B.guests - 1))}.`; },
    }[t]();
    return wish ? `${text} ${many(wish, 'guest')} ${wish === 1 ? 'wishes' : 'wish'} for it today.` : text;
  }
  // Does a building help this trip when it stands in front of her dock?
  helps(t, route) { return t === 'fuel' || t === 'workshop' || this.sim._helps(t, route); }
  // The empty plot where a building helps the most boats of yours, or one in front of a dock they could move to, or null.
  bestPlot(t) { const id = this.bestAt(t); return id === null ? '' : this.bestText; }
  // The number of the best empty plot for a building now, or null; the reason in words is kept in bestText.
  bestAt(t) {
    const { sim } = this, s = sim.s; this.bestText = ''; if (!C.FRONT_TEXT[t]) return null; let best = null;
    for (const p of L.PLOTS) {
      if (s.plots[p.id]) continue; const boats = s.boats.filter(b => D.FRONT[b.berth.split('.')[0]].includes(p.id) && D.BOATS[b.type].routes.some(r => this.helps(t, r)));
      if (boats.length > (best?.boats.length || 0)) best = { plot: p.id, boats };
    }
    if (best) { this.bestText = `plot ${best.plot + 1}, in front of ${best.boats.length < 3 ? listed(best.boats.map(b => b.name)) : `${best.boats.length} of your boats`}.`; return best.plot; }
    const could = t !== 'terminal' && L.PLOTS.find(p => !s.plots[p.id] && s.boats.some(b => D.BOATS[b.type].routes.some(r => this.helps(t, r)) && sim.freeBerths(D.BOATS[b.type].size).some(q => D.FRONT[q.split('.')[0]].includes(p.id))));
    if (!could) return null; this.bestText = `plot ${could.id + 1}, in front of ${this.faces(could.id)}. Boats move for free.`; return could.id;
  }
  // What is still to come in this harbor, in place of "you need to be".
  later(tier) { const { tier: now } = this.sim.s; return tier <= now ? '' : `Opens at ${tier === now + 1 ? 'your next stage' : 'a later stage'}, ${D.TIERS[tier].name}.`; }
  docksTab() {
    const { sim, app } = this, s = sim.s;
    return h('div', { class: 'cards' }, Object.entries(D.DOCKS).map(([id, K]) => {
      const size = L.DOCKS.find(d => d.id === id).size, n = L.BERTHS.filter(b => b.dock === id).length, have = s.docks.includes(id), work = s.dockWork[id], what = { S: 'motorboats, fishing boats and small guests', M: 'tugs, yachts and large guests', L: 'ferries, cargo ships and cruise ships' }[size];
      if (have || work) { const all = sim.berths().filter(b => b.dock === id), free = all.filter(b => b.open && !b.boat && !b.visitor).length; return this.card(id, K.label, work ? `${hm(work.left)} left` : s.closed.includes(id) ? 'Closed' : 'Open', [!work && h('p', { class: 'pips', key: 'pips' }, all.map(b => h('i', { key: b.id, class: b.boat ? 'own' : b.visitor ? 'guest' : '' })), h('span', null, `${free} of ${n} berths free`)), work && `${n} berths for ${what}`, ...this.inFront(id)], this.btn('Show', () => app.visit({ kind: 'dock', id })), '', 'have'); }
      const w = this.later(K.tier) || sim.whyNotBuildDock(id), all = sim.berths().filter(b => b.size === size && b.open), left = sim.freeBerths(size).length;
      const now = K.tier > s.tier ? null : [h('b', null, 'For you now: '), !all.length ? `you have no ${SIZE[size]} berth yet.` : left ? `${many(left, `${SIZE[size]} berth`)} still free, so there is no hurry.` : `your ${SIZE[size]} berths are full. No room for another boat or guest.`];
      return this.card(id, K.label, usd(K.cost), [`${n} berths for ${what}`, now, ...this.inFront(id), `Building takes ${hm(K.hours * 60)}.`, `Costs ${usd(K.upkeep)} a day`], this.btn('Choose place', () => app.place('dock', id), { why: w, label: `Build ${lower(K.label)}` }), w);
    }));
  }
  inFront(dock) { return this.sim.frontOf(dock).filter(k => C.FRONT_TEXT[k]).map(k => [h('b', null, `${D.BUILDINGS[k].label} in front: `), `${lower(C.frontText(k, this.sim.level(k)))}.`]); }
  // One sentence on a card; the rest comes with a click on More.
  more(id) { const on = this.open.has(id); return this.btn(on ? 'Less' : 'More', () => { if (on) this.open.delete(id); else this.open.add(id); }, { key: 'more', cls: 'quiet', expanded: on }); }
  // First what can be new here, then what stands already, then what must wait.
  buildingsTab() {
    const { sim, app } = this, s = sim.s, empty = s.plots.findIndex(p => !p), special = s.plots.find(p => p && D.BUILDINGS[p.type].special), fresh = [], yours = [], wait = [];
    for (const t of MAIN) {
      const B = D.BUILDINGS[t], i = s.plots.findIndex(p => p?.type === t), p = i >= 0 ? s.plots[i] : null, on = this.open.has(t);
      if (p) {
        const up = p.level < B.cost.length && !p.work, w = up ? this.later(D.LEVEL_TIER[p.level]) || sim.whyNotUpgrade(i) : '', now = p.level ? fact(t, p.level) : 'Under construction';
        yours.push(this.card(t, B.label, p.work ? `${hm(p.work.left)} left` : B.cost.length > 1 ? `Level ${p.level}` : 'Built', [B.cost.length > 1 && h('p', { class: 'pips level', key: 'pips', 'aria-hidden': 'true' }, B.cost.map((_, l) => h('i', { key: l, class: l < p.level ? 'own' : '' }))), up ? [h('b', null, `Level ${p.level + 1}: `), fact(t, p.level + 1), ' ', `Building takes ${hm(sim.buildTime(t, p.level + 1))}.`] : now, on && up && [h('b', null, 'Now: '), now], on && C.FRONT_TEXT[t] && [h('b', null, 'Dock in front: '), `${lower(C.frontText(t, p.level + (up ? 1 : 0)))}.`]],
          h('div', { class: 'row' }, up && this.btn(`Upgrade ${usd(sim.price('building', t))}`, () => { if (sim.upgrade(i)) app.play('build'); }, { why: w, key: 'up' }), this.btn('Show', () => app.visit({ kind: 'plot', id: i }), { key: 'show' }), (up || C.FRONT_TEXT[t]) && this.more(t)), w, 'have')); continue;
      }
      const locked = this.later(B.tier); if (locked || B.special && special) { wait.push([t, B.label, locked || `Only one special building fits. You have the ${lower(D.BUILDINGS[special.type].label)}.`]); continue; }
      const w = empty < 0 ? 'No empty plot. Demolish a building first.' : sim.whyNotBuild(t, empty), best = this.bestPlot(t);
      fresh.push(this.card(t, B.label, usd(sim.price('building', t)), [[fact(t, 1), ' ', `Building takes ${hm(sim.buildTime(t))}.`], on && C.FRONT_TEXT[t] && [h('b', null, 'Dock in front: '), `${lower(C.FRONT_TEXT[t])}.`], on && [h('b', null, 'For you now: '), this.wants(t)], on && best && [h('b', null, 'Helps most: '), best], on && `Costs ${usd(B.staff)} a day.`], h('div', { class: 'row' }, this.btn('Choose place', () => app.place('building', t), { why: w, label: `Build ${lower(B.label)}`, key: 'go' }), this.more(t)), w));
    }
    return [fresh.length > 0 && [h('h3', { key: 'n' }, 'New'), h('div', { class: 'cards short', key: 'nc' }, fresh)], yours.length > 0 && [h('h3', { key: 'y' }, 'Yours'), h('div', { class: 'cards short', key: 'yc' }, yours)], this.waiting(wait)];
  }
  waiting(list) { return list.length > 0 && [h('h3', { key: 'w' }, 'Not yet'), h('ul', { class: 'notyet', key: 'wl' }, list.map(([k, name, text, extra]) => h('li', { key: k }, h('b', null, name), h('span', null, text), extra)))]; }
  boatsTab() {
    const { sim, app } = this, berth = this.forBerth, size = berth && L.BERTH[berth].size;
    return [berth && h('p', { class: 'for', key: 'for' }, `For ${lower(place(berth))}. `, this.btn('Show all boats', () => { this.forBerth = null; }, { cls: 'quiet' })),
      h('div', { class: 'cards', key: 'cards' }, Object.entries(D.BOATS).filter(([, T]) => !size || T.size === size).map(([t, T]) => {
        const w = this.later(T.tier) || sim.whyNotBuyBoat(t, berth), n = sim.s.boats.filter(b => b.type === t).length, E = sim.estimate(t, berth), on = this.open.has(`b-${t}`), trips = T.routes.map((r, i) => i ? lower(D.ROUTES[r].label) : D.ROUTES[r].label).join(' and ');
        const worth = E.days ? h('p', { class: 'worth' }, 'Would earn about ', h('b', null, `${usd(E.perDay)} a day`), ` here. Pays for herself in ${many(E.days, 'day')}.`) : h('p', { class: 'why' }, n ? 'One more would not earn her keep now. Your boats already take the good trips.' : 'She would not earn her keep here yet.');
        return this.card(t, T.label, usd(sim.price('boat', t)), [T.blurb, worth, h('div', { class: 'b-meters', key: 'facts' }, [['Berth', SIZE[T.size]], ['Yours', String(n)], ['Skipper from', usd(500 * T.wage)]].map(([a, b]) => h('div', { class: 'b-m', key: a }, h('span', null, a), h('b', null, b)))), on && `${trips}.`, on && (T.size === 'S' ? `She has no skipper: steer her yourself, or hire one from ${usd(500 * T.wage)}.` : `She has no skipper and sails only when you hire one, from ${usd(500 * T.wage)}.`)],
          h('div', { class: 'row' }, this.btn(`Buy ${lower(T.label)}`, () => { const b = sim.buyBoat(t, berth); if (b) { app.play('coin'); this.forBerth = null; this.toast(`${b.name} is yours. She sails in from the sea.`); if (berth) this.closeDrawer(); app.select({ kind: 'boat', id: b.id }); } }, { why: w, cls: w ? '' : 'main', key: 'buy' }), this.more(`b-${t}`)), w);
      }))];
  }
  // What can be done now, then what is done, then what must wait.
  projectsTab() {
    const { sim } = this, s = sim.s, r = s.rival, w = sim.whyNotBuyRival(), now = [], done = [], wait = [];
    for (const k of ['gull', 'verran']) { const I = C.INVEST[k], l = this.later(I.tier); if (s.invest[k]) done.push(this.investView(k)); else if (l) wait.push([k, `${I.label}, ${usd(I.cost)}`, l]); else now.push(this.investView(k)); }
    const fin = this.later(5); if (fin) wait.push(['finale', `${D.FINALE.label}, ${D.FINALE.stages} stages of ${usd(D.FINALE.stage)}`, fin]); else if (s.finale.stage >= D.FINALE.stages) done.push(this.finaleCard()); else now.unshift(this.finaleCard());
    if (r) {
      const on = this.open.has('rival'), rules = `Above ${D.RIVAL.strong} she is strong, below ${D.RIVAL.weak} weak. She grows a little every day. Each time your guard turns her back she loses ${D.RIVAL.turned}, a deal gives her ${D.RIVAL.deal.strength} and costs more each time. At 20 or less you can buy her company, and every place gets one more good trip a day.`;
      if (r.gone) done.push(h('div', { class: 'card wide-card', key: 'rival' }, h('b', null, `${C.RIVAL_NAME}, the company of Vivian`, h('span', null, 'Yours')), h('p', null, 'It works for you now. Every place has one more good trip a day.')));
      else if (fin) wait.push(['rival', `${C.RIVAL_NAME}, ${usd(C.BUYOUT)}`, `${fin} Vivian's strength now: ${Math.round(r.strength)} of 100.`, [this.more('rival'), on && h('p', null, `${C.RIVAL_LEVELS[sim.rivalLevel()]} ${rules}`)]]);
      else now.push(h('div', { class: 'card wide-card', key: 'rival' }, h('b', null, `${C.RIVAL_NAME}, the company of Vivian`, h('span', null, usd(C.BUYOUT))), this.meter('Her strength', `${Math.round(r.strength)} of 100, ${sim.rivalLevel()}`, r.strength / 100), h('p', null, C.RIVAL_LEVELS[sim.rivalLevel()]), h('p', null, rules),
        h('div', { class: 'c-end' }, this.sure('rival', 'Buy her company', `Pay ${usd(C.BUYOUT)} for ${C.RIVAL_NAME}?`, 'Buy', () => sim.buyRival(), { why: w }), this.why(w))));
    }
    return [now.length > 0 && h('div', { class: 'cards one', key: 'now' }, now), !now.length && !done.length && h('p', { key: 'none' }, 'No projects yet. These come as your harbor grows.'), done.length > 0 && [h('h3', { key: 'd' }, 'Done'), h('div', { class: 'cards one', key: 'dc' }, done)], this.waiting(wait)];
  }

  fleetDrawer() {
    const { sim, app } = this, s = sim.s, day = b => (b.earned - b.spent) / Math.max(1, (s.now - b.boughtAt) / 1440);
    const care = b => b.condition < 60 || sim.fuelLow(b) || !!b.trip?.trouble, test = { all: () => true, idle: b => sim.status(b.id).key === 'idle', sea: b => b.nav.st !== 'berth', care }[this.filter];
    const dry = sim.forecast().find(w => w.state === 'storm'); let list = s.boats.filter(test);
    // Rows under the pointer stay where they are even when a boat no longer fits the filter.
    if (!this.finger && this.$drawer.matches(':hover') && this.fleetShown.length) { const keep = this.fleetShown.map(i => sim.boat(i)).filter(Boolean); list = [...keep, ...list.filter(b => !keep.includes(b))]; }
    this.fleetShown = list.map(b => b.id);
    const cost = (kind, below) => s.boats.reduce((n, b) => n + ((kind === 'fuel' ? !sim.whyNotRefuel(b.id) : !sim.whyNotRepair(b.id) && b.condition < below) ? kind === 'fuel' ? sim.refuelCost(b.id) : sim.repairCost(b.id) : 0), 0);
    const bulk = [['Refuel all', cost('fuel'), sim.whyNotServiceAll('fuel'), () => sim.serviceAll('fuel')], ['Repair all below 60%', cost('repair', 60), sim.whyNotServiceAll('repair', 60), () => sim.serviceAll('repair', 60)], ['Recall all', 0, sim.whyNotRecallAll(), () => sim.recallAll()]];
    const empty = this.filter === 'all' ? sim.berths().filter(b => b.open && !b.boat) : [];
    const can = bulk.filter(([, , w]) => !w), sea = s.boats.filter(b => b.nav.st !== 'berth').length, meter = (key, t, v, low, text = `${Math.round(v * 100)}%`) => h('div', { class: `b-m${low ? ' low' : ''}`, key }, h('span', null, t), h('b', null, text), h('i', { class: 'track' }, h('i', { style: `width:${clamp(v * 100, 0, 100).toFixed(0)}%` })));
    return [h('div', { class: 'bulk', key: 'bulk' }, h('p', null, `${many(s.boats.length, 'boat')}, ${sea} at sea.`), can.map(([t, c, , fn]) => this.btn(`${t}${c ? ` ${usd(c)}` : ''}`, fn, { key: t, cls: 'small' }))),
      sim.dryAsks().map(r => { const L = sim.dryBoats(r), can = [['other', 'Another trip'], ['half', 'Half pay']].filter(([k]) => L.some(b => sim.dryTrip(b, k))); return h('div', { class: 'card dry', key: `dry-${r}` }, h('b', null, `${sim.sea(r).place}: no trip at full pay left today`), h('p', null, L.map(b => b.name).join(', ')), h('div', { class: 'n-acts' }, [...can, ['wait', 'Wait for 06:00']].map(([k, t]) => this.btn(t, () => { if (sim.answerDry(r, k)) this.app.play('click'); }, { key: k })))); }),
      h('div', { class: 'boats', key: 'boats' }, list.map(b => {
        const T = D.BOATS[b.type], st = sim.status(b.id), held = sim.held(b), G = sim.gauge(b), able = T.routes.filter(r => D.ROUTES[r].tier <= s.tier), wait = this.waitText(b);
        // What can be done with her now. A button that could not be pressed is left out, except for trips, which say why.
        const go = b.nav.st !== 'berth' ? !sim.whyNotRecall(b.id) && this.btn('Recall', () => sim.recall(b.id), { key: 'rc' }) : st.key !== 'idle' && !['last', 'empty', 'black'].includes(held) ? null
          : b.mine && !sim.steers(b) ? this.btn('Hire a skipper', () => app.visit({ kind: 'boat', id: b.id }), { key: 'hire', cls: 'main' })
          : b.fuel >= 1 && b.condition >= 15 ? able.map(r => this.btn(SHORT[r], () => b.mine ? app.wheel?.take(b.id, r) : this.send(b.id, r), { key: r, cls: 'main', why: b.mine ? sim.whyNotSteer(b.id, r) : sim.whyNotSend(b.id, r), label: `${b.name}: ${lower(D.ROUTES[r].label)}`, title: `${D.ROUTES[r].label}, ${many(sim.free(r), 'good trip')} left` }))
          : b.condition < 15 ? this.btn(`Repair ${usd(sim.repairCost(b.id))}`, () => sim.repair(b.id), { key: 'rp', cls: 'main', why: sim.whyNotRepair(b.id) }) : this.btn(`Refuel ${usd(sim.refuelCost(b.id))}`, () => sim.refuel(b.id), { key: 'rf', cls: 'main', why: sim.whyNotRefuel(b.id) });
        const left = st.left ? hm(st.left) : held === 'storm' && dry ? `until ${sim.at(dry.to)}` : '', open = this.pickFor === b.id;
        return h('article', { class: `boat s-${st.key}${app.selection?.id === b.id ? ' on' : ''}${open ? ' picking' : ''}`, key: b.id },
          this.btn([h('b', null, b.name), h('span', null, T.label)], () => app.visit({ kind: 'boat', id: b.id }), { cls: 'b-name', key: 'n' }),
          h('div', { class: 'b-doing', key: 'd', title: wait || st.text }, h('b', null, WAITS[held] || BRIEF[st.text] || st.text), left && h('span', null, left)), h('i', { class: 'track b-way', key: 'w' }, h('i', { style: `width:${clamp((st.part || 0) * 100, 0, 100).toFixed(1)}%` })),
          h('div', { class: 'b-meters', key: 'm' }, meter('f', 'Fuel', G.fuel / D.tankOf(b), sim.fuelLow(b)), meter('c', 'Condition', G.condition / 100, G.condition < 60), h('div', { class: 'b-m', key: 'p' }, h('span', null, 'A day'), h('b', { class: day(b) < 0 ? 'neg' : '' }, usd(day(b))))),
          h('div', { class: 'b-go', key: 'go' }, go, this.orderPick(b, open)), open && this.orderList(b, able));
      })),
      !list.length && h('p', { key: 'none' }, s.boats.length ? 'No boats here right now.' : 'You have no boats. Buy one under Build.'),
      empty.length > 0 && h('h3', { key: 'h' }, 'Other berths'), empty.length > 0 && h('div', { class: 'berths', key: 'berths' }, empty.map(q => { const v = q.visitor && sim.visitor(q.visitor); return this.btn([h('b', null, v ? v.name : 'Free now'), h('span', null, place(q.id)), v && h('small', null, v.nav.st === 'berth' ? v.gift ? C.giftText(v.gift) : 'Guest' : 'Guest, on the way')], () => app.visit(v ? { kind: 'visitor', id: v.id } : { kind: 'berth', id: q.id }), { key: q.id, cls: v ? 'b-guest' : 'b-free' }); })),
      sim.mayRepeat() && h('div', { class: 'field b-rescue', key: 'dry' }, h('span', null, 'On Repeat, when full pay is used up'), this.switcher('On Repeat, when full pay is used up', Object.entries(DRY).map(([k, o]) => [k, o[0]]), s.dry.rule, k => sim.setDry(k), { titles: Object.fromEntries(Object.entries(DRY).map(([k, o]) => [k, o[1]])) })),
      h('div', { class: 'field b-rescue', key: 'rescue' }, h('span', null, 'After a breakdown'), this.switcher('After a breakdown', Object.entries(RESCUE).map(([k, o]) => [k, o[0]]), s.rescue, k => sim.setRescue(k), { titles: Object.fromEntries(Object.entries(RESCUE).map(([k, o]) => [k, o[1]])) }))];
  }
  // The trip a boat repeats by herself. A press opens the list of her trips inside her card.
  orderPick(b, open) {
    const { sim } = this; if (b.mine) return h('span', { key: 'o', class: 'b-hand' }, sim.steers(b) ? 'You steer' : 'No skipper'); if (!sim.mayRepeat()) return h('span', { key: 'o', class: 'b-hand', title: sim.whyNotRepeat() }, 'By hand'); const r = this.repeats(b);
    return this.btn([icon('repeat'), h('span', null, !r ? 'Does not repeat' : r === 'either' ? 'Either trip' : SHORT[r]), icon(open ? 'up' : 'down', 'arrow')], () => { this.pickFor = open ? null : b.id; if (!open) setTimeout(() => { this.held = null; this.render(); this.$drawer.querySelector('.picking')?.scrollIntoView({ block: 'nearest', behavior: this.app.settings.reduce ? 'auto' : 'smooth' }); }, 0); }, { key: 'o', cls: `b-pick${r ? ' on' : ''}`, expanded: open, label: `Repeat for ${b.name}` });
  }
  orderList(b, able) {
    const { sim } = this, now = this.repeats(b) || 'none', set = r => { const order = r === 'none' ? { repeat: false } : { route: r, repeat: true }, w = sim.whyNotSetOrder(b.id, order); if (w) return this.refuse(w); sim.setOrder(b.id, order); this.pickFor = null; this.app.play('click'); };
    const line = (r, t, side) => h('button', { key: r, 'aria-pressed': String(now === r), onclick: () => { set(r); this.dirty = true; } }, icon(now === r ? 'good' : r === 'none' ? 'close' : 'repeat'), h('b', null, t), side && h('span', null, side));
    return h('div', { class: 'b-list', key: 'list', role: 'group', 'aria-label': `Repeat for ${b.name}` }, able.map(r => { const n = sim.quote(b.id, r).net; return line(r, D.ROUTES[r].label, `about ${usd(Math.round((n[0] + n[1]) / 20) * 10)}`); }), able.length > 1 && line('either', 'Either trip', 'what is left'), line('none', 'Does not repeat'));
  }

  // Contracts you buy: the harbor refuels or repairs by itself until they run out.
  servicesView() {
    const { sim } = this, s = sim.s; return [h('p', { key: 'h3' }, 'They look after the boats for you as long as they run.'), h('div', { class: 'cards', key: 'services' }, Object.entries(C.SERVICES).map(([k, S]) => {
      const on = sim.serviceOn(k), w = sim.whyNotBuyService(k);
      return h('div', { class: `card${on ? ' have' : ''}`, key: k }, h('b', null, S.label, h('span', null, on ? `${hm(s.service[k] - s.now)} left` : many(D.SERVICE.days, 'day'))), h('p', null, S.text),
        h('div', { class: 'c-top' }, this.btn(`${on ? 'Renew' : 'Buy'} for ${usd(sim.servicePrice(k))}`, () => { if (sim.buyService(k)) this.app.play('build'); }, { why: w, key: 'buy', label: `${S.label}: ${usd(sim.servicePrice(k))}` }), this.why(w)));
    }))];
  }
  // Everything that somebody wants from you, one tab for each kind.
  contractsDrawer() { return h('div', { class: `asks-${this.askTab}`, key: this.askTab }, this[{ clients: 'jobsView', guests: 'guestsView', services: 'servicesView', town: 'wantsTab', log: 'logTab' }[this.askTab]]()); }
  guestsView() { return guestsTab(this); }
  wantsTab() { const call = this.callCard(), wish = this.wishCard(); return call || wish ? [call, wish] : [h('p', { key: 'none' }, this.sim.s.tier < 3 ? 'Nobody in town wants anything yet. The weekly wishes begin when you run a bigger harbor.' : 'Nobody in town wants anything now.')]; }
  // A part that is only read now and then: its title opens it.
  foldLine(id, title, kids) { const on = this.open.has(id); return [this.btn([h('span', null, title), h('span', { class: 'f-sign' }, on ? '\u2212' : '+')], () => { if (on) this.open.delete(id); else this.open.add(id); }, { key: `f-${id}`, cls: 'fold-line', expanded: on }), on && kids]; }
  // Somebody asks for you in person at the wheel.
  callCard() {
    const { sim, app } = this, c = sim.s.call; if (!c) return null; const Q = C.CALLS[c.route], b = sim.callBoats()[0], why = b ? sim.whyNotSteer(b.id, c.route) : 'You have no small boat for this trip.', most = usd(C.purse(sim) * D.CALL.pay[3]);
    return h('div', { class: 'wishes', key: 'call' }, h('h3', null, 'Only you ', h('small', null, `${hm(c.until - sim.s.now)} left. It costs nothing to say no.`)), h('div', { class: 'card have' }, h('div', { class: 'w-who' }, portrait(Q.who), h('div', null, h('b', null, Q.title), h('p', { class: 'role' }, sim.faceName(Q.who)))),
      h('p', { class: 'says' }, `\u201c${Q.text}\u201d`), h('p', { class: 'w-thanks' }, h('b', null, 'You get: '), `the pay for the trip, and up to ${most} more for good sailing.`), b && h('p', null, b.mine ? `You sail ${b.name}.` : `You sail ${b.name}, and her skipper has the day off.`),
      h('div', { class: 'c-top row' }, this.btn('Take the wheel', () => { if (b) app.wheel?.take(b.id, c.route); }, { cls: 'main', key: 'take', why }), this.btn('Not this time', () => sim.dropCall(), { key: 'no', cls: 'quiet' }), this.why(why))));
  }
  jobsView() {
    const { sim } = this, s = sim.s, slots = sim.contractSlots(), pay = c => h('p', { class: 'pay' }, h('b', null, usd(c.reward)), ` on top of the trips, reputation +${+sim.repGain(c.rep).toFixed(1)}`, ['guest', 'friend'].includes(c.aim) && [', and ', h('b', null, c.bold ? `${D.BOLD.guests} more guests` : 'one more guest')]), pair = s.contracts.offers.some(c => c.aim), room = ['S', 'M', 'L'].reduce((n, z) => n + (z === 'L' && !sim.level('terminal') ? 0 : sim.freeBerths(z).length), 0), sizes = ['S', 'M', 'L'].filter(z => sim.freeBerths(z).length && (z !== 'L' || sim.level('terminal'))), fee = z => usd(Math.round(D.GUESTS.fee[z] * 3 * (D.GUESTS.name[0] + s.rep * D.GUESTS.name[1]) / 500) * 500),
      kind = c => [h('b', { class: c.aim }, C.ASK_NAMES[c.aim]), c.bold && h('b', { class: 'bold' }, 'Bold')], pays = c => sim.rounds(c).map(usd),
      about = c => c.aim === 'rush' ? 'Pays best, but there is little time.' : c.aim === 'steady' ? c.round ? `He comes for time ${c.round + 1} of ${pays(c).length}.${c.round + 1 < pays(c).length ? ` Next time he pays ${pays(c)[c.round + 1]}.` : ''}` : `Comes back when you are done, and pays more each time: ${pays(c)[0]}, ${pays(c)[1]}, ${pays(c)[2]}.` : '',
      late = c => { const F = sim.failCost(c.id); return c.aim === 'exam' ? 'If you are late, the test is over for today. It costs nothing.' : c.aim === 'steady' && !c.bold ? 'If you are late, he just does not come back.' : F.money || F.rep ? `If you are late, you pay ${usd(F.money)} and lose ${F.rep} reputation.` : 'Being late costs nothing during your first jobs.'; },
      why = c => !['guest', 'friend'].includes(c.aim) ? about(c) : !room ? 'No berth is free now, so a guest would have no place.' : `${many(room, 'berth')} ${room > 1 ? 'are' : 'is'} free now. A guest pays about ${fee(sizes[0])}${sizes.length > 1 ? ` to ${fee(sizes.at(-1))}` : ''}.`, take = (c, bold = false) => { if (!sim.acceptContract(c.id, bold)) return; this.fresh = c.id; this.undoTill = performance.now() + 10000; setTimeout(() => { this.dirty = true; }, 10050); const d = this.$drawer.querySelector('.d-body'); setTimeout(() => { this.render(); if (d) d.scrollTop = 0; d?.querySelector('.fresh button')?.focus({ preventScroll: true }); }, 0); setTimeout(() => { if (this.fresh === c.id) { this.fresh = null; this.dirty = true; } }, 4000); };
    // A client who can be promised speed: the same job twice, and what it costs to be late with the promise.
    const two = c => sim.mayBold(c), gains = c => `${two(c) ? '' : ', '}${['guest', 'friend'].includes(c.aim) ? '1 guest, ' : ''}reputation +${+sim.repGain(c.rep).toFixed(1)}`, way = (c, w, bold, T) => this.btn([h('b', null, bold ? 'Bold' : 'Safe'), h('span', null, usd(T.reward)), h('small', null, `within ${bold ? hrs(T.days * 1440) : many(T.days, 'day')}`)], () => take(c, bold), { why: w, key: bold ? 'bold' : 'safe', cls: w ? '' : bold ? 'bold' : 'main', label: `${bold ? 'Bold' : 'Safe'}: ${c.title}` });
    const ways = (c, w) => { const T = sim.boldTerms(c); return [h('div', { class: 'two-ways', key: 'ways', role: 'group' }, way(c, w, false, c), way(c, w, true, T)), h('p', { class: this.jobTime(c) > T.days * 1440 ? 'risk close' : 'risk', key: 'risk' }, `Your boats need about ${hrs(this.jobTime(c))}. `, `Late on the bold one: you pay ${usd(T.cost)} and lose ${T.lose} reputation.`)]; };
    const open = pair && sim.jobsTaken() < slots && !s.exam?.on, mine = [
      h('h3', { key: 'h1' }, `Under contract, ${sim.jobsTaken()} of ${slots}`), !s.contracts.active.length && h('p', { key: 'n1' }, 'No job yet. Take one below. It pays on top of the trips, and its trips always pay in full.'),
      h('div', { class: 'cards jobs', key: 'active' }, s.contracts.active.map(c => h('div', { class: `card have${this.fresh === c.id ? ' fresh' : ''}`, key: c.id }, h('b', null, c.title, h('span', null, c.due > s.now ? `${c.bold ? hrs(c.due - s.now) : hm(c.due - s.now)} left` : '')), c.aim && h('div', { class: 'aim' }, kind(c)), pay(c), c.aim === 'steady' && h('p', { class: 'pay' }, about(c)), (c.bold || c.aim === 'exam') && c.due > s.now && h('p', { class: this.jobTime(c) > c.due - s.now ? 'risk close' : 'risk', key: 'risk' }, `Your boats need about ${hrs(this.jobTime(c))} more. `, late(c)), s.flag?.kind === 'job' && s.flag.ref === c.id && !s.flag.deal && h('p', { class: 'warn' }, h('i', { class: 'flag' }), `Vivian wants this client. Finish it before ${sim.at(s.flag.at)}, and she stays at home.`),
        h('div', { class: 'c-top' }, !sim.contractWorking(c) && this.btn('Send boats on this job', () => { if (sim.workContract(c.id)) this.toast(sim.mayRepeat() ? 'Done. The boats repeat this trip by themselves.' : 'Done. The boats leave now. Send them again when they are back.'); }, { key: 'work', cls: 'main', why: sim.whyNotWorkContract(c.id), label: `Work on: ${c.title}` }), !sim.contractWorking(c) && this.why(sim.whyNotWorkContract(c.id), 'why'), !sim.whyNotUndoContract(c.id) && performance.now() < (this.undoTill || 0) && this.btn('Undo', () => { if (sim.undoContract(c.id)) { this.fresh = null; this.toast('Taken back. All clients are here again.'); } }, { key: 'undo', cls: 'undo', label: `Take back: ${c.title}` })), this.meter('Progress', `${Math.floor(c.have)} of ${c.need}`, c.have / c.need), h('p', null, h('b', null, sim.contractInfo(c.id).now)), this.more(c.id), this.open.has(c.id) && h('p', { key: 'how' }, sim.contractInfo(c.id).how), this.open.has(c.id) && h('div', { class: 'c-end' }, this.sure(`drop-${c.id}`, 'Drop this job', c.aim === 'exam' ? 'Drop it? The test is over for today. It costs nothing.' : c.aim === 'steady' && !c.bold ? 'Drop it? It costs nothing, but he does not come back.' : sim.failCost(c.id).money ? `Drop it? You pay ${usd(sim.failCost(c.id).money)} and lose ${sim.failCost(c.id).rep} reputation.` : 'Drop it? It costs nothing during your first jobs.', 'Drop it', () => sim.dropContract(c.id), { cls: 'small', why: sim.whyNotDropContract(c.id) })))))], offers = [
      h('h3', { key: 'h2' }, pair && s.contracts.offers.length > 1 ? ['Choose one for today. ', h('small', null, `The ${s.contracts.offers.length > 2 ? 'others go' : 'other goes'} to another harbor.`)] : 'Offers'), !s.contracts.offers.length && h('p', { key: 'n2' }, s.tier >= D.PAIR.tier ? 'No more jobs today. New clients ask at 06:00.' : 'Nothing on the board. New offers come at 06:00.'),
      h('div', { class: `cards${pair ? ' pick' : ''}`, key: 'offers' }, s.contracts.offers.map(c => { const w = sim.whyNotAcceptContract(c.id); return h('div', { class: 'card', key: c.id }, h('b', null, c.title, two(c) ? this.more(c.id) : h('span', null, many(c.days, 'day'))), c.aim ? h('div', { class: 'pay aim' }, kind(c), h('span', null, !two(c) && h('b', null, usd(c.reward)), gains(c))) : pay(c), two(c) ? [ways(c, w), this.why(w)] : h('div', { class: 'c-top' }, this.btn('Take the job', () => take(c), { why: w, cls: w ? '' : 'main', label: `Take the job: ${c.title}` }), this.more(c.id), this.why(w)), c.aim && why(c) && (this.open.has(c.id) || !room && ['guest', 'friend'].includes(c.aim)) && h('p', { class: 'pay', key: 'why' }, why(c)), this.open.has(c.id) && h('p', { key: 'how' }, sim.contractInfo(c.id).how), this.open.has(c.id) && h('p', { key: 'late' }, `For ${c.client}. Offer open for ${hm(c.expires - s.now)}. `, two(c) && 'Safe: ', late(c))); }))];
    const running = s.contracts.active.length > 0 && h('p', { key: 'run', class: 'running' }, h('b', null, 'Running: '), s.contracts.active.map(c => `${c.title}, ${Math.floor(c.have)} of ${c.need}`).join('. '), '.');
    return open ? [running, offers, s.contracts.active.length > 0 && mine] : [mine, offers];
  }

  // What the boats still need for a job, in whole hours. Worked out twice a second at most.
  jobTime(c) { const M = this.needs ||= new Map(), m = M.get(c); if (m && this.time - m.at < 0.5 && m.have === c.have) return m.t; if (M.size > 20) M.clear(); const t = Math.max(60, Math.round(this.sim.jobTime(c) / 60) * 60); M.set(c, { t, at: this.time, have: c.have }); return t; }
  // How much do I earn, where does it come from, and what must I pay next? One day or the average, chosen in the chart.
  moneyDrawer() {
    const { sim } = this, s = sim.s, Ld = s.ledger, past = Ld.days, last = past.slice(0, 3), before = past.slice(3, 6), net = d => sim._result(d), costs = d => net(d) - ['trips', 'fish', 'visitors', 'contracts'].reduce((n, k) => n + d.in[k], 0);
    const mean = L => { const of = g => Object.fromEntries(Object.keys(Ld.today[g]).map(k => [k, L.reduce((n, d) => n + d[g][k], 0) / L.length])); return { day: 'avg', in: of('in'), out: of('out') }; }, avg = last.length ? mean(last) : null;
    const list = [...past.slice(0, this.room < 330 ? 3 : this.narrow ? 4 : 6).reverse(), Ld.today, ...(avg ? [avg] : [])], cur = list.find(d => d.day === this.moneyDay) || avg || Ld.today, isAvg = cur === avg, today = cur === Ld.today, prev = isAvg ? before.length ? mean(before) : null : list.find(d => d.day === cur.day - 1), diff = prev && Math.round(net(cur)) - Math.round(net(prev));
    const up = Math.max(0, ...list.map(net)), down = Math.max(0, ...list.map(d => -net(d))), span = Math.max(100, up + down), zero = down / span * 100, wide = Math.max(100, ...list.flatMap(d => [...Object.keys(INCOME).map(k => d.in[k]), -costs(d)])), short = v => Math.abs(v) < 1000 ? usd(v) : `${usd(v / 1000)}k`, name = d => d === avg ? 'Average' : d === Ld.today ? 'Today' : `Day ${d.day}`;
    const rows = [...Object.entries(INCOME).map(([k, t]) => [k, t, cur.in[k]]).sort((a, b) => b[2] - a[2]), ['costs', 'Costs', costs(cur)]], parts = Object.entries(COSTS).filter(([k]) => Math.round(cur.out[k])).map(([k, t]) => `${t} ${usd(cur.out[k])}`), ends = isAvg ? ' a day' : '';
    const B = sim.nextBill(), miss = B.sum - s.money, due = (s.now / 60) % 24 < 6 ? 'today' : 'tomorrow', O = sim.loanOffer(), wl = sim.whyNotLoan(), left = s.loan > 0 ? Math.ceil(s.loan / Math.max(1, s.due)) : 0, line = (t, v) => v > 0 && h('div', { class: 'm-line', key: t }, h('span', null, t), h('span', null, usd(v)));
    const level = sim.level('warehouse'), cap = [0, ...D.BUILDINGS.warehouse.lots][level], wf = sim.whyNotSellFish(), building = !level && s.plots.some(p => p?.type === 'warehouse');
    return [h('div', { class: 'm-left', key: 'l' },
      h('div', { class: 'm-now', key: 'now', 'aria-live': 'polite' }, h('span', null, isAvg ? `You ${net(cur) < 0 ? 'lose' : 'earn'} about this much a day` : today ? `You ${net(cur) < 0 ? 'lost' : 'earned'} so far today` : `You ${net(cur) < 0 ? 'lost' : 'earned'} on day ${cur.day}`), h('b', { class: net(cur) < 0 ? 'neg' : '' }, usd(Math.abs(net(cur)))),
        h('span', null, today ? 'The day is not over yet.' : !prev ? isAvg ? `The average of ${last.length === 1 ? 'one day' : `the last ${last.length} days`}.` : 'The first day in this list.' : !diff ? `The same as ${isAvg ? 'before' : 'the day before'}.` : `${usd(Math.abs(diff))} ${Math.min(net(cur), net(prev)) < 0 ? diff < 0 ? 'worse' : 'better' : diff < 0 ? 'less' : 'more'} than ${isAvg ? before.length === 1 ? 'the day before that' : `the ${before.length} days before that` : 'the day before'}.`)),
      h('div', { class: 'm-days', key: 'days', role: 'group', 'aria-label': 'Choose a day' }, list.map(d => h('button', { type: 'button', key: `d${d.day}`, class: `${d === avg ? 'avg' : ''}${net(d) < 0 ? ' minus' : ''}`, 'aria-pressed': String(d === cur), 'aria-label': `${name(d)}: ${net(d) < 0 ? 'lost' : 'earned'} ${usd(Math.abs(net(d)))}`, onclick: () => { this.moneyDay = d.day; this.dirty = true; } }, h('span', null, short(net(d))), h('span', { class: 'col', style: `--zero:${zero.toFixed(1)}%` }, h('i', { style: `height:${(Math.abs(net(d)) / span * 100).toFixed(1)}%;${net(d) < 0 ? `top:${(100 - zero).toFixed(1)}%` : `bottom:${zero.toFixed(1)}%`}` })), h('span', null, name(d))))),
      h('div', { class: 'm-rows', key: 'rows' }, rows.map(([k, t, v]) => h('div', { class: `m-row${k === 'costs' ? ' cost' : ''}`, key: k }, h('span', null, t), h('span', null, h('i', { style: `width:${(Math.abs(v) / wide * 100).toFixed(1)}%` })), h('b', null, usd(v))))),
      h('p', { key: 'det' }, parts.length ? `Costs: ${parts.join(', ')}.` : 'No costs yet.'),
      h('p', { class: 'm-not', key: 'not' }, h('b', null, 'Not counted above: '), Math.round(cur.out.purchases) || Math.round(cur.in.other) ? `${[Math.round(cur.out.purchases) && `you spent ${usd(cur.out.purchases)}${ends} on boats and buildings`, Math.round(cur.in.other) && `gifts, sales and grants brought ${usd(cur.in.other)}${ends}`].filter(Boolean).join(', ')}.` : 'no boats or buildings bought, no gifts or sales.')),
    h('div', { class: 'm-right', key: 'r' },
      h('div', { class: 'card', key: 'bill' }, h('b', null, `To pay ${due}, 06:00`, h('span', null, usd(B.sum))), h('div', null, line('Wages', B.wages), line('Upkeep', B.upkeep), line('Bank loan', B.loan)), miss <= 0 ? h('p', { class: 'ok' }, icon('good'), `You have ${usd(s.money)}. That is enough.`) : h('p', { class: 'warn' }, icon('warn'), `You have ${usd(s.money)}. Earn ${usd(miss)} more before then, or you go into debt.`)),
      h('div', { class: 'card', key: 'loan' }, s.loan > 0 ? [h('b', null, 'Bank loan', h('span', null, `${many(left, 'day')} left`)), h('p', null, `You still owe ${usd(s.loan)}. You can take a new loan when this one is paid back.`)]
        : [h('b', null, 'Bank loan', h('span', null, 'None')), h('p', null, `Get ${usd(O.get)} now. Pay back ${usd(O.part)} every morning, ${O.parts} times: ${usd(O.back)} in all.`), this.btn(`Take ${usd(O.get)}`, () => { if (sim.takeLoan()) this.app.play('coin'); }, { why: wl, key: 'loan' }), this.why(wl)]),
      h('div', { class: 'card', key: 'fish' }, h('b', null, 'Fish market', h('span', null, `${usd(sim.fishPrice())} a lot`)), sim.glut() && h('p', { class: 'warn' }, `Vivian sells cheap fish until ${sim.at(s.rival.glut)}: ${pct(1 - D.RIVAL.fish)} less for every lot.`), sim.gifts('price') > 0 && h('p', null, 'A good price today, thanks to a guest.'), h('p', null, cap ? `${Math.floor(s.fish.stock)} of ${cap} lots in the warehouse.` : building ? 'Your warehouse is being built. Until then every catch is sold when it lands.' : 'You have no warehouse. Every catch is sold when it lands.'),
        cap || s.fish.stock > 0 ? [this.slider('Sell by itself from', s.fish.sellAbove, 63, 117, 1, v => usd(v), v => sim.setSellAbove(v)), this.btn(`Sell all now${s.fish.stock >= 1 ? ` ${usd(Math.floor(s.fish.stock) * sim.fishPrice())}` : ''}`, () => sim.sellFish(), { why: wf })]
          : !building && s.tier >= D.BUILDINGS.warehouse.tier && this.btn('Show the warehouse', () => { this.build('buildings'); this.open.add('warehouse'); requestAnimationFrame(() => requestAnimationFrame(() => [...this.$drawer.querySelectorAll('.card')].find(c => c.textContent.startsWith(D.BUILDINGS.warehouse.label))?.scrollIntoView({ block: 'nearest' }))); }, { key: 'ware' })))];
  }

  amount(i) { return ['earned', 'money', 'built'].includes(i.key) ? `${usd(i.have)} of ${usd(i.need)}` : `${i.have} of ${i.need}`; }
  // The goals that are closest, as many as are needed.
  nearest(g) { return [...g.items].sort((a, b) => b.have / b.need - a.have / a.need).slice(0, g.need); }
  // The finished goals first, then the nearest. A click opens the place where the work for a goal is done.
  logTab() {
    const s = this.sim.s; return h('div', { class: 'g-log', key: 'log' }, h('ol', { class: 'log' }, s.log.map(l => h('li', { class: l.kind }, h('span', null, `Day ${dayOf(l.t)} ${at(l.t)}`), l.text))), !s.log.length && h('p', null, 'Nothing has happened yet.'));
  }
  // The test of the town: what it asks for, and one button. While it runs, how the two jobs go.
  examCard() {
    const { sim } = this, s = sim.s, X = s.exam, name = D.TIERS[s.tier + 1]?.name; if (X?.on) {
      const L = s.contracts.active.filter(c => c.aim === 'exam'); return h('div', { class: 'card exam on', key: 'exam' }, h('b', null, 'The test of the town', h('span', null, `${hrs(Math.max(0, X.due - s.now))} left`)), L.length < 2 && h('p', { class: 'ok' }, icon('good'), 'One of the two jobs is done.'), L.map(c => h('div', { key: c.id }, this.meter(c.title, `${Math.floor(c.have)} of ${c.need}`, c.have / c.need), h('p', { class: this.jobTime(c) > X.due - s.now ? 'risk close' : 'risk' }, `Your boats need about ${hrs(this.jobTime(c))} more.`))), h('div', { class: 'c-top' }, this.btn('Open Contracts', () => this.openDrawer('clients'), { key: 'go', cls: 'main' })));
    }
    if (!sim.examOpen()) return null; const at_ = `${Math.floor(s.now / 30)} ${s.boats.length} ${X?.tries || 0}`; if (this.examAt !== at_) { this.examAt = at_; this.examIs = sim.examJobs(); } const P = this.examIs, w = sim.whyNotExam() || (P ? '' : 'Your boats cannot do two jobs for it now.');
    return h('div', { class: 'card exam', key: 'exam' }, h('b', null, 'The test of the town'), h('p', null, `One goal is missing. Pass this test instead, and the harbor becomes a ${name} at once.`), P && !sim.whyNotExam() && h('ul', { class: 'e-jobs' }, P.jobs.map(j => h('li', { key: j.title }, h('b', null, j.title)))), P && !sim.whyNotExam() && h('p', { class: 'risk' }, `Time: ${P.hours} h. Your boats need about ${hrs(Math.round(P.takes) * 60)}.`), P && !sim.whyNotExam() && h('p', null, `Finish well before the end, and the town gives you ${usd(P.gift)} more. A failed test costs nothing, and the next one is easier.`),
      h('div', { class: 'c-top' }, this.btn('Start the test', () => { if (!sim.startExam()) return; for (const c of s.contracts.active) if (c.aim === 'exam' && !sim.whyNotWorkContract(c.id)) sim.workContract(c.id); this.app.play('bold'); this.app.phone?.buzz([30, 40, 60]); }, { key: 'start', cls: 'main', why: w }), this.why(w)));
  }
  // What the town needs before the harbor may grow.
  goalsDrawer() {
    const { sim } = this, s = sim.s;
    const g = sim.goal(), near = g ? this.nearest(g) : [], pick = g && g.need < g.items.length, grant = g && D.TIERS[g.tier]?.grant, part = i => i.have / (i.need || 1), brings = g && UNLOCKS[g.tier] && [...(grant ? [`${usd(grant)} from the town`] : []), ...UNLOCKS[g.tier]];
    const go = { built: ['Build', () => this.build('buildings')], earned: ['Money', () => this.openDrawer('money')], boats: ['Boats to buy', () => this.build('boats')], jobs: ['Contracts', () => this.openDrawer('contracts')], lots: ['Fleet', () => this.openDrawer('fleet')], big: ['Fleet', () => this.openDrawer('fleet')], happy: ['Guests', () => this.showGuests()], turned: ['Map', () => this.openDrawer('map')], stages: ['Projects', () => this.build('projects')], money: ['Money', () => this.openDrawer('money')] };
    const items = g ? [...g.items].sort((a, b) => b.done - a.done || part(b) - part(a)) : [];
    return [h('div', { class: 'g-top', key: 'top' }, h('h3', null, g ? `Next: ${g.name}` : 'All goals reached'), g && h('div', { class: 'g-way' }, h('i', { class: 'track' }, h('i', { style: `width:${Math.max(2, Math.min(99, Math.floor(this.way(g) * 100)))}%` })), h('b', null, `${Math.min(99, Math.floor(this.way(g) * 100))}%`)), h('p', null, !g ? 'The harbor is yours. Play on as long as you like.' : pick ? `Reach any ${g.need} of these ${g.items.length}. ${items.filter(i => i.done).length} done.${items.some(i => !i.done && near.includes(i)) ? ' A star marks the nearest.' : ''}` : 'You need all of these.')),
      this.examCard(),
      g && h('div', { class: 'g-grid', key: 'goals' }, items.map(i => h('button', { type: 'button', key: i.key, class: `goal${i.done ? ' done' : near.includes(i) && pick ? ' near' : ''}`, title: `Open ${go[i.key][0]}`, onclick: go[i.key][1] }, icon(i.done ? 'good' : 'star'), h('div', null, this.meter(i.label, i.done ? 'Done' : this.amount(i), i.done ? 1 : part(i)), !i.done && C.GOALS[i.key] && g.tier < 6 && h('p', null, C.GOALS[i.key][1]))))),
      brings && this.foldLine('brings', 'What it brings', h('div', { class: 'brings', key: 'brings' }, h('ul', null, brings.map(t => h('li', { key: t }, t))))),
      this.foldLine('far', 'So far', h('div', { class: 'g-far', key: 'far' }, h('p', null, `${D.TIERS[s.tier].name}, reputation ${Math.round(s.rep)} of 100. ${many(s.stats.trips, 'trip')}, ${many(s.stats.visitors, 'guest')}, ${many(s.stats.contracts, 'contract')}, ${many(s.stats.incidents, 'breakdown')}. Earned ${usd(s.earned)}.`), s.records.trip > 0 && h('p', { key: 'rec' }, h('b', null, 'Your records: '), `best trip ${usd(s.records.trip)}. `, s.records.day > 0 && `Best day ${usd(s.records.day)}. `, s.records.row > 1 && `${s.records.row} contracts in time, one after the other.`)))];
  }
  starsDrawer() {
    const s = this.sim.s; return h('div', { class: 'g-stars', key: 'stars' }, h('div', { class: 'card s-sum' }, h('b', null, h('span', { class: 's-row' }, this.starsLine()), h('span', null, `${Math.round(s.rep)} of 100`)), h('i', { class: 'track' }, h('i', { style: `width:${clamp(s.rep, 0, 100).toFixed(0)}%` })),
      h('p', null, `Every ${D.GUESTS.fame} points bring one more boat that asks for a berth, and guests pay more.`)),
      h('div', { class: 'updown' }, h('div', null, h('b', { class: 'pos' }, 'Goes up'), h('ul', null, ['Contracts done in time', 'Guests at the end of their stay', 'Trips, most of all with passengers', 'Finds for your collection'].map(t => h('li', { key: t }, t)))),
        h('div', null, h('b', { class: 'neg' }, 'Goes down'), h('ul', null, [s.contracts.done < 3 ? `Late or dropped contracts: -${D.JOBS.rep}, once you have finished three` : `Late or dropped contracts: -${D.JOBS.rep}`, 'Limping home after a breakdown: -2', `Hitting something with passengers on board: -${D.HIT.rep}`, s.rep > D.REP.easy ? `Above ${D.REP.easy} it fades a little every day` : null].filter(Boolean).map(t => h('li', { key: t }, t))))));
  }
  // The wishes of the town: three to choose from, or the chosen one and how it goes.
  wishCard() {
    const { sim } = this, W = sim.s.wish; if (!W || !W.list.length) return null; const days = many(Math.max(1, Math.ceil((W.until - sim.s.now) / 1440)), 'day'), left = `${days} left`, n = v => Math.floor(v).toLocaleString('en-US'), thanks = k => h('p', { class: 'w-thanks' }, h('b', null, 'You get: '), `${C.TOWN[k].thanks(W.cash)}${C.TOWN[k].once ? '' : ', for a week'}.`), head = o => h('div', { class: 'w-who' }, portrait(C.TOWN[o.kind].who), h('div', null, h('b', null, sim.wishText(o)), h('p', { class: 'role' }, C.CAST[C.TOWN[o.kind].who].name)));
    if (W.pick) {
      const o = W.list.find(x => x.kind === W.pick); return h('div', { class: 'wishes', key: 'wish' }, h('h3', null, 'The wish of the week ', h('small', null, W.done ? `Done. New wishes in ${days}.` : left)), h('div', { class: 'card have' }, head(o), this.meter(W.done ? 'Done' : 'Progress', `${n(W.have)} of ${n(o.need)}${o.kind === 'rest' ? ' days' : ''}`, W.have / o.need), !W.done && h('p', null, C.TOWN[o.kind].how), thanks(o.kind)));
    }
    return h('div', { class: 'wishes', key: 'wish' }, h('h3', null, 'Wishes of the town. Choose one. ', h('small', null, `${left}. It costs nothing if you do not manage it.`)), h('div', { class: 'cards pick' }, W.list.map(o => h('div', { class: 'card', key: o.kind }, head(o),
      thanks(o.kind), h('div', { class: 'c-top' }, this.btn('Help with this', () => { if (sim.chooseWish(o.kind)) this.toast(`This week: ${sim.wishText(o)}.`); }, { cls: 'main', label: `Help with this: ${sim.wishText(o)}` }), this.more(`w-${o.kind}`)), this.open.has(`w-${o.kind}`) && h('p', { key: 'how' }, C.TOWN[o.kind].how), this.open.has(`w-${o.kind}`) && o.last !== null && h('p', { key: 'last' }, 'Your last week: ', h('b', null, n(o.last)))))));
  }
  localsDrawer() { return this[{ town: 'townTab', finds: 'findsTab', crew: 'crewTab' }[this.localTab]](); }
  // The wish of the week, then the people: who has something to say first, finished friends last.
  townTab() {
    const { sim, app } = this, s = sim.s, sight = s.sight, all = Object.keys(C.CAST), tale = k => s.cards.find(c => c.key === 'tale' && c.ctx.who === k), told = k => s.people[k]?.picks.length || 0, ends = k => told(k) === C.CAST[k].tale.length;
    const waits = k => !tale(k) && !!s.people[k]?.later, met = all.filter(k => told(k) || tale(k) || waits(k)).sort((a, b) => !!tale(b) - !!tale(a) || waits(b) - waits(a) || ends(a) - ends(b)), hidden = all.length - met.length;
    const L = s.lead?.told && s.lead.by ? s.lead : null;
    return [L && h('div', { class: 'card local', key: 'heard' }, portrait(`k:${L.by}`), h('div', null, h('b', null, L.by), h('p', null, `\u201c${C.leadOf(L.who, L.step).text}\u201d`), h('p', { class: 'ok' }, this.moreOf()))), sight && h('div', { class: 'spot', key: 'spot' }, h('i', { class: 'art', art: sight.kind }), h('p', null, C.SIGHTS[sight.kind].text), this.btn('Look', () => app.lookAt(), { cls: 'main' })),
      h('h3', { key: 'ph' }, 'People ', h('small', null, 'Hear four chapters, and a friend helps your harbor for good.')), h('div', { class: 'people', key: 'people' }, met.map(k => {
        const T = C.CAST[k], n = told(k), len = T.tale.length, card = tale(k), helps = ends(k) || n > 3;
        return h('div', { class: `card local${ends(k) ? ' done' : ''}`, key: k, title: ends(k) ? T.end : T.about }, portrait(k), h('div', null, h('b', null, T.name), h('p', { class: 'role' }, T.role),
          h('div', { class: 'pips', role: 'img', 'aria-label': `Chapter ${n} of ${len}` }, T.tale.map((_, i) => h('i', { class: i < n ? 'on' : '' })), h('span', null, ends(k) ? 'Friend of the harbor' : `${n} of ${len} chapters`)),
          h('p', null, h('b', null, helps ? 'Helps you: ' : 'As a friend: '), `${T.gives}.`), card && this.btn(C.scene(card).far ? 'Hear them out' : this.meetText(k), () => { if (this.unseen.has(card.id)) this.deal(card.id); this.meet(card.id); }), waits(k) && this.btn('Hear the story now', () => { if (sim.call(k)) { const c = tale(k); if (this.unseen.has(c.id)) this.deal(c.id); this.meet(c.id); } }, { key: 'call', why: sim.whyNotCall(k) })));
      }), hidden > 0 && h('div', { class: 'card local', key: 'hidden' }, portrait('?'), h('div', null, h('b', null, hidden === all.length ? 'Nobody yet' : `${hidden} more to meet`), h('p', null, 'People drop by as your harbor grows.'))))];
  }
  // Small pictures. A click on one tells its story in the line of its group.
  findsTab() {
    const { sim } = this, s = sim.s;
    return Object.entries(C.SETS).map(([set, Q]) => {
      const list = Object.keys(C.FINDS).filter(k => C.FINDS[k][0] === set), have = list.filter(k => s.album[k] !== undefined), on = have.includes(this.find) ? C.FINDS[this.find] : null;
      return h('div', { class: `card set${s.sets.includes(set) ? ' done' : ''}`, key: set }, h('b', null, Q.label, h('span', null, `${have.length} of ${list.length}`)), h('p', null, s.sets.includes(set) ? Q.prize : Q.how),
        h('div', { class: 'album' }, list.map(k => have.includes(k) ? h('button', { type: 'button', key: k, title: C.FINDS[k][1], 'aria-label': C.FINDS[k][1], 'aria-pressed': String(this.find === k), onclick: () => { this.find = this.find === k ? null : k; this.dirty = true; } }, h('i', { class: 'art', art: k })) : h('span', { key: k, class: 'miss', title: 'Not found yet', role: 'img', 'aria-label': 'Not found yet' }, '?'))),
        have.length > 0 && h('p', { class: 'say', 'aria-live': 'polite' }, on ? [h('b', null, `${on[1]}. `), on[2]] : 'Click a picture to read about it.'),
        h('p', null, h('b', null, s.sets.includes(set) ? 'Complete.' : `For all ${list.length}: `), s.sets.includes(set) ? '' : `${usd(C.purse(sim) * Q.pay)} and reputation.`));
    });
  }
  crewTab() {
    const { sim, app } = this, crew = sim.s.boats.filter(b => !b.lentUntil && !b.mine).sort((a, b) => b.skipper.level - a.skipper.level);
    return crew.length ? h('div', { class: 'crew', key: 'crew' }, crew.map(b => h('button', { key: b.id, type: 'button', onclick: () => { this.closeDrawer(false); app.visit({ kind: 'boat', id: b.id }); }, title: `Show ${b.name}` }, portrait(`k:${b.skipper.name}`), h('span', null, h('b', null, b.skipper.name), `Level ${b.skipper.level}, ${b.name}`)))) : h('p', { key: 'none' }, 'No skippers yet. Hire one on the panel of a boat.');
  }
  weatherDrawer() {
    const { sim } = this, s = sim.s, list = sim.forecast();
    return [h('div', { class: 'sky', key: 'sky' }, list.map((b, i) => h('div', { class: `sky-b w-${b.state}`, key: `w${b.from}` }, icon(b.state), h('b', null, C.WEATHER[b.state].label), h('span', null, i === 0 && b.from <= s.now ? `until ${at(b.to)}` : `${dayOf(b.from) > sim.day() ? `day ${dayOf(b.from)}, ` : ''}from ${at(b.from)}`), h('span', null, b.sure === false ? 'not certain' : 'certain')))),
      h('p', { key: 'p' }, 'In rough sea the boat rolls more. In a storm only fishing boats go out.')];
  }

  /* ---------- chart ---------- */
  // A large page: the chart, and beside it every kind of trip. What is under the pointer in one is marked in the other.
  mapDrawer() {
    const { sim } = this, s = sim.s, flag = sim.flag(), on = this.chartOn;
    return [h('div', { class: 'chart', key: 'c' }, h('canvas', { key: 'cv', id: 'chart', own: true, role: 'img', 'aria-label': 'Sea chart with your boats at sea. The list beside it leads to the same places.', onclick: e => this.chartClick(e), onpointermove: e => this.chartHover(e), onpointerleave: () => this.chartMark(null) })),
      s.hands ? h('div', { class: 'ways', key: 'w' }, h('p', null, 'Your harbor, the bay and the islands.')) : h('div', { class: 'ways', key: 'w', onpointerleave: () => this.chartMark(null) }, h('h3', null, 'Good trips today'), Object.entries(D.ROUTES).map(([k, r]) => {
        const open = r.tier <= s.tier, q = open && sim.sea(k), viv = q && (q.black || flag?.route === k && !flag.deal), note = !open ? `Opens at ${D.TIERS[r.tier].name}` : q.black ? `Vivian, until day ${dayOf(q.black)}` : viv ? `Vivian, noon ${flag.at - s.now > 720 ? 'tomorrow' : 'today'}` : sim.resting(k) ? 'Rests for Tomas' : q.busy ? q.busy.short : q.boats ? '' : 'No boat for this';
        const mark = () => this.chartMark({ kind: 'dest', id: r.dest, route: k }), hot = on && on.kind === 'dest' && (on.route ? on.route === k : on.id === r.dest);
        return h('button', { key: k, class: `line${open ? '' : ' dim'}${hot ? ' hot' : ''}`, title: `Go to ${L.DESTS[r.dest].label}`, onpointerenter: e => { if (e.pointerType !== 'touch') mark(); }, onfocus: mark, onclick: () => this.chartGo({ kind: 'dest', id: r.dest }) },
          h('span', { class: 'w-top' }, h('b', null, r.label), note && h('em', { class: viv ? 'neg' : q && q.busy && !sim.resting(k) ? 'busy' : '' }, note)), h('span', { class: 'w-low' }, h('small', null, L.DESTS[r.dest].label), open && this.dots(q)));
      }), h('ul', { class: 'legend', key: 'legend', 'aria-label': 'What the signs mean' }, [['own', 'Your boat'], ['guest', 'A guest'], ['help', 'Needs help'], ['dot', 'Good trip'], ['viv', 'Vivian']].map(([k, t]) => h('li', { key: k }, h('i', { class: `g-${k}` }), t))), h('p', { key: 'say' }, this.finger ? 'Tap a boat or a place to go there.' : 'Click a boat or a place to go there.'))];
  }
  chartMark(p) { const id = q => q ? `${q.kind} ${q.id} ${q.route || ''}` : ''; if (id(p) === id(this.chartOn)) return; this.chartOn = p; this.dirty = true; }
  // The map covers the harbor, so it closes when something in the harbor is to be seen.
  chartGo(p) { const { app } = this; app.play('click'); this.chartOn = null; if (!this.sim.s.hands) this.closeDrawer(false); app.visit(p); if (p.kind === 'boat' && !app.fleet.pose(p.id)?.vis) app.focusLost(p.id); this.dirty = true; }
  chartXY(x, z) { const c = this.chart; return [(x + 575) * c.s + c.ox, (z + 95) * c.s + c.oy]; }
  drawChart() {
    const cv = $('chart'); if (!cv) return;
    const w = cv.clientWidth, hh = cv.clientHeight; if (w < 20 || hh < 20) return;
    const { sim, app } = this, dpr = Math.min(2, window.devicePixelRatio || 1), sc = Math.min(w / 1190, hh / 1010), key = [w, hh, dpr, sim.s.docks.join(), sim.s.tier, sim.s.finale.stage].join('|');
    if (this.chartKey !== key || !this.chart || cv.width !== Math.round(w * dpr)) {
      this.chart = { s: sc, ox: (w - 1190 * sc) / 2, oy: (hh - 1010 * sc) / 2, boxes: [], back: this.chart?.back || document.createElement('canvas') }; this.chartKey = key;
      cv.width = this.chart.back.width = Math.round(w * dpr); cv.height = this.chart.back.height = Math.round(hh * dpr);
      const g = this.chart.back.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); this.chartBack(g, w, hh);
    }
    const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.chart.back, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hands = sim.s.hands, spots = [...this.chart.boxes]; this.chartLanes(g); if (!hands) this.chartSea(g, sc, spots);
    const port = { boat: 0, guest: 0 }, names = [], big = clamp(sc * 14, 6, 9);
    for (const m of sim.movers()) {
      const own = !!sim.boat(m.id), on = app.selectedBoat === m.id, home = m.nav.st === 'berth'; if (home) port[own ? 'boat' : 'guest']++; if (home && !on && !hands) continue;
      const p = app.fleet.pose(m.id); if (!p || !p.vis) continue;
      const [x, y] = this.chartXY(p.x, p.z), bad = own && !!m.trip?.trouble, hot = this.chartOn?.id === m.id, r = home ? big * 0.7 : m.type === 'cargo' || m.type === 'ferry' || m.type === 'liner' ? big + 2 : big;
      if (on || hot) { g.beginPath(); g.arc(x, y, r + 5, 0, 7); g.fillStyle = '#ffd24a'; g.fill(); g.strokeStyle = '#14303f'; g.lineWidth = 1.5; g.stroke(); }
      g.save(); g.translate(x, y); g.rotate(-p.h); g.beginPath(); g.moveTo(0, r + 2); g.lineTo(r * 0.7, -r); g.lineTo(0, -r * 0.6); g.lineTo(-r * 0.7, -r); g.closePath();
      g.fillStyle = bad ? '#a93226' : own ? '#14303f' : '#f4eddc'; g.fill(); g.strokeStyle = own ? '#f4eddc' : '#14303f'; g.lineWidth = 1.5; g.stroke(); g.restore();
      spots.push([x - r, y - r, x + r, y + r]); if (own || hot) names.push({ m, x, y, r, bad, must: on || bad || hot });
    }
    if (!hands) spots.push(this.chartText(g, `Your harbor: ${port.boat ? many(port.boat, 'boat') : 'no boats'}${port.guest ? ` and ${many(port.guest, 'guest')}` : ''} in port`, ...this.chartXY(20, -52), '#14303f', 'center', true));
    // Names last, where there is room for them; a boat that needs you always gets hers.
    for (const n of names.sort((a, b) => b.must - a.must)) {
      const t = n.bad ? `${n.m.name}: help` : n.m.name, hf = this.chartWidth(g, t) / 2 + 3, d = n.r + 11, W = w, at = [[n.x, n.y - d], [n.x, n.y + d], [n.x + n.r + 4 + hf, n.y], [n.x - n.r - 4 - hf, n.y]].map(([x, y]) => [x, y, [x - hf, y - 8, x + hf, y + 8]]);
      const free = at.find(([, , b]) => b[0] > 0 && b[2] < W && b[1] > 0 && b[3] < hh && !spots.some(o => o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1])) || (n.must && at[0]); if (!free) continue;
      this.chartText(g, t, free[0], free[1], n.bad ? '#a93226' : '#14303f', 'center', true); spots.push(free[2]);
    }
  }
  // Out and home, only for what is under the pointer or selected.
  chartLanes(g) {
    const { sim, app } = this, s = sim.s, on = this.chartOn, list = []; if (s.hands) return;
    const ofBoat = id => { const b = sim.boat(id), t = b?.trip; if (t && !t.helps) list.push([b.type, b.berth, D.ROUTES[t.route].dest]); };
    if (app.selectedBoat) ofBoat(app.selectedBoat); if (on?.kind === 'boat') ofBoat(on.id);
    if (on?.kind === 'dest') for (const [k, r] of Object.entries(D.ROUTES)) if (r.dest === on.id && r.tier <= s.tier && (!on.route || on.route === k)) { const type = Object.keys(D.BOATS).find(t => D.BOATS[t].routes.includes(k)); list.push([type, { S: 's1.0', M: 'm1.1', L: 'q1.0' }[D.BOATS[type].size], r.dest]); }
    g.setLineDash([7, 5]); g.lineWidth = 2; g.strokeStyle = '#1f5c7d';
    for (const [type, berth, dest] of list) for (const dir of ['out', 'back']) { const p = legPath(type, berth, dest, 0, dir); g.beginPath(); for (let i = 0; i < p.x.length; i += 3) { const [x, y] = this.chartXY(p.x[i], p.z[i]); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
    g.setLineDash([]);
  }
  // Where the name of a place stands, in the middle of the text: under an island, or over open water.
  chartName(d) {
    const I = { isle: 'lighthouse', cove: 'palm', gull: 'gull' }[d]; if (I) { const i = L.ISLANDS.find(q => q.id === I), [x, y] = this.chartXY(i.x, i.z + i.r); return [x, y + 11]; }
    if (d === 'coast' || d === 'ocean') { const [x, y] = this.chartXY(d === 'coast' ? 155 : -350, 900); return [x, y - 16]; }
    const T = L.DESTS[d].slots; return this.chartXY(T.reduce((n, q) => n + q[0], 0) / T.length, T[0][1] - 40);
  }
  // The good trips of every place under its name, one row for each kind of trip in the order of the list, and a flag where Vivian is or will be.
  chartSea(g, sc, spots) {
    const { sim } = this, s = sim.s, flag = sim.flag(), on = this.chartOn, r = clamp(sc * 11, 2.6, 4.6), step = r * 2.6, by = {};
    for (const [k, R] of Object.entries(D.ROUTES)) if (R.tier <= s.tier) (by[R.dest] ||= []).push(k);
    for (const [d, routes] of Object.entries(by)) {
      const [x, y] = this.chartName(d), n = Math.max(...routes.map(k => sim.free(k))), held = routes.some(k => s.black[k]), comes = !flag?.deal && routes.includes(flag?.route), cy = y + 11 + r, label = this.chartLabel(d), hf = Math.max(this.chartWidth(g, label) / 2 + 6, n / 2 * step + 4), end = cy + (n ? routes.length - 1 : -1) * step + r + 4;
      if (on?.kind === 'dest' && on.id === d) { g.fillStyle = '#ffd24a'; g.strokeStyle = '#14303f'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x - hf, y - 11, hf * 2, Math.max(22, end - y + 11), 4); g.fill(); g.stroke(); this.chartText(g, label, x, y, '#14303f', 'center', true, '#ffd24a'); }
      g.lineWidth = 1; g.fillStyle = '#ffc21a'; g.strokeStyle = '#14303f';
      routes.forEach((k, j) => { const m = sim.free(k); for (let i = 0; i < m; i++) { g.beginPath(); g.arc(x + (i - (m - 1) / 2) * step, cy + j * step, r, 0, 7); g.fill(); g.stroke(); } });
      if (n) spots.push([x - n / 2 * step, cy - r, x + n / 2 * step, end]);
      if (held || comes) { const fx = x + this.chartWidth(g, label) / 2 + 6, top = y - 9; g.fillStyle = '#14303f'; g.fillRect(fx, top, 2, 17); g.beginPath(); g.moveTo(fx + 2, top); g.lineTo(fx + 15, top + 4); g.lineTo(fx + 2, top + 9); g.closePath(); g.fillStyle = held ? '#111' : '#a93226'; g.fill(); }
    }
  }
  chartLabel(d) { return `${L.DESTS[d].off ? '\u2193 ' : ''}${L.DESTS[d].label}`; }
  chartFont(g, bold) { g.font = `${bold ? 600 : 400} ${13 * Math.min(1.15, this.app.settings.scale / 100)}px Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif`; }
  chartWidth(g, t) { t = tr(t); this.chartFont(g, true); return g.measureText(t).width; }
  chartText(g, t, x, y, color = '#14303f', align = 'center', bold = false, halo = '#eaf0e6') {
    t = tr(t);
    const W = this.$drawer.querySelector('.chart').clientWidth; this.chartFont(g, bold); g.textAlign = align; g.textBaseline = 'middle';
    const half = g.measureText(t).width / 2 + 3; if (align === 'center') x = clamp(x, half, W - half);
    g.strokeStyle = halo; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); return [x - half, y - 9, x + half, y + 9];
  }
  chartBack(g, w, hh) {
    const c = this.chart, S = v => v * c.s, XY = (x, z) => this.chartXY(x, z), path = pts => { g.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = XY(x, z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); };
    g.fillStyle = '#eaf0e6'; g.fillRect(0, 0, w, hh);
    // shallow water: along the shore, inside the breakwater and round the islands
    g.fillStyle = '#c4dbd9'; const shore = XY(0, 0)[1]; g.fillRect(0, 0, w, shore + S(45));
    path([...L.BREAKWATER[0], ...L.BREAKWATER[1]]); g.closePath(); g.fill();
    for (const i of L.ISLANDS) { const [x, y] = XY(i.x, i.z); g.beginPath(); g.arc(x, y, S(i.r * 1.45), 0, 7); g.fill(); }
    // grid
    g.strokeStyle = '#14303f22'; g.lineWidth = 1; g.beginPath(); for (let v = -500; v <= 600; v += 200) { const [x] = XY(v, 0); g.moveTo(x, 0); g.lineTo(x, hh); } for (let v = 100; v <= 900; v += 200) { const [, y] = XY(0, v); g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
    // land
    const land = '#e3cf9c', edge = '#14303f'; g.fillStyle = land; g.strokeStyle = edge; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(-5, -5); g.lineTo(-5, shore + S(30)); const a = XY(-430, 18), b = XY(-300, 0), d = XY(350, 0), e = XY(470, 20); g.quadraticCurveTo(a[0], a[1], b[0], b[1]); g.lineTo(d[0], d[1]); g.quadraticCurveTo(e[0], e[1], w + 5, shore + S(34)); g.lineTo(w + 5, -5); g.closePath(); g.fill(); g.stroke();
    for (const i of L.ISLANDS) { const [x, y] = XY(i.x, i.z); g.beginPath(); for (let k = 0; k <= 40; k++) { const t = k / 40 * Math.PI * 2, r = S(i.r) * (0.9 + 0.08 * Math.sin(t * 3 + i.x) + 0.05 * Math.sin(t * 5 + i.z)); g.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); } g.closePath(); g.fill(); g.stroke(); }
    // breakwater, docks, lights
    g.lineCap = g.lineJoin = 'round'; for (const wall of L.BREAKWATER) { path(wall); g.strokeStyle = edge; g.lineWidth = Math.max(4, S(15)); g.stroke(); g.strokeStyle = land; g.lineWidth = Math.max(1.5, S(15) - 2.5); g.stroke(); }
    for (const k of L.DOCKS) { const have = this.sim.s.docks.includes(k.id), [x, y] = XY(k.x - k.w / 2, 0), ww = Math.max(3, S(k.w)); if (have) { g.fillStyle = edge; g.fillRect(x, y, ww, S(k.len)); } else { g.setLineDash([3, 3]); g.strokeStyle = '#14303f88'; g.lineWidth = 1; g.strokeRect(x, y, ww, S(k.len)); g.setLineDash([]); } }
    for (const [p, col] of [[L.GATE.green, '#2b6b4f'], [L.GATE.red, '#a93226']]) { const [x, y] = XY(p[0], p[1]); g.beginPath(); g.arc(x, y, 4, 0, 7); g.fillStyle = col; g.fill(); g.strokeStyle = '#f4eddc'; g.lineWidth = 1.5; g.stroke(); }
    // names
    const box = c.boxes = [], name = (d, color) => box.push(this.chartText(g, this.chartLabel(d), ...this.chartName(d), color));
    for (const d of ['isle', 'cove', 'gull']) name(d, edge); for (const d of ['bay', 'shoal', 'deep', 'coast', 'ocean']) name(d, '#1f5c7d');
    { const i = L.ISLANDS.find(q => q.id === 'quarry'), [x, y] = XY(i.x, i.z - i.r); box.push(this.chartText(g, i.label, x, y - 10)); }
    if (this.sim.s.hands) this.chartText(g, 'Your harbor', ...XY(-420, -50), edge, 'center', true);
    // compass rose: the land lies north on this chart
    const [cx, cy] = XY(545, 330), r = 15; g.strokeStyle = g.fillStyle = edge; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx, cy - r - 5); g.lineTo(cx + 5, cy); g.lineTo(cx, cy + r + 5); g.lineTo(cx - 5, cy); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(cx, cy - r - 5); g.lineTo(cx + 5, cy); g.lineTo(cx - 5, cy); g.fill();
  }
  chartPick(e) {
    if (!this.chart) return null;
    const { sim, app } = this, x = e.offsetX, y = e.offsetY; let best = null, near = this.finger ? 28 : 18;
    for (const m of sim.movers()) { if (m.nav.st === 'berth' && !sim.s.hands && app.selectedBoat !== m.id) continue; const p = app.fleet.pose(m.id); if (!p || !p.vis) continue; const q = this.chartXY(p.x, p.z), n = Math.hypot(q[0] - x, q[1] - y); if (n < near) { near = n; best = { kind: sim.boat(m.id) ? 'boat' : 'visitor', id: m.id }; } }
    if (best) return best;
    const z = (y - this.chart.oy) / this.chart.s - 95, wx = (x - this.chart.ox) / this.chart.s - 575;
    if (z > 840) return { kind: 'dest', id: wx < 0 ? 'ocean' : 'coast' };
    const spots = [['isle', 210, 470, 110], ['cove', -400, 410, 130], ['gull', 420, 705, 150]];
    for (const [id, a, b, r] of spots) if (Math.hypot(wx - a, z - b) < r) return { kind: 'dest', id };
    for (const id of ['bay', 'shoal', 'deep']) { const s = L.DESTS[id].slots, a = Math.min(s[0][0], s[s.length - 1][0]) - 40, b = Math.max(s[0][0], s[s.length - 1][0]) + 40; if (wx > a && wx < b && Math.abs(z - s[0][1]) < 50) return { kind: 'dest', id }; }
    if (z > -5 && z < 95) { const k = L.DOCKS.find(q => Math.abs(q.x - wx) < 26); if (k) return { kind: 'dock', id: k.id }; }
    if (z <= 0 && z > -70) { const k = L.PLOTS.find(q => Math.abs(q.x - wx) < 25); if (k) return { kind: 'plot', id: k.id }; if (Math.abs(wx - 295) < 40) return { kind: 'finale' }; }
    return null;
  }
  chartClick(e) { const p = this.chartPick(e); if (p) this.chartGo(p); }
  chartHover(e) { const p = this.chartPick(e); e.currentTarget.style.cursor = p ? 'pointer' : ''; e.currentTarget.title = p ? tr(this.nameOf(p)) : ''; if (e.pointerType !== 'touch') this.chartMark(p); }

  /* ---------- placement ---------- */
  stripView(p) {
    const { sim, app } = this, dock = p.mode === 'dock', B = dock ? D.DOCKS[p.hover || p.type] : D.BUILDINGS[p.type], cost = dock ? B.cost : p.from !== null ? sim.s.plots[p.from].spent * D.MOVE_COST : sim.price('building', p.type), has = p.hover !== null && p.hover !== undefined, w = has ? app.placementWhy(p.hover) : '';
    return [h('header', { class: 'p-head', key: 'h' }, h('h2', null, `${p.from !== null ? 'Move' : 'Place'} the ${lower(dock ? 'dock' : B.label)}, ${usd(cost)}`), this.btn('Cancel', () => app.cancelPlacement(), { title: 'Cancel (Esc)' })),
      h('div', { class: 'row', key: 'sites', role: 'group', 'aria-label': 'Places' }, p.all.filter(id => !dock || !(sim.s.docks.includes(id) || sim.s.dockWork[id])).map(id => { const why = app.placementWhy(id);
        return h('button', { key: String(id), class: `site${p.hover === id ? ' on' : ''}${p.best === id ? ' best' : ''}`, 'aria-pressed': String(p.pick === id), 'aria-disabled': why ? 'true' : null, onfocus: () => app.placementHover(id), onpointerenter: e => { if (e.pointerType !== 'touch') app.placementHover(id); }, onclick: () => app.placementPick(id) }, dock ? D.DOCKS[id].label : `Plot ${id + 1}`, p.best === id && h('em', null, 'Best now'), why ? icon('lock') : !dock && h('span', null, this.faces(id))); })),
      h('div', { class: 'strip-info', key: 'i' }, !has ? h('p', null, C.FRONT_TEXT[p.type] ? `It helps the dock right in front of it: ${lower(C.FRONT_TEXT[p.type])}. Choose a place here or in the harbor.${this.bestPlot(p.type) && ` It helps most on ${this.bestPlot(p.type)}`}` : this.finger ? 'Tap a glowing place in the harbor, or choose one here.' : 'Click a glowing place in the harbor, or choose one here.') : [w && this.why(w), dock ? this.frontLines(p.hover) : [this.notes(p.type, p.hover), C.FRONT_TEXT[p.type] && this.lying(p.hover)]]),
      this.btn(p.pick === null ? 'Choose a place first' : `${p.from !== null ? 'Move it to' : dock ? 'Build' : 'Build on'} ${dock ? lower(D.DOCKS[p.pick].label) : `plot ${p.pick + 1}`}, ${usd(cost)}`, () => app.placeAt(p.pick), { cls: 'main', key: 'go', why: p.pick === null ? 'Choose a place first.' : w })];
  }

  /* ---------- dialogs ---------- */
  // The game as an app: the browser asks when it can, otherwise we say where to press.
  canInstall() { return !installed() && !window.harborInstalled && (!!window.harborInstall || matchMedia('(pointer: coarse)').matches); }
  async install() {
    const ask = window.harborInstall; if (!ask) return this.dialog({ name: 'install' }); window.harborInstall = null; ask.prompt(); try { await ask.userChoice; } catch { /* closed */ } this.dirty = true; if (this.dialogs.length) this.drawDialog();
  }
  installBox() {
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return [this.head('Install the game', () => this.closeDialog()), h('ol', { class: 'howto', key: 'how' }, (apple ? ['Open this page in Safari.', 'Press the Share button, the square with an arrow.', 'Choose "Add to Home Screen", then Add.'] : ['Open the menu of the browser, the three dots.', 'Choose "Install app" or "Add to Home screen".', 'Confirm. Harbor now has its own icon.']).map(t => h('li', { key: t }, t))),
      apple && h('p', { key: 'save' }, 'On an iPhone the app starts with a new harbor. To take yours along, first choose Save a copy in Settings, then Load a copy in the app.'), h('p', { key: 'off' }, 'After the first start the game also works without internet.'), h('div', { class: 'row s-end', key: 'end' }, h('button', { class: 'main', onclick: () => this.closeDialog() }, 'Close'))];
  }
  title() { window.addEventListener('harbor-install', () => { if (this.dialogs.length) this.drawDialog(); }); this.dialogs = [{ name: 'title', fixed: true }]; this.drawDialog(true); }
  // A harbor saved just after six opens with the page of the morning, which says all that the other page would.
  welcome() { const six = this.sim.s.now % 1440 >= 360 && this.sim.s.now % 1440 < 370 && !this.sim.s.hands && this.stored('harbor-today') === 'open'; if (six) { this.app.setSpeed(1); this.openToday(); } else this.dialog({ name: 'welcome' }); }
  // The page of the morning. It opens by itself at 06:00 unless the player asked it not to; the clock stands still while any dialog is open.
  openToday() {
    const { app } = this; if (this.sim.s.hands || !app.playing || this.dialogs.length) return; if (app.placement) app.endPlacement();
    this.todayDue = false; this.teller.drop(n => n.key === 'report'); app.play('open'); this.dialog({ name: 'today' });   // the page says itself what yesterday was
  }
  // At 06:00: at once, or as soon as the player is done with what is in hand.
  morning() {
    const { app, sim } = this; if (this.dialogs.length || app.placement || app.photo || this.scene()) return;
    if (sim.s.now / 60 % 24 < 12) this.openToday(); this.todayDue = false;
  }
  // The button at the end of the page. In the morning it always starts the clock, also when the game was paused before.
  endToday(start) { const { app } = this; if (start && !app.resume && !this.sim.s.cards.some(c => c.kind === 'urgent')) app.resume = app.lastSpeed || 1; this.closeDialog(); }
  showIdle() { const idle = this.sim.s.boats.filter(b => this.sim.status(b.id).key === 'idle'); if (idle.length === 1) return this.app.visit({ kind: 'boat', id: idle[0].id }); this.filter = 'idle'; this.fleetShown = []; this.openDrawer('fleet'); }
  weather() { if (this.sim.s.hands) this.toggleDrawer('weather'); else if (this.sim.galeOn()) this.showGale(); else if (this.sim.lightsOn()) this.showLights(); else this.openToday(); }
  // The page of the Great Storm. It opens by itself twice: when Tomas warns you, and on the morning after, once the player is done with what is in hand.
  showGale() { const { app, sim } = this; if (!sim.s.gale || !app.playing || this.dialogs.length || this.scene()) return false; if (app.skipping) app.endSkip(); if (app.placement) app.endPlacement(); app.play('open'); this.dialog({ name: 'gale' }); sim.galeSeen(); return true; }
  galeBox() { return galeBox(this); }
  galeWaits() { const g = this.sim.s.gale, { app } = this; if (!g || g.seen || this.todayDue || this.dialogs.length || app.placement || app.photo || app.wheel?.on || this.scene() || this.tale) return; this.showGale(); }
  // The Night of Lights opens its page when the news comes and at midnight, and ends with the ending.
  showLights() { const { app, sim } = this, g = sim.s.lights; if (!g || !app.playing || this.dialogs.length || this.scene()) return false; if (app.skipping) app.endSkip(); if (app.placement) app.endPlacement(); app.play(g.over ? 'success' : 'open'); this.dialog({ name: g.over ? 'ending' : 'lights' }); sim.lightsSeen(); return true; }
  lightsBox() { return lightsBox(this); }
  lightsWait() { const g = this.sim.s.lights, { app } = this; if (!g || g.seen || this.todayDue || this.dialogs.length || app.placement || app.photo || app.wheel?.on || this.scene() || this.tale) return; this.showLights(); }
  todayBox() { return todayBox(this); }
  drawDialog(fresh = false) {
    const d = this.dialogs[this.dialogs.length - 1], el = this.$dialog; if (this.held === el && !fresh) return;
    const others = ['scene', 'wheel', 'bar', 'chip', 'alerts', 'inspector', 'drawer', 'strip', 'nav', 'tools']; for (const n of others) this[`$${n}`].inert = !!d;
    el.hidden = !d; if (!d) return;
    el.className = `ui dlg-${d.name}${['gale', 'lights'].includes(d.name) ? ' dlg-today' : ''}`;
    patchKids(el, [h('div', { class: 'box', key: d.name, role: 'dialog', 'aria-modal': 'true', 'aria-label': { title: 'Harbor', fresh: 'New harbor', settings: 'Settings', note: 'Write a note', welcome: 'Welcome back', install: 'Install the game', tier: 'New stage', ending: 'The Grand Harbor', today: 'Today', gale: 'The Great Storm', lights: 'The Night of Lights' }[d.name], tabindex: '-1', onkeydown: e => this.trap(e) }, flat([this[`${d.name}Box`](d)]))]);
    if (fresh) { const box = el.firstChild; (box.querySelector('[data-first], .set-body button, .set-body input') || box).focus({ preventScroll: true }); }
  }
  trap(e) {
    if (e.key !== 'Tab') return;
    const list = [...this.$dialog.querySelectorAll('button, input, select, textarea')].filter(n => n.offsetParent && !n.disabled); if (!list.length) return;
    const a = document.activeElement, first = list[0], last = list[list.length - 1];
    if (e.shiftKey && (a === first || !list.includes(a))) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }
  stored(k) { try { return this.app.storage?.getItem(k) || ''; } catch { return ''; } }
  titleBox() {
    const has = this.sim.hasSave, s = this.sim.s, note = !has && this.sim.brokenSave ? 'The saved harbor could not be read. Its text is kept, and you can start a new one.' : !has && this.stored('harbor-save-v1') ? 'This is a new game. Your old harbor cannot be continued.' : !this.app.storage ? 'This browser does not allow saving. You can play, and export your harbor from Settings.' : '';
    return [h('h1', null, 'Harbor'), h('p', { class: 'lead' }, 'One old boat, one small dock. Make it a port that is on the map.'), note && h('p', { class: 'why' }, note),
      h('div', { class: 'stack' }, has && h('button', { class: 'main big', key: 'c', 'data-first': true, onclick: () => this.app.continueGame() }, h('b', null, 'Continue'), h('span', null, `Day ${this.sim.day()}, ${D.TIERS[s.tier].name}, ${usd(s.money)}`)),
        h('button', { class: `big${has ? '' : ' main'}`, key: 'n', 'data-first': has ? null : true, onclick: () => this.dialog({ name: 'fresh' }) }, h('b', null, 'New harbor'), h('span', null, 'Start with nothing')), this.app.keptText() && h('button', { class: 'big', key: 'k', onclick: () => this.app.openKept() }, h('b', null, 'Other harbor'), h('span', null, 'The one you put aside')), this.canInstall() && h('button', { class: 'big', key: 'app', onclick: () => this.install() }, h('b', null, 'Install the game'), h('span', null, 'Full screen, with its own icon')), h('button', { class: 'big', key: 's', onclick: () => this.dialog({ name: 'settings' }) }, h('b', null, 'Settings'))), this.languageRow()];
  }
  languageRow() { return h('div', { class: 'field lang', key: 'lang' }, h('span', null, 'Language'), this.switcher('Language', languages, lang, l => this.setLanguage(l))); }
  // Everything on the screen is written again in the other language.
  async setLanguage(l) {
    try { await setLang(l); } catch { this.toast('A part of the game could not be loaded: js/he.js', true); return; }
    for (const el of document.querySelectorAll('.ui, .ui *')) el.__p = undefined; for (const t of this.tags) { t.id = null; t.text = ''; t.el.className = ''; }
    this.app.rulers?.(); this.dirty = true; this.drawDialog();
  }
  freshBox() {
    const T = { relaxed: `Trips pay ${pct(D.DIFFICULTY.relaxed.pay - 1)} more, and Vivian is weaker. For a calm evening.`, standard: 'The game as it is meant to be.', hard: `Trips pay ${pct(1 - D.DIFFICULTY.hard.pay)} less, Vivian is stronger, and from the third stage on you need ${D.DIFFICULTY.hard.goals} goals instead of ${D.DIFFICULTY.standard.goals}.` };
    return [h('h2', null, 'New harbor'), this.sim.hasSave || this.app.playing ? h('p', null, 'Your present harbor is put aside. You find it again on the title screen, as "Other harbor".') : null, h('p', null, 'You start with nothing: a debt, a broken dock and one bad boat. How hard should it be?'),
      h('div', { class: 'stack' }, Object.entries(D.DIFFICULTY).map(([k, d]) => h('button', { class: `big${k === 'standard' ? ' main' : ''}`, key: k, 'data-first': k === 'standard' ? true : null, onclick: () => this.app.newGame(k) }, h('b', null, d.label), h('span', null, T[k])))), this.btn('Back', () => this.closeDialog())];
  }
  welcomeBox() {
    const { sim, app } = this, s = sim.s, idle = s.boats.filter(b => sim.status(b.id).key === 'idle'), g = sim.goal();
    return [h('h2', null, 'Welcome back'), h('p', null, `Day ${sim.day()}, ${sim.clock()}. ${D.TIERS[s.tier].name}. The clock is stopped until you are ready.`),
      h('ul', null, s.flag && !s.flag.let && s.flag.boats.length < s.flag.n && h('li', null, `Vivian comes to ${sim.sea(s.flag.route).place} at ${sim.at(s.flag.at)}. Her black yacht lies outside.`), s.picks > 0 && s.asks.length > 0 && !s.tomas && h('li', null, `You can still welcome ${many(s.picks, 'guest')} today.`), h('li', null, idle.length ? `${many(idle.length, 'boat')} idle: ${idle.slice(0, 4).map(b => b.name).join(', ')}${idle.length > 4 ? ' and others' : ''}` : 'Every boat has something to do.'), h('li', null, s.contracts.active.length ? `Open contracts: ${s.contracts.active.map(c => c.title).join('; ')}` : 'No open contracts.'), g && h('li', null, `Next goal: ${g.name}`)),
      h('div', { class: 'row' }, h('button', { class: 'main', 'data-first': true, onclick: () => { this.closeDialog(); app.setSpeed(1); } }, 'Open the harbor'), this.btn('Look around first', () => { this.closeDialog(); this.looking = true; this.dirty = true; }))];
  }
  tierBox(d) {
    const t = d.data;
    return [h('div', { class: 'paper', key: 'paper', 'aria-hidden': 'true' }, Array.from({ length: 34 }, (_, i) => h('i', { key: `p${i}`, style: `left:${(i * 29.3 + 4) % 100}%;background:${['#ffd24a', '#a93226', '#1f5c7d', '#f4eddc', '#2b6b4f'][i % 5]};--x:${(i * 37) % 160 - 80}px;--r:${(i * 151) % 720 - 360}deg;animation-delay:${(i * 0.137) % 1.6}s` }))), h('p', { class: 'over' }, 'Your harbor has grown'), h('h1', null, t.name), t.test && h('p', { class: 'ok' }, icon('good'), t.test === 'best' ? 'You passed the test with time to spare.' : 'You passed the test of the town.'), t.grant ? h('p', null, `The town pays you a grant of ${usd(t.grant)}.`) : null, h('h3', null, 'New from now on'), h('ul', null, (UNLOCKS[t.tier] || []).map(x => h('li', null, x))),
      h('div', { class: 'row' }, h('button', { class: 'main', 'data-first': true, onclick: () => { this.closeDialog(); this.build(t.tier === 5 ? 'projects' : 'buildings'); } }, 'See what you can build'), this.btn('Carry on', () => this.closeDialog()))];
  }
  endingBox() { return endingBox(this); }
  // A word to whoever builds the game, at the moment it comes to mind. It goes into the diary, with the day and the page.
  noteBox() {
    const { app } = this, T = this.text, done = () => { if (!T.note?.trim()) return; app.diary?.note(T.note); T.note = ''; this.closeDialog(); this.toast('Written into the diary.'); };
    return [this.head('Write a note', () => this.closeDialog()), h('p', null, 'What was fun, boring or unclear just now? The day and the page are noted with it.'), h('textarea', { rows: 4, maxlength: 400, 'aria-label': 'Your note', 'data-first': true, value: T.note || '', oninput: e => { T.note = e.target.value; this.dirty = true; } }), h('div', { class: 'row' }, this.btn('Write it down', done, { key: 'ok', cls: 'main', why: T.note?.trim() ? '' : 'Write something first.' }), this.btn('Diary', () => { this.closeDialog(); this.dialog({ name: 'settings' }); this.setTab = 'save'; }, { key: 'd', cls: 'quiet' }))];
  }
  diaryView() {
    const J = this.app.diary; if (!J) return null;
    return h('section', { key: 'diary' }, h('h3', null, 'Diary of the game'), h('label', { class: 'check' }, h('span', null, 'Keep a diary', h('small', null, 'What you press, where you wait and what you write as a note. It stays on this device until you share it yourself.')), h('span', { class: 't-switch' }, h('input', { type: 'checkbox', role: 'switch', checked: J.on, 'aria-label': 'Keep a diary', onchange: e => { J.turn(e.target.checked); this.dirty = true; } }))),
      J.on && h('div', { class: 'row', key: 'row' }, this.btn('Share the diary', () => { J.give().then(ok => { if (ok) this.toast('The diary is ready.'); }); }, { key: 'give', cls: 'main', why: J.size ? '' : 'The diary is still empty.' }), J.size > 0 && this.sure('nodiary', 'Delete the diary', 'Delete everything in the diary?', 'Delete it', () => { J.clear(); if (this.app.playing) J.begin(); }, { cls: 'quiet' })));
  }
  // Four short pages. The buttons at the end stay in sight.
  settingsBox() {
    const { app, sim } = this, S = app.settings, P = app.phone, T = this.text, set = k => v => app.set(k, v), row = (t, kid) => h('div', { class: 'field', key: t }, h('span', null, t), kid);
    const flip = (t, on, fn, note) => h('label', { class: 'check', key: t }, h('span', null, t, note && h('small', null, note)), h('span', { class: 't-switch' }, h('input', { type: 'checkbox', role: 'switch', checked: on, 'aria-label': t, onchange: e => fn(e.target.checked) })));
    const pages = {
      picture: () => [h('section', { key: 'pic' }, h('h3', null, 'Picture'), row('Quality', this.switcher('Picture quality', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], S.quality, set('quality'))), h('p', null, 'Auto keeps the game smooth.'),
        row('Text size', this.switcher('Text size', [90, 100, 115, 130].map(v => [v, `${v}%`]), S.scale, set('scale'))), flip('Reduce motion', S.reduce, set('reduce'), 'No gliding camera, lightning or sliding panels.')),
      h('section', { key: 'snd' }, h('h3', null, 'Sound'), [['master', 'All sound'], ['music', 'Music'], ['ambience', 'Sea and weather'], ['effects', 'Boats and buttons']].map(([k, t]) => h('div', { key: k }, this.slider(t, S[k], 0, 1, 0.05, v => v ? pct(v) : 'Off', set(k)))))],
      play: () => h('section', { key: 'play' }, this.languageRow(), this.canInstall() && h('div', { class: 'row', key: 'app' }, this.btn('Install the game', () => this.install(), { key: 'inst' })),
        P?.canFull && flip('Full screen', P.isFull, v => { app.set('full', v); P.full(v); }, 'Without the address bar of the browser. The game starts like this.'),
        P?.canTurn && row('Screen', this.switcher('Screen', [['any', 'As you hold it'], ['flat', 'Sideways'], ['tall', 'Upright']], S.held, v => { app.set('held', v); if (v !== 'any' && P.canFull) P.full(true); else P.turn(); })), flip('Today page opens by itself', this.stored('harbor-today') === 'open', v => { try { app.storage?.setItem('harbor-today', v ? 'open' : ''); } catch { this.onceNoSaving(); } }, 'Every morning at 06:00. You can always open it with a press on the weather.'),
        flip('Fast nights', S.fastNights, set('fastNights'), 'When there is nothing to decide, the clock runs at 4x from 22:00 to 05:30. Any key, click or touch slows it down for a while.'), flip('Go on to the next boat', S.glide, set('glide'), 'When you have sent a boat, the view moves on to the next one that waits.'), flip('Small talk', S.talk, set('talk'), 'In quiet moments somebody in the harbor says a line. It never needs an answer.'), flip('Pause on urgent cards', S.autoPause, set('autoPause'), 'The clock stops when something needs you at once.'), flip('Turn the camera the other way', S.invert, set('invert'))),
      save: () => [h('section', { key: 'save' }, h('p', null, 'Your harbor is saved by itself every 15 seconds. A copy is good for another device, or to be safe.'),
        h('div', { class: 'row', key: 'two' }, app.playing && this.btn('Save a copy', () => { this.exportFile(); this.toast('The copy is in your downloads.'); }, { key: 'f', cls: 'main' }), h('label', { class: 'file', key: 'o' }, 'Load a copy', h('input', { type: 'file', accept: '.txt,.json,text/plain', 'aria-label': 'Load a copy', onchange: e => { const f = e.target.files[0]; if (f) f.text().then(t => this.loadSave(t), () => { T.dataWhy = 'This file cannot be read.'; this.dirty = true; }); e.target.value = ''; } }))),
        T.over && h('div', { class: 'ask', key: 'ask' }, h('p', null, T.over), h('div', { class: 'row' }, this.btn('Replace it', () => this.loadSave(T.next, true), { key: 'yes', cls: 'danger' }), this.btn('Keep mine', () => { T.over = T.next = ''; }, { key: 'no' }))), this.why(T.dataWhy, 'dw'),
        this.btn('Use text instead', () => { T.open = !T.open; }, { key: 'txt', cls: 'quiet small', expanded: !!T.open }),
        T.open && h('div', { class: 'astext', key: 'astext' }, h('textarea', { rows: 3, 'aria-label': 'Save text', spellcheck: 'false', placeholder: 'Paste the text of a save here', value: T.data, oninput: e => { T.data = e.target.value; T.dataWhy = T.over = ''; } }),
          h('div', { class: 'row' }, app.playing && this.btn('Copy as text', () => this.exportSave(), { key: 'x' }), this.btn('Load this text', () => this.loadSave(T.data), { key: 'i' })))),
      this.diaryView(), app.playing && h('section', { key: 'over' }, h('h3', null, 'Start over'), h('p', null, 'Your harbor is put aside. You find it on the title screen as "Other harbor".'), h('label', { class: 'field' }, h('span', null, 'Type HARBOR to confirm'), h('input', { type: 'text', autocomplete: 'off', value: T.sure, oninput: e => { T.sure = e.target.value; this.dirty = true; } })),
        this.btn('Start over', () => { T.sure = ''; this.dialog({ name: 'fresh' }); }, { cls: 'danger', why: T.sure.trim().toUpperCase() === 'HARBOR' ? '' : 'Type HARBOR in the field first.' }))],
      // Everything the guide teaches, to read again: what this harbor has already come to, one line for each group.
      help: () => [h('section', { key: 'help', class: 'help' }, C.HELP_PAGES.map(([name, list]) => { const L = list.filter(t => (t[3] || 1) <= sim.s.tier); return h('div', { key: name }, this.foldLine(`help-${name}`, name, h('dl', { class: 'help-l', key: 'l' }, L.map(([id, title, text]) => [h('dt', { key: id }, title, app.playing && !sim.s.hands && !app.wheel?.on && SHOW[id] && this.btn('Show me', () => { while (this.dialogs.length) this.closeDialog(); this.show(id); }, { key: 'show', cls: 'small', label: `Show me: ${title}` })), h('dd', { key: `${id}t` }, text)])))); })),
        h('section', { key: 'keys' }, h('h3', null, this.finger ? 'Fingers' : 'Keys'), this.finger && h('dl', { class: 'gestures', key: 'fingers' }, FINGERS.map(([k, t]) => [h('dt', { key: k }, k), h('dd', { key: `${k}t` }, t)])), !(this.finger && this.small) && [h('dl', { class: 'keys', key: 'list' }, KEYS.map(([k, t]) => [h('dt', { key: k }, k), h('dd', { key: `${k}t` }, t)])), h('h3', null, 'Mouse'), h('p', null, 'Drag turns, right-drag moves, the wheel zooms, a double click goes there. With a boat selected, right-click a place to send her.')])],
    };
    const tabs = h('div', { class: 's-tabs', key: 'tabs' }, this.switcher('Group', [['picture', this.small ? 'Picture' : 'Picture and sound'], ['play', 'Play'], ['save', 'Save'], ['help', 'Help']], this.setTab, k => { this.setTab = k; }));
    const end = h('div', { class: 'row s-end', key: 'end' }, !this.small && h('button', { class: 'main', onclick: () => this.closeDialog() }, 'Close'), app.playing && this.btn('Photo mode', () => { this.closeDialog(); app.togglePhoto(); }, { key: 'photo' }), app.playing && this.btn('Save and leave', () => { app.save(); location.reload(); }, { key: 'leave', title: 'Save and go to the title screen' }));
    // On a phone the page takes the whole screen: the tabs stand beside the title, and the buttons at the end of the page.
    if (this.small) return [this.head('Settings', () => this.closeDialog(), tabs), h('div', { class: `set-body p-${this.setTab}`, key: this.setTab }, pages[this.setTab](), app.playing && end)];
    return [this.head('Settings', () => this.closeDialog()), tabs, h('div', { class: 'set-body', key: this.setTab }, pages[this.setTab]()), end];
  }
  // Loads a save from a file or a text. It asks first when a harbor would be lost.
  loadSave(text, sure = false) {
    const { app, sim } = this, T = this.text, t = (text || '').trim(); T.dataWhy = T.over = T.next = ''; this.dirty = true; if (!t) { T.dataWhy = 'Paste the text of a save into the field first.'; return; }
    const next = readSave(t), tell = q => `day ${dayOf(q.now)}, ${usd(q.money)}`;
    if (next && !sure && (app.playing || sim.hasSave)) { T.next = t; T.over = `Replace your present harbor (${tell(sim.s)}) with this one (${tell(next)})?`; return; }
    const w = app.importText(t); if (w) { T.dataWhy = w; app.play('error'); this.say(w); } else { T.data = ''; T.open = false; }
  }
  exportSave() {
    const el = this.$dialog.querySelector('textarea'); this.text.data = this.sim.exportText(); el.value = this.text.data; el.focus(); el.select();
    const done = ok => this.toast(ok ? 'The save is copied.' : this.finger ? 'Hold the text and choose Copy.' : 'Press Ctrl+C to copy the text.');
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(this.text.data).then(() => done(true), () => done(false)); else done(false);
  }
  exportFile() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([this.sim.exportText()], { type: 'text/plain' })); a.download = `harbor-day-${this.sim.day()}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  drawPerf() {
    const { app } = this, r = app.renderer.info.render; if (this.$perf.hidden) return;
    this.$perf.textContent = `${Math.round(app.fps)} fps, ${app.frameMs.toFixed(1)} ms work per frame\n${r.calls} draw calls, ${Math.round(r.triangles / 1000)}k triangles\n${app.settings.quality === 'auto' ? 'Auto: ' : ''}${app.quality.label}\n${this.sim.movers().length} vessels`;
  }

  /* ---------- pointer help and tags ---------- */
  nameOf(p) {
    const { sim } = this, s = sim.s;
    if (p.kind === 'boat') return `${sim.boat(p.id)?.name}: ${sim.status(p.id).text}`;
    if (p.kind === 'ask') { const a = s.asks.find(a => a.id === p.id); return a ? `${a.name} asks for a berth, ${usd(a.fee)}` : ''; } if (p.kind === 'rival') return 'Vivian';
    if (p.kind === 'visitor') return `${sim.visitor(p.id)?.name}, your guest`;
    if (p.kind === 'plot') { const b = s.plots[p.id]; return b ? `${D.BUILDINGS[b.type].label}${b.level > 1 ? `, level ${b.level}` : ''}${b.work ? ', building work' : ''}` : `Empty plot ${p.id + 1}. Click to build.`; }
    if (p.kind === 'berth') { const r = this.app.resolve(p); return r.kind === 'berth' ? `${place(p.id)}, free` : this.nameOf(r); }
    if (p.kind === 'dock') return `${D.DOCKS[p.id].label}${s.docks.includes(p.id) ? s.closed.includes(p.id) ? ', closed' : '' : s.dockWork[p.id] ? ', building work' : `, ${usd(D.DOCKS[p.id].cost)} to build`}`;
    if (p.kind === 'dest') { const b = this.app.selection?.kind === 'boat' && sim.boat(this.app.selection.id), here = s.hands ? [] : Object.keys(D.ROUTES).filter(r => D.ROUTES[r].dest === p.id && D.ROUTES[r].tier <= s.tier), n = here.reduce((q, r) => q + sim.free(r), 0), go = b && b.nav.st === 'berth' && D.BOATS[b.type].routes.some(r => D.ROUTES[r].dest === p.id); return `${L.DESTS[p.id]?.label || L.ISLANDS.find(i => i.id === p.id)?.label || 'Place'}${here.some(r => s.black[r]) ? ', Vivian is here' : here.length ? `, ${many(n, 'good trip')}` : ''}${go ? `. Right-click to send ${b.name}.` : ''}`; }
    return D.FINALE.label;
  }
  hover(p, x, y) {
    const el = this.$tip; if (!p || this.app.photo) { el.hidden = true; return; }
    const pl = this.app.placement; let t;
    if (pl) { if (p.kind !== pl.kind) { el.hidden = true; return; } t = this.app.placementWhy(p.id) || 'Click to build here'; } else t = this.nameOf(p);
    t = tr(t); if (el.textContent !== t) el.textContent = t; el.hidden = false;
    const w = el.offsetWidth, hh = el.offsetHeight; el.style.transform = `translate(${Math.min(x + 14, window.innerWidth - w - 6)}px, ${y + 22 + hh > window.innerHeight ? y - hh - 8 : y + 20}px)`;
  }
  makeTags() {
    const box = $('tags'); this.tags = [];
    for (let i = 0; i < MAX_TAGS; i++) { const el = document.createElement('div'); el.hidden = true; el.append('', document.createElement('em')); box.append(el); this.tags.push({ el, id: null, text: '', sum: '', cls: '', on: false }); }
    this.$spot = document.createElement('button'); this.$spot.id = 'spot'; this.$spot.hidden = true; this.$spot.type = 'button'; this.$spot.innerHTML = '<i>?</i>'; this.$spot.setAttribute('aria-label', tr('Hear the story')); this.$spot.onclick = () => this.tellSpot(); box.after(this.$spot);
    this.$talk = document.createElement('div'); this.$talk.className = 'talk'; this.$talk.hidden = true; box.append(this.$talk);
    for (let i = 0; i < FLOATS; i++) { const el = document.createElement('div'); el.className = 'float'; el.hidden = true; box.append(el); this.floats.push({ el, id: null, t: 0 }); }
  }
  float(id, text, bad = false) { const p = this.app.fleet.pose(id); if (!p || !p.vis || !this.app.playing) return; let f = this.floats[0]; for (const q of this.floats) { if (!q.id) { f = q; break; } if (q.t > f.t) f = q; } f.id = id; f.t = 0; f.el.className = `float${bad ? ' bad' : ''}`; f.el.textContent = tr(text); }
  project(p, lift) {                                    // fills this.sx, this.sy; false when behind the camera or off the screen
    const v = this.v.set(p.x, p.y + p.top + lift, p.z).project(this.app.camera);
    if (v.z > 1 || v.x < -1.05 || v.x > 1.05 || v.y < -1.05 || v.y > 1.1) return false;
    this.sx = (v.x + 1) / 2 * window.innerWidth; this.sy = (1 - v.y) / 2 * window.innerHeight; return true;
  }
  // The boat whose name is under a finger.
  tagAt(x, y) { for (const t of this.tags) { if (!t.on || !t.id || !(this.app.sim.mover(t.id) || this.app.fleet.pose(t.id))) continue; const r = t.el.getBoundingClientRect(); if (x > r.left - 6 && x < r.right + 6 && y > r.top - 8 && y < r.bottom + 6) return t.id; } return ''; }
  // Which boats get a tag: trouble, the selected one, idle ones, then the nearest. Runs at most five times a second.
  chooseTags() {
    const { app, sim } = this, list = [], taken = [], size = app.settings.scale / 100;
    if (app.playing && !app.photo && !app.placement) for (const m of sim.clean() ? [...sim.movers(), ...CLEANERS] : sim.movers()) {
      const p = app.fleet.pose(m.id); if (!p || !p.vis) continue;
      const own = !!sim.boat(m.id), load = own && !sim.learning() ? sim.aboard(m) : null, st = own ? sim.status(m.id) : null, on = app.selectedBoat === m.id || !app.selection && own && this.turn.id === m.id, far = Math.hypot(p.x - app.camera.position.x, p.z - app.camera.position.z, p.y - app.camera.position.y), rank = st?.key === 'trouble' ? 0 : on ? 1 : st?.key === 'idle' ? 2 : 3;
      if (on && app.riding) continue; if (rank === 3 && (far > 420 || (!own && m.clean === undefined && far > 220))) continue; if (rank === 2 && far > 900) continue;
      if (!this.project(p, 1)) continue;
      const text = rank === 0 ? `${m.name}: ${lower(st.text)}` : own && !on && st.left && ['fuel', 'repair', 'turn'].includes(st.key) ? `${m.name}: ${lower(st.text)}, ${hm(st.left)}` : on ? `${m.name}${st ? `: ${lower(st.text)}` : ''}` : rank === 2 ? `${m.name}: ${st.text === 'At the dock' ? 'idle' : lower(st.text)}` : m.name;
      const sum = load >= 10 && rank !== 2 ? usd(Math.floor(load / 10) * 10) : ''; list.push({ id: m.id, text: tr(text), sum: tr(sum), cls: rank === 0 ? 'help' : on ? 'on' : rank === 2 ? 'idle' : own ? '' : 'guest', rank, far, x: this.sx, y: this.sy, w: ((text.length + sum.length) * 7.2 + 18) * size, h: 24 * size });
    }
    if (app.playing && !app.photo && !app.placement && !app.riding) for (const m of app.fleet.offshore.list) {
      const p = app.fleet.pose(m.id); if (!p || !p.vis || !this.project(p, 1)) continue; const a = sim.s.asks.find(a => a.id === m.id), text = a ? `${a.name}, ${usd(a.fee)}` : m.name, far = Math.hypot(p.x - app.camera.position.x, p.z - app.camera.position.z), on = app.selection?.id === m.id; if (m.id !== 'rival' && !a || far > 1100) continue;
      list.push({ id: m.id, text: tr(text), cls: on ? 'on' : a ? 'ask' : 'rival', rank: on ? 1 : a ? 2 : 0, far, x: this.sx, y: this.sy, w: (text.length * 7.2 + 18) * size, h: 24 * size });
    }
    list.sort((a, b) => a.rank - b.rank || a.far - b.far);
    for (const t of list) { if (taken.length >= MAX_TAGS) break; if (t.rank > 1 && taken.some(q => Math.abs(q.x - t.x) < (q.w + t.w) / 2 && Math.abs(q.y - t.y) < (q.h + t.h) / 2)) continue; taken.push(t); }
    // Keep each boat in its old element so that nothing flickers.
    for (const t of this.tags) if (t.id && !taken.some(q => q.id === t.id)) t.id = null;
    for (const q of taken) {
      const t = this.tags.find(k => k.id === q.id) || this.tags.find(k => !k.id); if (!t) continue; t.id = q.id;
      if (t.text !== q.text) { t.text = q.text; t.el.firstChild.data = q.text; } if (t.sum !== (q.sum || '')) { t.sum = q.sum || ''; t.el.lastChild.textContent = t.sum; } if (t.cls !== q.cls) { t.cls = q.cls; t.el.className = q.cls; }
    }
  }
  moveTags(dt) {
    const { app } = this, eye = app.camera.position, near = p => eye.y > 13 || Math.hypot(p.x - eye.x, p.z - eye.z) < 170;                        // close to the water, names of far boats would hang in the hills
    for (let i = 0; i < this.tags.length; i++) {
      const t = this.tags[i], p = t.id && app.fleet.pose(t.id), on = !!p && p.vis && near(p) && this.project(p, 1);
      if (on !== t.on) { t.on = on; t.el.hidden = !on; }
      if (on) t.el.style.transform = `translate(${this.sx.toFixed(1)}px,${this.sy.toFixed(1)}px) translate(-50%,-100%)`;
    }
    for (let i = 0; i < this.floats.length; i++) {
      const f = this.floats[i]; if (!f.id) continue; f.t += dt;
      const p = f.t < 2.4 && !app.photo && app.fleet.pose(f.id), on = !!p && near(p) && this.project(p, 3); f.el.hidden = !on;
      if (on) { f.el.style.opacity = f.t > 1.8 ? ((2.4 - f.t) / 0.6).toFixed(2) : '1'; f.el.style.transform = `translate(${this.sx.toFixed(1)}px,${(this.sy - 24 - (app.settings.reduce ? 0 : f.t * 22)).toFixed(1)}px) translate(-50%,-100%)`; }
      if (f.t >= 2.4) { f.id = null; f.el.hidden = true; }
    }
    const B = this.bubble, el = this.$talk; if (!B) return; B.t += dt; const p = B.t < B.life && !app.photo && !app.placement && !this.dialogs.length && !this.scene() && !(this.small && this.drawer) && B.at(); if (!p || !this.project(p, B.lift)) { this.bubble = null; el.hidden = true; return; }
    el.hidden = false; const w = el.offsetWidth / 2, t = el.offsetHeight, x = clamp(this.sx, w + 6, window.innerWidth - w - 6), y = Math.max(this.sy - B.up, this.$bar.offsetHeight + t + 14); el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; el.style.setProperty('--tip', `${clamp(this.sx - x, 12 - w, w - 12).toFixed(1)}px`);
    el.style.opacity = Math.min(1, B.t / 0.3, (B.life - B.t) / 0.5).toFixed(2);
  }
}
