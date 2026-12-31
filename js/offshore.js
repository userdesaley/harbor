// What lies outside the harbor and is no boat of the rules: guests who ask for a berth, and Vivian on her way. Only where they are; what they want is in sim.js.
import { HULLS } from './layout.js';

const PI = Math.PI, H = 60;
// Guests lie along the outside of the breakwater, clear of the lane to the bay and of the fishing grounds. from: next to the entrance, to: the far end.
const SIDES = [{ from: -34, to: -286, dir: -1, h: PI / 2 }, { from: 112, to: 352, dir: 1, h: -PI / 2 }], LINE = { S: 212, M: 213, L: 215 }, GAP = 10;
// Vivian comes in from the open sea, lies off the harbor for a day, and sails to the place she wants. The corners keep her away from islands and lanes.
const SEA = [[-330, 1150]], LURK = [-165, 555];
const WAY = { bay: [[-140, 370], [-335, 370], [-335, 300]], shoal: [[-100, 540], [90, 380], [130, 338], [330, 338], [418, 290]], isle: [[-100, 560], [110, 640], [284, 640], [284, 572]], deep: [[-200, 600], [-580, 600], [-580, 680]], cove: [[-185, 470], [-185, 430]], gull: [[-100, 590], [110, 690], [234, 705]] };
const len = P => { let n = 0; for (let i = 1; i < P.length; i++) n += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return n; };
const ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
// The point a share u of the way along P, and where the bow points: a little ahead, so that she turns in good time.
export function along(P, u, o) {
  const all = len(P), at = d => { for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d <= l || i === P.length - 1) { const k = Math.min(1, d / (l || 1)); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; } d -= l; } };
  const d = Math.max(0, Math.min(1, u)) * all, [x, z] = at(d), [ax, az] = at(Math.min(all, d + 14)), [bx, bz] = at(Math.max(0, d - 14)); o.x = x; o.z = z; o.h = Math.atan2(ax - bx, az - bz); return o;
}
export const spotOf = route => WAY[route] && WAY[route].at(-1);

// Where Vivian is now, or null. The flag stands 30 hours before she comes.
export function rivalAt(s, now, o = {}) {
  const f = s.flag, sits = Object.entries(s.black).filter(([, until]) => until > now).map(([r]) => r).find(r => WAY[r]); o.v = 0; o.vis = true; o.fade = 1; o.st = 'work';
  if (f && !f.deal && WAY[f.route]) {
    const way = [LURK, ...WAY[f.route]], come = f.at - 30 * H, u = (now - come) / (4 * H), g = (now - (f.at - 5 * H)) / (4.5 * H);
    if (g > 0) { along(way, ease(g), o); o.v = g < 1 ? len(way) / (4.5 * H) * 3 : 0; } else { along([...SEA, LURK], ease(u), o); o.v = u < 1 ? 9 : 0; }
    return o;
  }
  if (sits) { along([LURK, ...WAY[sits]], 1, o); return o; }
  return null;
}

export class Offshore {
  constructor() { this.spots = new Map(); this.names = new Map(); this.was = null; this.away = null; this.list = []; }
  reset() { this.spots.clear(); this.names.clear(); this.was = this.away = null; }
  // A free stretch along the breakwater, as near to the entrance as possible. She keeps it as long as she waits.
  berthFor(a) {
    const old = this.spots.get(a.id); if (old) return old; const l = HULLS[a.type].len, all = [...this.spots.values()]; let best = null;
    for (const S of SIDES) for (let d = l / 2; d <= Math.abs(S.to - S.from) - l / 2; d += 4) { const x = S.from + S.dir * d; if (all.some(q => q.side === S.dir && Math.abs(q.x - x) < (q.len + l) / 2 + GAP)) continue; if (!best || d < best.d) best = { x, z: LINE[a.size], h: S.h, side: S.dir, len: l, d }; break; }
    if (best) this.spots.set(a.id, best); return best;
  }
  // The vessels to draw besides those of the rules. Those that asked and were welcomed go on from where they lay.
  update(s, now, jump) {
    if (jump) this.reset(); const out = this.list; out.length = 0; const asks = s.hands ? [] : s.asks.filter(a => a.door || (!s.tomas && s.picks > 0));
    for (const a of asks) { const spot = this.berthFor(a); if (spot) { this.names.set(a.name, a.id); out.push({ id: a.id, type: a.type, name: a.name, livery: a.livery, berth: null, off: spot, nav: { st: 'berth' } }); } }
    const coming = s.visitors.filter(v => v.nav.st === 'work' || v.nav.st === 'back');
    for (const [id, spot] of this.spots) if (!asks.some(a => a.id === id)) { const v = coming.find(v => this.names.get(v.name) === id); if (v) { this.spots.delete(id); this.spots.set(v.id, spot); } else if (!coming.some(v => v.id === id)) this.spots.delete(id); }
    const R = rivalAt(s, now, {});
    if (R) { this.was = [R.x, R.z]; this.away = null; } else if (this.was) { this.away = { P: [this.was, ...(this.was[1] < 520 ? [[-165, Math.max(this.was[1] + 60, 480)]] : []), LURK, ...SEA], t: now }; this.was = null; }
    if (this.away && now - this.away.t > 5 * H) this.away = null;
    if ((R || this.away) && !(s.lights && now >= s.lights.at && now < s.lights.to)) out.push({ id: 'rival', type: 'yacht', name: 'Vivian', livery: 6, berth: null, off: R || this.away, nav: { st: 'work' } });
    return out;
  }
  // Fills in the pose of a vessel of this list, or of a guest who has just been welcomed and is still outside. real: where the rules have her.
  pose(m, now, r) {
    if (m.id === 'rival') { const O = m.off; if (O.P) { const u = (now - O.t) / (5 * H); along(O.P, u, r); r.v = 12; r.fade = Math.min(1, (1 - u) * 6); } else { r.x = O.x; r.z = O.z; r.h = O.h; r.v = O.v; r.fade = 1; } r.vis = true; r.st = 'work'; return true; }
    if (m.off) { r.x = m.off.x; r.z = m.off.z; r.h = m.off.h; r.v = m.off.v || 0; r.vis = true; r.fade = m.off.fade ?? 1; r.st = 'work'; return true; }
    const spot = this.spots.get(m.id); if (!spot) return false; if (r.vis && r.z <= 232 && m.nav.st !== 'work') { this.spots.delete(m.id); return false; }
    const far = m.nav.st === 'work' ? 0 : Math.max(0, Math.min(1, (1050 - r.z) / (1050 - 232))), P = [[spot.x, spot.z], [spot.x + Math.sin(spot.h) * 14, spot.z + 6], [spot.side < 0 ? 40 : 84, 236], [62, 233]], z = r.h;
    if (!far) { r.x = spot.x; r.z = spot.z; r.h = spot.h; r.v = 0; } else { along(P, Math.sqrt(far) * 0.5 + far * 0.5, r); const k = Math.max(0, (far - 0.9) * 10); r.h += Math.atan2(Math.sin(z - r.h), Math.cos(z - r.h)) * k; r.v = 5; }
    r.vis = true; r.fade = 1; r.st = 'back'; return true;
  }
}
