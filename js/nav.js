// Vessel movement as pure functions of time. No DOM, no three.js.
// A vessel is cleared for a whole leg at once and only waits at its berth or at its destination, so traffic cannot deadlock.
import { BERTH, DESTS, GATE, HULLS } from './layout.js';

export const MIN_PER_SEC = 3;            // game minutes per real second at 1x
const STEP = 3;                          // metres between path samples
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const lerpAngle = (a, b, k) => a + wrap(b - a) * k;
const ease = k => k * k * (3 - 2 * k);

export function berthPose(berthId, type) {
  const b = BERTH[berthId], H = HULLS[type];
  if (b.size === 'L') return { x: b.x + b.side * (b.w / 2 + 0.8 + H.beam / 2), z: 9 + H.len / 2, h: Math.PI };
  return { x: b.x + b.side * (b.w / 2 + 0.6 + H.len / 2), z: b.z, h: -b.side * Math.PI / 2 };
}
// A tug helping the boat in slot n uses slot -(n + 1).
export const rescueSlot = slot => -(slot + 1);
// Where a vessel enters its slot. Circling vessels enter at the east side of the circle.
export function slotEntry(destId, slot) {
  const d = DESTS[destId];
  if (slot >= 0) return [d.slots[slot][0] + d.r, d.slots[slot][1]];
  const s = d.slots[-slot - 1], t = d.tug || [0, 0]; return [s[0] + t[0], s[1] + t[1]];
}

// Round the corners of a polyline and sample it every STEP metres.
function curve(pts, radius) {
  const out = [];
  const line = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / STEP));
    for (let i = 0; i < n; i++) out.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  };
  let from = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], la = Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]), lb = Math.hypot(pts[i + 1][0] - p[0], pts[i + 1][1] - p[1]);
    const r = Math.min(radius, la * 0.48, lb * 0.48);
    const a = [p[0] + (pts[i - 1][0] - p[0]) * r / la, p[1] + (pts[i - 1][1] - p[1]) * r / la];
    const b = [p[0] + (pts[i + 1][0] - p[0]) * r / lb, p[1] + (pts[i + 1][1] - p[1]) * r / lb];
    line(from, a);
    const n = Math.max(2, Math.round(r * 1.6 / STEP));
    for (let k = 0; k < n; k++) { const u = k / n, v = 1 - u; out.push([v * v * a[0] + 2 * u * v * p[0] + u * u * b[0], v * v * a[1] + 2 * u * v * p[1] + u * u * b[1]]); }
    from = b;
  }
  line(from, pts[pts.length - 1]); out.push(pts[pts.length - 1]);
  return out;
}

class Path {
  constructor() { this.t = []; this.x = []; this.z = []; this.h = []; this.v = []; this.dur = 0; }
  add(t, x, z, h, v) { this.t.push(t); this.x.push(x); this.z.push(z); this.h.push(h); this.v.push(v); this.dur = t; }
  // Straight, slow movement between two points while the heading goes from h0 to h1 in the last part (astern when sign = -1).
  creep(ax, az, bx, bz, h0, h1, secs, turnFrom, sign) {
    const t0 = this.dur, n = Math.max(6, Math.ceil(secs * 3)), D = Math.hypot(bx - ax, bz - az);
    for (let i = this.t.length ? 1 : 0; i <= n; i++) {
      const k = i / n, e = ease(k), th = Math.max(0, (k - turnFrom) / (1 - turnFrom || 1));
      this.add(t0 + secs * k, ax + (bx - ax) * e, az + (bz - az) * e, lerpAngle(h0, h1, turnFrom >= 1 ? 0 : ease(th)), sign * D / secs * 6 * k * (1 - k));
    }
  }
  // Forward along sampled points with speed limits inside and outside the breakwater.
  sail(pts, H, v0, v1) {
    const n = pts.length, v = new Array(n), d = new Array(n).fill(0);
    for (let i = 0; i < n; i++) { v[i] = pts[i][1] < GATE.z + 25 ? H.vh : H.vs; if (i) d[i] = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); }
    v[0] = v0; v[n - 1] = v1;
    for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * H.a * d[i]));
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * H.a * d[i + 1]));
    let t = this.dur;
    for (let i = 0; i < n; i++) {
      if (i) t += d[i] / Math.max(0.6, (v[i] + v[i - 1]) / 2); else if (this.t.length) continue;
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      this.add(t, pts[i][0], pts[i][1], Math.atan2(b[0] - a[0], b[1] - a[1]), v[i]);
    }
  }
}

const cache = new Map();
const RADIUS = { S: 16, M: 24, L: 44 };
// The leg from berth to destination slot ('out') or home again ('back'). Path times are real seconds at 1x and pace 1.
export function legPath(type, berthId, destId, slot, dir) {
  const key = `${type}|${berthId}|${destId}|${slot}|${dir}`;
  let P = cache.get(key); if (P) return P;
  P = new Path();
  const H = HULLS[type], b = BERTH[berthId], bp = berthPose(berthId, type), d = DESTS[destId], e = slotEntry(destId, slot), L = b.size === 'L';
  const turn = L ? { x: bp.x, z: 122 } : { x: b.alley, z: bp.z };     // where the boat swings round
  const dist = Math.hypot(turn.x - bp.x, turn.z - bp.z), R = RADIUS[b.size];
  if (dir === 'out') {
    const gx = L ? GATE.outLarge : GATE.outSmall;
    const wp = L ? [[turn.x, turn.z], [gx, 160], [gx, 232]] : [[turn.x, turn.z], [turn.x, 88], [gx, 158], [gx, 225]];
    const pts = curve([...wp, ...d.out(e[0]), e], R), h1 = Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    P.creep(bp.x, bp.z, turn.x, turn.z, bp.h, bp.h, Math.max(3, dist / (H.vh * 0.42)), 1, -1);
    P.creep(turn.x, turn.z, turn.x, turn.z, bp.h, h1, H.pivot, 0, 1);
    P.sail(pts, H, 0.8, d.off ? H.vs : d.r && slot >= 0 ? H.vs * 0.45 : 0.6);
  } else {
    const gx = L ? GATE.inLarge : GATE.inSmall;
    const wp = L ? [[gx, 232], [gx, 160], [turn.x, turn.z]] : [[gx, 225], [gx, 158], [turn.x, 78], [turn.x, turn.z]];
    const pts = curve([e, ...d.back(e[0]), ...wp], R), n = pts.length, h1 = Math.atan2(pts[n - 1][0] - pts[n - 2][0], pts[n - 1][1] - pts[n - 2][1]);
    P.sail(pts, H, d.off ? H.vs : d.r && slot >= 0 ? H.vs * 0.45 : 0.6, 0.8); P.end = P.t.length - 1;
    P.creep(turn.x, turn.z, turn.x, turn.z, h1, bp.h, H.pivot, 0, 1);
    P.creep(turn.x, turn.z, bp.x, bp.z, bp.h, bp.h, Math.max(3.5, dist / (H.vh * 0.36)), 1, 1);
  }
  cache.set(key, P); return P;
}
// The way home on a tow from any place: pts leads to the entrance, or to the open water inside. For boats at small and middle berths.
export function homePath(type, berthId, pts, outside) {
  const P = new Path(), H = { ...HULLS[type], vs: 15, vh: 9, a: 3 }, b = BERTH[berthId], bp = berthPose(berthId, type), turn = { x: b.alley, z: bp.z }, c = curve([...pts, ...(outside ? [[GATE.inSmall, 158]] : []), [turn.x, 78], [turn.x, turn.z]], 16), n = c.length, h1 = Math.atan2(c[n - 1][0] - c[n - 2][0], c[n - 1][1] - c[n - 2][1]), dist = Math.hypot(turn.x - bp.x, turn.z - bp.z);
  P.sail(c, H, 0.6, 0.8); P.end = P.t.length - 1; P.creep(turn.x, turn.z, turn.x, turn.z, h1, bp.h, H.pivot, 0, 1); P.creep(turn.x, turn.z, bp.x, bp.z, bp.h, bp.h, Math.max(3.5, dist / (H.vh * 0.36)), 1, 1); return P;
}
export const legMinutes = (type, berthId, destId, slot, dir, pace = 1) => legPath(type, berthId, destId, slot, dir).dur * MIN_PER_SEC / pace;

function samplePath(P, sec, o) {
  const T = P.t, n = T.length;
  let lo = 0, hi = n - 1;
  if (sec <= 0) hi = 0; else if (sec >= P.dur) lo = n - 1;
  else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= sec) lo = m; else hi = m; }
  const i = sec <= 0 ? 0 : lo, j = Math.min(n - 1, i + 1), k = j > i ? Math.min(1, Math.max(0, (sec - T[i]) / (T[j] - T[i] || 1))) : 0;
  o.x = P.x[i] + (P.x[j] - P.x[i]) * k; o.z = P.z[i] + (P.z[j] - P.z[i]) * k;
  o.h = lerpAngle(P.h[i], P.h[j], k); o.v = P.v[i] + (P.v[j] - P.v[i]) * k;
  return o;
}

/* A mover is { type, berth, nav } where nav is one of
   { st: 'berth' }
   { st: 'out',  dest, slot, t0, pace }    t0 = game minute the leg was cleared
   { st: 'work', dest, slot, t0, pace, still }   still = true: broken down or held, lies at its slot entry
   { st: 'back', dest, slot, t0, pace, w0 }      from backNav(); until t0 it finishes its circle
   poseAt fills o = { x, z, h, v, vis, st, fade } for game minute `now`: v = metres per real second at 1x (negative = astern),
   vis = false while off the map, st = what it is really doing, fade = 0..1 near the edge of the map.
   It also works for later times, which clear() relies on. */
export function poseAt(m, now, o = {}) {
  const N = m.nav; o.vis = true; o.st = N.st; o.fade = 1;
  if (N.st === 'berth') { const b = berthPose(m.berth, m.type); o.x = b.x; o.z = b.z; o.h = b.h; o.v = 0; return o; }
  const D = DESTS[N.dest]; let sec = (now - N.t0) / MIN_PER_SEC * N.pace;
  if (N.st === 'work') return workPose(m, D, sec, N.still, o);
  if (N.st === 'back' && sec < 0) return workPose(m, D, (now - N.w0) / MIN_PER_SEC * N.pace, N.still, o);
  const P = legPath(m.type, m.berth, N.dest, N.slot, N.st);
  if (sec >= P.dur) {
    if (N.st === 'out') return workPose(m, D, sec - P.dur, !!N.still, o);
    const b = berthPose(m.berth, m.type); o.x = b.x; o.z = b.z; o.h = b.h; o.v = 0; return o;
  }
  samplePath(P, sec, o);
  if (D.off) { const e = slotEntry(N.dest, N.slot); o.fade = Math.min(1, Math.hypot(o.x - e[0], o.z - e[1]) / 160); }
  return o;
}
function workPose(m, D, sec, still, o) {
  const N = m.nav, H = HULLS[m.type];
  o.st = 'work'; o.vis = !D.off; o.fade = D.off ? 0 : 1;
  if (!D.r || still || N.slot < 0) { const e = slotEntry(N.dest, N.slot); o.x = e[0]; o.z = e[1]; o.h = 0; o.v = 0; return o; }
  const c = D.slots[N.slot], v = H.vs * 0.45, a = v * Math.max(0, sec) / D.r;
  o.x = c[0] + Math.cos(a) * D.r; o.z = c[1] + Math.sin(a) * D.r; o.h = Math.atan2(-Math.sin(a), Math.cos(a)); o.v = v;
  return o;
}

// Game minute at which the current leg ends (nav.st 'out' or 'back').
export const legEnd = m => m.nav.t0 + legMinutes(m.type, m.berth, m.nav.dest, m.nav.slot, m.nav.st, m.nav.pace);
// The nav for going home from 'work'. A circling vessel leaves when it next passes its entry point, so it never jumps.
export function backNav(m, now) {
  const N = m.nav, D = DESTS[N.dest]; let t0 = now;
  if (D.r && !N.still && N.slot >= 0) {
    const lap = 2 * Math.PI * D.r / (HULLS[m.type].vs * 0.45) * MIN_PER_SEC / N.pace;
    t0 = N.t0 + Math.ceil((now - N.t0) / lap - 1e-6) * lap;
  }
  return { st: 'back', dest: N.dest, slot: N.slot, t0, pace: N.pace, w0: N.t0, still: !!N.still };
}

// Shortest distance between two hull centre lines, minus half beams.
function gap(a, A, b, B) {
  const ca = Math.sin(a.h) * (A.len - A.beam) / 2, sa = Math.cos(a.h) * (A.len - A.beam) / 2;
  const cb = Math.sin(b.h) * (B.len - B.beam) / 2, sb = Math.cos(b.h) * (B.len - B.beam) / 2;
  const ax = a.x - ca, az = a.z - sa, bx = a.x + ca, bz = a.z + sa, cx = b.x - cb, cz = b.z - sb, dx = b.x + cb, dz = b.z + sb;
  const cr = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  if (cr(ax, az, bx, bz, cx, cz) * cr(ax, az, bx, bz, dx, dz) < 0 && cr(cx, cz, dx, dz, ax, az) * cr(cx, cz, dx, dz, bx, bz) < 0) return -(A.beam + B.beam) / 2;
  const ps = (px, pz, qx, qz, rx, rz) => { const ex = rx - qx, ez = rz - qz, k = Math.max(0, Math.min(1, ((px - qx) * ex + (pz - qz) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(px - qx - ex * k, pz - qz - ez * k); };
  return Math.min(ps(ax, az, cx, cz, dx, dz), ps(bx, bz, cx, cz, dx, dz), ps(cx, cz, ax, az, bx, bz), ps(dx, dz, ax, az, bx, bz)) - (A.beam + B.beam) / 2;
}
export const hullGap = (a, typeA, b, typeB) => gap(a, HULLS[typeA], b, HULLS[typeB]);

const pa = {}, pb = {};
// May `m`, given the proposed leg nav, start now without coming closer than `margin` metres to any other vessel afloat?
// `others` = every other mover whose nav.st is not 'berth'. Returns '' or the id of the vessel in the way.
export function clear(m, nav, now, others, margin = 5) {
  const me = { type: m.type, berth: m.berth, nav }, A = HULLS[m.type], P = legPath(m.type, m.berth, nav.dest, nav.slot, nav.st);
  const secs = P.dur / nav.pace, dt = 0.25, start = Math.max(now, nav.t0);
  for (const q of others) {
    if (q === m) continue;
    const B = HULLS[q.type], reach = (A.len + B.len) / 2 + margin;
    for (let s = 0; s <= secs + 2;) {
      const t = start + s * MIN_PER_SEC;
      poseAt(me, t, pa); poseAt(q, t, pb);
      if (pa.vis && pb.vis) {
        const D = Math.hypot(pa.x - pb.x, pa.z - pb.z);
        if (D < reach && gap(pa, A, pb, B) < margin) return q.id ?? 'x';
        s += Math.max(dt, (D - reach) / 100);       // nothing closes faster than 100 m/s, so far-away pairs are skipped quickly
      } else s += 2;
    }
  }
  return '';
}

/* Harbor control. Call every 3 game minutes.
   queue: [{ m, since, plan }] for every vessel that wants to move: since = game minute it became ready and allowed to go,
   plan() returns the nav it asks for, or null when it cannot go now (no free slot, passengers at night, storm).
   movers: every vessel in the world. go(m, nav) must set m.nav = nav. Longest wait first; when a vessel has waited
   more than 150 minutes and is still blocked, nobody behind it is cleared, so the harbor empties and it gets its turn. */
export function dispatch(queue, now, movers, go) {
  queue.sort((a, b) => a.since - b.since);
  let tries = 0;
  for (const q of queue) {
    const nav = q.plan(); if (!nav) continue;
    if (!clear(q.m, nav, now, movers.filter(o => o !== q.m && o.nav.st !== 'berth'))) go(q.m, nav);
    else if (now - q.since > 150) return;
    if (++tries >= 6) return;
  }
}
// The first free slot. For a boat that will lie still there: the one with the longest way in, so that nobody has to pass her.
export function freeSlot(destId, movers, still = null) {
  let best = -1, way = -1;
  for (let i = 0; i < DESTS[destId].slots.length; i++) {
    if (movers.some(o => o.nav.dest === destId && o.nav.slot === i)) continue; if (!still) return i;
    const d = legPath(still.type, still.berth, destId, i, 'out').dur; if (d > way) { way = d; best = i; }
  }
  return best;
}
