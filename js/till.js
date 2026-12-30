// Where the money goes. What a boat has earned rises over her, flies to the sum at the top, and only when it lands does the sum climb. A finished contract does the same, larger and with sparks.
// The rules have booked the money already: `held` is what is still in the air, and only the sum at the top waits for it. Every price and every button counts with the real money.
import { usd } from './sim.js';
import { clamp, h, patchKids, plus } from './dom.js';
import { tr } from './lang.js';

const RISE = 0.7, FLY = 0.6, STAY = 1, MOST = 5, SPARKS = 8;               // seconds over the boat and on the way, how much longer a contract stays, how many at once
const ROW = 25, STEPS = 4;                                                // boats that come home within so many seconds of each other let the coin climb, at most four steps
const ease = k => k * k * (3 - 2 * k), hurry = k => k * k;

export class Till {
  constructor(ui) {
    this.ui = ui; const box = this.box = document.createElement('div'); box.id = 'till'; box.className = 'ui'; box.setAttribute('aria-hidden', 'true'); document.body.append(box);
    this.free = Array.from({ length: MOST }, () => { const el = document.createElement('div'); el.hidden = true; box.append(el); return el; }); this.reset();
  }
  reset() { for (const f of this.list || []) this.clear(f); this.list = []; this.due = []; this.sum = null; this.shown = ''; this.row = 0; this.at = -99; }
  get held() { return this.list.reduce((n, f) => n + f.amount, 0); }
  // Money comes in. Several sums of one boat at the same moment are one.
  take(e) {
    if (!(e.amount > 0) || e.contract) return; const id = e.boat || e.visitor; if (!id) return this.ring();
    const d = this.due.find(d => d.id === id && !d.big); if (d) d.amount += e.amount; else this.due.push({ id, amount: e.amount, big: 0 });
  }
  // A contract is done: over the boat that made the last trip, after her own pay.
  contract(e) { this.due.push({ id: e.boat, amount: e.reward, big: e.bold ? 2 : 1 }); }
  // Something went wrong, and the coins start from the bottom again.
  spoil() { this.row = 0; this.at = -99; }

  launch(d) {
    const { ui } = this, { app } = ui, p = d.id && app.fleet.pose(d.id), seen = !!p?.vis && app.playing && !app.photo && !app.riding && !document.hidden && !ui.dialogs.length && ui.clearAt(p, 3);
    if (!seen) return this.land(d); if (app.settings.reduce) { ui.float(d.id, plus(d.amount)); return this.land(d); }
    if (!this.free.length) this.land(this.list.find(f => !f.big) || this.list[0]);
    const el = this.free.pop(), wait = d.big && this.list.some(f => f.id === d.id) ? RISE + 0.1 : 0; el.className = d.big ? `big${d.big > 1 ? ' bold' : ''}` : ''; el.style.opacity = '0'; el.hidden = false;
    patchKids(el, [d.big ? h('small', null, d.big > 1 ? 'Bold contract' : 'Contract') : null, h('b', null, plus(d.amount)), d.big ? Array.from({ length: SPARKS }, (_, i) => h('i', { key: `s${i}`, style: `--a:${Math.round(360 / SPARKS * i + 20)}deg` })) : null].flat().filter(Boolean));
    this.list.push({ ...d, el, t: -wait, x: ui.sx, y: ui.sy, from: null });
  }
  clear(f) { if (!f.el) return; f.el.hidden = true; f.el.className = ''; this.free.push(f.el); f.el = null; }
  land(f) { const i = this.list.indexOf(f); if (i >= 0) this.list.splice(i, 1); this.clear(f); this.ring(f.big); }
  ring(big = 0) {
    const { ui } = this, now = ui.time, b = this.money()?.parentElement; if (b && !ui.app.settings.reduce) { b.classList.remove('got', 'much'); void b.offsetWidth; b.classList.add(big ? 'much' : 'got'); }
    if (now - this.at > 0.3) { this.row = now - this.at < ROW ? Math.min(this.row + 1, STEPS) : 0; ui.app.play('coin', this.row); } this.at = now;
  }
  money() { return this.ui.$bar.querySelector('.money b'); }

  frame(dt) {
    const { ui } = this, { app } = ui; if (this.due.length) for (const d of this.due.splice(0)) this.launch(d);
    if (this.list.length) {
      const to = this.money()?.getBoundingClientRect(), stop = app.photo || ui.dialogs.length || !to, page = ui.drawer && ui.$drawer.getBoundingClientRect();              // a page has opened over the boat
      for (const f of [...this.list]) {
        if (stop || f.t < (f.big ? RISE + STAY : RISE) && page && f.x > page.left && f.x < page.right && f.y > page.top - 20) { this.land(f); continue; } f.t += dt; if (f.t < 0) continue; const rise = RISE + (f.big ? STAY : 0);
        if (f.t < rise) {
          const p = app.fleet.pose(f.id); if (p?.vis && ui.project(p, 3)) { f.x = ui.sx; f.y = ui.sy; } const up = 26 + 26 * ease(clamp(f.t / RISE, 0, 1)), pop = f.t < 0.2 ? 0.5 + f.t * 3 : f.t < 0.32 ? 1.1 - (f.t - 0.2) * 0.83 : 1, half = f.el.offsetWidth / 2;
          f.px = clamp(f.x, half + 6, window.innerWidth - half - 6); f.py = Math.max(f.y - up, ui.$bar.offsetHeight + f.el.offsetHeight + 10); this.put(f, f.px, f.py, pop, Math.min(1, f.t / 0.12));
        } else {
          const k = clamp((f.t - rise) / FLY, 0, 1), q = hurry(k), x1 = to.left + to.width / 2, y1 = to.bottom, cx = f.px + (x1 - f.px) * 0.15, cy = Math.min(f.py, y1 + 60) + (f.py - y1) * 0.35;
          f.el.classList.add('off'); this.put(f, (1 - q) ** 2 * f.px + 2 * q * (1 - q) * cx + q * q * x1, (1 - q) ** 2 * f.py + 2 * q * (1 - q) * cy + q * q * y1, 1 - 0.5 * q, 1 - 0.3 * q); if (k >= 1) this.land(f);
        }
      }
    }
    this.count(dt);
  }
  put(f, x, y, size, seen) { f.el.style.opacity = seen.toFixed(2); f.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${size.toFixed(3)})`; }
  // The sum at the top climbs to what has landed. What is spent goes at once.
  count(dt) {
    const have = this.ui.sim.s.money, to = Math.min(have, Math.max(have - this.held, Math.min(have, 0))); if (this.sum === null || this.sum >= to || this.ui.app.settings.reduce || !this.ui.app.playing) this.sum = to; else { this.sum += (to - this.sum) * Math.min(1, dt * 5) + dt * 20; if (to - this.sum < 1) this.sum = to; }
    const text = usd(this.sum); if (text === this.shown) return; this.shown = text; const el = this.money(); if (el?.firstChild) el.firstChild.data = tr(text);
  }
}
