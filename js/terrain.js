// Everything that stands still: land, islands, trees, village, quay, docks and breakwater.
import * as THREE from 'three';
import { Baker, MIRRORED, Quads, unit } from './gfx.js';
import { layCountry, paintCountry } from './country.js';
import { BREAKWATER, DOCKS, GATE, ISLANDS, LANDINGS, PIER_Y, PLOTS, QUAY, SEA_FLOOR, VERRAN } from './layout.js';
import { Plants } from './plants.js';
import { S, clamp, landMaterial, seeded, smooth } from './sky.js';

export const COL = { white: '#ebe6da', cream: '#e6d4b0', sandstone: '#d2b88c', terra: '#9c5640', slate: '#51606b', teal: '#3b7c84', navy: '#26465d', red: '#a33a30', wood: '#a27c55', darkwood: '#5f4a38', dark: '#2d373e', steel: '#8f9aa1', yellow: '#dda32a', glass: '#24394a', concrete: '#a9a69c', pale: '#c6c1b3', stone: '#8d877a', grass: '#66793f', leaf: '#4a6632', rubber: '#1f2224', green: '#2f6e52', orange: '#cf6b2c', blue: '#2f6796' };
const PI = Math.PI;

/* A Baker with a movable origin, a turn about y, and lists of the lamps, flags, signs, plants and seats that belong to the model.
   Lamps: { x, y, z, ground, pool, streak, color, size, blink }; flags: { x, y, z, color, size }; signs: { x, y, z, yaw, w, text }; plants: see plants.js. */
const WALLED = new Set([S.plaster, S.brick, S.plank, S.metal, S.stone]);
export class Kit extends Baker {
  constructor() { super(); this.lamps = []; this.flags = []; this.signs = []; this.plants = []; this.seats = []; this.M = new THREE.Matrix4(); this.yaw = 0; this.moved = false; this.v = new THREE.Vector3(); }
  at(x = 0, y = 0, z = 0, yaw = 0) { this.M.makeRotationY(yaw).setPosition(x, y, z); this.yaw = yaw; this.moved = !!(x || y || z || yaw); return this; }
  add(geo, color, x, y, z, o) { super.add(geo, color, x, y, z, o); if (this.moved) this.parts[this.parts.length - 1].g.applyMatrix4(this.M); geo.dispose(); return this; }
  point(x, y, z) { return this.v.set(x, y, z).applyMatrix4(this.M); }
  light(x, y, z, o = {}) { const p = this.point(x, y, z); this.lamps.push({ x: p.x, y: p.y, z: p.z, ground: p.y - y + (o.floor ?? 0), pool: o.pool ?? 6, streak: !!o.streak, color: o.color || '#ffc070', size: o.size || 1, blink: o.blink || 0 }); }
  flag(x, y, z, color, size = 2) { const p = this.point(x, y, z); this.flags.push({ x: p.x, y: p.y, z: p.z, color, size }); }
  sign(x, y, z, yaw, w, text) { const p = this.point(x, y, z); this.signs.push({ x: p.x, y: p.y, z: p.z, yaw: yaw + this.yaw, w, text }); }
  // Lamp post with a hanging head.
  lamp(x, y, z, o = {}) {
    const h = o.h || 4.6, dx = Math.sin(o.dir || 0) * .7, dz = Math.cos(o.dir || 0) * .7;
    this.cyl(.05, .09, h, COL.dark, x, y, z, { seg: 6 }); this.rod(.04, [x, y + h, z], [x + dx, y + h + .1, z + dz], COL.dark);
    this.cyl(.1, .3, .22, COL.dark, x + dx, y + h - .1, z + dz, { seg: 8 }); this.ball(.17, '#fff3d8', x + dx, y + h - .12, z + dz, { glow: 1, seg: 6, rings: 4 });
    this.light(x + dx, y + h - .2, z + dz, { floor: y, pool: o.pool ?? 6.5, streak: o.streak }); return this;
  }
  // A big plain box with a painted surface is a wall: it gets the shade under its top edge.
  box(w, h, d, color, x, y, z, o = {}) { return h > 2.4 && w > 2 && d > 2 && WALLED.has(o.paint) && !(o.rx || o.rz) ? this.walls(w, h, d, color, x, y, z, { ...o, top: true }) : super.box(w, h, d, color, x, y, z, o); }
  // Four walls, dark under the eaves and, with foot < 1, where they meet the ground.
  walls(w, h, d, color, x, y, z, o = {}) {
    const q = new Quads(), a = w / 2, b = d / 2, foot = o.foot ?? 1, rows = [[0, foot], ...(foot < 1 ? [[Math.min(.9, h * .4), 1]] : []), [h - Math.min(.8, h * .3), 1], [h, .66]];
    for (const [nx, nz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const n = [nx, 0, nz], c = (s, v) => nz ? [s * a, v, nz * b] : [nx * a, v, s * b]; for (let i = 1; i < rows.length; i++) { const [u, k] = rows[i - 1], [v, l] = rows[i]; q.quad(c(-1, u), c(1, u), c(1, v), c(-1, v), n, n, n, n, n, [k, k, l, l]); } }
    if (o.top) q.quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b], [0, 1, 0], undefined, undefined, undefined, undefined, [1, 1, 1, 1]); q.into(this, color, o, x, y, z); return this;
  }
  // Pitched roof with eaves over walls of w x d, ridge along x, and the gable walls under it. y = top of the walls.
  roof(w, h, d, color, wall, x, y, z, o = {}) {
    const top = new Quads(), edge = new Quads(), end = new Quads(), b = d / 2, e = o.eave ?? .5, A = w / 2 + e * .8, B = b + e, lo = -e * h / b, t = .16;
    for (const s of [-1, 1]) {
      top.quad([-A, lo + t, s * B], [A, lo + t, s * B], [A, h + t, 0], [-A, h + t, 0], unit(0, b, s * h)); edge.quad([-A, lo, s * B], [A, lo, s * B], [A, h, 0], [-A, h, 0], unit(0, -b, -s * h));
      edge.quad([-A, lo, s * B], [A, lo, s * B], [A, lo + t, s * B], [-A, lo + t, s * B], [0, 0, s]); for (const a of [-A, A]) edge.quad([a, lo, s * B], [a, lo + t, s * B], [a, h + t, 0], [a, h, 0], [Math.sign(a), 0, 0]);
      end.quad([s * w / 2, 0, -b], [s * w / 2, 0, b], [s * w / 2, h, 0], [s * w / 2, h, 0], [s, 0, 0]);
    }
    const ry = o.ry || 0; top.into(this, color, { ry, paint: S.tile }, x, y, z); edge.into(this, '#7d6552', { ry }, x, y, z); end.into(this, wall, { ry, paint: o.paint ?? S.plaster }, x, y, z); return this;
  }
  // One window, its middle at x, z on a wall that looks along (nx, nz), sill at y: a frame, dark glass set back in it, bars.
  pane(x, y, z, nx, nz, o = {}) {
    const w = (o.ww || 1.4) / 2, h = o.wh || 1.5, frame = o.frame || COL.white, F = new Quads(), G = new Quads(), n = [nx, 0, nz], g = (o.frame === 'none' ? .04 : .02), t = .11, r = .13;
    const at = (a, v, out) => [x + nz * a + nx * out, y + v, z - nx * a + nz * out], flat = (q, a0, a1, v0, v1, out, m = n) => q.quad(at(a0, v0, out), at(a1, v0, out), at(a1, v1, out), at(a0, v1, out), m);
    const k = Math.abs(Math.sin(x * 12.9 + y * 7.3 + z * 4.1 + this.M.elements[12] * 1.7) * 437.5) % 1, on = k < .34 ? .10 : .55 + k * .45, j = k * 7 % 1;
    flat(G, -w, w, 0, h, g, unit(nx + nz * (k - .5) * .16, (j - .5) * .12, nz - nx * (k - .5) * .16)); G.into(this, j < .5 ? '#16222b' : '#1e2c34', { paint: S.glass, glow: (o.glow ?? 1) * on });
    if (o.curtain && j < .45) { const C = new Quads(); flat(C, -w, -w * .45, 0, h, g + .015); flat(C, w * .45, w, 0, h, g + .015); C.into(this, '#b9b2a2', { glow: on * .5 }); }
    if (frame !== 'none') {
      flat(F, -w - r, w + r, h, h + r, t); flat(F, -w - r, w + r, -r, 0, t); flat(F, -w - r, -w, 0, h, t); flat(F, w, w + r, 0, h, t);
      const across = (a0, v0, a1, v1, m) => F.quad(at(a0, v0, 0), at(a1, v1, 0), at(a1, v1, t), at(a0, v0, t), m), u = [nz, 0, -nx], v = [-nz, 0, nx];
      across(-w - r, h + r, w + r, h + r, [0, 1, 0]); across(-w - r, -r, -w - r, h + r, v); across(w + r, -r, w + r, h + r, u); across(-w, h, w, h, [0, -1, 0]); across(-w, 0, w, 0, [0, 1, 0]); across(-w, 0, -w, h, u); across(w, 0, w, h, v);
      const m = Math.max(1, Math.round(w * 2 / .9) - 1), q = Math.max(1, Math.round(h / 1.3) - (h < 1.9 ? 0 : 1)); for (let i = 1; i <= m; i++) { const a = -w + 2 * w * i / (m + 1); flat(F, a - .03, a + .03, 0, h, .07); } if (h > .95) for (let i = 1; i <= q; i++) { const b = h * (q > 1 ? i / (q + 1) : .62); flat(F, -w, w, b - .03, b + .03, .07); }
      F.into(this, frame);
    }
    if (o.sill) super.box(nx ? .34 : w * 2 + .4, .12, nx ? w * 2 + .4 : .34, o.sill, x + nx * .06, y - .2, z + nz * .06);
    if (o.shutter) { const H = new Quads(), s = w * .9; for (const e of [-1, 1]) { const a = e * (w + r + s / 2 + .03); flat(H, a - s / 2, a + s / 2, -.05, h + .05, .09); H.quad(at(a + e * s / 2, -.05, 0), at(a + e * s / 2, h + .05, 0), at(a + e * s / 2, h + .05, .09), at(a + e * s / 2, -.05, .09), [e * nz, 0, -e * nx]); } H.into(this, o.shutter, { paint: S.plank }); }
    return this;
  }
  // n windows spread over each named face of a w x d box centred on x, z, sills at y.
  windows(x, z, w, d, y, n, o = {}) {
    const pad = o.pad ?? .8, span = (k, L, f) => { for (let i = 0; i < k; i++) f((i + .5) / k * (L - pad * 2) - (L / 2 - pad)); };
    span(n.f || 0, w, u => this.pane(x + u, y, z + d / 2, 0, 1, o)); span(n.b || 0, w, u => this.pane(x + u, y, z - d / 2, 0, -1, o)); span(n.l || 0, d, u => this.pane(x - w / 2, y, z + u, -1, 0, o)); span(n.r || 0, d, u => this.pane(x + w / 2, y, z + u, 1, 0, o)); return this;
  }
  door(x, y, z, w, h, color) { super.box(w + .3, h + .15, .14, COL.white, x, y, z); super.box(w, h, .2, color, x, y, z, { paint: S.plank }); super.box(w * .6, h * .28, .24, '#1a262e', x, y + h * .58, z, { paint: S.glass, glow: .5 }); return this; }
  // Hipped roof without ridge detail: a four-sided frustum.
  hip(w, h, d, color, x, y, z, o = {}) {
    const g = new THREE.BufferGeometry(), a = w / 2, b = d / 2, r = Math.max(0, a - b) + .05, q = Math.max(0, b - a) + .05;
    const v = [[-a, 0, b], [a, 0, b], [a, 0, -b], [-a, 0, -b], [-r, h, q], [r, h, q], [r, h, -q], [-r, h, -q]], t = [0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7, 0, 2, 1, 0, 3, 2];
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.flatMap(i => v[i]), 3)); g.computeVertexNormals();
    return this.add(g, color, x, y, z, { paint: S.tile, ...o });
  }
  plant(kind, x, y, z, s, color) { const p = this.point(x, y, z); this.plants.push({ kind, x: p.x, y: p.y, z: p.z, s, color }); return this; }
  tree(x, y, z, s, color) { return this.plant('tree', x, y, z, s * .8, color); }
  shrub(x, y, z, s, color) { return this.plant('shrub', x, y, z, s * 1.3, color); }
  palm(x, y, z, h = 6) { return this.plant('palm', x, y, z, h / 6.5); }
  planter(x, y, z, w = 2, d = .8) {
    this.box(w, .55, d, COL.pale, x, y, z, { paint: S.slab }); const n = Math.max(1, Math.round(w / .8));
    for (let i = 0; i < n; i++) this.shrub(x + (i + .5) / n * w - w / 2, y + .5, z, .42, i % 2 ? '#5f8440' : '#7a8f3f'); return this;
  }
  bench(x, y, z, yaw = 0) {
    const s = Math.abs(Math.sin(yaw)) > .5; this.box(s ? .5 : 1.8, .08, s ? 1.8 : .5, COL.wood, x, y + .36, z); this.box(s ? .08 : 1.8, .42, s ? 1.8 : .08, COL.wood, x - Math.sin(yaw) * .25, y + .46, z - Math.cos(yaw) * .25); const p = this.point(x, y, z); this.seats.push({ x: p.x, y: p.y, z: p.z, yaw: yaw + this.yaw });
    for (const k of [-.7, .7]) this.box(.1, .36, .4, COL.dark, x + (s ? 0 : k), y, z + (s ? k : 0)); return this;
  }
  crate(x, y, z, s, color = COL.wood, ry = 0) { return this.box(s, s, s, color, x, y, z, { ry, paint: S.plank }); }
  barrel(x, y, z, color = COL.blue) { return this.cyl(.29, .29, .86, color, x, y, z, { seg: 9 }); }
  bollard(x, y, z, s = 1) { this.cyl(.13 * s, .19 * s, .34 * s, COL.dark, x, y, z, { seg: 8 }); return this.ball(.22 * s, COL.dark, x, y + .36 * s, z, { sy: .5, seg: 8, rings: 5 }); }
  coil(x, y, z, r = .34) { for (const [q, h] of [[r, .05], [r * .8, .13], [r * .45, .05]]) this.add(new THREE.TorusGeometry(q, .055, 3, 11), '#a08a62', x, y + h, z, { rx: PI / 2 }); return this; }
  bicycle(x, y, z, yaw, color) {
    const m = this.M.clone(), a = this.yaw, was = this.moved, p = this.point(x, y, z).clone(), o = { seg: 3 }; this.at(p.x, p.y, p.z, a + yaw); for (const s of [-.52, .52]) this.add(new THREE.TorusGeometry(.32, .022, 3, 12), COL.rubber, s, .34, 0);
    for (const [q, w, c] of [[[-.52, .34, 0], [-.18, .78, 0], color], [[-.18, .78, 0], [.38, .82, 0], color], [[-.52, .34, 0], [-.05, .30, 0], color], [[-.05, .30, 0], [.38, .80, 0], color], [[-.05, .30, 0], [-.2, .92, 0], color], [[.52, .34, 0], [.36, 1, 0], COL.steel], [[.36, 1, -.24], [.36, 1, .24], COL.dark]]) this.rod(.022, q, w, c, o); this.box(.26, .06, .13, COL.dark, -.2, .92, 0); this.M.copy(m); this.yaw = a; this.moved = was; return this;
  }
}
// ---- heights ----
const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), p = hash(i, j), q = hash(i + 1, j), r = hash(i, j + 1), s = hash(i + 1, j + 1); return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b; }
const fbm = (x, z) => vnoise(x, z) * .53 + vnoise(x * 2.03 + 7, z * 2.03 - 3) * .27 + vnoise(x * 4.1 - 5, z * 4.1 + 9) * .14 + vnoise(x * 8.3, z * 8.3) * .06;

// z of the shoreline. Behind the quay it is the quay front; far away the coast swings seaward and frames the bay.
export function coast(x) {
  const e = x < QUAY.x0 ? QUAY.x0 - x : x > QUAY.x1 ? x - QUAY.x1 : 0; if (!e) return 0;
  return smooth(30, 200, e) * (20 * Math.sin(x * .0135 + .7) + 9 * Math.sin(x * .037)) + smooth(420, 1050, e) * 210;
}
export const ROAD_Z = -62;
export const roadY = x => 2.06 + smooth(430, 900, Math.abs(x)) * 9;
export function landHeight(x, z) {
  const d = coast(x) - z;
  if (d < 0) return Math.max(SEA_FLOOR, d * .26);
  const ax = Math.abs(x), beach = 2 * smooth(0, 17, d), n = fbm(x * .0052 + 11, z * .0052);
  const back = smooth(0, 420, -88 - z) * (14 + 74 * n * n + 22 * n) + smooth(420, 1100, -z) * 26 * fbm(x * .002, z * .002);
  const side = smooth(430, 760, ax) * smooth(14, 170, d) * (12 + 46 * n * n) * (1 - smooth(60, 420, -88 - z) * .7);
  let y = beach + back + side + smooth(20, 60, d) * smooth(420, 520, ax) * (n - .5) * 3;
  const k = smooth(24, 9, Math.abs(z - ROAD_Z)) * smooth(400, 470, ax); if (k > 0) y = y + (roadY(x) - .06 - y) * k;
  return Math.min(y, 70);
}
const ISLE_K = { lighthouse: [1.3, 2.1], palm: [4.0, .4], gull: [2.2, 5.1], quarry: [.4, 3.3] };
const isleR = (I, a) => I.r * (.905 + .045 * Math.sin(3 * a + ISLE_K[I.id][0]) + .03 * Math.sin(5 * a + ISLE_K[I.id][1]));
export function isleHeight(I, dx, dz) {
  const d = Math.hypot(dx, dz), R = isleR(I, Math.atan2(dz, dx)); if (d >= R) return Math.max(SEA_FLOOR, (R - d) * (I.id === 'quarry' ? 1.2 : .34));
  const q = d / R, n = fbm(dx * .05 + I.x, dz * .05 + I.z) - .5, T = I.top;
  if (I.id === 'palm') return 1.9 * smooth(1, .78, q) + (T - 1.9) * smooth(.78, .02, q) * (1 + n * .7 * smooth(0, .25, q));
  if (I.id === 'gull') return 2.6 * smooth(1, .92, q) + (T - 2.6) * Math.pow(smooth(.74, .02, q), 1.15) * (1 + n * .8 * smooth(0, .25, q));
  if (I.id === 'quarry') return Math.max(.3, T * (.52 * smooth(1, .86, q) + .28 * smooth(.72, .62, q) + .2 * smooth(.42, .3, q)) * (1 + n * .55));
  const ledge = smooth(.24, .42, q) * smooth(1, .84, q), m = fbm(dx * .10 + 3, dz * .10) - .47; return 4.2 * smooth(1, .9, q) + (T - 4.2) * Math.pow(smooth(.9, .08, q), 1.05) * (1 + n * .5 * smooth(0, .25, q)) + ledge * (m * 9 + 1.6 * smooth(.02, .06, m));
}
const wallDist = (x, z) => { let m = 1e9; for (const L of BREAKWATER) for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], ex = L[i][0] - ax, ez = L[i][1] - az, k = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)); m = Math.min(m, Math.hypot(x - ax - ex * k, z - az - ez * k)); } return m; };
export function groundHeight(x, z) {
  if (x >= QUAY.x0 && x <= QUAY.x1 && z >= QUAY.z0 && z <= QUAY.z1) return QUAY.y;
  let y = SEA_FLOOR; if (z < 300) y = landHeight(x, z);
  for (const I of ISLANDS) { const dx = x - I.x, dz = z - I.z; if (dx * dx + dz * dz < I.r * I.r) y = Math.max(y, isleHeight(I, dx, dz)); }
  if (y <= 0 && z > 0 && z < 200 && wallDist(x, z) < 5) return 3.2;
  return y > 0 ? y : SEA_FLOOR;
}

// Depth and distance to the nearest edge, for the water shader. 2 m per pixel over the whole playground.
export function shoreMap() {
  const W = 1024, H = 512, x0 = -1050, z0 = -210, w = 2100, d = 1190, data = new Uint8Array(W * H * 4), coasts = new Float32Array(W);
  for (let i = 0; i < W; i++) coasts[i] = coast(x0 + (i + .5) / W * w);
  for (let j = 0; j < H; j++) {
    const z = z0 + (j + .5) / H * d;
    for (let i = 0; i < W; i++) {
      const x = x0 + (i + .5) / W * w, inQuay = x > QUAY.x0 && x < QUAY.x1; let edge = z - coasts[i], out = Math.max(QUAY.x0 - x, x - QUAY.x1), inside = 10 + 2 * smooth(190, 420, z), depth = inQuay ? inside : clamp(edge * .26, 0, 12);
      if (!inQuay && z > 0 && out < 34) depth += (inside - depth) * smooth(34, 0, out);            // the dredged basin runs into the open sea without a step
      for (const I of ISLANDS) { const dx = x - I.x, dz = z - I.z, r = Math.hypot(dx, dz); if (r > I.r + 40) continue; const e = r - isleR(I, Math.atan2(dz, dx)); edge = Math.min(edge, e); depth = Math.min(depth, Math.max(0, e * (I.id === 'quarry' ? 1.2 : I.id === 'palm' ? .22 : .34))); }
      if (z < 225 && z > -5) { const b = wallDist(x, z) - 7; edge = Math.min(edge, b); depth = Math.min(depth, Math.max(1.5, b * .8 + 2.5)); if (x > -340 && x < 400) depth = Math.min(depth, 9 + 3 * smooth(150, 225, z)); }
      const k = (j * W + i) * 4; data[k] = clamp(depth / 12) * 255; data[k + 1] = clamp(edge / 24) * 255; data[k + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, W, H); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { tex: t, x0, z0, w, d };
}

// ---- meshes ----
const tint = (() => { const c = {}; for (const [k, v] of Object.entries({ sand: '#d2bf95', wetsand: '#9d8b66', grass: '#6c7b43', lush: '#506935', dry: '#978b55', forest: '#3b5230', rock: '#857d6e', quarry: '#9a917f', cliff: '#77736b', scrub: '#73794b' })) c[k] = new THREE.Color(v); return c; })();
function ground(pos, idx, paint) {
  const n = pos.length / 3, g = new THREE.BufferGeometry(), col = new Float32Array(n * 3), mask = new Float32Array(n * 3), c = new THREE.Color();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const nor = g.attributes.normal;
  for (let i = 0; i < n; i++) { paint(c, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor.getY(i)); c.toArray(col, i * 3); mask[i * 3] = S.terrain; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMask', new THREE.BufferAttribute(mask, 3)); return g;
}

export class Terrain {
  constructor(scene) { this.scene = scene; this.lamps = []; this.signs = []; this.flags = []; this.dockCache = new Map(); this.dockKey = ''; this.dockLamps = []; this.dockSigns = []; this.dockFlags = []; this.dockPlants = []; this.quayPlants = []; }
  mesh(geo, mat, cast, receive) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.layers.enable(MIRRORED); this.scene.add(m); return m; }
  keep(k) { this.lamps.push(...k.lamps); this.signs.push(...k.signs); this.flags.push(...k.flags); this.quayPlants.push(...k.plants); return k.bake(); }

  build1() {   // land and islands
    this.mat = landMaterial({ ground: true }); this.propMat = landMaterial({});
    const xs = [], ds = [-46, -30, -18, -10, -5, -2, 0, 2, 4, 7, 10, 13, 17, 22, 28, 36, 44, 50, 54, 58, 62, 66, 69, 72, 78, 86, 94, 104, 116, 130, 146, 164, 184, 206, 230, 256, 284, 314, 348, 386, 428, 476, 530, 592, 662, 742, 832, 934, 1050, 1180, 1340, 1540];
    for (let x = -2700, s; x < 2700; x += s) { const a = Math.abs(x); s = a < 520 ? 14 : a < 800 ? 20 : a < 1300 ? 38 : 80; xs.push(x); } xs.push(2700);
    for (const e of [QUAY.x0 - .5, QUAY.x0 + 2.5, QUAY.x1 - 2.5, QUAY.x1 + .5]) xs.push(e); xs.sort((a, b) => a - b);
    const nx = xs.length, nd = ds.length, pos = new Float32Array(nx * nd * 3), idx = [];
    for (let j = 0; j < nd; j++) for (let i = 0; i < nx; i++) {
      const x = xs[i], z = coast(x) - ds[j], q = (j * nx + i) * 3, under = x > QUAY.x0 && x < QUAY.x1 && z > QUAY.z0 + 5;
      pos[q] = x; pos[q + 1] = under ? SEA_FLOOR : landHeight(x, z); pos[q + 2] = z;
      if (i && j) { const a = j * nx + i, b = a - 1, c = a - nx, d = c - 1; idx.push(d, c, b, c, a, b); }
    }
    const paint = (c, x, y, z, ny) => {
      const n = fbm(x * .011, z * .011), m = fbm(x * .004 + 40, z * .004), far = Math.max(-80 - z, Math.abs(x) - 420);
      c.copy(tint.wetsand).lerp(tint.sand, smooth(.1, .8, y)).lerp(tint.grass, smooth(1.72, 2.0, y + (n - .5) * .3));
      if (y > 1.9) { c.lerp(tint.dry, smooth(.5, .66, n) * .75).lerp(tint.lush, smooth(.52, .36, n) * .8); c.lerp(tint.forest, smooth(.50, .56, m) * smooth(20, 90, far) * .7).lerp(tint.scrub, smooth(38, 62, y + n * 10) * .6); }
      c.lerp(tint.rock, smooth(.86, .72, ny) * smooth(1, 4, y));
    };
    this.country = layCountry(landHeight, (x, z) => fbm(x * .004 + 40, z * .004));
    const L = paintCountry(this.country, (c, x, z) => { const y = landHeight(x, z); paint(c, x, y, z, 6 / Math.hypot(6, landHeight(x + 3, z) - landHeight(x - 3, z), landHeight(x, z + 3) - landHeight(x, z - 3))); }); this.mat.userData.u.uLand = { value: L.tex }; this.mat.userData.u.uLandAt = { value: L.at };
    const land = this.mesh(ground(pos, idx, paint), this.mat, false, true); land.frustumCulled = false;

    // islands in one mesh
    const A = 64, R = 21, ip = new Float32Array(ISLANDS.length * (A * R + 1) * 3), ii = []; let v = 0;
    for (const I of ISLANDS) {
      const base = v; ip[v * 3] = I.x; ip[v * 3 + 1] = isleHeight(I, 0, 0); ip[v * 3 + 2] = I.z; v++;
      for (let r = 1; r <= R; r++) for (let a = 0; a < A; a++) {
        const an = a / A * PI * 2, edge = isleR(I, an), rr = r <= R - 4 ? edge * Math.pow(r / (R - 4), .8) : edge + (r - R + 4) * 5, dx = Math.cos(an) * rr, dz = Math.sin(an) * rr;
        ip[v * 3] = I.x + dx; ip[v * 3 + 1] = isleHeight(I, dx * .9999, dz * .9999); ip[v * 3 + 2] = I.z + dz;
        const i = base + 1 + (r - 1) * A + a, n = base + 1 + (r - 1) * A + (a + 1) % A; if (r === 1) ii.push(base, n, i); else ii.push(i - A, n - A, i, n - A, n, i); v++;
      }
    }
    const ipaint = (c, x, y, z, ny) => {
      let I = ISLANDS[0]; for (const J of ISLANDS) if (Math.hypot(x - J.x, z - J.z) < J.r + 25) I = J; const n = fbm(x * .03, z * .03);
      if (I.id === 'quarry') { c.copy(tint.cliff).lerp(tint.quarry, smooth(.35, .6, n)).lerp(tint.scrub, smooth(.93, .99, ny) * .7 * smooth(4, 10, y)); return; }
      const beach = I.id === 'palm' ? 2.3 : I.id === 'gull' ? 1.5 : .8;
      c.copy(tint.wetsand).lerp(I.id === 'lighthouse' ? tint.rock : tint.sand, smooth(.05, .7, y)).lerp(tint.grass, smooth(beach, beach + .9, y + (n - .5))).lerp(tint.lush, smooth(beach + 1, beach + 8, y) * smooth(.6, .4, n) * .8).lerp(tint.dry, smooth(.52, .64, n) * smooth(beach, beach + 1, y) * .6).lerp(tint.rock, I.id === 'lighthouse' ? Math.max(smooth(.90, .76, ny), smooth(.52, .60, fbm(x * .07, z * .07)) * .8) * smooth(.8, 3, y) : smooth(.84, .70, ny) * smooth(.8, 3, y));
    };
    this.mesh(ground(ip, ii, ipaint), this.mat, false, true).frustumCulled = false;
  }

  build2() {   // village and everything that grows
    const C = this.country, rnd = seeded(43), TAU = PI * 2, k = new Kit(), f = new Kit(), [L, P, G, Q] = ISLANDS, plants = C.plants, gullHouses = [];
    for (const h of C.houses) this.house(k, f, h);
    { const { x, z, yaw } = C.church, y = groundHeight(x, z); for (const q of [k, f]) q.at(x, y, z, yaw); k.walls(9, 9, 18, '#e6dcc8', 0, -2, -4, { paint: S.plaster, foot: .75 }); k.roof(18, 4.4, 9, '#85503f', '#e6dcc8', 0, 7, -4, { ry: PI / 2 }); k.walls(5, 19, 5, '#e6dcc8', 0, -2, 7, { paint: S.plaster, foot: .75 }); k.box(5.6, .5, 5.6, COL.sandstone, 0, 13, 7); k.hip(5.8, 6, 5.8, '#85503f', 0, 17, 7);
      f.windows(0, 7, 5, 5, 13.9, { f: 1, l: 1, r: 1, b: 1 }, { ww: 1.3, wh: 2.1, frame: COL.sandstone, glow: .3 }); f.windows(0, -4, 9, 18, 2, { l: 4, r: 4 }, { ww: .9, wh: 2.8, frame: COL.sandstone, glow: .6 }); f.door(0, 0, 9.5, 1.7, 3, COL.darkwood); f.rod(.08, [0, 23, 7], [0, 25.4, 7], COL.dark); f.rod(.08, [-.7, 24.6, 7], [.7, 24.6, 7], COL.dark); k.at(); f.at(); }
    this.ribbon(f, [[-760, QUAY.x0], [QUAY.x1, 780]]);                                  // coast road beyond the quay
    this.villageGeo = this.keep(k); this.villageFine = this.keep(f);

    const shapes = ['gable', 'long', 'hip', 'gable', 'wing'];
    for (let i = 0; i < 13; i++) { const a = PI + (i % 7 - 3) * .27 + (i > 6 ? .13 : 0), r = G.r * (i > 6 ? .60 : .79), h = C.houses[i * 5 % C.houses.length]; gullHouses.push({ ...h, x: G.x + Math.cos(a) * r, z: G.z + Math.sin(a) * r, yaw: -a + PI / 2, w: 6 + rnd() * 3, d: 5.8, r: 7, yard: 0, shape: shapes[i % 5] }); }
    const add = (kind, x, z, y, s, o) => plants.push({ kind, x, y: y - .12, z, s, r: rnd(), ...o });
    const scatter = (I, n, kind, lo, hi, s0, s1, o) => { let g = 0; while (n > 0 && g++ < 4000) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * I.r, x = I.x + Math.cos(a) * r, z = I.z + Math.sin(a) * r, y = isleHeight(I, x - I.x, z - I.z); if (y < lo || y > hi || r < 13) continue; if (I === G && gullHouses.some(h => Math.hypot(h.x - x, h.z - z) < h.r)) continue; add(kind, x, z, y, s0 + rnd() * (s1 - s0), o); n--; } };
    scatter(L, 26, 'far', 4.5, 16, .4, .7); scatter(L, 60, 'shrub', 2.6, 20, .8, 1.9); scatter(L, 50, 'tuft', 1.8, 20, .8, 1.3);
    scatter(G, 48, 'far', 6, 30, .6, 1.1); scatter(G, 34, 'pine', 8, 30, .6, 1); scatter(G, 40, 'shrub', 3, 24, .9, 2); scatter(G, 8, 'palm', 1.6, 3, .8, 1.1); scatter(P, 58, 'palm', 1.9, 13, .8, 1.35); scatter(P, 70, 'shrub', 2.3, 13, .8, 2); scatter(P, 50, 'tuft', 1.4, 5, .8, 1.3);
    scatter(Q, 14, 'pine', 14, 40, .4, .8); scatter(Q, 40, 'shrub', 9, 40, .7, 1.7);
    for (const [x, z] of [[-318, -30], [-334, -34], [-326, -20], [366, -24], [378, -38], [392, -26], [-352, -40], [410, -44]]) add('palm', x, z, landHeight(x, z), .95 + rnd() * .3);
    for (let i = 0; i < 90; i++) { const x = (rnd() < .5 ? -1 : 1) * (QUAY.x1 - 20 + rnd() * 190), z = coast(x) - 14 - rnd() * 30, y = landHeight(x, z); if (y > 1.6 && Math.abs(z - ROAD_Z) > 7) add(rnd() < .6 ? 'tuft' : 'shrub', x, z, y, .8 + rnd() * .8); }
    this.plants = new Plants(this.scene); this.plants.plant(plants.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)));

    // island props
    const p = new Kit(); for (const h of gullHouses) this.house(p, p, h);
    this.lighthouse(p, L); this.palmCay(p, P); this.gullLandings(p, G); this.quarry(p, Q);
    this.propGeo = this.keep(p);
  }
  finishVillage() { this.village = this.mesh(this.villageGeo, this.propMat, true, true); this.mesh(this.villageFine, this.propMat, false, true).layers.disable(MIRRORED); this.mesh(this.propGeo, this.propMat, false, true); this.verran(); }

  // A house with its front at +z. k takes what throws a shadow and is seen in the water, f the small things.
  house(k, f, h) {
    let lo = 1e9, hi = -1e9; const c = Math.cos(h.yaw), s = Math.sin(h.yaw), { w, d, wall } = h, H = h.floors * 2.75, paint = h.stone ? S.stone : S.plaster, r = Math.abs(Math.sin(h.x * 3.7 + h.z)), end = h.shape === 'gable', side = r < .5 ? -1 : 1;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const px = a * w / 2, pz = b * d / 2, q = groundHeight(h.x + px * c + pz * s, h.z - px * s + pz * c); lo = Math.min(lo, q); hi = Math.max(hi, q); }
    const y = hi + .12, foot = y - lo + .5; for (const q of [k, f]) q.at(h.x, y, h.z, h.yaw);
    k.walls(w + .16, foot + .35, d + .16, '#8f8676', 0, -foot, 0, { paint: S.stone, top: true }); k.walls(w, H, d, wall, 0, 0, 0, { paint, foot: .74 });
    if (h.shape === 'hip') k.hip(w + 1, 1.7 + r * .5, d + 1, h.roof, 0, H - .04, 0); else k.roof(end ? d : w, (end ? w : d) * (.27 + r * .07), end ? w : d, h.roof, wall, 0, H, 0, { ry: end ? PI / 2 : 0, paint });
    if (h.shape === 'wing') { const v = w * .44, x = side * (w / 2 - v / 2), T = h.floors > 1 ? 2.9 : 2.4; k.walls(v, T + foot, 3, wall, x, -foot, d / 2 + 1.5, { paint, foot: .74 }); k.roof(3.6, v * .30, v, h.roof, wall, x, T, d / 2 + 1.2, { ry: PI / 2, paint }); f.pane(x, .95, d / 2 + 3, 0, 1, { ww: 1, wh: 1.2, frame: '#e9e2d2', glow: .9 }); }
    k.box(.62, 1.5, .62, r < .4 ? '#9a6a52' : wall, side * w * .27, H + (end ? .7 : d * .16), -d * .14, { paint: S.brick });
    const n = w > 9.6 ? 3 : 2, door = r * 10 % n | 0, o = { ww: .92, wh: 1.25, frame: '#e9e2d2', glow: .9, shutter: h.shutter, curtain: true };
    for (let e = 0; e < h.floors; e++) for (let i = 0; i < n; i++) { const x = ((i + .5) / n - .5) * (w - .6); if (h.shape === 'wing' && !e && x * side > .3) continue; if (!e && i === door) { f.door(x, 0, d / 2, .98, 2.1, h.shutter || COL.darkwood); f.box(1.7, .3, 1, '#a39b8b', x, -.3, d / 2 + .5); if (r < .6) f.box(1.9, .1, 1, h.roof, x, 2.4, d / 2 + .45, { rx: .3, paint: S.tile }); } else f.pane(x, e * 2.75 + .95, d / 2, 0, 1, o); }
    const p = { ...o, shutter: null }; for (let e = 0; e < h.floors; e++) for (let i = 0; i < 2; i++) if ((r * 77 + e * 2 + i | 0) % 5) f.pane((i - .5) * w * .5, e * 2.75 + .95, -d / 2, 0, -1, i ? o : p);
    for (let e = 0; e < h.floors; e++) for (const g of [-1, 1]) if ((r * 100 + e * 3 + g | 0) % 4) f.pane(g * w / 2, e * 2.75 + .95, (r - .5) * d * .4, g, 0, p); if (end) f.pane(0, H + .35, d / 2, 0, 1, { ...p, ww: .7, wh: .9 });
    if (h.yard > 4.6 && r < .75) for (const g of [-1, 1]) f.box((w + 4) / 2 - 1, 1.5, .34, '#9b9180', g * ((w + 4) / 4 + .5), -.75, d / 2 + h.yard - 3, { paint: S.stone });
    k.at(); f.at();
  }

  ribbon(k, spans) {
    for (const [a, b] of spans) {
      const n = Math.ceil((b - a) / 14), p = [], idx = [], nor = [];
      for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n, y = roadY(x) + .1; for (const s of [-4, 4]) { p.push(x, y, ROAD_Z + s); nor.push(0, 1, 0); } if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); k.add(g, '#5b5d5e', 0, 0, 0, { paint: S.asphalt });
      for (let i = 0; i < n * 2; i++) { const x = a + (b - a) * (i + .5) / (n * 2); k.box(3, .03, .16, '#d8d3c2', x, roadY(x) + .1, ROAD_Z); }
    }
  }

  lighthouse(k, I) {
    const y = I.top - .4; k.at(I.x, y, I.z); this.beamAt = new THREE.Vector3(I.x, y + 23.1, I.z);
    k.cyl(5.4, 5.8, 1, COL.stone, 0, -.4, 0, { seg: 20, paint: S.brick }); const bands = [[2.9, 3.4], [2.5, 2.9], [2.15, 2.5], [1.85, 2.15]];
    bands.forEach(([a, b], i) => k.cyl(a, b, 5, i % 2 ? COL.red : '#f2eee4', 0, .6 + i * 5, 0, { seg: 20, paint: S.plaster }));
    k.cyl(2.7, 2.3, .5, COL.dark, 0, 20.6, 0, { seg: 20 }); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; k.rod(.04, [Math.cos(a) * 2.6, 21.1, Math.sin(a) * 2.6], [Math.cos(a) * 2.6, 22.1, Math.sin(a) * 2.6], COL.dark, { seg: 4 }); }
    k.add(new THREE.TorusGeometry(2.6, .05, 4, 24), COL.dark, 0, 22.1, 0, { rx: PI / 2 });
    k.cyl(1.3, 1.3, 2.4, '#fff4d8', 0, 21.1, 0, { seg: 10, glow: 1 }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; k.rod(.06, [Math.cos(a) * 1.42, 21.1, Math.sin(a) * 1.42], [Math.cos(a) * 1.42, 23.6, Math.sin(a) * 1.42], COL.dark, { seg: 4 }); }
    k.cyl(.15, 1.75, 1.5, COL.red, 0, 23.5, 0, { seg: 16 }); k.ball(.25, COL.dark, 0, 25.2, 0);
    k.windows(0, 0, 5.2, 5.2, 4, { f: 1 }, { ww: .7, wh: 1.2 }); k.door(0, .5, 3.35, 1.2, 2.2, COL.teal); k.light(0, 22.4, 0, { pool: 0, size: 5, color: '#ffe2a8' });
    k.box(8, 3, 5, '#f2eee4', 9, -1.4, 1, { paint: S.plaster }); k.gable(9, 2, 6, COL.red, 9, 1.6, 1, { paint: S.tile }); k.windows(9, 1, 8, 5, -.4, { f: 3, r: 1 }, { ww: .9, wh: 1.1 }); k.at();
    // steps down to a small jetty on the sea side, inside the island's circle
    const jz = I.z + isleR(I, PI / 2) - 4; k.box(2.6, .3, 7, COL.wood, I.x, 1.1, jz, { paint: S.plank }); for (const s of [-1.1, 1.1]) for (const t of [-2.5, 2.8]) k.cyl(.14, .16, 4, COL.darkwood, I.x + s, -2.6, jz + t, { seg: 6 });
    for (let i = 0; i < 9; i++) { const z = I.z + 8 + i * 5; k.box(1.6, .3, 3, COL.pale, I.x, isleHeight(I, 0, z - I.z) + .02, z, { paint: S.slab, rx: .28 }); }
  }
  palmCay(k, I) {
    const hut = (a, r, yaw) => { const x = I.x + Math.cos(a) * r, z = I.z + Math.sin(a) * r; k.at(x, groundHeight(x, z) + .6, z, yaw); for (const p of [-1.8, 1.8]) for (const q of [-1.5, 1.5]) k.cyl(.1, .1, 1.4, COL.darkwood, p, -1.2, q, { seg: 5 }); k.box(4.4, .2, 5, COL.wood, 0, 0, .6, { paint: S.plank }); k.box(3.6, 2.1, 3, '#cdb083', 0, .2, 0, { paint: S.plank }); k.hip(5.4, 2.1, 4.8, '#a98f57', 0, 2.2, .3, { paint: S.thatch }); k.box(1.1, 1.8, .14, COL.darkwood, 0, .2, 1.5); k.windows(0, 0, 3.6, 3, .9, { l: 1, r: 1 }, { ww: .9, wh: .8, frame: COL.darkwood }); k.light(1.2, 2, 1.9, { pool: 3, floor: 0, size: .6 }); k.at(); };
    [-.75, -.45, -.12, .22, .52].forEach((a, i) => hut(a, I.r * .74, PI / 2 - a + (i % 2) * .1));
    // bar, parasols and boats on the east beach, a short jetty that stays inside the circle
    const bx = I.x + I.r * .62; for (let i = 0; i < 6; i++) { const a = -.6 + i * .24, x = I.x + Math.cos(a) * I.r * .83, z = I.z + Math.sin(a) * I.r * .83, y = groundHeight(x, z); k.cyl(.04, .04, 2.1, COL.white, x, y, z, { seg: 5 }); k.cyl(.05, 1.3, .5, i % 2 ? COL.white : COL.orange, x, y + 1.9, z, { seg: 8 }); k.box(.7, .25, 1.7, COL.white, x + 1.2, y + .1, z); }
    const e = isleR(I, 0), jx = I.x + e - 1.5; k.box(8, .25, 2, COL.wood, jx, 1.1, I.z, { paint: S.plank }); for (const s of [-3, 0, 3]) for (const t of [-.8, .8]) k.cyl(.12, .14, 4, COL.darkwood, jx + s, -2.4, I.z + t, { seg: 6 }); k.lamp(jx + 3, 1.35, I.z + .7, { h: 2.6, pool: 3, streak: true });
    k.box(1.1, .4, 3, COL.teal, bx + 13, groundHeight(bx + 13, I.z + 12), I.z + 12, { ry: .5 });
  }
  gullLandings(k, G) {
    LANDINGS.forEach((L, i) => {
      k.at(L.x, 0, L.z); // the seaward end is 2 m narrower, because a departing ferry swings its stern over that corner
      k.box(L.w, 1.5, L.len - 6, COL.concrete, 0, -.6, -3, { paint: S.slab }); k.box(L.w - 2, 1.5, 6, COL.concrete, 1, -.6, L.len / 2 - 3, { paint: S.slab }); k.box(L.w - .6, .06, L.len - 6.6, '#8f887a', 0, .9, -3, { paint: S.plank }); k.box(L.w - 2.6, .06, 6, '#8f887a', 1, .9, L.len / 2 - 3.3, { paint: S.plank });
      for (const z of [-14, -7, 0, 7, 14]) { k.cyl(.42, .42, .4, COL.rubber, -L.w / 2 + .05, .1, z, { seg: 8, rz: PI / 2 }); k.bollard(-L.w / 2 + .6, .95, z); }
      for (const s of [-1, 1]) for (const z of [-L.len / 2 + 1.5, L.len / 2 - 1.5]) k.cyl(.3, .3, 9, COL.steel, s < 0 && z > 0 ? -L.w / 2 + 2.6 : s * (L.w / 2 - .5), -5, z, { seg: 8 });
      k.box(3, .14, 9, COL.teal, 1.2, 3.4, 0); for (const z of [-4, 4]) k.box(.14, 2.5, .14, COL.dark, 2.4, .95, z); k.bench(2.2, .95, -1.5, -PI / 2); k.bench(2.2, .95, 1.5, -PI / 2);
      k.lamp(2.6, .95, -14, { h: 3.6, dir: -PI / 2, pool: 4, streak: true }); k.lamp(2.6, .95, 14, { h: 3.6, dir: -PI / 2, pool: 4, streak: true });
      if (!i) { const w = G.x - isleR(G, PI) + 3 - L.x - L.w / 2; k.box(w, .22, 2.6, COL.wood, L.w / 2 + w / 2, 1.2, 0, { paint: S.plank }); for (const z of [-1.25, 1.25]) k.rod(.05, [L.w / 2, 2.3, z], [L.w / 2 + w, 2.3, z], COL.white); for (let x = 3; x < w; x += 6) for (const z of [-1, 1]) k.cyl(.16, .18, 6, COL.darkwood, L.w / 2 + x, -4.6, z, { seg: 6 }); }
      k.at();
    });
    const w = G.x - isleR(G, PI) + 12; k.box(10, 4, 7, '#efe7d6', w + 4, groundHeight(w + 4, G.z + 13), G.z + 13, { paint: S.plaster }); k.sign(w - 1.1, groundHeight(w, G.z + 13) + 2.6, G.z + 13, -PI / 2, 5.4, 'GULL ISLAND'); k.gable(8.4, 2.2, 11.4, COL.teal, w + 4, groundHeight(w + 4, G.z + 13) + 4, G.z + 13, { ry: PI / 2, paint: S.tile });
  }
  quarry(k, I) { // a rusty old loading frame on the terrace
    const x = I.x + 28, z = I.z - 22, y = isleHeight(I, 28, -22) - .6; k.at(x, y, z, .7); for (const a of [-3, 3]) for (const b of [-2, 2]) k.rod(.18, [a, 0, b], [a * .6, 9, b * .6], '#7a4a33'); k.box(5, .4, 4, '#7a4a33', 0, 8.8, 0); k.box(2, 1.6, 8, '#6d5644', 0, 9.2, 4); k.at();
  }
  verran() { // the mainland port on the horizon
    const k = new Kit(), rnd = seeded(8), V = VERRAN; k.at(V.x, 0, V.z);
    const p = [], idx = [], n = 60; for (let i = 0; i <= n; i++) { const x = (i / n - .5) * V.w * 1.7, e = Math.sin(i / n * PI), h = 8 + e * (46 + 40 * fbm(i * .17, 3)); p.push(x, -4, -20, x, 3 * e, -4, x, h, 160); if (i) { const a = i * 3; for (const o of [0, 1]) idx.push(a - 3 + o, a - 2 + o, a + o, a - 2 + o, a + 1 + o, a + o); } }
    const m = idx.length; for (let i = 0; i < m; i += 3) idx.push(idx[i], idx[i + 2], idx[i + 1]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, .6, -.8); k.add(g, '#66775f');
    k.box(V.w, 5, 30, '#8b8a84', 0, -2, -8);
    for (let i = 0; i < 95; i++) { const x = (rnd() + rnd() - 1) * V.w * .47, c = 1 - Math.abs(x) / (V.w * .5), h = 7 + rnd() * 14 + c * c * rnd() * 62, w = 12 + rnd() * 18, z = 5 + rnd() * 60; k.box(w, h, 14, ['#a9aeb0', '#c2b9a6', '#8f9ca5', '#b7a08a'][rnd() * 4 | 0], x, 2, z); for (let y = 5; y < h - 2; y += 6) k.box(w * .8, 1.8, .4, COL.glass, x, y, z - 7.1, { paint: S.glass, glow: .8 }); }
    for (let i = 0; i < 6; i++) { const x = -390 + i * 46; k.at(V.x + x, 0, V.z - 14); for (const s of [-6, 6]) k.box(2, 34, 2, '#a8553f', s, 2, 0); k.box(4, 3, 52, '#a8553f', 0, 34, -12); k.box(14, 3, 3, '#a8553f', 0, 28, 0); k.rod(.6, [0, 37, -36], [0, 52, 4], '#a8553f'); k.rod(.6, [0, 37, 12], [0, 52, 4], '#a8553f'); }
    k.at(); const mesh = this.mesh(k.bake(), this.propMat, false, false); mesh.frustumCulled = true;
  }

  build3() {   // quay and breakwater
    const k = new Kit(), f = new Kit(), Y = QUAY.y, W = QUAY.x1 - QUAY.x0, cx = (QUAY.x0 + QUAY.x1) / 2, rnd = seeded(5);
    k.box(W, Y - SEA_FLOOR, 69.4, '#b3afa3', cx, SEA_FLOOR, -35.3, { paint: S.slab }); k.box(W, Y + 7 - .25, .6, '#98917f', cx, -7, -.3, { paint: S.stone });
    k.box(W + .3, .32, 1.7, '#cdc8b9', cx, Y - .22, -.7, { paint: S.slab }); for (let x = QUAY.x0 + 10; x < QUAY.x1; x += 18) k.box(.7, .055, 13.4, '#a39d90', x, Y, -8.4, { paint: S.slab });      // cope, and bands across the promenade
    k.box(W - 1, .05, 13.4, '#b3a48c', cx, Y, -8.4, { paint: S.paver }); k.box(W - 1, .07, .5, '#e2ddcf', cx, Y, -15.3); k.box(W - 1, .06, 2.8, '#bcb6a6', cx, Y, -17.1, { paint: S.paver });
    k.box(W - .5, .06, 8, '#5b5d5e', cx, Y, ROAD_Z, { paint: S.asphalt }); for (let x = QUAY.x0 + 5; x < QUAY.x1; x += 9) f.box(3, .02, .16, '#e4dfcf', x, Y + .06, ROAD_Z);
    for (const z of [-57.7, -66.3]) k.box(W - .5, .16, .4, '#d4cfc0', cx, Y, z); k.box(W - 1, .1, 6.2, '#bcb6a6', cx, Y, -54.4, { paint: S.paver });
    // what lies between the plots: lawns, paths, a car park and a small square
    const edges = PLOTS.map(p => [p.x - 20.6, p.x + 20.6]); edges.push([259, 331]); const gaps = []; let from = QUAY.x0 + 1; for (const [a, b] of edges) { if (a - from > 3) gaps.push([from, a]); from = b; } if (QUAY.x1 - 1 - from > 3) gaps.push([from, QUAY.x1 - 1]);
    const boats = ['#b0382c', '#26465d', '#3b7c84'];
    gaps.forEach(([a, b], i) => {
      const w = b - a, x = (a + b) / 2;
      if (w > 30) { // car park or square
        if (i % 2) { k.box(w - 3, .05, 27, '#63666a', x, Y, -35, { paint: S.asphalt }); for (const z of [-46, -26]) for (let q = a + 4; q < b - 3; q += 3.1) { f.box(.12, .02, 5, '#e4dfcf', q, Y + .05, z); if (rnd() < .55 && q < b - 6) this.car(f, q + 1.55, Y + .05, z, rnd() < .5 ? 0 : PI, ['#8a2f2b', '#d8d5cb', '#3a4a57', '#567a86', '#b98d3c'][rnd() * 5 | 0]); } k.lamp(x, Y, -35, { h: 6, pool: 8 }); }
        else { k.box(w - 3, .05, 27, '#cbb391', x, Y, -35, { paint: S.paver }); k.cyl(4.6, 4.8, .7, '#cfc8b6', x, Y, -34, { seg: 24, paint: S.slab }); k.cyl(4.1, 4.1, .1, '#3f7f8b', x, Y + .62, -34, { seg: 24, paint: S.glass }); k.cyl(.7, 1, 1.9, '#cfc8b6', x, Y + .6, -34, { seg: 12 }); k.cyl(1.7, .4, .45, '#cfc8b6', x, Y + 2.4, -34, { seg: 16 }); for (const [q, r] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { f.tree(x + q * (w / 2 - 5), Y, -34 + r * 10, 1.05, '#58793a'); f.bench(x + q * 7.5, Y, -34 + r * 3, q > 0 ? -PI / 2 : PI / 2); f.planter(x + q * 9, Y, -34 + r * 10.5, 3); } k.lamp(x - 8, Y, -22, { pool: 7 }); k.lamp(x + 8, Y, -46, { pool: 7 }); }
      } else {
        k.box(w - 1.2, .14, 29, COL.grass, x, Y, -35, { paint: S.grass }); if (w > 8) k.box(2.2, .06, 30, '#cbb391', x, Y + .12, -35, { paint: S.paver });
        const m = Math.max(1, Math.round(w / 7)); for (let q = 0; q < m; q++) for (const z of [-26, -44]) if (w > 5) { const tx = a + (q + .5) / m * w; if (Math.abs(tx - x) > 1.8 || w < 8) f.tree(tx, Y, z + rnd() * 4, .85 + rnd() * .3, rnd() < .5 ? '#58793a' : '#6c8440'); }
        if (w > 12) { f.bench(x - 2, Y + .1, -35, PI / 2); k.lamp(x + 1.7, Y, -31, { h: 3.8, pool: 5, dir: -PI / 2 }); }
      }
    });
    for (let x = QUAY.x0 + 8; x < QUAY.x1; x += 13) { f.bollard(x, Y + .1, -1.1); if (rnd() < .45) f.coil(x + .7, Y + .1, -1.2); }
    for (let x = QUAY.x0 + 14; x < QUAY.x1; x += 26) k.lamp(x, Y, x > 259 && x < 331 ? -9.6 : -14.4, { streak: true, pool: 7.5 });
    for (let x = QUAY.x0 + 20; x < QUAY.x1; x += 52) k.lamp(x, Y, -66.9, { h: 6, pool: 8.5 });
    for (let x = QUAY.x0 + 27; x < QUAY.x1; x += 26) { if (Math.abs(x - 30) > 7 && (x < 259 || x > 331)) { if (rnd() < .5) f.bench(x, Y, -13.6, 0); else f.planter(x, Y, -13.8, 2.6); } }
    for (let x = QUAY.x0 + 9; x < QUAY.x1; x += 18) if (DOCKS.every(d => Math.abs(d.x - x) > d.w / 2 + 1)) { k.add(new THREE.TorusGeometry(.38, .17, 5, 10), COL.rubber, x, 1.05, .16); }
    for (const x of [-250, -98, 28, 104, 192, 278]) { for (const s of [-.3, .3]) k.box(.07, 3.6, .07, COL.steel, x + s, -1, .16); for (let y = -.8; y < 2.4; y += .4) k.box(.6, .05, .05, COL.steel, x, y, .16); }
    // working clutter
    const clutter = (x, z, n) => { for (let i = 0; i < n; i++) { const s = .55 + rnd() * .35, px = x + (i % 4 - 1.5) * 1.1, pz = z + (i >> 2) * 1.1 - .5; if (rnd() < .6) { f.crate(px, Y + .05, pz, s, rnd() < .5 ? COL.wood : '#8d7352', (rnd() - .5) * .4); if (rnd() < .35) f.crate(px, Y + .05 + s, pz, s * .8, '#8d7352', rnd()); } else f.barrel(px, Y + .05, pz, [COL.blue, COL.red, COL.teal][rnd() * 3 | 0]); } };
    clutter(-86, -4.4, 5); clutter(-30, -4.2, 4); clutter(104, -4.6, 7); clutter(-180, -4.3, 5); clutter(268, -5, 8); for (const x of [-22, 36, -190]) { f.ball(.62, '#41544a', x, Y + .06, -4.2, { seg: 9, rings: 5, sy: .42, sx: 1.25, paint: S.thatch }); f.ball(.42, '#6b5a40', x + .85, Y + .06, -3.8, { seg: 8, rings: 5, sy: .45, paint: S.thatch }); for (let i = 0; i < 4; i++) f.ball(.11, COL.orange, x - .4 + i * .3, Y + .30, -3.75 - (i % 2) * .5, { seg: 6, rings: 4 }); }
    for (const [x, c] of [[-151, '#8a2f2b'], [-150.2, '#3a4a57'], [-93, '#2f6e52'], [35.4, '#26465d'], [36.1, '#b98d3c'], [168, '#8a2f2b']]) f.bicycle(x, Y + .05, -14.6, PI / 2 + (x % 1) * .3, c);
    k.at(-262, Y, -9, .5); k.box(2, .9, 5.4, boats[2], 0, .5, 0); k.box(1.7, .1, 4.8, COL.wood, 0, 1.36, 0, { paint: S.plank }); for (const z of [-1.7, 1.7]) k.box(2.2, .5, .3, COL.darkwood, 0, .02, z); k.at();
    this.hut(k); this.quayGeo = this.keep(k); this.quayFine = this.keep(f); this.seats = f.seats;
    this.breakwater();
  }
  finishQuay() { this.mesh(this.quayGeo, this.propMat, true, true); this.mesh(this.quayFine, this.propMat, true, true).layers.disable(MIRRORED); }
  car(k, x, y, z, yaw, color) { const m = k.M.clone(), a = k.yaw, was = k.moved; k.at(x, y, z, yaw); k.box(1.75, .7, 4.1, color, 0, .35, 0); k.box(1.55, .62, 2.1, COL.glass, 0, 1, -.2, { paint: S.glass }); k.box(1.45, .06, 1.9, color, 0, 1.6, -.2); for (const p of [-.8, .8]) for (const q of [-1.3, 1.3]) k.cyl(.33, .33, .24, COL.rubber, p, .2, q, { rz: PI / 2, seg: 8 }); k.M.copy(m); k.yaw = a; k.moved = was; }
  hut(k) { // harbormaster
    k.at(30, QUAY.y, -13); k.box(5.6, .2, 4.6, COL.stone, 0, 0, 0, { paint: S.brick }); k.box(4.8, 2.7, 3.8, '#eae2cf', 0, .2, 0, { paint: S.plank }); k.gable(5.8, 1.7, 4.9, COL.navy, 0, 2.9, 0, { paint: S.tile });
    k.windows(0, 0, 4.8, 3.8, 1.1, { l: 1, r: 1 }, { ww: 1.4, wh: 1.1, frame: COL.navy }); k.windows(-1.2, 0, 2, 3.8, 1.1, { f: 1 }, { ww: 1.3, wh: 1.1, frame: COL.navy, pad: .1 }); k.door(1.2, .2, 1.9, 1, 2.05, COL.red); k.sign(0, 3.25, 2.55, 0, 3.4, 'HARBOR MASTER');
    k.rod(.06, [3.4, 0, 1.6], [3.4, 7.4, 1.6], COL.white); k.flag(3.4, 7.2, 1.6, '#b0382c', 2); k.light(1.2, 2.55, 2.3, { pool: 3.4, floor: 0, size: .7 }); k.barrel(-3, 0, 1.4, COL.red); k.planter(-1.2, 0, 2.6, 1.8, .6); k.at();
  }

  breakwater() {
    const rnd = seeded(17), pos = [], idx = [], rocks = [], cap = new Kit(), prof = [[-9.5, -4.5], [-6.6, .3], [-4.4, 2.3], [-2.4, 3.0], [2.4, 3.0], [4.4, 2.3], [6.6, .3], [9.5, -4.5]];
    for (const L of BREAKWATER) {
      const pts = []; for (let i = 1; i < L.length; i++) { const n = Math.round(Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) / 7); for (let j = i > 1 ? 1 : 0; j <= n; j++) pts.push([L[i - 1][0] + (L[i][0] - L[i - 1][0]) * j / n, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * j / n]); }
      const base = pos.length / 3; let s = 0;
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], h = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / h, nz = (b[0] - a[0]) / h, end = Math.min(i, pts.length - 1 - i) === 0 && Math.abs(p[1] - GATE.z) < 1;
        prof.forEach(([o, y], j) => { const w = j > 2 && j < 5 ? 0 : (rnd() - .5) * 1.3, sh = end ? .55 : 1; pos.push(p[0] + nx * (o * sh + w), y + (j > 2 && j < 5 ? 0 : (rnd() - .5) * .9), p[1] + nz * (o * sh + w)); if (i && j) { const q = base + i * 8 + j; idx.push(q - 9, q - 1, q - 8, q - 8, q - 1, q); } });
        for (let r = 0; r < 8; r++) { const side = r % 2 ? 1 : -1, o = side * (3.1 + (r >> 1) * 1.1 + rnd() * 1.2), y = 2.7 - (Math.abs(o) - 2.8) * .74 + (rnd() - .5) * .5, t = (rnd() - .5) * 7 * (end ? .4 : 1); rocks.push([p[0] + nx * o + nz * t, y, p[1] + nz * o - nx * t, rnd() < .3 ? 1.6 + rnd() * .5 : .75 + rnd() * .75, rnd()]); }
        if (end) for (let r = 0; r < 24; r++) { const g = rnd() * PI * 2, q = 2.6 + rnd() * 3.6; rocks.push([p[0] + Math.cos(g) * q, 2.8 - (q - 2.4) * .85 + rnd() * .4, p[1] + Math.sin(g) * q, .8 + rnd() * .8, rnd()]); }
        if (i) { const c = pts[i - 1], w = Math.hypot(p[0] - c[0], p[1] - c[1]); cap.box(3.8, .5, w + .5, '#b9b4a6', (p[0] + c[0]) / 2, 2.72, (p[1] + c[1]) / 2, { ry: Math.atan2(p[0] - c[0], p[1] - c[1]), paint: S.slab }); s += w; if (i % 7 === 3 && p[1] > 60) cap.lamp(p[0] + nx * 1.4, 3.2, p[1] + nz * 1.4, { h: 3.2, pool: 4.5, dir: Math.atan2(-nx, -nz), streak: true }); }
      });
    }
    const tower = (x, z, c, glow) => { cap.at(x, 3.1, z); cap.cyl(2.7, 3, .8, COL.pale, 0, 0, 0, { seg: 16, paint: S.slab }); cap.cyl(.85, 1.15, 5.4, c, 0, .8, 0, { seg: 14, paint: S.plaster }); cap.cyl(1.02, 1.05, 1.1, '#f0ece0', 0, 2.9, 0, { seg: 14 }); cap.cyl(1.3, 1.1, .3, COL.dark, 0, 6.2, 0, { seg: 14 }); cap.cyl(.42, .42, 1, glow, 0, 6.5, 0, { seg: 8 }); cap.cyl(.1, .7, .5, c, 0, 7.5, 0, { seg: 10 }); cap.light(0, 7, 0, { pool: 0, color: glow, size: 2.6, blink: 3, streak: true }); cap.at(); };
    tower(...GATE.green, COL.green, '#5dff9a'); tower(...GATE.red, COL.red, '#ff5a46');
    // boulders at the foot of the rocky islands, inside the circles that ships keep clear of
    for (const [id, n, big] of [['lighthouse', 90, 2.1], ['quarry', 70, 2.6], ['gull', 34, 1.8]]) { const I = ISLANDS.find(i => i.id === id); for (let i = 0; i < n; i++) { const a = id === 'gull' ? -1.4 + rnd() * 2.8 : rnd() * PI * 2, low = id === 'quarry', r = isleR(I, a) + (low ? rnd() * 4 - 1 : rnd() * 6.5 - 6), dx = Math.cos(a) * r, dz = Math.sin(a) * r; if (id === 'lighthouse' && Math.abs(a - PI / 2) < .12) continue; rocks.push([I.x + dx, low ? rnd() * .6 : Math.max(.1, isleHeight(I, dx, dz)) + .1, I.z + dz, (.35 + rnd() * rnd() * .9) * big, rnd()]); } }
    const p = new Float32Array(pos); this.mesh(ground(p, idx, c => c.set('#6b655a')), landMaterial({}, { side: THREE.DoubleSide }), false, true);
    this.capGeo = this.keep(cap);
    const m = new THREE.InstancedMesh(new Kit().add(boulder(), '#ffffff', 0, 0, 0, { paint: S.rock }).bake(), landMaterial({}), rocks.length), o = new THREE.Object3D(), c = new THREE.Color();
    rocks.forEach((r, i) => { o.position.set(r[0], r[1], r[2]); o.scale.set(r[3] * 1.2, r[3] * .85, r[3]); o.rotation.set((r[4] * 9 % 1 - .5) * 1.1, r[4] * 40, (r[4] * 23 % 1 - .5) * 1.1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHSL(.08 + r[4] * .03, .05 + r[4] * .10, .40 + (r[4] * 31 % 1) * .17, THREE.SRGBColorSpace)); });
    m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); this.rocks = m; m.userData.n = rocks.length;
    this.mesh(this.capGeo, this.propMat, false, true).frustumCulled = false;
  }

  // ---- docks ----
  // open: ids; work: { id: { left, total } }; closed: ids. Each dock is baked once per look and the visible ones are joined into one mesh.
  // hands: the step of the beginning, 8 once it is over, -1 for a harbor without that story. It decides how the first dock looks.
  setDocks(open, work, closed, hands = -1) {
    let key = ''; const looks = [];
    for (const d of DOCKS) { const w = work[d.id], s = w ? 'w' + Math.min(5, Math.floor((1 - w.left / (w.total || 1)) * 6)) : closed.includes(d.id) ? 'closed' : d.id === 's1' && hands >= 0 ? (hands < 2 ? 'r0' : hands < 5 ? 'r1' : hands < 6 ? 'r2' : 'home') : open.includes(d.id) ? 'open' : 'none'; looks.push(s); key += s + '|'; }
    if (key === this.dockKey) return false; this.dockKey = key;
    this.dockLamps.length = this.dockSigns.length = this.dockFlags.length = this.dockPlants.length = 0; const parts = [];
    DOCKS.forEach((d, i) => { const id = d.id + looks[i]; let c = this.dockCache.get(id); if (!c) { const k = new Kit(); this.dock(k, d, looks[i]); c = { lamps: k.lamps, signs: k.signs, flags: k.flags, plants: k.plants, geo: k.bake() }; this.dockCache.set(id, c); } parts.push(c.geo); this.dockLamps.push(...c.lamps); this.dockSigns.push(...c.signs); this.dockFlags.push(...c.flags); this.dockPlants.push(...c.plants); });
    let nv = 0, ni = 0; for (const g of parts) { nv += g.attributes.position.count; ni += g.index.count; }
    const G = new THREE.BufferGeometry(), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
    for (const name of ['position', 'normal', 'color', 'aMask']) { const arr = new Float32Array(nv * 3); let o = 0; for (const g of parts) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } G.setAttribute(name, new THREE.BufferAttribute(arr, 3)); }
    for (const g of parts) { const s = g.index.array; for (let i = 0; i < s.length; i++) I[b++] = s[i] + a; a += g.attributes.position.count; }
    G.setIndex(new THREE.BufferAttribute(I, 1)); G.computeBoundingSphere();
    if (this.dockMesh) { this.dockMesh.geometry.dispose(); this.dockMesh.geometry = G; } else this.dockMesh = this.mesh(G, this.propMat, true, true);
    return true;
  }
  // Aunt Marta's dock: missing planks, no lamp, a letter gone from the sign.
  ruin(k, d, n) {
    const Y = PIER_Y, h = d.w / 2, x = d.x, r = seeded(17);
    for (const s of [-1, 1]) k.box(.18, .3, d.len, COL.darkwood, x + s * (h - .09), Y - .42, d.len / 2);
    for (let z = 3; z < d.len; z += 6) for (const s of [-1, 1]) { const t = (r() - .5) * .09; k.cyl(.2, .24, 6.4 + r() * .8, '#594736', x + s * (h - .1), -4.6, z, { seg: 7, rz: t, paint: S.thatch }); }
    for (let i = 0, z = .7; z < d.len; i++, z += 1.15) {
      const gone = r() < .3, bent = r() < .3, first = i === 9; const w = d.w - (bent ? .9 : .1), y = Y - .16 + (bent ? -.05 : 0), a = (r() - .5) * (bent ? .16 : .03);
      if (first) { if (n) k.box(d.w, .16, 1, '#ffc93c', x, Y - .12, z); } else if (!gone || (n > 1 && r() < .6)) k.box(w, .14, .98, n > 1 && gone ? '#c9a063' : i % 3 ? '#7d6a55' : '#6c5b49', x + (bent ? .3 : 0), y, z, { paint: S.plank, ry: a });
    }
    k.box(d.w - .4, .14, 5, '#7d6a55', x, QUAY.y - .42, .4, { paint: S.plank, rx: .17 });
    for (const s of [-1, 1]) { k.box(.13, .6, .13, COL.darkwood, x + s * h * .8, Y, 5, { rz: s * .2 }); k.cyl(.2, .24, .8, COL.rubber, x + s * (h - .4), Y, 18, { seg: 8 }); }
    if (n > 1) k.lamp(x + h - .35, Y, 30, { h: 4.2, pool: 7, dir: -PI / 2, streak: true }); else k.rod(.07, [x + h - .35, Y, 30], [x + h + .5, Y + 3.7, 30.4], '#4d4a44');
  }
  // The arch with the name, where the dock meets the quay.
  arch(k, d, text) {
    const x = d.x, old = text !== 'HARBOR'; for (const s of [-1, 1]) k.box(.26, 4.7, .26, old ? '#6f6455' : COL.white, x + s * 2.9, QUAY.y, -1.3, { rz: old ? s * .03 : 0 });
    k.box(6.6, 1.5, .16, old ? '#4d5a60' : COL.navy, x, QUAY.y + 3.5, -1.3, { rz: old ? .035 : 0 }); k.sign(x, QUAY.y + 4.25, -1.18, 0, 5.6, text); if (!old) for (const s of [-1, 1]) k.light(x + s * 2.6, QUAY.y + 5.2, -1.1, { pool: 0, size: .8 });
  }
  dock(k, d, look) {
    if (look[0] === 'r') { this.ruin(k, d, +look[1]); this.arch(k, d, look === 'r2' ? 'HARBOR' : 'HARB   R'); return; }
    if (look === 'home') { this.arch(k, d, 'HARBOR'); look = 'open'; }
    const Y = PIER_Y, h = d.w / 2, big = d.size === 'L', x = d.x;
    if (look === 'none') { // two weathered posts and a sign
      for (const s of [-1, 1]) { k.cyl(.2, .26, 5.2 + s * .5, '#6f6455', x + s * h, -3.2, 5, { seg: 7, rz: s * .05, paint: S.thatch }); k.cyl(.23, .23, .12, '#b8b2a4', x + s * h, 2 + s * .5, 5, { seg: 7 }); }
      k.cyl(.15, .2, 4, '#6f6455', x + h, -3.4, 12, { seg: 6, rx: .12 }); k.box(.12, 1.5, .12, COL.darkwood, x, QUAY.y, -1.9); k.box(2.3, .68, .08, COL.navy, x, QUAY.y + 1.15, -1.9); k.sign(x, QUAY.y + 1.49, -1.85, 0, 2.2, big ? 'NEW QUAY' : 'NEW DOCK'); return;
    }
    const part = look[0] === 'w' ? (+look[1] + 1) / 7 : 1, len = d.len * part, closed = look === 'closed';
    if (big) {
      k.box(d.w, 1.1, len, '#aaa698', x, Y - 1.1, len / 2, { paint: S.slab }); k.box(d.w - 1.6, .04, len - 1, '#bcb7a9', x, Y, len / 2, { paint: S.slab }); for (const s of [-1, 1]) k.box(.3, .22, len, COL.yellow, x + s * (h - .15), Y, len / 2);
      for (let z = 4; z < len; z += 10) for (const s of [-1, 0, 1]) k.cyl(.55, .55, 13, '#7d786c', x + s * (h - 1), SEA_FLOOR, z, { seg: 10, paint: S.slab });
      for (let z = 8; z < len; z += 9) for (const s of [-1, 1]) { k.box(.45, 1.9, .9, COL.rubber, x + s * (h + .12), Y - 1.75, z); if (Math.round(z / 9) % 2) k.bollard(x + s * (h - .9), Y, z, 1.5); }
      k.box(d.w, .8, 2.2, '#aaa698', x, Y, -.6, { paint: S.slab, rx: .32 });
    } else {
      const m = d.size === 'M';
      k.box(d.w, .26, len, m ? '#a88a64' : '#97795a', x, Y - .26, len / 2, { paint: S.plank }); for (const s of [-1, 1]) { k.box(.18, .34, len, COL.darkwood, x + s * (h - .09), Y - .5, len / 2); k.box(.16, .14, len, '#c0a37a', x + s * (h - .08), Y, len / 2); }
      for (let z = 3; z < len; z += 6) for (const s of [-1, 1]) { k.cyl(.2, .24, 7, '#594736', x + s * (h - .1), -4.6, z, { seg: 7, paint: S.thatch }); k.cyl(.23, .23, .1, '#d8d2c2', x + s * (h - .1), 2.4, z, { seg: 7 }); }
      k.box(d.w - .4, .14, 5, '#97795a', x, QUAY.y - .42, .4, { paint: S.plank, rx: .17 });
      if (part === 1 && !closed) { // finger piers between the berths
        const fz = (d.slots[0] + d.slots[1]) / 2, fl = m ? 8 : 5.5; for (const s of [-1, 1]) { k.box(fl, .2, 1.1, '#a5875f', x + s * (h + fl / 2), Y - .26, fz, { paint: S.plank, ry: 0 }); for (const q of [.5, .98]) k.cyl(.16, .18, 6, '#594736', x + s * (h + fl * q), -4.2, fz, { seg: 6 }); }
      }
    }
    if (look[0] === 'w') { // piling frame on the last part, fence at the quay
      const z = Math.min(d.len - 3, len + 2.5); k.box(h * 2 + 2, .9, 6, '#7b5a45', x, -.3, z); for (const s of [-1, 1]) k.rod(.16, [x + s * 1.5, .5, z + 1], [x, 11, z + 1], COL.orange); k.rod(.12, [x, 11, z + 1], [x, 2, z - 2.2], COL.dark); k.cyl(.3, .3, 6, '#594736', x, -1.5, z - 2.2, { seg: 8 }); k.box(1.4, 1.6, 1.4, COL.yellow, x, .6, z + 1.6);
      for (const s of [-1, 0, 1]) k.box(.1, 1.2, .1, COL.white, x + s * h, QUAY.y, -2.2); k.box(d.w + .4, .28, .08, COL.red, x, QUAY.y + .75, -2.2); k.sign(x, QUAY.y + 1.6, -2.16, 0, 2.6, 'IN PROGRESS'); return;
    }
    if (closed) { for (const s of [-1, 1]) k.box(.14, 1.2, .14, COL.white, x + s * (h - .2), Y, 3.4); k.box(d.w, .24, .1, COL.red, x, Y + .8, 3.4); k.box(d.w, .24, .1, COL.white, x, Y + .4, 3.4); k.sign(x, Y + 1.75, 3.5, 0, 2.4, 'CLOSED'); return; }
    if (big) {
      for (const z of [10, 34, 58, 80]) k.lamp(x + (z % 4 ? -1 : 1) * .2, Y, z, { h: 7.5, pool: 9, streak: true });
      for (const z of [22, 46, 68]) { k.box(1.6, 1.2, 3, z === 46 ? COL.teal : COL.steel, x, Y, z); k.box(1.2, .2, 2.6, COL.dark, x, Y + 1.2, z); } k.rod(.07, [x, Y, d.len - 1.2], [x, Y + 9, d.len - 1.2], COL.white); k.flag(x, Y + 8.8, d.len - 1.2, '#26465d', 2.6);
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { k.box(.9, .12, 4.2, COL.steel, x + s * 4.4, Y + .5, 18 + i * 30, { rx: -.2 }); }
      k.cyl(.12, .12, 1.4, COL.dark, x, Y, d.len - .5); k.light(x, Y + 1.8, d.len - .5, { pool: 0, color: '#ffb35a', size: .9, blink: 2 });
    } else {
      const m = d.size === 'M'; d.slots.forEach((z, i) => { for (const s of [-1, 1]) { k.box(.3, 1, .3, m ? '#e6e1d4' : '#d8d2c2', x + s * (h - .35), Y, z + 3.4); k.box(.32, .16, .32, '#fff0c8', x + s * (h - .35), Y + 1, z + 3.4, { glow: 1 }); for (const q of [-1.7, 1.7]) k.box(.14, .16, .5, COL.dark, x + s * (h - .3), Y + .12, z + q); } });
      for (const z of m ? [10, 34, 60] : [8, 28, 48]) k.lamp(x + (h - .35) * (Math.round(z / 10) % 2 ? 1 : -1), Y, z, { h: 3.6, pool: 3.2, dir: (Math.round(z / 10) % 2 ? -1 : 1) * PI / 2, streak: true });
      const e = d.len - 1; k.add(new THREE.TorusGeometry(.36, .1, 6, 14), COL.orange, x, Y + 1.1, e + .55); k.box(.9, 1.5, .1, COL.white, x, Y, e + .45); k.rod(.05, [x - h + .3, Y, e], [x - h + .3, Y + 5.4, e], COL.white); k.flag(x - h + .3, Y + 5.2, e, m ? '#3b7c84' : '#dda32a', 1.5);
      k.crate(x + h - .8, Y, e - 2, .8, COL.wood, .3); if (m) { k.planter(x, Y, 3.6, 2, .7); k.bench(x, Y, e - 1.2, 0); } else k.barrel(x - h + .8, Y, e - 3.4, COL.blue);
    }
  }
  // Houses and trees behind the quay take part in the shadow map only while its square, half metres wide around the target, can reach them.
  cull(target, half) {
    const near = Math.hypot(Math.max(0, Math.abs(target.x) - 380), Math.max(0, target.z + 66)) < half * 1.35; if (near === this.inShadow) return; this.inShadow = near;
    this.village.castShadow = near; this.plants.cast(near);
  }
  setQuality(q) { this.q = q; this.inShadow = null; this.plants.setQuality(q); this.rocks.count = Math.round(this.rocks.userData.n * [.6, 1, 1][q]); }
}
// A quarried block with broken edges. Half flat, half round light keeps the edges soft.
export function boulder() {
  const r = seeded(6), g = new THREE.BoxGeometry(1.7, 1.7, 1.7, 1, 1, 1), p = g.attributes.position, at = new Map(), pos = [], idx = g.index.array, mid = new THREE.Vector3(), V = [];
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].join(); if (!at.has(k)) { const f = .62 + r() * .42; at.set(k, new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).multiplyScalar(f)); } V.push(at.get(k)); }
  for (let i = 0; i < idx.length; i += 6) { const a = V[idx[i]], b = V[idx[i + 1]], c = V[idx[i + 4]], d = V[idx[i + 2]]; mid.copy(a).add(b).add(c).add(d).multiplyScalar(.25); mid.multiplyScalar(1.08 + r() * .3); for (const [u, v] of [[a, b], [b, c], [c, d], [d, a]]) pos.push(...u, ...v, ...mid); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.computeVertexNormals(); const n = o.attributes.normal, v = new THREE.Vector3(), q = new THREE.Vector3(); for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(o.attributes.position, i).normalize(); q.fromBufferAttribute(n, i).lerp(v, .45).normalize(); n.setXYZ(i, q.x, q.y, q.z); } return o;
}
