// The diary of the game: what the player did, looked at and waited for. It helps to find out where the game is slow, unclear or a joy, which no computer player can tell.
// It stays in this browser. Nothing is sent: the player saves or shares the file himself, under Settings, Save. tools/diary.mjs reads it.
// A line is [real seconds of play since the diary began, day in the harbor, kind, ...]. Texts are English, as in the code.
import { usd } from './sim.js';

const KEY = 'harbor-diary', MOST = 2600, GAP = 45;                         // so many lines are kept, and after so many seconds without a touch a quiet stretch is noted
const fresh = () => ({ v: 1, t: 0, lines: [] }), r1 = n => Math.round(n * 10) / 10;

export class Diary {
  constructor(app) {
    this.app = app; this.storage = app.storage; this.on = this.read('harbor-diary-off') !== '1'; this.data = fresh(); this.page = null; this.idle = 0; this.live = false; this.tally = this.zero(); this.dirty = false;
    try { const d = JSON.parse(this.read(KEY)); if (d?.v === 1 && Array.isArray(d.lines) && Number.isFinite(d.t)) this.data = d; } catch { /* a new one */ }
    this.listen();
  }
  read(k) { try { return this.storage?.getItem(k) || ''; } catch { return ''; } }
  write(k, v) { try { if (v) this.storage?.setItem(k, v); else this.storage?.removeItem(k); return true; } catch { return false; } }
  zero() { return { real: 0, speed: {}, pages: {}, press: 0, buttons: {}, hand: 0, repeat: 0, wait: 0, low: 99, home: 0 }; }
  get sim() { return this.app.sim; }

  add(kind, ...rest) {
    if (!this.on) return; const L = this.data.lines; L.push([r1(this.data.t), this.sim.day(), kind, ...rest]); if (L.length > MOST) L.splice(0, L.length - MOST); this.dirty = true;
  }
  save() { if (this.dirty && this.on) { if (!this.write(KEY, JSON.stringify(this.data))) this.data.lines.splice(0, 400); this.dirty = false; } }
  turn(on) { this.on = on; this.write('harbor-diary-off', on ? '' : '1'); if (!on) this.clear(); else if (this.app.playing) this.begin(); }
  clear() { this.data = fresh(); this.tally = this.zero(); this.page = null; this.idle = 0; this.write(KEY, ''); }

  // Playing starts, also after a pause of days.
  begin() {
    const s = this.sim.s, S = this.app.settings; this.live = true; this.idle = 0; this.tally = this.zero(); this.page = null;
    this.add('start', new Date().toISOString().slice(0, 16), `${window.innerWidth}x${window.innerHeight}`, document.documentElement.lang, this.app.ui.finger || matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse', S.quality, `stage ${s.tier}`, usd(s.money), s.hands ? 'beginning' : this.sim.learning() ? 'guide' : '');
  }
  // The page is left or hidden: what was going on is often the reason.
  leave() {
    if (!this.live || !this.on) return; const { ui } = this.app; this.live = false; this.turnPage(null); this.sum('part');
    this.add('leave', `open: ${ui.dialogs.at(-1)?.name || ui.drawer || 'the harbor'}`, `speed ${this.sim.speed}`, `quiet for ${Math.round(this.idle)} s`, `boats waiting ${this.sim.s.hands ? 0 : this.sim.waiting().length}`, ui.lead.on ? 'in the guide' : ''); this.save();
  }
  back() { if (this.live || !this.on || !this.app.playing) return; this.live = true; this.idle = 0; this.add('back', new Date().toISOString().slice(0, 16)); }
  note(text) { const { ui } = this.app; text = text.trim().slice(0, 400); if (!text) return; this.add('note', text, `stage ${this.sim.s.tier}, ${this.sim.clock()}`, ui.lastPage || ''); this.save(); }

  listen() {
    const { sim } = this, on = (k, fn) => sim.on(k, e => { if (this.on && this.app.playing) try { fn(e || {}); } catch { /* a line is missing */ } });
    on('contract', e => { if (e.state !== 'progress') this.add('contract', e.state, e.title, e.bold ? 'bold' : 'safe', Math.round(e.reward || 0)); });
    on('bought', e => this.add('bought', e.type || '')); on('sold', e => this.add('sold', e.type || '')); on('started', e => this.add('build', e.kind || '', String(e.type || e.id || ''))); on('tier', e => this.add('stage', e.tier));
    on('guide', () => this.add('guide', sim.s.guide.step, sim.s.guide.off ? 'over' : '')); on('step', e => this.add('beginning', String(e.id || '')));
    on('exam', e => this.add('test', e.state)); on('hit', e => this.add('accident', Math.round(e.loss || 0))); on('trouble', () => this.add('breakdown')); on('card', e => this.add('card', e.card?.key || '', e.card?.title || '')); on('cardClosed', e => this.add('answered', String(e.key || e.id || '')));
    on('depart', e => { const b = sim.boat(e.id); if (b) this.tally[b.order.repeat ? 'repeat' : 'hand']++; });
    on('report', e => { this.sum('day', Math.round(e.net)); });
    document.addEventListener('pointerdown', e => this.press(e), true); document.addEventListener('keydown', e => { if (!e.repeat) this.press(e); }, true);
  }
  // Which button, by its place and its name in the code. What is written into a field is never kept.
  press(e) {
    if (!this.on || !this.app.playing) return; if (this.idle >= GAP) this.add('quiet', Math.round(this.idle), this.page || 'the harbor', `speed ${this.sim.speed}`); this.idle = 0; this.tally.press++;
    const b = e.target.closest?.('button, a, label, input, select'), k = !b ? e.type === 'keydown' ? `key ${/^[a-z]$/i.test(e.key) && !/INPUT|TEXTAREA/.test(e.target.tagName) ? e.key : 'other'}` : 'the picture' : `${b.closest('[id]')?.id || ''}: ${b.__key || b.className || b.localName}`.slice(0, 40); this.tally.buttons[k] = (this.tally.buttons[k] || 0) + 1;
  }
  refused(why) { if (this.app.playing) this.add('refused', String(why).slice(0, 120)); }
  turnPage(name) {
    if (name === this.page) return; if (this.page) { const s = this.data.t - this.since; this.tally.pages[this.page] = r1((this.tally.pages[this.page] || 0) + s); }
    this.page = name; this.since = this.data.t; if (name) { this.app.ui.lastPage = name; this.add('page', name); }
  }
  // One day of the harbor, or the part of it that was played.
  sum(kind, net = null) {
    const T = this.tally, s = this.sim.s; if (T.real < 1) return; const top = Object.fromEntries(Object.entries(T.buttons).sort((a, b) => b[1] - a[1]).slice(0, 24)), speed = Object.fromEntries(Object.entries(T.speed).map(([k, v]) => [k, Math.round(v)]));
    this.add(kind, { net, money: Math.round(s.money), rep: Math.round(s.rep), stage: s.tier, boats: s.boats.length, seconds: Math.round(T.real), speed, press: T.press, hand: T.hand, repeat: T.repeat, wait: Math.round(T.wait), pages: T.pages, fps: T.low === 99 ? null : Math.round(T.low), buttons: top }); this.tally = this.zero();
  }
  frame(dt) {
    const { app } = this; if (!this.on || !app.playing || document.hidden) return; if (!this.live) return this.begin(); const T = this.tally, { sim } = this;
    this.data.t += dt; this.idle += dt; T.real += dt; T.speed[sim.speed] = (T.speed[sim.speed] || 0) + dt; if (T.real > 20 && app.fps > 0) T.low = Math.min(T.low, app.fps);
    if (sim.speed && !sim.s.hands && sim.waiting().length) T.wait += dt;                    // a boat waits for the player while the clock runs
    this.turnPage(app.ui.dialogs.at(-1)?.name || (app.ui.drawer === 'contracts' ? `contracts, ${app.ui.askTab}` : app.ui.drawer) || (app.wheel?.on ? 'the wheel' : app.selection?.kind || null));
  }
  get size() { return this.data.lines.length; }
  text() { this.save(); return JSON.stringify(this.data); }
  // The share sheet of the phone, and a download where there is none. Resolves to true when it was given on, false when the player changed his mind.
  async give() {
    this.sum('part'); const file = new File([this.text()], 'harbor-diary.txt', { type: 'text/plain' });
    if (this.app.ui.finger && navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file], title: 'Harbor' }); return true; } catch (e) { if (e?.name === 'AbortError') return false; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return true;
  }
}
