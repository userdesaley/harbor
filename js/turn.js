// One boat after the other. The line at the bottom shows the boat that waits for you, what she would do next, and one button that gets her ready and sends her.
// Then the view glides on to the next one, and when nobody waits any more it goes back to where it was. A touch of the harbor stops that, and the setting "Go on to the next boat" switches it off.
import * as D from './data.js';
import { BERTH } from './layout.js';
import { usd } from './sim.js';
import { h, hrs, icon, many, plus } from './dom.js';

const round = v => Math.round(v / 10) * 10, FRESH = 90, NEAR = 62, FAR = 155;                                              // for how many minutes her pay is shown, and how close and how far away the view stands on the way

export class Turn {
  constructor(ui) { this.ui = ui; this.reset(); }
  reset() { this.id = null; this.route = null; this.trail = null; this.way = null; this.shown = 0; }
  get sim() { return this.ui.sim; }
  // The boat whose turn it is. She keeps it until she sails, so that nothing changes under a finger; then comes the one that lies closest to her.
  boat() {
    const L = this.sim.waiting(); if (!L.length) { this.id = this.route = null; return null; }
    let b = L.find(b => b.id === this.id); if (!b) { const fresh = !(this.sim.s.now - this.lastAt < 90); b = fresh && L.find(b => this.sim.openTrips(b).some(r => this.sim.trailOn(r))) || this.nearest(L, fresh ? null : this.last); this.id = b.id; this.route = null; } return b;
  }
  nearest(L, id) { const last = id && this.sim.boat(id), x = last ? BERTH[last.berth].x : this.ui.app.cam.goal.x, far = b => Math.abs(BERTH[b.berth].x - x); return L.reduce((a, b) => far(b) < far(a) ? b : a); }
  // The trip that is offered: what the player has chosen here, the one she made last, or the one that pays best.
  trip(b) {
    const { sim } = this, R = sim.openTrips(b), last = sim.lastRoute(b), on = R.find(r => sim.trailOn(r)); if (R.includes(this.route)) return this.route;
    if (on && sim.quote(b.id, on).perHour * 2 >= sim.quote(b.id, R[0]).perHour) return this.route = on;                    // what goes on out there comes first, as long as it does not cost much
    this.route = R.includes(last) && !this.sim.resting(last) ? last : R.find(r => !this.sim.resting(r)) || R[0]; return this.route;
  }

  view() {
    const { ui, sim } = this, b = this.boat(), r = b && this.trip(b); if (!r) return null; const Q = sim.quote(b.id, r), q = sim.careFor(b, r), all = sim.openTrips(b), more = sim.waiting().length - 1, home = ui.home.get(b.id), pay = home && sim.s.now - home.at < FRESH ? plus(home.pay) : '';
    const what = q.repair && q.fuel ? 'Repair, refuel, send' : q.repair ? 'Repair and send' : q.fuel ? 'Refuel and send' : 'Send her', job = sim._jobWants(r, b), trail = sim.trailOn(r), bold = sim.s.contracts.active.find(c => (c.bold || c.aim === 'exam') && c.due > sim.s.now && (c.kind === 'catch' ? !!D.ROUTES[r].lots : c.route === r));
    return h('div', { class: 'turn', key: 'turn' },
      ui.btn([h('span', { class: 'who' }, h('b', null, b.name), trail ? h('small', { class: 'goes-on' }, trail.title) : Q.storm?.sure && !sim._immune(b) ? h('small', { class: 'danger' }, 'Storm: at a risk') : pay ? h('em', null, pay) : job && h('small', bold ? { class: 'hurry' } : null, bold ? `${bold.aim === 'exam' ? 'Test' : 'Bold'}: ${hrs(bold.due - sim.s.now)} left` : 'for your contract')), h('span', { class: 'trip' }, all.length > 1 && icon('repeat'), h('span', null, ui.tripName(r)), h('small', null, `${ui.tall ? '~' : 'about '}${usd(round((Q.net[0] + Q.net[1]) / 2))}`))],
        () => all.length > 1 ? this.swap(b, all) : ui.app.visit({ kind: 'boat', id: b.id }), { key: `trip-${b.id}`, cls: 'turn-b', label: `${b.name}: ${D.ROUTES[r].label}${all.length > 1 ? '. Another trip' : ''}`, title: all.length > 1 ? 'Another trip' : 'Open her panel' }),
      ui.btn([h('b', null, what), q.cost > 0 && h('small', null, usd(q.cost))], () => this.go(b, r), { key: 'send', cls: 'main', why: sim.whyNotPrepare(b.id, r) }),
      more > 0 && ui.btn([h('b', null, `+${more}`), icon('next')], () => this.skip(b), { key: 'more', cls: 'more-b', label: `${many(more, 'more boat')} ${more > 1 ? 'wait' : 'waits'}. Show the next one.`, title: 'The next boat' }));
  }
  swap(b, all) { this.route = all[(all.indexOf(this.route) + 1) % all.length]; this.shown = 7; this.ui.app.showPath(b.id, this.route); if (!this.inSight(b)) this.look(b); this.ui.app.play('click'); }
  skip(b) { const L = this.sim.waiting(), i = L.findIndex(x => x.id === b.id), next = L[(i + 1) % L.length]; if (!next) return; this.id = next.id; this.route = null; this.begin(); this.look(next); }
  go(b, r) { if (!this.sim.prepare(b.id, r)) return; this.ui.app.play('click'); this.ui.app.phone?.buzz(12); this.sent(b.id); }

  /* ---------- the way from one boat to the next ---------- */
  get on() { const { app } = this.ui; return app.settings.glide && !this.sim.learning() && !app.following && !app.riding && !app.wheel?.on; }
  // Remembers where the view was, once for the whole round.
  begin() { const C = this.ui.app.cam; if (!this.trail || this.trail.moves !== C.moves) this.trail = { moves: C.moves, view: { ...C.goal }, home: C.atHome }; }
  // A boat has been sent, from the line, from her panel or from a page: first she herself is seen, then comes the next one.
  sent(id, panel = false) {
    this.last = id; this.lastAt = this.sim.s.now; this.route = null; if (this.id === id) this.id = null; this.ui.app.showPath(null); this.ui.dirty = true; if (!this.on) return;
    this.begin(); const b = this.sim.boat(id), seen = this.inSight(b); if (!seen) this.look(b); this.way = { left: seen ? 0.9 : 1.9, panel, moves: this.ui.app.cam.moves, sel: this.ui.app.selection?.id ?? null };
  }
  inSight(b) { const p = b && this.ui.app.fleet.pose(b.id); return !!p?.vis && this.ui.clearAt(p, 2); }
  // The view moves over to her and keeps its distance and its angle, as far as she can still be made out.
  look(b, seconds = 1.1) { const p = this.ui.app.fleet.pose(b.id), C = this.ui.app.cam; if (p?.vis) C.focus(p, Math.min(FAR, Math.max(NEAR, C.goal.dist / C.far)), seconds); }
  keep() { if (this.trail) this.trail.moves = this.ui.app.cam.moves; }
  // Something else comes next after a moment, for instance the next guest; and the way back when the round is over.
  next(sel) { this.begin(); this.way = { left: 1.1, moves: this.ui.app.cam.moves, sel: null, to: sel }; }
  back(seconds) { if (this.trail) this.way = { left: seconds, moves: this.ui.app.cam.moves, sel: null, last: true }; }
  stop() { this.way = this.trail = null; }
  frame(dt) {
    const { ui } = this, { app } = ui; if (this.shown > 0 && (this.shown -= dt) <= 0 && !app.selection) app.showPath(null);
    const W = this.way; if (!W) return; if (app.cam.moves !== W.moves || app.cam.pointers.size || !this.on || app.placement || app.photo || ui.dialogs.length || ui.scene() || (app.selection?.id ?? null) !== W.sel || ui.drawer && ui.small) return this.stop();       // the player has something else in mind
    if ((W.left -= dt) > 0) return; if (W.to) { this.way = null; return app.visit(W.to); } const b = !W.last && this.boat();
    if (b) { this.way = null; if (W.panel) app.visit({ kind: 'boat', id: b.id }); else this.look(b); return; }
    if (!W.last) { if (W.panel && ui.small) { app.select(null); W.sel = null; } W.last = true; W.left = 3.4; return; }             // nobody waits: a moment to see her cast off, then back
    const T = this.trail; this.stop(); if (T && T.moves === app.cam.moves) { if (T.home) app.cam.home(); else app.cam.glideTo(T.view, 1.6); }
  }
}
