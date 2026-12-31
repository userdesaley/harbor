// All sound, made from oscillators and noise. Nothing exists before unlock(), and every failure ends in silence, never in an error.
// The music is in music.js. Horns, bells and the small sounds of the game stay in its key (G major), and those with a melody take their notes from the chord that is being played.
import { HULLS } from './layout.js';
import { poseAt } from './nav.js';
import { Music } from './music.js';
import { moodAt, tones } from './tunes.js';

const MAX_VOICES = 16, STEADY = 7;                                               // waves, wind, rain, rigging and three engines run all the time
const ENGINE = {                                                                 // base pitch, wobble, loudness, muffling
  motorboat: { f: 74, noise: 0.5, gain: 0.5, cut: 900 }, sailboat: { f: 58, noise: 0.25, gain: 0.14, cut: 420 }, fishing: { f: 42, noise: 0.35, gain: 0.6, cut: 480 }, tug: { f: 33, noise: 0.4, gain: 0.8, cut: 380 },
  yacht: { f: 46, noise: 0.4, gain: 0.5, cut: 520 }, ferry: { f: 27, noise: 0.5, gain: 0.85, cut: 300 }, liner: { f: 22, noise: 0.5, gain: 0.8, cut: 240 }, cargo: { f: 19, noise: 0.5, gain: 0.95, cut: 230 },
};
// Horns: chord in Hz, seconds, muffling. Small boats toot, ships roar.
const HORN = {
  motorboat: { f: [494, 587], len: 0.28, cut: 2600, gain: 0.32 }, sailboat: { f: [587], len: 0.3, cut: 2400, gain: 0.26 }, fishing: { f: [294, 370], len: 0.55, cut: 1700, gain: 0.42 }, tug: { f: [196, 247], len: 0.8, cut: 1300, gain: 0.55 },
  yacht: { f: [392, 494, 587], len: 0.6, cut: 1900, gain: 0.4 }, ferry: { f: [147, 185, 220], len: 1.5, cut: 900, gain: 0.65 }, liner: { f: [98, 123, 147], len: 2.2, cut: 700, gain: 0.8 }, cargo: { f: [73.4, 92.5, 110], len: 2.4, cut: 560, gain: 0.85 },
};
const clamp01 = x => Math.min(1, Math.max(0, +x || 0)), MUSIC = 0.7;                       // how loud the music is at full volume: beside the sea, not above it

export class HarborAudio {
  constructor() {
    this.ctx = null; this.vol = { master: 0.8, ambience: 0.7, effects: 0.8, music: 0.5 }; this.music = null; this.voices = 0; this.last = {}; this.engines = []; this.top = [{}, {}, {}]; this.pose = {}; this.clock = 0; this.scan = 0; this.nextGull = 4; this.nextClink = 3; this.nextHorn = 0; this.nextThunder = 6; this.flash = 0; this.offs = []; this.ear = { x: 0, y: 40, z: 100, rx: 1, rz: 0, tx: 0, tz: 0 };
  }

  // Call from a click or key press. Safe to call again.
  unlock() {
    try {
      if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {}); return; }
      const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return;
      const c = this.ctx = new C({ latencyHint: 'interactive' });
      const limit = c.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 6; limit.attack.value = 0.004; limit.release.value = 0.25; limit.connect(c.destination);
      this.master = this.bus(0, limit); this.ambience = this.bus(this.vol.ambience, this.master); this.effects = this.bus(this.vol.effects, this.master); this.tunes = this.bus(this.vol.music * MUSIC, this.master);
      this.master.gain.setTargetAtTime(this.vol.master, c.currentTime, 0.5);
      this.noise = this.makeNoise(4); this.steady();
      try { this.music = new Music(c, this.tunes, { room: this.fine !== false }); this.music.free = c.currentTime + 2.5; } catch (e) { console.warn('No music:', e); this.music = null; }
      document.addEventListener('visibilitychange', () => this.hide(document.hidden));
      c.resume?.().catch(() => {});
    } catch (e) { console.warn('Sound is not available:', e); this.ctx = null; }
  }
  bus(v, to) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(to); return g; }
  makeNoise(sec) {                                                                 // soft pinkish noise whose ends meet, so the loop has no click
    const n = this.ctx.sampleRate * sec | 0, fade = n >> 4, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0), raw = new Float32Array(n + fade); let a = 0, e = 0, f = 0;
    for (let i = 0; i < raw.length; i++) { const w = Math.random() * 2 - 1; a = 0.997 * a + w * 0.03; e = 0.963 * e + w * 0.09; f = 0.57 * f + w * 0.3; raw[i] = (a * 2.2 + e + f * 0.6) * 0.55; }
    for (let i = 0; i < n; i++) d[i] = i < fade ? raw[i] * (i / fade) + raw[n + i] * (1 - i / fade) : raw[i];
    return b;
  }
  hide(hidden) {
    const c = this.ctx; if (!c) return;
    try { this.master.gain.cancelScheduledValues(c.currentTime); this.master.gain.setTargetAtTime(hidden ? 0 : this.vol.master, c.currentTime, hidden ? 0.06 : 0.3); if (hidden) setTimeout(() => { if (document.hidden) c.suspend().catch(() => {}); }, 400); else c.resume().catch(() => {}); } catch { /* sound stays as it is */ }
  }
  loop(type, freq, q, to, offset = 0, rate = 1) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
    s.connect(f).connect(g).connect(to); s.start(0, offset); return { f: f.frequency, g: g.gain };
  }
  steady() {
    const c = this.ctx;
    this.waves = this.loop('lowpass', 420, 0.4, this.ambience, 0.3, 0.7); this.wind = this.loop('bandpass', 380, 0.9, this.ambience, 1.7); this.rain = this.loop('highpass', 2400, 0.3, this.ambience, 2.9);
    // Rigging: a thin whistle that only speaks in a night breeze.
    this.rig = this.loop('bandpass', 1350, 14, this.ambience, 0.9);
    for (let i = 0; i < 3; i++) {
      const o = c.createOscillator(), o2 = c.createOscillator(), n = c.createBufferSource(), ng = c.createGain(), lp = c.createBiquadFilter(), g = c.createGain(), am = c.createGain(), lfo = c.createOscillator(), depth = c.createGain(), pan = c.createStereoPanner ? c.createStereoPanner() : null;
      o.type = 'sawtooth'; o2.type = 'triangle'; n.buffer = this.noise; n.loop = true; lp.type = 'lowpass'; lp.frequency.value = 400; g.gain.value = 0; am.gain.value = 0.7; lfo.type = 'triangle'; depth.gain.value = 0.3; ng.gain.value = 0.3;
      o.connect(lp); o2.connect(lp); n.connect(ng).connect(lp); lp.connect(am).connect(g); lfo.connect(depth).connect(am.gain); if (pan) g.connect(pan).connect(this.effects); else g.connect(this.effects);
      o.start(); o2.start(); n.start(0, i * 1.1); lfo.start();
      this.engines.push({ o: o.frequency, o2: o2.frequency, lfo: lfo.frequency, lp: lp.frequency, noise: ng.gain, g: g.gain, pan: pan?.pan, id: null, b: null, fresh: false, quiet: 0 });
    }
    this.voices = STEADY;
  }

  /* One-shot voice: build(node, t) wires sources to node and returns them; everything is dropped when the last one ends. */
  shot(len, gain, pan, to, build) {
    const c = this.ctx; if (!c || c.state !== 'running' || this.voices >= MAX_VOICES || gain < 0.004) return false;
    const g = c.createGain(), t = c.currentTime + 0.01; g.gain.value = gain; let out = g;
    if (pan && c.createStereoPanner) { out = c.createStereoPanner(); out.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(out); }
    out.connect(to); const src = build(g, t); let left = src.length; this.voices++;
    for (const s of src) { s.onended = () => { if (--left === 0) { this.voices--; g.disconnect(); out.disconnect(); } }; s.stop(t + len); }
    return true;
  }
  env(at, t, peak, attack, len) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + len * 0.96); g.gain.linearRampToValueAtTime(0, t + len); g.connect(at); return g; }
  osc(type, f, t, to) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); return o; }
  hiss(t, to, type, f, q = 0.7) { const s = this.ctx.createBufferSource(), b = this.ctx.createBiquadFilter(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q; s.connect(b).connect(to); s.start(t, Math.random() * 3); s.filter = b; return s; }
  // A run of short bell or pluck notes: [Hz, start, length, loudness].
  notes(list, gain, type = 'sine', over = 0) {
    const len = Math.max(...list.map(n => n[1] + n[2])) + 0.03;
    return this.shot(len, gain, 0, this.effects, (g, t) => list.flatMap(([f, s, l, a]) => { const e = this.env(g, t + s, a, 0.006, l), r = [this.osc(type, f, t + s, e)]; if (over) { const h = this.env(g, t + s, a * over, 0.004, l * 0.5); r.push(this.osc('sine', f * 2.76, t + s, h)); } return r; }));
  }

  // step: how many steps higher, for things that go well one after the other.
  play(name, step = 0) {
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime; if (now - (this.last[name] ?? -9) < (GAP[name] ?? 0.05)) return; this.last[name] = now;
      SOUND[name]?.call(this, step);
    } catch { /* a missing sound is no reason to stop */ }
  }
  // A finger on the water. k: from the left (0) to the right (1) of the screen, from low to high; always a note of the chord that is being played.
  drop(k) {
    if (!this.ctx) return; try { const T = this.ctx.currentTime; if (T - (this.last.drop ?? -9) < GAP.drop) return; this.last.drop = T; const [f] = this.tones(330 * 4 ** clamp01(k), 1);
      this.shot(1.3, 0.13, (clamp01(k) - 0.5) * 0.8, this.effects, (g, t) => { const o = this.osc('sine', f * 1.5, t, this.env(g, t, 0.75, 0.004, 1.2)); o.frequency.exponentialRampToValueAtTime(f, t + 0.035); return [o, this.osc('sine', f * 2.01, t, this.env(g, t, 0.16, 0.003, 0.5)), this.hiss(t, this.env(g, t, 0.22, 0.003, 0.09), 'highpass', 2600, 0.5)]; }); } catch { /* the water stays silent */ }
  }
  horn(type, pan = 0, loud = 1) {
    const h = HORN[type] || HORN.motorboat, len = h.len + 0.35;
    return this.shot(len, h.gain * loud, pan, this.effects, (g, t) => {
      const lp = this.ctx.createBiquadFilter(), e = this.ctx.createGain(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(h.cut * 0.4, t); lp.frequency.linearRampToValueAtTime(h.cut, t + 0.12); lp.Q.value = 1.1;
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.55 / h.f.length, t + 0.06); e.gain.setValueAtTime(0.55 / h.f.length, t + h.len); e.gain.linearRampToValueAtTime(0, t + h.len + 0.3); lp.connect(e).connect(g);
      return h.f.flatMap(f => [this.osc('sawtooth', f, t, lp), this.osc('sawtooth', f * 1.006, t, lp)]);
    });
  }
  // Two boats that pass each other: one toots, the other answers. With only one the harbor answers.
  greet([a, b = 'tug']) { this.horn(a, -0.3, 0.16); setTimeout(() => { try { if (this.ctx?.state === 'running') this.horn(b, 0.35, 0.12); } catch { /* silence */ } }, 1300); }
  gull(pan, loud) {
    const calls = 2 + (Math.random() * 3 | 0), base = 1050 + Math.random() * 350;
    this.shot(calls * 0.32 + 0.2, 0.09 * loud, pan, this.ambience, (g, t) => Array.from({ length: calls }, (_, i) => {
      const s = t + i * 0.32, e = this.env(g, s, 0.6 - i * 0.08, 0.04, 0.28), b = this.ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = base * 1.6; b.Q.value = 1.4; b.connect(e);
      const o = this.osc('sawtooth', base * 0.75, s, b); o.frequency.linearRampToValueAtTime(base * 1.2, s + 0.07); o.frequency.exponentialRampToValueAtTime(base * 0.62, s + 0.28); return o;
    }));
  }
  clink(pan) { const f = 1500 + Math.random() * 1400; this.shot(0.5, 0.05, pan, this.ambience, (g, t) => [0, 0.13 + Math.random() * 0.1].flatMap(d => [this.osc('sine', f, t + d, this.env(g, t + d, 0.5, 0.002, 0.25)), this.osc('sine', f * 2.41, t + d, this.env(g, t + d, 0.25, 0.002, 0.12))])); }
  /* ---------- the Night of Lights ---------- */
  // A ship calls out of the fog. Whoever is led gets an answer from your boats; the others call in vain.
  call() {
    const L = this.convoy?.ships.filter(o => o.off.fade > .5 && o.id.endsWith('0')); if (!L?.length) return; const o = L[Math.random() * L.length | 0]; this.place(o.off.x, o.off.z); this.horn(o.type, this.side, 0.13 + this.near * 0.4);
    if (o.led) this.later(HORN[o.type].len * 1000 + 900, () => { this.horn('tug', -this.side * 0.6, 0.12); this.later(1100, () => this.horn('motorboat', this.side * 0.4, 0.1)); });
  }
  later(ms, fn) { setTimeout(() => { try { if (this.ctx?.state === 'running') fn(); } catch { /* silence */ } }, ms); }
  // A ship comes in through the entrance.
  pass(type, x, z) { try { if (!this.ctx) return; const T = this.ctx.currentTime; if (T - (this.last.pass ?? -9) < 1.4) return; this.last.pass = T; this.place(x, z); this.horn(type, this.side, 0.25 + this.near * 0.5); } catch { /* silence */ } }
  // Everybody who came in sounds the horn, one after the other, and the bell on the hill joins in.
  chorus(kinds) { this.later(1800, () => this.play('bell')); const L = [...kinds, 'tug', ...kinds, 'ferry', 'motorboat']; L.forEach((t, i) => this.later(2300 + i * 640 + Math.random() * 200, () => this.horn(t, (i % 3 - 1) * 0.5, 0.26))); }
  thunder() { this.shot(4.2, 0.55, Math.random() - 0.5, this.ambience, (g, t) => { const e = this.ctx.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.9, t + 0.25); e.gain.linearRampToValueAtTime(0.4, t + 0.8); e.gain.linearRampToValueAtTime(0.7, t + 1.2); e.gain.exponentialRampToValueAtTime(0.001, t + 4); e.connect(g); const s = this.hiss(t, e, 'lowpass', 220); s.filter.frequency.exponentialRampToValueAtTime(60, t + 3.5); return [s]; }); }
  // A big wave breaks at x, z: a blow deep down, and the water that falls back. size: about 0.3 to 1.8.
  crash(x, z, size = 1) {
    if (!this.ctx) return; const T = this.ctx.currentTime; if (T - (this.last.crash ?? -9) < 0.45 && size < 1.2) return; this.last.crash = T; this.place(x, z);
    this.shot(2.8, Math.min(0.6, 0.42 * size * (0.22 + this.near)), this.side, this.ambience, (g, t) => {
      const o = this.osc('sine', 72, t, this.env(g, t, 0.8, 0.02, 0.7)); o.frequency.exponentialRampToValueAtTime(30, t + 0.6); const a = this.hiss(t, this.env(g, t, 0.9, 0.05, 1.5), 'lowpass', 900), b = this.hiss(t + 0.12, this.env(g, t + 0.12, 0.4, 0.3, 2.5), 'highpass', 1500);
      a.filter.frequency.exponentialRampToValueAtTime(160, t + 1.4); return [o, a, b];
    });
  }
  // Ropes and planks under load.
  creak(pan) {
    this.shot(1.2, 0.05, pan, this.ambience, (g, t) => { const f = 70 + Math.random() * 50, b = this.ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 620 + Math.random() * 300; b.Q.value = 5; b.connect(this.env(g, t, 0.9, 0.3, 1.1)); const o = this.osc('sawtooth', f, t, b); o.frequency.linearRampToValueAtTime(f * 1.5, t + 0.5); o.frequency.linearRampToValueAtTime(f * 0.9, t + 1.1); return [o]; });
  }
  foghorn() { this.shot(3.6, 0.3, 0.25, this.ambience, (g, t) => { const lp = this.ctx.createBiquadFilter(), e = this.ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 330; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.7, t + 0.3); e.gain.setValueAtTime(0.7, t + 2.2); e.gain.linearRampToValueAtTime(0, t + 3.4); lp.connect(e).connect(g); const o = this.osc('sawtooth', 82.4, t, lp); o.frequency.setValueAtTime(82.4, t + 2); o.frequency.linearRampToValueAtTime(73.4, t + 2.5); return [o, this.osc('square', 41.2, t, lp)]; }); }

  // still: the clock of the game stands for a talk, a page or a pause.
  update(dt, sim, env, camera, target, still = false) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    try {
      this.clock += dt; const T = c.currentTime, m = camera.matrixWorld.elements, e = this.ear; e.x = camera.position.x; e.y = camera.position.y; e.z = camera.position.z; e.rx = m[0]; e.rz = m[2]; e.tx = target.x; e.tz = target.z;
      if (this.clock >= this.scan) { this.scan = this.clock + 0.2; this.background(env, T); this.pickEngines(sim, T); this.score(sim, env, still); }
      this.random(env);
    } catch (err) { if (!this.told) { this.told = true; console.warn('Sound problem:', err); } }
  }
  // The music goes with the hour and the weather, and gets more instruments as the harbor grows.
  score(sim, env, still) {
    const M = this.music; if (!M || !(this.vol.music > 0 && this.vol.master > 0)) return; const s = sim.s; if (!s) return;
    try { M.size = clamp01(((s.tier || 1) - 1) / 4); M.update(moodAt(s.now % 1440 / 60, env.look), still); } catch (e) { console.warn('The music stops:', e); this.music = null; }
  }
  // n notes of the chord of this moment, from a pitch upwards.
  tones(from, n) { try { const L = this.music?.tones(from, n); if (L?.length === n) return L; } catch { /* the home chord then */ } return tones([7, 11, 2], from, n); }
  background(env, T) {
    const gale = clamp01(env.gale), howl = 0.5 + 0.5 * Math.sin(env.time * 0.29) * Math.sin(env.time * 0.71 + 2), wind = clamp01(env.wind), rain = clamp01(env.rain), fog = clamp01(env.lights), near = Math.max(0.35, 1 - Math.max(0, this.ear.y - 20) / 260) * (1 - 0.35 * fog), t = env.time, sea = Math.min(1.6, env.amp), gust = 0.75 + 0.25 * Math.sin(t * 0.37) * Math.sin(t * 0.83 + 1);
    set(this.waves.g, (0.16 + sea * 0.2) * near * (0.72 + 0.28 * Math.sin(t * 0.55) * Math.sin(t * 0.21 + 2)), T, 0.5); set(this.waves.f, (320 + sea * 260 + 90 * Math.sin(t * 0.5)) * (1 - 0.45 * fog), T, 0.5);
    set(this.wind.g, wind * wind * 0.5 * gust + 0.015 + gale * 0.22 * howl, T, 0.6); set(this.wind.f, 260 + wind * 420 * gust + gale * 260 * howl, T, 0.6);
    set(this.rain.g, rain * 0.16, T, 1); set(this.rig.g, clamp01(env.night) * wind * 0.09 * gust * near + Math.max(0, wind - 0.7) * 0.1 * gust + gale * 0.16 * howl, T, 0.8); set(this.rig.f, (1150 + 500 * wind * gust) * (1 - gale * 0.5) + gale * 220 * howl, T, 0.8);      // in the Great Storm it howls deep
  }
  place(x, z) { const e = this.ear, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz, e.y); this.near = 1 / (1 + (d / 55) ** 2 * 0.6); this.side = Math.max(-0.8, Math.min(0.8, (dx * e.rx + dz * e.rz) / (d + 20))); return d; }
  // The three nearest running engines. A vessel keeps its sound channel; a channel falls silent before it changes hands.
  pickEngines(sim, T) {
    const s = sim.s, E = this.engines, top = this.top; for (const b of top) { b.who = null; b.d = 420; }
    if (sim.speed !== 0) for (const m of sim.movers()) {
      const W = sim.helm && sim.helm.pose && sim.helm.boat === m.id ? sim.helm.pose : null; if (!W && (m.nav.st === 'berth' || m.trip?.trouble)) continue;
      const p = poseAt(m, s.now, this.pose); if (W) { p.x = W.x; p.z = W.z; p.v = W.v; p.vis = true; p.fade = 1; } if (!p.vis || Math.abs(p.v) < 0.3) continue;
      const d = this.place(p.x, p.z); let i = 0; while (i < 3 && top[i].d <= d) i++; if (i === 3) continue;
      const w = top.pop(); top.splice(i, 0, w); w.who = m.id; w.type = m.type; w.d = d; w.near = this.near * p.fade; w.side = this.side; w.rel = Math.abs(p.v) / HULLS[m.type].vs;
    }
    for (const e of E) { e.b = null; if (e.id) for (const b of top) if (b.who === e.id) e.b = b; }
    for (const b of top) if (b.who && !E.some(e => e.b === b)) { const e = E.find(q => !q.b && !q.id); if (e) { e.id = b.who; e.b = b; e.fresh = true; } }
    for (const e of E) {
      const b = e.b; if (!b) { if (e.id && ++e.quiet > 4) e.id = null; set(e.g, 0, T, 0.15); continue; }
      const k = ENGINE[b.type], f = k.f * (0.62 + 0.5 * b.rel), glide = e.fresh ? 0.01 : 0.25; e.fresh = false; e.quiet = 0;
      set(e.o, f, T, glide); set(e.o2, f * 2.01, T, glide); set(e.lfo, f / 4, T, glide); set(e.lp, k.cut * (0.55 + 0.7 * b.rel), T, glide); set(e.noise, k.noise * (0.6 + b.rel), T, glide);
      set(e.g, k.gain * 0.34 * b.near * (0.35 + 0.65 * b.rel), T, 0.3); if (e.pan) set(e.pan, b.side, T, glide);
    }
  }
  random(env) {
    const t = this.clock;
    if (t > this.nextGull) { this.nextGull = t + 4 + Math.random() * 11; if (env.night < 0.25 && env.rain < 0.3 && this.ear.y < 220) this.gull(Math.random() * 1.6 - 0.8, 0.5 + Math.random() * 0.6); }
    if (t > this.nextClink) { this.nextClink = t + (env.night > 0.4 ? 1.5 : 6) + Math.random() * (6 - 4 * clamp01(env.wind)); if (this.ear.y < 150 && this.ear.tz < 130) this.clink(Math.random() * 1.4 - 0.7); }
    if (env.gale > 0.3 && t > (this.nextCreak ?? 0)) { this.nextCreak = t + 1.5 + Math.random() * 5; if (this.ear.y < 150) this.creak(Math.random() * 1.4 - 0.7); }
    if (env.lightning > 0.5 && this.flash <= 0.5) this.nextThunder = Math.min(this.nextThunder, t + 0.7 + Math.random() * 1.8);
    this.flash = env.lightning || 0;
    if (env.look !== 'storm') this.nextThunder = t + 9; else if (t > this.nextThunder) { this.nextThunder = t + 14 + Math.random() * 14; this.thunder(); }
    if (env.lights > 0.3) { if (t > (this.nextCall ?? 0)) { this.nextCall = t + 7 + Math.random() * 6; this.call(); } } else this.nextCall = t + 2;
    if (env.look !== 'fog') this.nextHorn = Math.max(this.nextHorn, t + 3); else if (t > this.nextHorn) { this.nextHorn = t + 22; this.foghorn(); }
  }

  setVolume(kind, v) {
    v = clamp01(v); if (!(kind in this.vol)) return; this.vol[kind] = v; const c = this.ctx; if (!c) return; if (kind === 'music') { v *= MUSIC; if (!v) this.music?.hush(); }
    try { if (kind === 'master' && document.hidden) return; set({ master: this.master, ambience: this.ambience, effects: this.effects, music: this.tunes }[kind].gain, v, c.currentTime, 0.05); } catch { /* keep the old level */ }
  }

  attach(sim) {
    for (const off of this.offs) try { off?.(); } catch { /* already gone */ } this.offs = [];
    const on = (name, fn) => this.offs.push(sim.on(name, e => { if (this.ctx) try { fn(e || {}); } catch { /* silence */ } }));
    on('depart', e => {
      const m = sim.mover?.(e.id), T = this.ctx.currentTime; if (T - (this.last.depart ?? -9) < 1.3) return; let loud = 0.35;
      if (m) { const p = poseAt(m, sim.s.now, this.pose); this.place(p.x, p.z); loud = Math.min(1, 0.12 + this.near * 1.5); } else this.side = 0;
      this.last.depart = T; this.horn(e.type, this.side, loud * (e.own === false ? 0.6 : 1));
    });
    on('built', () => this.play('build'));
    // The harbor has grown: its own tune, with everybody, and up to three of the boats at the docks sound their horns.
    on('tier', () => { this.play('tier'); this.music?.cue('quay'); [...new Set(sim.s.boats.map(b => b.type))].slice(-3).forEach((t, i) => setTimeout(() => { try { if (this.ctx?.state === 'running') this.horn(t, i * 0.5 - 0.5, 0.3); } catch { /* silence */ } }, 1900 + i * 850)); });
    on('ending', () => { this.play('tier'); this.music?.cue('quay'); this.chorus((sim.s.lights?.out || []).filter(o => o.ok).map(o => ({ cruise: 'liner', fish: 'fishing', vivian: 'yacht' })[o.key])); });                                          // cards and messages sound when they are shown, see news.js
  }
}
function set(p, v, t, tc) { p.setTargetAtTime(v, t, tc); }

const GAP = { toll: 0.7, drop: 0.06, plop: 0.3, mutter: 1, bell: 6, find: 0.6, word: 0.3, radio: 0.5, boom: 0.12, coin: 0.25, done: 0.6, bold: 0.6, hit: 0.6, failed: 1, spend: 0.2, build: 0.4, alert: 0.4, urgent: 0.8, success: 0.4, tier: 2, error: 0.15, horn: 0.5 };
const SOUND = {
  click() { this.shot(0.06, 0.16, 0, this.effects, (g, t) => { const o = this.osc('triangle', 720, t, this.env(g, t, 0.7, 0.002, 0.05)); o.frequency.exponentialRampToValueAtTime(420, t + 0.05); return [o]; }); },
  open() { this.shot(0.18, 0.14, 0, this.effects, (g, t) => { const s = this.hiss(t, this.env(g, t, 0.8, 0.03, 0.17), 'bandpass', 700, 1.2); s.filter.frequency.exponentialRampToValueAtTime(2200, t + 0.15); return [s]; }); },
  coin(k = 0) { const [a, b] = this.tones(988, 6).slice(Math.min(4, k)); this.notes([[a, 0, 0.16, 0.5], [b, 0.07, 0.3, 0.5]], 0.17, 'sine', 0.25); },
  find() { const [a, b, c] = this.tones(988, 3); this.notes([[a, 0, 0.5, 0.35], [b, 0.12, 0.5, 0.35], [c, 0.24, 0.9, 0.35]], 0.18, 'sine', 0.4); },
  word() { const [a, b] = this.tones(440, 2); this.notes([[a, 0, 0.12, 0.4], [b, 0.09, 0.2, 0.4]], 0.13, 'triangle'); },
  radio() { this.shot(0.4, 0.09, 0, this.effects, (g, t) => [this.hiss(t, this.env(g, t, 0.9, 0.01, 0.12), 'bandpass', 1800, 1.5), this.hiss(t, this.env(g, t + 0.26, 0.7, 0.01, 0.1), 'bandpass', 1500, 1.5)]); },
  boom() { this.shot(1.4, 0.2, Math.random() - 0.5, this.ambience, (g, t) => [this.hiss(t, this.env(g, t, 0.9, 0.01, 1.1), 'lowpass', 420, 0.6)]); },
  plop() { this.shot(0.4, 0.1, Math.random() - 0.5, this.ambience, (g, t) => { const o = this.osc('sine', 520, t, this.env(g, t, 0.6, 0.004, 0.12)); o.frequency.exponentialRampToValueAtTime(190, t + 0.09); return [o, this.hiss(t + 0.03, this.env(g, t + 0.03, 0.5, 0.01, 0.3), 'highpass', 1800, 0.4)]; }); },
  toll() { this.shot(4, 0.1, 0.1, this.ambience, (g, t) => [[164.8, 0.55, 3.8], [329.6, 0.4, 2.6], [392, 0.22, 2], [494, 0.2, 1.4], [659, 0.1, 0.9]].map(([f, a, l]) => this.osc('sine', f, t, this.env(g, t, a, 0.008, l)))); },          // one stroke of the same bell
  mutter() { const [a, b] = this.tones(330, 2); this.notes([[a, 0, 0.09, 0.4], [b, 0.08, 0.13, 0.35]], 0.05, 'triangle'); },
  bell() { this.shot(8, 0.075, 0.2, this.ambience, (g, t) => [0, 1.9, 3.8].flatMap(d => [[164.8, 0.55, 3.8], [329.6, 0.4, 2.6], [392, 0.22, 2], [494, 0.2, 1.4], [659, 0.1, 0.9]].map(([f, a, l]) => this.osc('sine', f, t + d, this.env(g, t + d, a, 0.008, l))))); },          // the church on the hill
  spend() { const [a, b] = this.tones(440, 2); this.notes([[b, 0, 0.12, 0.5], [a, 0.07, 0.2, 0.5]], 0.16, 'triangle'); },
  build() { this.shot(0.75, 0.42, 0, this.effects, (g, t) => [0, 0.2, 0.4].flatMap((d, i) => { const o = this.osc('triangle', 190 + i * 25, t + d, this.env(g, t + d, 0.7, 0.002, 0.14)); o.frequency.exponentialRampToValueAtTime(90, t + d + 0.12); return [o, this.hiss(t + d, this.env(g, t + d, 0.5, 0.001, 0.07), 'bandpass', 1900, 1)]; })); },
  alert() { const [a, b] = this.tones(784, 2); this.notes([[a, 0, 0.3, 0.5], [b, 0.14, 0.45, 0.45]], 0.24, 'sine', 0.2); },
  urgent() { const [a] = this.tones(880, 1); this.notes([[a, 0, 0.9, 0.6], [a, 0.28, 0.9, 0.55], [a, 0.56, 1.1, 0.5]], 0.3, 'sine', 0.55); },        // a ship's bell, struck three times
  success() { const [a, b, c] = this.tones(523, 3); this.notes([[a, 0, 0.3, 0.45], [b, 0.1, 0.3, 0.45], [c, 0.2, 0.55, 0.5]], 0.26, 'triangle', 0.15); },
  // The five things that matter have a sound of their own: money (coin), a contract, a bold contract, an accident, a contract that failed; and a new stage (tier).
  done(k = 0) { const [a, b, c, d] = this.tones(523, 7).slice(Math.min(3, k)); this.notes([[a, 0, 0.3, 0.42], [b, 0.11, 0.3, 0.42], [c, 0.22, 0.35, 0.45], [d, 0.36, 0.9, 0.5]], 0.27, 'triangle', 0.18); },
  bold(k = 0) { k = Math.min(2, k); const L = this.tones(523, 8).slice(k, k + 6); this.notes([...L.map((f, i) => [f, i * 0.07, 0.35, 0.36]), [L[3], 0.52, 1.3, 0.42], [L[4], 0.52, 1.3, 0.34], [L[5], 0.52, 1.5, 0.3]], 0.28, 'triangle', 0.25); },
  hit() { this.shot(0.8, 0.4, 0, this.effects, (g, t) => { const o = this.osc('triangle', 130, t, this.env(g, t, 0.9, 0.003, 0.3)); o.frequency.exponentialRampToValueAtTime(48, t + 0.24); return [o, this.hiss(t, this.env(g, t, 0.55, 0.002, 0.12), 'bandpass', 700, 0.8), this.hiss(t + 0.1, this.env(g, t + 0.1, 0.35, 0.04, 0.6), 'highpass', 1500, 0.4)]; }); },
  failed() { const [a, b, c] = this.tones(196, 3); this.notes([[c, 0, 0.32, 0.5], [b, 0.24, 0.32, 0.5], [a, 0.48, 0.95, 0.55]], 0.28, 'triangle'); },
  tier() { this.notes([[392, 0, 0.5, 0.4], [494, 0.16, 0.5, 0.4], [587, 0.32, 0.5, 0.4], [784, 0.48, 1.3, 0.45], [988, 0.64, 1.6, 0.4]], 0.32, 'triangle', 0.2); },
  error() { this.notes([[196, 0, 0.14, 0.6], [165, 0.11, 0.22, 0.6]], 0.26, 'triangle'); },
  horn() { this.horn('fishing', 0, 0.7); },
};
