// The tug that brings a boat home: where it is at any moment, as pure functions of time. Drawing only, the rules never ask.
// A hired tug comes in from the lane, turns round in front of the boat, takes her on a rope, leads her into the harbor, lets go short of the piers and leaves.
import { BERTH, DESTS, DOCKS, GATE, HULLS, ISLANDS } from './layout.js';
import { MIN_PER_SEC, homePath, legPath, slotEntry } from './nav.js';

const TUG = HULLS.tug.len / 2, FAST = 15, TURN = 3.5, ARC = 14, AWAY = 12;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = k => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
// Metres along the way up to the point where the boat swings round.
function lengths(P) { if (!P.s) { P.s = [0]; for (let i = 1; i <= P.end; i++) P.s.push(P.s[i - 1] + Math.hypot(P.x[i] - P.x[i - 1], P.z[i] - P.z[i - 1])); } return P.s; }
function find(L, n, v) { let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= v) lo = m; else hi = m; } return lo; }
function at(P, s, o) { const S = lengths(P), i = find(S, P.end, clamp(s, 0, S[P.end])), j = Math.min(P.end, i + 1), k = clamp((s - S[i]) / (S[j] - S[i] || 1), 0, 1); o.x = mix(P.x[i], P.x[j], k); o.z = mix(P.z[i], P.z[j], k); o.h = P.h[i] + wrap(P.h[j] - P.h[i]) * k; o.v = mix(P.v[i], P.v[j], k); return o; }
const sAt = (P, sec) => { const S = lengths(P), i = find(P.t, P.end, clamp(sec, 0, P.t[P.end])), j = Math.min(P.end, i + 1); return mix(S[i], S[j], clamp((sec - P.t[i]) / (P.t[j] - P.t[i] || 1), 0, 1)); };
// The middle of the tug is this far ahead of the middle of the boat; the rope is shorter inside.
const lead = (type, z) => HULLS[type].len / 2 + TUG + 5 + 8 * clamp((z - 190) / 60, 0, 1);

function come(P, type, left, o) {
  at(P, 0, o); const L = lead(type, o.z), S = lengths(P)[P.end], k = ease(clamp(1 - left / TURN, 0, 1)); at(P, Math.min(L + FAST * Math.max(0, left - TURN), S * 0.9), o);
  const off = 8 * (1 - k), h = o.h; o.x += Math.cos(h) * off; o.z -= Math.sin(h) * off; o.h = wrap(h + Math.PI * (1 - k)); o.v = left > TURN ? FAST : 3 * (1 - k); o.rope = false; o.fade = clamp((20 - left) / 2, 0, 1); o.vis = o.fade > 0; return o;
}
function pull(P, type, berth, sec, o, pace = 1) {
  const S = lengths(P); if (P.cast === undefined) {                                  // where it lets go: before the pier heads
    const dock = DOCKS.find(d => d.id === BERTH[berth].dock), z = dock.size === 'L' ? -1 : dock.len + 16; let i = P.end; while (i > 0 && P.z[i] < z) i--; P.cast = S[i];
    const s = Math.max(0, P.cast - lead(type, 0)), a = find(S, P.end, s), b = Math.min(P.end, a + 1); P.castAt = mix(P.t[a], P.t[b], clamp((s - S[a]) / (S[b] - S[a] || 1), 0, 1));
  }
  o.vis = true; o.fade = 1; o.rope = sec < P.castAt; if (o.rope) { const s = sAt(P, sec); at(P, s, o); const v = o.v; at(P, Math.min(P.cast, s + lead(type, o.z)), o); o.v = v; return o; }
  const t = (sec - P.castAt) / pace, d = 11 * t; at(P, P.cast, o); const h = o.h, fx = Math.sin(h), fz = Math.cos(h), side = Math.sign((GATE.outSmall - o.x) * fz - (GATE.z - o.z) * fx) || 1, q = Math.min(Math.PI, d / ARC), more = Math.max(0, d - ARC * Math.PI), c = (1 - Math.cos(q)) * ARC * side, f = Math.sin(q) * ARC - more;
  o.x += fz * c + fx * f; o.z += -fx * c + fz * f; o.h = wrap(h + side * q); o.v = 11; o.fade = clamp((AWAY - t) / 3, 0, 1); o.vis = o.fade > 0; return o;
}
// The tug of a boat of the harbor, in o = { x, z, h, v, vis, fade, rope }, or null when none is with her.
export function tugAt(b, now, o = {}) {
  const t = b.trip, n = b.nav; if (!t || n.st === 'berth' || n.st === 'out') return null; const w = t.trouble, off = DESTS[n.dest].off; if (!w && !t.tow) return null; if (off && n.st === 'work') return null;
  const P = legPath(b.type, b.berth, n.dest, n.slot, 'back');
  if (w) {
    if (w.until === null || (w.state !== 'hired' && w.state !== 'tug')) return null; const left = Math.max(0, w.until - now) / MIN_PER_SEC; if (w.state === 'hired') return come(P, b.type, left, o);
    const k = ease(clamp(1 - left / 6.5, 0, 1)), e = slotEntry(n.dest, -n.slot - 1); at(P, 0, o); at(P, lead(b.type, o.z), o); const fx = Math.sin(o.h), fz = Math.cos(o.h), dx = o.x - e[0], dz = o.z - e[1], f = (dx * fx + dz * fz) * ease(Math.min(1, k * 1.5)), g = (dx * fz - dz * fx) * ease(clamp(k * 1.6 - 0.6, 0, 1)); o.x = e[0] + fx * f + fz * g; o.z = e[1] + fz * f - fx * g; o.h = wrap(o.h) * k; o.v = 2; o.vis = true; o.fade = 1; o.rope = false; return o;      // your own tug goes from beside her to her bow
  }
  const sec = n.st === 'work' ? 0 : Math.max(0, now - n.t0) / MIN_PER_SEC * n.pace; pull(P, b.type, b.berth, sec, o, n.pace); if (sec === 0) o.v = 0;
  if (off) { const e = slotEntry(n.dest, n.slot); o.fade *= Math.min(1, Math.hypot(o.x - e[0], o.z - e[1]) / 160); } return o;
}

// The same for the boat you steer: she is fetched wherever she lies.
export const FETCH = 9;                                                             // seconds until the tug is there
export class Tow {
  constructor(type, berth, x, z, h) {
    this.type = type; this.berth = berth; this.t = -FETCH; this.h = h; this.tug = {}; const pts = [[x, z]], gate = [GATE.inSmall, 225];
    if (z > 200) { for (const I of ISLANDS) { const dx = gate[0] - x, dz = gate[1] - z, k = clamp(((I.x - x) * dx + (I.z - z) * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = x + dx * k - I.x, ez = z + dz * k - I.z, l = Math.hypot(ex, ez) || 1; if (k > 0.02 && k < 0.98 && l < I.r + 12) pts.push([I.x + ex / l * (I.r + 26), I.z + ez / l * (I.r + 26)]); } if (Math.hypot(x - gate[0], z - gate[1]) > 30) pts.push(gate); } else if (z < 78) pts.push([x, 90]);
    this.P = homePath(type, berth, pts, z > 200); this.x = x; this.z = z; this.v = 0; this.step(0);
  }
  get done() { return this.t >= this.P.dur; }
  step(dt) {
    this.t += dt; const P = this.P; if (this.t < 0) { come(P, this.type, -this.t, this.tug); this.tug.fade = clamp((this.t + FETCH) / 1.5, 0, 1); this.tug.vis = true; return; }
    const n = P.t.length - 1, i = find(P.t, n, Math.min(this.t, P.dur)), j = Math.min(n, i + 1), k = clamp((this.t - P.t[i]) / (P.t[j] - P.t[i] || 1), 0, 1), h = P.h[i] + wrap(P.h[j] - P.h[i]) * k;
    this.x = mix(P.x[i], P.x[j], k); this.z = mix(P.z[i], P.z[j], k); this.v = mix(P.v[i], P.v[j], k); this.h = this.t > 5 ? h : wrap(this.h + wrap(h - this.h) * Math.min(1, dt * 1.6)); pull(P, this.type, this.berth, this.t, this.tug);
  }
}
