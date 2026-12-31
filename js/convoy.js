// The Night of Lights: where every light lies and how the ships come in. It only reads the night (lights.js) and changes no rule. No DOM, no three.js.
// Your boats lie in two rows along the way of the group they lead, from the entrance out to the ships that wait. Those without a job lie inside the breakwater.
import { GATE, HULLS } from './layout.js';
import { along } from './offshore.js';
import { need } from './lights.js';

const HOUR = 60, SAIL = 75, WAY = 66, STAY = 6 * HOUR;                             // game minutes: how long before the end they set off, how long they need, how long they stay
const MID = (GATE.green[0] + GATE.red[0]) / 2, clamp = v => Math.max(0, Math.min(1, v)), ease = u => u * u * (3 - 2 * u);
// lane: from the first ship that waits to the entrance. wide: from the middle of the way to a light. ends: where each ship drops anchor.
export const FLOCK = {
  cruise: { type: 'liner', livery: [0, 3, 1], gap: 84, wide: 25, lane: [[48, 480], [48, 330], [46, GATE.z]], in: [[48, 156], [92, 128]], ends: [[290, 126], [208, 126], [126, 126]] },
  fish: { type: 'fishing', livery: [2, 5, 0, 4], gap: 30, wide: 19, lane: [[-215, 400], [-70, 292], [18, 236], [36, GATE.z]], in: [[26, 152], [-20, 114]], ends: [[-162, 108], [-128, 108], [-94, 108], [-60, 108]] },
  vivian: { type: 'yacht', livery: [6], gap: 0, wide: 19, lane: [[380, 322], [190, 266], [74, 234], [48, GATE.z]], in: [[44, 150]], ends: [[30, 102]] },
};
export const LANES = Object.keys(FLOCK);
for (const F of Object.values(FLOCK)) {
  const [a, b] = F.lane, l = Math.hypot(a[0] - b[0], a[1] - b[1]), dx = (a[0] - b[0]) / l, dz = (a[1] - b[1]) / l;
  F.paths = F.ends.map((e, i) => [[a[0] + dx * F.gap * i, a[1] + dz * F.gap * i], ...F.lane, ...F.in, e].filter((p, j, P) => !j || p[0] !== P[j - 1][0] || p[1] !== P[j - 1][1]));
}
// The place of light i of n along a way.
export function place(key, i, n, o = {}) {
  const F = FLOCK[key], side = i % 2 ? 1 : -1, row = Math.ceil(n / 2); along(F.lane, .05 + .84 * ((i >> 1) + .5) / row, o); const c = Math.cos(o.h), s = Math.sin(o.h); o.x += c * F.wide * side; o.z -= s * F.wide * side; o.h += Math.PI; return o;
}
const rest = (i, n) => ({ x: -46 - i * Math.min(22, 262 / Math.max(1, n)), z: 150, h: 0 });

export class Convoy {
  constructor() { this.lights = []; this.ships = []; this.spots = new Map(); this.go = { cruise: 0, fish: 0, vivian: 0 }; this.now = null; this.k = 0; this.g = null; this.onGate = this.onSail = null; }
  // k: 0..1 how much of the night is here: the fog, the lights and the sounds.
  update(dt, sim, jump) {
    const s = sim.s, g = s.lights, now = s.now, step = this.now === null || jump ? 0 : Math.max(0, now - this.now); this.now = now; if (g !== this.g) { jump = true; this.g = g; }
    if (!g || now < g.at || now > g.to + STAY) { this.k = 0; if (this.ships.length || this.lights.length) { this.ships.length = this.lights.length = 0; this.spots.clear(); } return; }
    this.k = clamp((now - g.at) / 40) * (1 - clamp((now - g.to) / 50)); this.crew(sim, g, dt, jump); this.sail(g, now, step, jump);
  }
  /* ---------- your lights ---------- */
  crew(sim, g, dt, jump) {
    const s = sim.s, want = {}, L = this.lights, there = new Set(); if (!g.over) for (const b of s.boats) if (b.busy?.kind === 'lights') there.add(b.id); if (!g.over) for (const k of sim.lights().friends) there.add(`light:${k}`);
    for (let i = L.length; i--;) if (!there.has(L[i].id)) { this.spots.delete(L[i].id); L.splice(i, 1); }
    const size = b => HULLS[b.type].len, add = (id, type, livery) => { if (!this.spots.has(id)) { const l = { id, type, livery, key: null, slot: -1, x: 0, z: 0, h: 0, v: 0, fresh: true }; L.push(l); this.spots.set(id, l); } };
    for (const b of [...s.boats].sort((a, b) => size(b) - size(a))) if (there.has(b.id)) add(b.id, b.type, b.livery); if (!g.over) sim.lights().friends.forEach((k, i) => add(`light:${k}`, 'motorboat', i));
    // Whoever has a place keeps it; the others fill the places that are free.
    const taken = {}; for (const k of LANES) { want[k] = g.picks.includes(k) ? need(g, k) : 0; taken[k] = new Set(); }
    for (const l of L) if (l.key && l.slot < want[l.key] && !taken[l.key].has(l.slot)) taken[l.key].add(l.slot); else l.key = null;
    const idle = L.filter(l => !l.key); for (const k of LANES) for (let i = 0; i < want[k] && idle.length; i++) if (!taken[k].has(i)) { const l = idle.shift(); l.key = k; l.slot = i; }
    idle.forEach((l, i) => { l.slot = i; }); const T = this.to ||= {};
    for (const l of L) { if (l.key) place(l.key, l.slot, want[l.key], T); else Object.assign(T, rest(l.slot, idle.length)); this.move(l, T, dt, jump); }
  }
  // In and out only through the entrance.
  move(l, T, dt, jump) {
    if (l.fresh || jump) { l.fresh = false; l.x = T.x; l.z = T.z; l.h = T.h; l.v = 0; return; }
    const cross = (l.z < GATE.z) !== (T.z < GATE.z), x = cross ? MID : T.x, z = cross ? GATE.z + (T.z < GATE.z ? -8 : 8) : T.z, dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz), all = d + (cross ? Math.hypot(T.x - x, T.z - z) : 0);
    const go = Math.min(d, Math.min(75, 6 + all * .7) * dt), turn = (h, q) => { const e = Math.atan2(Math.sin(h - l.h), Math.cos(h - l.h)); l.h += e * (1 - Math.exp(-dt * q)); };
    if (d > .01) { l.x += dx / d * go; l.z += dz / d * go; } l.v = all > 12 ? 12 : 0; if (all > 12) turn(Math.atan2(dx, dz), 3); else turn(T.h, 1.6);
  }
  /* ---------- the ships that come ---------- */
  sail(g, now, step, jump) {
    const S = this.ships, start = g.to - SAIL; let n = 0, first = false;
    for (const key of LANES) {
      const F = FLOCK[key], led = g.over ? !!g.out?.find(o => o.key === key)?.ok : g.picks.includes(key), was = this.go[key];
      this.go[key] = jump ? (led ? clamp((now - start) / WAY) : 0) : clamp(was + (led ? Math.min(step, Math.max(0, now - start)) / WAY : -step / 40)); if (!jump && !was && this.go[key]) first = true;
      const m = F.ends.length, wait = clamp((now - g.at) / 45) * (led || !g.over ? 1 : 1 - clamp((now - g.to) / 60)), leave = 1 - clamp((now - g.to - STAY + 40) / 40), late = .07;
      for (let i = 0; i < m; i++) {
        const o = S[n++] ||= { off: {}, nav: { st: 'work' }, berth: null, busy: null }, p = o.off, z = p.z, same = o.id === `light:${key}${i}`, u = clamp((this.go[key] - i * late) / (1 - late * (m - 1)));
        o.id = `light:${key}${i}`; o.type = F.type; o.livery = F.livery[i % F.livery.length]; o.key = key; o.led = led; along(F.paths[i], ease(u), p); p.v = u > 0 && u < 1 ? 11 * Math.sin(u * Math.PI) : 0; p.fade = wait * leave;
        if (same && !jump && z >= GATE.z && p.z < GATE.z) this.onGate?.(F.type, p.x, p.z, key);
      }
    }
    S.length = n; if (first && !g.over) this.onSail?.();
  }
  // Everything to draw that is not in the rules: the ships, and the launches of your friends.
  movers(out) { for (const o of this.ships) if (o.off.fade > .01) out.push(o); for (const l of this.lights) if (l.id.startsWith('light:')) { l.off = l; l.nav ||= { st: 'work' }; l.berth = null; out.push(l); } return out; }
}
