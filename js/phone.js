// What only a phone needs: levers for the thumbs, full screen, the direction it is held, the Back button, a screen that stays on, and a panel that follows the finger.
import { h } from './dom.js';

const media = q => { try { return matchMedia(q).matches; } catch { return false; } };
export const coarse = () => media('(pointer: coarse)');                           // a finger is the main pointer: a phone or a tablet
export const installed = () => (['fullscreen', 'standalone'].some(m => media(`(display-mode: ${m})`)) && !document.fullscreenElement) || !!navigator.standalone;
const LEAVE = 3000, REST = 120000;                                               // ms to press Back again, and how long the screen stays on in a pause

export class Phone {
  constructor(app) {
    this.app = app; this.on = coarse(); this.lock = null; this.touched = 0; this.asked = false; this.leaving = false;
    if (!this.on) return;
    window.addEventListener('pointerdown', () => { this.touched = Date.now(); }, true);
    for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { app.ui.dirty = true; if (app.ui.dialogOpen()) app.ui.drawDialog(); });
    window.addEventListener('popstate', () => this.back());
    setInterval(() => this.wakeful(), 3000); document.addEventListener('visibilitychange', () => { if (document.hidden) app.wheel?.rest(); else this.wakeful(); });
    // An iPhone pushes the page up for its keyboard and sometimes leaves it there.
    document.addEventListener('focusout', () => setTimeout(() => { if (window.scrollY || window.scrollX) window.scrollTo(0, 0); }, 50));
  }

  /* ---------- full screen, and how the phone is held ---------- */
  // The app has no address bar, so only the browser needs this. An iPhone cannot do it.
  get canFull() { return this.on && !installed() && !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false; }
  get isFull() { return !!document.fullscreenElement; }
  async full(on) {
    try { if (on && !this.isFull) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); else if (!on && this.isFull) await document.exitFullscreen(); } catch { /* the browser said no */ }
    this.turn(); this.app.ui.dirty = true;
  }
  // A browser only holds the direction of the screen in full screen or in the app.
  get canTurn() { return this.on && typeof screen.orientation?.lock === 'function' && (installed() || this.canFull); }
  async turn() {
    if (!this.canTurn) return; const w = this.app.settings.held;
    try { if (w === 'any') screen.orientation.unlock(); else if (installed() || this.isFull) await screen.orientation.lock(w === 'flat' ? 'landscape' : 'portrait'); } catch { /* it stays as it is held */ }
  }

  /* ---------- a game begins ---------- */
  begin() { if (!this.on) return; if (this.canFull && !this.isFull && this.app.settings.full && this.app.ui.small) this.full(true); else this.turn(); this.guard(); this.wakeful(); const G = this.app.sim.s.guide; if (!this.app.sim.s.hands && (G.off || G.step > 7)) this.tip(); }
  // Said once.
  tip() {
    const { ui } = this.app; if (!this.on || ui.stored('harbor-fingers')) return; try { this.app.storage?.setItem('harbor-fingers', '1'); } catch { /* then it is said again */ }
    ui.notice({ key: 'fingers', kind: 'tip', text: 'One finger moves the view. Two fingers zoom, turn and tilt it.', life: 25 });
  }

  // Back closes what is open. With nothing open it leaves the game only when pressed twice.
  guard() { try { if (!history.state?.harbor) history.pushState({ harbor: true }, ''); } catch { /* then Back leaves at once */ } }
  back() {
    const { app } = this; if (history.state?.harbor || !app.playing) return;
    if (app.ui.back()) return this.guard();
    app.save(); app.ui.toast('Press Back again to leave the game.'); setTimeout(() => this.guard(), LEAVE);
  }

  // The screen does not go dark while the clock runs, nor in the first two minutes of a pause.
  async wakeful() {
    const { app } = this, want = app.playing && !document.hidden && (app.sim.speed > 0 || Date.now() - this.touched < REST);
    try {
      if (want && !this.lock && !this.asked && navigator.wakeLock) {
        this.asked = true; const l = await navigator.wakeLock.request('screen'); this.lock = l; l.addEventListener('release', () => { if (this.lock === l) this.lock = null; });
      } else if (!want && this.lock) { const l = this.lock; this.lock = null; await l.release(); }
    } catch { /* a low battery may say no */ }
    this.asked = false;
  }
  buzz(ms) { if (this.on && !this.app.settings.reduce) try { navigator.vibrate?.(ms); } catch { /* not every phone can */ } }

  /* ---------- the panel of what is selected ---------- */
  // Held upright it is a sheet: pull its head down to make it small, once more to close it, up to open it again. A tap on the head does the same.
  sheet() {
    const { ui } = this.app, el = ui.$inspector; let id = null, y0 = 0, dy = 0, button = false;
    const end = keep => {
      if (id === null) return; id = null; el.style.transform = el.style.transition = ''; if (!keep || !ui.small) return;
      if (dy > 45) { if (ui.short) this.app.select(null); else ui.shorten(true); } else if (dy < -25) ui.shorten(false); else if (Math.abs(dy) < 8 && !button) ui.shorten(!ui.short);
    };
    el.addEventListener('pointerdown', e => { const head = e.target.closest?.('.p-head'); if (!ui.small || !head || id !== null || e.target.closest('input')) return; id = e.pointerId; y0 = e.clientY; dy = 0; button = !!e.target.closest('button'); });
    window.addEventListener('pointermove', e => { if (e.pointerId !== id) return; dy = ui.tall ? e.clientY - y0 : 0; if (Math.abs(dy) > 8) { el.style.transition = 'none'; el.style.transform = `translateY(${Math.max(ui.short ? -30 : 0, dy)}px)`; } });
    window.addEventListener('pointerup', e => { if (e.pointerId === id) end(true); }); window.addEventListener('pointercancel', e => { if (e.pointerId === id) end(false); });
    this.page(ui);
  }
  // Upright a page is a sheet too: the harbor stays in sight above it. Pulled up, or once its list is read further down, it takes all the room; pulled down it closes.
  page(ui) {
    const el = ui.$drawer; let id = null, y0 = 0, dy = 0;
    const end = keep => { if (id === null) return; id = null; el.style.translate = el.style.transition = ''; if (!keep) return; if (dy > 60) ui.closeDrawer(); else if (dy < -25) ui.raise(true); };
    el.addEventListener('pointerdown', e => { if (!ui.tall || id !== null || !e.target.closest?.('.p-head') || e.target.closest('button, input, select')) return; id = e.pointerId; y0 = e.clientY; dy = 0; });
    window.addEventListener('pointermove', e => { if (e.pointerId !== id) return; dy = e.clientY - y0; if (Math.abs(dy) > 8) { el.style.transition = 'none'; el.style.translate = `0 ${Math.max(0, dy)}px`; } });
    window.addEventListener('pointerup', e => { if (e.pointerId === id) end(true); }); window.addEventListener('pointercancel', e => { if (e.pointerId === id) end(false); });
    el.addEventListener('scroll', e => { if (ui.tall && !ui.raised && e.target.classList?.contains('d-body') && e.target.scrollTop > 30) ui.raise(true); }, { capture: true, passive: true });
  }
}

/* ---------- at the wheel ---------- */
// The one for turning goes back to the middle by itself. The other is the engine: it stays where it is left, as on a boat.
const TRAVEL = 44, DEAD = 0.16;
const put = (el, W, key, v) => { W.pads[key] = v; el.style.setProperty('--k', String(v)); el.setAttribute('aria-valuenow', String(Math.round(v * 100))); };
function move(e, W, key) {
  const el = e.currentTarget, r = el.getBoundingClientRect(), t = TRAVEL * W.app.settings.scale / 100, d = key === 'turn' ? (e.clientX - r.left - r.width / 2) / t : (r.top + r.height / 2 - e.clientY) / t, a = Math.min(1, Math.abs(d));
  put(el, W, key, a < DEAD ? 0 : Math.sign(d) * Math.round((a - DEAD) / (1 - DEAD) * 100) / 100);
}
export function lever(W, key, label, a, b) {
  const stays = key === 'go', leave = e => { const el = e.currentTarget; el.classList.remove('held'); if (!stays || e.type === 'pointercancel') put(el, W, key, 0); };
  return h('div', { class: `lever ${key}`, key: `lever-${key}`, role: 'slider', 'aria-label': label, 'aria-valuemin': '-100', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(W.pads[key] * 100)), style: `--k:${W.pads[key]}`, oncontextmenu: e => e.preventDefault(),
    onpointerdown: e => { const el = e.currentTarget; try { el.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } el.classList.add('held'); move(e, W, key); },
    onpointermove: e => { if (e.currentTarget.classList.contains('held')) move(e, W, key); }, onpointerup: leave, onpointercancel: leave },
  h('i', { class: 'mark a' }, a), h('i', { class: 'mark b' }, b), h('i', { class: 'knob' }));
}
