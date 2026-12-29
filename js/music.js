// Quiet music. Plays the tunes of tunes.js with five small instruments, one tune at a time with rest in between, in the mood of the hour and the weather.
// It is written a little ahead of the clock of the sound card, so a slow picture never makes it stumble. When the clock of the game stands still, it goes on softer, as if from the next room.
import { MOODS, REST, score, tones } from './tunes.js';

const RATE = 24000, AHEAD = 1.7, hz = n => 440 * 2 ** ((n - 69) / 12);
const STRINGS = [38, 43, 48, 53, 58, 63, 68, 73, 78];                             // the notes that are really made; the others are played a little faster or slower
const LOUD = { guitar: 0.62, box: 0.18, flute: 0.17, bell: 0.2, pad: 0.05 };

// A plucked string: a short noise runs round in a loop and gets softer and duller each time. Returns samples.
function pluck(n, rnd) {
  const f = hz(n), high = Math.min(1, Math.max(0, (n - 38) / 40)), dull = 0.34 - 0.2 * high, len = Math.round(RATE * (4.2 - 1.2 * high)), period = RATE / f - dull, N = Math.floor(period - 0.2), frac = period - N, c = (1 - frac) / (1 + frac), keep = 10 ** (-3 / (f * (5.5 - 1.5 * high)));
  // Plucked by a finger a quarter of the way up: every overtone has its share, so all strings sound like one instrument.
  const line = new Float32Array(N); for (let k = 1; k < Math.min(N / 2, 46); k++) { const a = Math.abs(Math.sin(Math.PI * k * 0.27)) / k ** (1.05 + 0.4 * high) + 0.004, p = rnd() * 0.9 + k * 0.5; for (let i = 0; i < N; i++) line[i] += a * Math.sin(2 * Math.PI * k * i / N + p); }
  const out = new Float32Array(len); let i = 0, prev = 0, x1 = 0, y1 = 0; for (let k = 0; k < len; k++) { const v = line[i]; out[k] = v; const s = keep * ((1 - dull) * v + dull * prev); prev = v; const y = c * s + x1 - c * y1; x1 = s; y1 = y; line[i] = y; if (++i === N) i = 0; }
  // The wooden body: three soft resonances under the string.
  const wood = new Float32Array(len); for (const [bf, q, g] of [[108, 5, 0.5], [212, 5, 0.45], [415, 4, 0.28]]) { const w = 2 * Math.PI * bf / RATE, al = Math.sin(w) / (2 * q), b0 = al / (1 + al), a1 = -2 * Math.cos(w) / (1 + al), a2 = (1 - al) / (1 + al); let p1 = 0, p2 = 0, q1 = 0, q2 = 0; for (let k = 0; k < len; k++) { const x = out[k], y = b0 * (x - p2) - a1 * q1 - a2 * q2; p2 = p1; p1 = x; q2 = q1; q1 = y; wood[k] += y * g * 2.4; } }
  let top = 0; for (let k = 0; k < len; k++) { out[k] = out[k] * 0.8 + wood[k]; top = Math.max(top, Math.abs(out[k])); } const end = RATE * 0.25; for (let k = 0; k < len; k++) out[k] *= 0.9 / top * Math.min(1, k / 28) * Math.min(1, (len - k) / end); return out;
}

export class Music {
  constructor(ctx, out, { rnd = Math.random, room = true } = {}) {
    this.ctx = ctx; this.rnd = rnd; this.strings = new Map(); this.on = null; this.free = 0; this.last = null; this.mood = null; this.size = 0.5; this.still = null; this.first = true;
    this.soft = ctx.createGain(); this.soft.gain.value = 1; this.dark = ctx.createBiquadFilter(); this.dark.type = 'lowpass'; this.dark.frequency.value = 9000; this.dark.Q.value = 0.3; this.dark.connect(this.soft).connect(out); this.in = this.dark;
    if (room) { this.room = ctx.createConvolver(); this.room.normalize = false; this.room.buffer = this.hall(1.7); const wet = ctx.createGain(); wet.gain.value = 0.5; this.send = ctx.createGain(); this.send.connect(this.room).connect(wet).connect(this.dark); }
    const wave = l => { const im = new Float32Array(l.length + 1); l.forEach((v, i) => { im[i + 1] = v; }); return ctx.createPeriodicWave(new Float32Array(im.length), im); };
    this.waves = { box: wave([1, 0.6, 0.48, 0.24, 0.2, 0.11, 0.09, 0.05, 0.04]), flute: wave([1, 0.14, 0.07, 0.02]), pad: wave([1, 0.45, 0.28, 0.14, 0.08, 0.04]) };
  }
  // The echo of a small wooden room.
  hall(sec) {
    const c = this.ctx, n = Math.round(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate); let sum = 0;
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let a = 0; for (let i = 0; i < n; i++) { const t = i / n, k = 0.5 * (1 - t) + 0.06; a += ((this.rnd() * 2 - 1) - a) * k; d[i] = i < c.sampleRate * 0.012 ? 0 : a * (1 - t) ** 3.2; sum += d[i] * d[i]; } }
    const g = 1 / Math.sqrt(sum / 2); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] *= g; } return b;
  }
  string(n) { let s = this.strings.get(n); if (!s) { const d = pluck(n, this.rnd); s = this.ctx.createBuffer(1, d.length, RATE); s.copyToChannel(d, 0); this.strings.set(n, s); } return s; }
  // Makes one string at a time, so that no picture has to wait. True when all are there.
  tune() { const n = STRINGS.find(k => !this.strings.has(k)); if (n === undefined) return true; this.string(n); return false; }

  /* ---------- one note ---------- */
  note(q, T) {
    const c = this.ctx, t = Math.max(T, c.currentTime), g = c.createGain(), far = { guitar: 0.3, box: 0.45, flute: 0.6, bell: 0.75, pad: 0.35 }[q.i], v = LOUD[q.i] * q.v, end = t + q.d, src = []; let tail = 0.2;
    const osc = (type, f, to, detune = 0) => { const o = c.createOscillator(); if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type); o.frequency.value = f; o.detune.value = detune; o.connect(to); src.push(o); return o; };
    if (q.i === 'guitar') {
      const base = STRINGS.reduce((a, b) => Math.abs(b - q.n) < Math.abs(a - q.n) ? b : a), s = c.createBufferSource(), lp = c.createBiquadFilter(); s.buffer = this.string(base); s.playbackRate.value = hz(q.n) / hz(base); lp.type = 'lowpass'; lp.frequency.value = 900 + 5200 * q.v; lp.Q.value = 0.2; s.connect(lp).connect(g); src.push(s);
      g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, end); g.gain.setTargetAtTime(0, end, 0.07); tail = 0.42;
    } else if (q.i === 'bell') {
      const f = hz(q.n); for (const [m, a, l] of [[1, 1, 2.6], [2, 0.28, 1.5], [5.4, 0.09, 0.25]]) { const e = c.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a * v, t + 0.004); e.gain.setTargetAtTime(0, t + 0.004, l / 4.2); e.connect(g); osc('sine', f * m, e); } g.gain.value = 1; g.gain.setValueAtTime(1, end + 1.4); g.gain.linearRampToValueAtTime(0, end + 1.8); tail = 1.85;
    } else {
      const slow = q.i === 'pad', up = slow ? Math.min(1.1, q.d * 0.4) : q.i === 'box' ? 0.06 : 0.05, down = slow ? 1.5 : 0.18, w = this.waves[q.i], f = hz(q.n), to = slow ? this.warm() : g; if (slow) g.connect(to);
      osc(w, f, g, slow ? -4 : q.i === 'box' ? -2 : 0); if (q.i !== 'flute') { const two = c.createGain(); two.gain.value = 0.45; two.connect(g); osc(w, f, two, slow ? 6 : 7); } else if (q.d > 0.5) { const lfo = c.createOscillator(), dep = c.createGain(); lfo.frequency.value = 4.7; dep.gain.setValueAtTime(0, t); dep.gain.linearRampToValueAtTime(9, t + 0.7); lfo.connect(dep).connect(src[0].detune); src.push(lfo); }
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + up); g.gain.linearRampToValueAtTime(v * (slow ? 0.9 : 0.72), Math.max(t + up, end - 0.02)); g.gain.linearRampToValueAtTime(0, Math.max(t + up, end) + down); tail = down + 0.05; if (slow) { this.stop(src, g, t, end + tail); return; }
    }
    let to = g; if (q.i === 'box') { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2300; g.connect(lp); to = lp; }
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = { guitar: -0.16, box: 0.22, flute: 0.12, bell: 0.3 }[q.i] || 0; to.connect(p); to = p; } to.connect(this.in); if (this.send) { const s = c.createGain(); s.gain.value = far; to.connect(s).connect(this.send); } this.stop(src, g, t, end + tail);
  }
  // All soft chords share one filter that opens and closes slowly.
  warm() {
    if (this.wool) return this.wool; const c = this.ctx, f = this.wool = c.createBiquadFilter(), lfo = c.createOscillator(), d = c.createGain(); f.type = 'lowpass'; f.frequency.value = 760; f.Q.value = 0.4; lfo.frequency.value = 0.06; d.gain.value = 240; lfo.connect(d).connect(f.frequency); lfo.start(); f.connect(this.in); if (this.send) { const s = c.createGain(); s.gain.value = 0.4; f.connect(s).connect(this.send); } return f;
  }
  stop(src, g, t, end) { let left = src.length; for (const s of src) { s.onended = () => { if (!--left) g.disconnect(); }; s.start(t); s.stop(end); } }

  /* ---------- one tune after the other ---------- */
  begin(id, at, size = this.size) { const S = score(id, { size, rnd: this.rnd }); this.on = { ...S, at, i: 0, mood: this.mood }; this.last = id; }
  // What comes next in this mood: never the same twice in a row, and the tune of the harbor first.
  choose(mood) { const L = MOODS[mood], l = L.filter(k => k !== this.last || L.length === 1); if (this.next || this.first && L.includes('quay')) { const id = this.next || 'quay'; this.next = null; this.first = false; return id; } return l[Math.floor(this.rnd() * l.length) % l.length]; }
  /* Called several times a second. mood: see MOODS. still: the clock of the game stands. */
  update(mood, still = false) {
    const c = this.ctx, T = c.currentTime; if (still !== this.still) { this.still = still; this.dark.frequency.setTargetAtTime(still ? 620 : 9000, T, 0.35); this.soft.gain.setTargetAtTime(still ? 0.55 : 1, T, 0.35); }
    if (!this.tune()) { this.free = T + 1.2; return; }
    if (mood !== this.mood) { const was = this.mood; this.mood = mood; if (this.on && was) this.cut(T, mood === 'storm' || was === 'storm'); else this.free = Math.min(this.free, T + 4); }
    const P = this.on; if (P) {
      for (; P.i < P.notes.length && P.at + P.notes[P.i].t < T + AHEAD; P.i++) this.note(P.notes[P.i], P.at + P.notes[P.i].t);
      if (T > P.at + P.len) { const [a, b] = P.rest || REST[P.mood]; this.on = null; this.free = T + a + this.rnd() * (b - a); }
    } else if (T >= this.free) { const all = !!this.next; this.begin(this.choose(mood), T + 0.3, all ? 1 : this.size); }
  }
  // Something great has happened: this tune comes next, and soon.
  cue(id) { const T = this.ctx.currentTime; this.next = id; if (this.on) { this.cut(T, true); this.on.rest = [0.5, 0.6]; } else this.free = T + 2.2; }
  // The hour has changed: the part that is being played goes to its end, a storm only waits for the bar. Then a last chord, and soon the next tune.
  cut(T, now) {
    const P = this.on, rel = T + AHEAD - P.at, end = now ? Math.ceil(rel / P.bar) * P.bar : P.cuts.find(x => x > rel); if (end === undefined || end >= P.len - 4) { P.rest = [3, 6]; return; }
    const keep = P.notes.filter(n => n.t < end - 0.05).map(n => n.t + n.d > end ? { ...n, d: end - n.t } : n), C = P.chords.filter(c => c.t < end + 0.05).at(-1), root = C ? C.bass : 7, low = 36 + (root + 12) % 12;
    P.notes = [...keep, ...[low + (low < 40 ? 12 : 0), ...C.pcs.map(p => 55 + (p - 55 % 12 + 12) % 12)].map((n, i) => ({ i: 'guitar', n, v: 0.4 - i * 0.04, t: end + i * 0.09, d: 2.4 }))]; P.len = end + 3.2; P.rest = [3, 6];
  }
  // Goes quiet at once, for instance when the player turns it off.
  hush() { const c = this.ctx; if (!this.on) return; this.on = null; this.free = c.currentTime + 2; }
  // The chord of this moment, or the home chord of the harbor. The small sounds of the game take their notes from it.
  chord() { const P = this.on; if (!P) return null; const t = this.ctx.currentTime - P.at; let C = null; for (const c of P.chords) { if (c.t > t + 0.05) break; C = c; } return C && C.pcs; }
  tones(from, count) { return tones(this.chord() || [7, 11, 2], from, count); }
}
