// The eight vessel classes. Each is one baked geometry: bow at +z, waterline at y = 0, port side at +x.
import { HUE, MAN, SHOW, WOMAN, bodies, pieces } from './bodies.js';
import * as THREE from 'three';
import { Baker, Quads, shared, unit } from './gfx.js';
import { HULLS } from './layout.js';
import { SKY_GLSL, skyU } from './sky.js';

// Boat colours, index = livery 0..5.
export const LIVERIES = ['#1f4a70', '#b0352a', '#1f7a75', '#d99a2b', '#2f6440', '#5b9cc0', '#17181d'];   // the last one is Vivian's

const WHITE = '#f1eee4', CREAM = '#e8dfc6', OFF = '#d9d6cb', DARK = '#262c31', BLACK = '#15181b', STEEL = '#8b9499', GLASS = '#16232d', TEAK = '#a97a4c', PLANK = '#8d6b48',
  UNDER = '#6f2620', GREEN_DECK = '#4c6b5c', RED_DECK = '#8a4a3b', GREY_DECK = '#7d868a', ORANGE = '#e0702a', YELLOW = '#e3aa2f', SEAT = '#c9643a', FRAME = '#98a1a3', RUBBER = '#1d1f21';
const PAINT = { paint: 1, rust: 0.8 }, TRIM = { paint: 1 }, RUST = { rust: 1 }, LIT = { glow: 0.42 }, DIM = { glow: 0.07 };
const clamp01 = x => Math.min(1, Math.max(0, x)), lerp = (a, b, k) => a + (b - a) * k, smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
// Same pseudo-random answer every time, so a class always looks alike.
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const cross = (a, b) => unit(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]);

/* A hull from cross-sections. t = 0 stern .. 1 stem.
   { z0, z1, beam, draft, top: t => gunwale height, boot: top of the boot stripe, rake, sternRake, sternW, full, fullW, p, pw, wl,
     bands: [[v0, v1, colour, options]] from the boot stripe (0) to the gunwale (1), decks: [[t0, t1, drop below gunwale, colour]], wall: bulwark thickness, n } */
function hull(b, o) {
  const { z0, z1, beam, draft, top, boot = 0.25, rake, sternRake = 0, sternW = 0.85, full = 0.55, fullW = 0.4, p = 2.4, pw = 1.7, wl = 0.9, bands, decks, wall = 0.12, n = 15, bootColor = WHITE, under = UNDER, capColor = WHITE, capO = {} } = o;
  const half = (t, v) => {
    const s = lerp(sternW * lerp(0.9, 1, v), 1, smooth(t / 0.4)), a = lerp(fullW, full, v), k = clamp01((t - a) / (1 - a));
    return Math.max(0.02, beam / 2 * lerp(wl, 1, v) * s * (1 - Math.pow(k, lerp(pw, p, v))));
  };
  const zAt = (t, v) => lerp(z0 + sternRake * (1 - v), z1 - rake * Math.pow(1 - v, 1.25), t);
  const at = (t, v) => [half(t, v), boot + v * (top(t) - boot), zAt(t, v)];
  // Stations: closer together toward the bow, plus every deck break.
  const T = [...new Set([...Array.from({ length: n + 1 }, (_, i) => +(1 - Math.pow(1 - i / n, 1.35)).toFixed(4)), ...decks.flatMap(d => [d[0], d[1]])])].sort((x, y) => x - y);
  const low = (depth, f) => t => { const q = at(t, 0); return [Math.max(0.02, q[0] * f), depth, q[2] - (t > 0.8 ? (t - 0.8) * 5 * rake * 0.35 * clamp01(-depth / draft) : 0)]; };
  const rows = [{ f: low(-draft, 0.08) }, { f: low(-draft * 0.72, 0.82), color: under }, { f: low(-0.12, 0.99), color: under }, { f: t => at(t, 0), color: bootColor, o: { rust: 0.6 } }];
  for (const [v0, v1, color, oo] of bands) { if (v1 - v0 > 0.45) rows.push({ f: t => at(t, (v0 + v1) / 2), color, o: oo }); rows.push({ f: t => at(t, v1), color, o: oo }); }
  const P = rows.map(r => T.map(r.f)), N = P.map((row, j) => row.map((_, i) => {
    const a = P[j][Math.max(0, i - 1)], c = P[j][Math.min(T.length - 1, i + 1)], d = P[Math.max(0, j - 1)][i], e = P[Math.min(P.length - 1, j + 1)][i];
    return cross([e[0] - d[0], e[1] - d[1], e[2] - d[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
  }));
  const mir = q => [-q[0], q[1], q[2]];
  for (let j = 1; j < P.length; j++) {
    const g = new Quads();
    for (let i = 0; i < T.length - 1; i++) {
      const a = P[j - 1][i], c = P[j - 1][i + 1], d = P[j][i + 1], e = P[j][i], na = N[j - 1][i], nc = N[j - 1][i + 1], nd = N[j][i + 1], ne = N[j][i];
      g.quad(a, c, d, e, unit(na[0] + nd[0], na[1] + nd[1], na[2] + nd[2]), na, nc, nd, ne);
      g.quad(mir(a), mir(c), mir(d), mir(e), unit(-na[0] - nd[0], na[1] + nd[1], na[2] + nd[2]), mir(na), mir(nc), mir(nd), mir(ne));
    }
    g.quad(P[j - 1][0], mir(P[j - 1][0]), mir(P[j][0]), P[j][0], [0, 0, -1]);
    g.into(b, rows[j].color, rows[j].o);
  }
  // Gunwale cap, inside of the bulwark and the decks.
  const cap = new Quads(), inner = new Quads(), up = [0, 1, 0];
  const deckAt = (t, drop) => { const y = top(t) - drop, v = clamp01((y - boot) / (top(t) - boot)); return [Math.max(0.01, half(t, v) - wall), y, zAt(t, v)]; };
  const rim = t => { const q = at(t, 1); return [Math.max(0.01, q[0] - wall), q[1], q[2]]; };
  for (let i = 0; i < T.length - 1; i++) { const a = P.at(-1)[i], c = P.at(-1)[i + 1], d = rim(T[i + 1]), e = rim(T[i]); cap.quad(a, c, d, e, up); cap.quad(mir(a), mir(c), mir(d), mir(e), up); }
  decks.forEach(([t0, t1, drop, color], k) => {
    const S = T.filter(t => t >= t0 - 1e-6 && t <= t1 + 1e-6), g = new Quads();
    for (let i = 0; i < S.length - 1; i++) {
      const a = deckAt(S[i], drop), c = deckAt(S[i + 1], drop); g.quad(a, c, mir(c), mir(a), up);
      if (drop > 0.08) { const d = rim(S[i + 1]), e = rim(S[i]); inner.quad(a, c, d, e, [-1, 0, 0]); inner.quad(mir(a), mir(c), mir(d), mir(e), [1, 0, 0]); }
    }
    g.into(b, color);
    if (k) { const other = decks[k - 1][2], a = deckAt(t0, Math.max(drop, other)), c = deckAt(t0, Math.min(drop, other)); if (Math.abs(other - drop) > 0.05) inner.quad(a, mir(a), mir(c), c, [0, 0, other > drop ? -1 : 1]); }
    if (!k && drop > 0.08) { const a = deckAt(0, drop), c = rim(0); a[2] += wall; c[2] += wall; inner.quad(a, mir(a), mir(c), c, [0, 0, 1]); cap.quad(c, mir(c), mir(P.at(-1)[0]), P.at(-1)[0], up); }
  });
  cap.into(b, capColor, capO); inner.into(b, o.innerColor || OFF);
  return { at, half };
}

// Outline of a deckhouse seen from above: width w, from z0 (aft) to z1 (front); cf, ca = corner cuts; arc = how far the front bulges.
function plan(w, z0, z1, { cf = 0, ca = 0, arc = 0 } = {}) {
  const h = w / 2, r = [[h, z0 + ca], [h, z1 - cf]];
  if (arc) for (let i = 1; i < 6; i++) { const x = Math.cos(i / 6 * Math.PI) * (h - cf * 0.4); r.push([x, z1 + arc * (1 - (x / h) ** 2)]); } else if (cf) r.push([h - cf, z1], [-h + cf, z1]);
  r.push([-h, z1 - cf], [-h, z0 + ca]);
  if (ca) r.push([-h + ca, z0], [h - ca, z0]);
  return r;
}
// Solid between two outlines with the same number of points.
function prism(b, r0, r1, y0, y1, color, o, cap = color, capO) {
  const g = new Quads(), n = r0.length; let cx = 0, cz = 0;
  for (const q of r0) { cx += q[0] / n; cz += q[1] / n; }
  for (let i = 0; i < n; i++) {
    const a = r0[i], c = r0[(i + 1) % n], d = r1[(i + 1) % n], e = r1[i], A = [a[0], y0, a[1]], C = [c[0], y0, c[1]], D = [d[0], y1, d[1]], E = [e[0], y1, e[1]];
    let m = cross([C[0] - A[0], 0, C[2] - A[2]], [E[0] - A[0], E[1] - A[1], E[2] - A[2]]);
    if (m[0] * ((a[0] + c[0]) / 2 - cx) + m[2] * ((a[1] + c[1]) / 2 - cz) < 0) m = [-m[0], -m[1], -m[2]];
    g.quad(A, C, D, E, m);
  }
  g.into(b, color, o);
  if (cap) {
    const t = new Quads(), mx = r1.reduce((s, q) => s + q[0], 0) / n, mz = r1.reduce((s, q) => s + q[1], 0) / n;
    for (let i = 0; i < n; i += 2) { const q = k => [r1[(i + k) % n][0], y1, r1[(i + k) % n][1]]; t.quad([mx, y1, mz], q(0), q(1), i + 2 > n ? q(1) : q(2), [0, 1, 0]); }
    t.into(b, cap, capO ?? (cap === color ? o : undefined));
  }
}
/* Deckhouse with raked ends, a glass band and an overhanging roof.
   { w, z0, z1, y, h, color, cf, ca, arc, rf: how far the front leans back, ra: same for the aft end, taper, band: [from, to] as part of the height, posts, roof: [overhang, thickness, colour, options], o } */
function house(b, s) {
  const { w, z0, z1, y, h, color = WHITE, cf = 0, ca = 0, arc = 0, rf = 0, ra = 0, taper = 0, band, roof, o = {} } = s;
  const ring = (k, e = 0) => plan(w - taper * 2 * k + e * 2, z0 + ra * k - e, z1 - rf * k + e, { cf, ca, arc });
  prism(b, ring(0), ring(1), y, y + h, color, o);
  if (band) prism(b, ring(band[0], 0.035), ring(band[1], 0.035), y + h * band[0], y + h * band[1], s.glass || GLASS, s.lit || LIT, null);
  if (band && s.posts) {                                                       // window posts cut the band into panes
    const L = z1 - z0 - cf, n = s.posts, H = h * (band[1] - band[0]), m = (band[0] + band[1]) / 2;
    for (let i = 1; i < n; i++) b.box(w - taper * 2 * m + 0.14, H, 0.12, color, 0, y + h * band[0], z0 + ra * m + L * i / n, o);
    for (const x of [-0.25, 0.25]) b.box(0.1, H * 1.02, 0.1, color, x * w, y + h * band[0], z1 + arc * 0.75 - rf * m + 0.02, { ...o, rx: -Math.atan2(rf, h) });
  }
  if (roof) { const [e, th, c, oo] = roof, r = ring(1, e); prism(b, r, r, y + h, y + h + th, c, oo); }
}
// Rows of single windows on both sides; some are lit at night, some are not.
function windows(b, x, y, z0, z1, n, w, h, seed = 1, share = 0.65) {
  const lit = new Quads(), off = new Quads(), rim = new Quads(), pane = (g, X, z, e, s) => g.quad([X, y - e, z - w / 2 - e], [X, y - e, z + w / 2 + e], [X, y + h + e, z + w / 2 + e], [X, y + h + e, z - w / 2 - e], [s, 0, 0]);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const z = n > 1 ? lerp(z0, z1, i / (n - 1)) : z0; pane(hash(seed * 31 + i * 7 + s) < share ? lit : off, (x + 0.02) * s, z, 0, s); pane(rim, x * s, z, 0.07, s); }
  lit.into(b, GLASS, LIT); off.into(b, GLASS, DIM); rim.into(b, FRAME, { rust: 0.5 });
}
// The same across the front or the aft end.
function windowsFront(b, y, z, x0, x1, n, w, h, dir = 1, glow = LIT) {
  const g = new Quads(), rim = new Quads(), pane = (q, x, Z, e) => q.quad([x - w / 2 - e, y - e, Z], [x + w / 2 + e, y - e, Z], [x + w / 2 + e, y + h + e, Z], [x - w / 2 - e, y + h + e, Z], [0, 0, dir]);
  for (let i = 0; i < n; i++) { const x = lerp(x0, x1, n > 1 ? i / (n - 1) : 0.5); pane(g, x, z + 0.02 * dir, 0); pane(rim, x, z, 0.07); }
  g.into(b, GLASS, glow); rim.into(b, FRAME, { rust: 0.5 });
}
// Rail along points [x, y, z]: posts and one or two bars.
function rail(b, pts, h = 0.95, { bars = 2, r = 0.035, color = WHITE, posts = true } = {}) {
  pts.forEach((q, i) => {
    if (posts) b.box(r * 2, h, r * 2, color, q[0], q[1], q[2]);
    if (i) for (let k = 1; k <= bars; k++) b.rod(r, [pts[i - 1][0], pts[i - 1][1] + h * k / bars, pts[i - 1][2]], [q[0], q[1] + h * k / bars, q[2]], color, { seg: 3 });
  });
}
const sides = f => { f(-1); f(1); };
// Somebody on board, looking at the bow; y is the deck, or the seat. The figures are those that walk along the quay, see bodies.js.
const LOOKS = [['#c08a68', '#3a2b20', '#26313d'], ['#8a5a3c', '#191310', '#2b2d30'], ['#d0a07e', '#7a5230', '#4a3b2a']];
function person(b, x, y, z, shirt, seated, kind = MAN, look = 0) {
  const B = bodies()[kind]; if (!B) return; const [skin, hair, legs] = LOOKS[look], color = { [HUE.SHIRT]: shirt, [HUE.SLEEVE]: shirt, [HUE.LEGS]: legs, [HUE.SKIN]: skin, [HUE.HAIR]: hair, [HUE.SHOE]: '#221d1a', [HUE.DARK]: '#120e0c', [HUE.WHITE]: '#d8d2c8', [HUE.LIPS]: '#94584a' };
  for (const p of pieces(B, seated ? { sit: 0.46, legs: [1.42, 1.35], arms: [[0.55, 0.85], [0.75, 0.7]] } : { arms: [[0.42, 0.95], [0.5, 0.8]], legs: [[0.06, 0.02], [-0.05, 0.04]] }, kind === WOMAN ? [SHOW.ALWAYS, SHOW.LONG] : [SHOW.ALWAYS])) b.add(p.geo, color[p.hue] || shirt, x, seated ? y - 0.36 : y, z);
}
// Small gear: cleats for the mooring lines, whip aerials, a coil of rope, and an anchor in its place at both sides of the bow.
const cleat = (b, x, y, z) => { b.box(0.1, 0.1, 0.12, DARK, x, y, z); b.box(0.09, 0.06, 0.36, DARK, x, y + 0.1, z); };
const aerial = (b, x, y, z, h) => b.rod(0.02, [x, y, z], [x * 1.04, y + h, z - h * 0.12], OFF, { seg: 3 });
const coil = (b, x, y, z, r = 0.26) => b.add(new THREE.TorusGeometry(r, 0.06, 3, 9), '#b7a277', x, y + 0.06, z, { rx: Math.PI / 2 });
const anchor = (b, h, t, v, k) => { const q = h.at(t, v); sides(s => { const o = { ry: s * 0.45, rust: 1 }, x = s * (q[0] + 0.06 * k); b.box(0.34 * k, 0.34 * k, 0.5 * k, '#3a4247', s * (q[0] - 0.08 * k), q[1] + 0.35 * k, q[2], o); b.box(0.12 * k, 0.9 * k, 0.14 * k, '#4b5358', x, q[1] - 0.5 * k, q[2], o); b.box(0.14 * k, 0.2 * k, 0.85 * k, '#4b5358', x, q[1] - 0.55 * k, q[2], o); }); };
function lifeboat(b, x, y, z, L = 5) { b.ball(1, ORANGE, x, y, z, { seg: 8, rings: 5, sx: 1.05, sy: 0.95, sz: L / 2 }); b.box(1.9, 0.14, L * 0.92, WHITE, x, y - 0.25, z); for (const k of [-0.3, 0.3]) b.box(0.16, 1.7, 0.16, WHITE, x, y - 0.2, z + L * k); }
function lamps(b, port, mast, stern, k = 1) {                                         // housings; the glow itself is drawn by effects.js
  const lamp = (w, l, c, q, sx = 1) => b.box(w * k, w * k, l * k, c, q[0] * sx, q[1] - w * k / 2, q[2], { glow: 2 });
  lamp(0.16, 0.22, '#c8322a', port); lamp(0.16, 0.22, '#1f9d57', port, -1); lamp(0.15, 0.15, '#fff6dc', mast); lamp(0.14, 0.14, '#fff6dc', stern);
  return { port, mast, stern };
}

const BUILD = {
  motorboat(b) {
    hull(b, { z0: -3.45, z1: 4, beam: 2.9, draft: 0.5, boot: 0.2, rake: 1.25, sternRake: -0.1, sternW: 0.88, full: 0.5, fullW: 0.32, p: 2.3, pw: 1.7, wl: 0.8, wall: 0.1, n: 12, bootColor: '#c9c4b4', under: '#33434e',
      top: t => 0.9 + 0.42 * t * t, bands: [[0, 0.58, WHITE, { rust: 0.7 }], [0.58, 0.86, WHITE, PAINT], [0.86, 1, TEAK]], capColor: TEAK, decks: [[0, 0.6, 0.48, TEAK], [0.6, 1, 0.03, WHITE]], innerColor: CREAM });
    // Foredeck hatch, dash, wrap-around windscreen.
    b.box(0.8, 0.07, 0.8, GLASS, 0, 1.12, 1.95, { rx: -0.05 });
    b.box(1.9, 0.5, 0.45, WHITE, 0, 0.64, 0.8); b.box(1.9, 0.1, 0.5, TEAK, 0, 1.14, 0.8);
    prism(b, plan(2.28, 0.55, 1.35, { cf: 0.45 }), plan(1.9, 0.5, 0.92, { cf: 0.4 }), 1.08, 1.78, '#2c4757', { glow: 0.1 }, '#2c4757');
    b.box(2.0, 0.05, 0.06, STEEL, 0, 1.76, 0.86);
    // Canopy on four posts, slightly crowned.
    sides(s => { for (const z of [-2.35, 0.45]) b.rod(0.035, [s * 1.12, 0.9, z], [s * 1.0, 2.58, z * 0.97], STEEL, { seg: 4 }); });
    prism(b, plan(2.35, -2.6, 0.95, { cf: 0.25, ca: 0.15 }), plan(1.7, -2.4, 0.7, { cf: 0.25, ca: 0.15 }), 2.56, 2.74, WHITE, TRIM); b.box(2.4, 0.09, 3.4, WHITE, 0, 2.5, -0.85);
    // Seats round the cockpit, helm and helmsman.
    sides(s => { b.box(0.46, 0.3, 2.1, CREAM, s * 0.94, 0.5, -1.65); b.box(0.5, 0.1, 2.1, WHITE, s * 0.96, 0.8, -1.65, TRIM); });
    b.box(1.6, 0.36, 0.55, CREAM, 0, 0.44, -2.75); b.box(1.6, 0.1, 0.55, WHITE, 0, 0.8, -2.75, TRIM);
    b.box(0.55, 0.5, 0.5, SEAT, -0.5, 0.44, -0.35); person(b, -0.5, 0.9, -0.3, '#2f5a78', true); b.cyl(0.2, 0.2, 0.05, DARK, -0.5, 1.2, 0.42, { rx: 1.1, seg: 8 });
    // Outboard engine.
    prism(b, plan(0.52, -4.05, -3.4, { cf: 0.1, ca: 0.14 }), plan(0.42, -3.95, -3.45, { cf: 0.1, ca: 0.12 }), 0.85, 1.5, DARK); b.box(0.54, 0.1, 0.62, WHITE, 0, 1.08, -3.72, TRIM); b.box(0.2, 1.3, 0.32, BLACK, 0, -0.45, -3.72);
    rail(b, [[1.0, 1.05, 1.7], [0.72, 1.16, 2.9], [0, 1.25, 3.72], [-0.72, 1.16, 2.9], [-1.0, 1.05, 1.7]], 0.42, { bars: 1, r: 0.026, color: STEEL });
    sides(s => { for (const z of [-2.3, 0.1]) b.cyl(0.13, 0.13, 0.5, '#e9e4d4', s * 1.52, 0.3, z, { seg: 6 }); });
    aerial(b, 0.8, 2.6, 0.2, 1.7); cleat(b, 0, 1.24, 3.05); sides(s => { cleat(b, s * 1.32, 0.92, -2.9); cleat(b, s * 1.3, 0.95, 0.9); }); coil(b, 0.35, 0.47, -1.0, 0.2);
    return { top: 3.3, moor: [1.3, 0.95], ...lamps(b, [1.1, 1.17, 1.5], [0, 2.78, 0.2], [0, 1.0, -3.4], 0.6), smoke: [[0, 1.2, -3.7]] };
  },

  sailboat(b) {
    hull(b, { z0: -5.4, z1: 5.45, beam: 3.4, draft: 0.7, boot: 0.16, rake: 1.5, sternRake: 0.55, sternW: 0.68, full: 0.42, fullW: 0.3, p: 2.05, pw: 1.7, wl: 0.86, wall: 0.1, n: 13, bootColor: LIVERIES[0], under: '#2d3a44',
      top: t => 1.08 + 0.32 * t * t + 0.06 * (1 - t) ** 2, bands: [[0, 0.7, WHITE, { rust: 0.6 }], [0.7, 0.86, WHITE, TRIM], [0.86, 1, WHITE]], capColor: TEAK, decks: [[0, 0.32, 0.42, TEAK], [0.32, 1, 0.05, CREAM]] });
    house(b, { w: 2.1, z0: -1.9, z1: 2.5, y: 1.05, h: 0.56, cf: 0.5, rf: 0.9, taper: 0.14, band: [0.28, 0.78] }); b.box(0.7, 0.08, 0.8, GLASS, 0, 1.6, 0.4); b.box(0.5, 0.07, 0.5, GLASS, 0, 1.18, 3.3);
    // Spray hood, cockpit coamings, wheel.
    b.add(new THREE.SphereGeometry(1, 10, 5, 0, Math.PI, 0, Math.PI / 2), WHITE, 0, 1.5, -1.95, { sx: 1.02, sy: 0.8, sz: 0.95, paint: 1 });
    sides(s => { b.box(0.2, 0.32, 2.7, WHITE, s * 1.12, 1.0, -3.45); b.box(0.5, 0.35, 2.4, TEAK, s * 0.8, 0.66, -3.4); });
    b.box(0.22, 0.8, 0.22, WHITE, 0, 0.7, -4.1); b.add(new THREE.TorusGeometry(0.42, 0.03, 4, 12), STEEL, 0, 1.55, -4.24);
    person(b, 0.1, 0.72, -4.7, '#b0453a', false, WOMAN, 2);
    // Mast, boom with the furled mainsail under its cover, furled jib on the forestay, standing rigging.
    b.cyl(0.07, 0.1, 12.4, OFF, 0, 1.4, 0.9, { seg: 6 }); sides(s => { b.rod(0.03, [0, 5.4, 0.9], [s * 1.0, 5.3, 0.8], OFF, { seg: 3 }); b.rod(0.03, [0, 9.2, 0.9], [s * 0.75, 9.1, 0.8], OFF, { seg: 3 });
      b.rod(0.014, [s * 1.55, 1.2, 0.7], [s * 1.0, 5.3, 0.8], STEEL, { seg: 3 }); b.rod(0.014, [s * 1.0, 5.3, 0.8], [s * 0.75, 9.1, 0.8], STEEL, { seg: 3 }); b.rod(0.014, [s * 0.75, 9.1, 0.8], [0, 13.5, 0.9], STEEL, { seg: 3 }); });
    b.rod(0.06, [0, 2.65, 0.8], [0, 2.6, -4.0], OFF); b.add(new THREE.CylinderGeometry(0.13, 0.25, 4.5, 8), WHITE, 0, 2.86, -1.55, { rx: -Math.PI / 2, paint: 1 });
    b.rod(0.085, [0, 1.6, 5.05], [0, 11.6, 1.25], WHITE, { seg: 6 }); b.rod(0.014, [0, 11.6, 1.25], [0, 13.7, 0.92], STEEL, { seg: 3 }); b.rod(0.014, [0, 13.7, 0.9], [0, 1.2, -5.3], STEEL, { seg: 3 });
    rail(b, [[0.62, 1.32, 4.3], [0, 1.4, 5.3], [-0.62, 1.32, 4.3]], 0.6, { bars: 1, r: 0.025, color: STEEL }); rail(b, [[1.12, 1.14, -4.2], [1.05, 1.14, -5.2], [-1.05, 1.14, -5.2], [-1.12, 1.14, -4.2]], 0.6, { bars: 1, r: 0.025, color: STEEL });
    sides(s => { rail(b, [[s * 1.12, 1.14, -4.2], [s * 1.62, 1.12, -1.2], [s * 1.5, 1.18, 1.6], [s * 0.62, 1.32, 4.3]], 0.58, { bars: 1, r: 0.015, color: STEEL }); b.cyl(0.14, 0.14, 0.55, WHITE, s * 1.78, 0.35, -0.6, { seg: 6, paint: 1 }); });
    b.box(0.16, 1.1, 1.5, '#2d3a44', 0, -1.6, 0); b.box(0.1, 1.2, 0.5, '#2d3a44', 0, -0.9, -4.6);
    sides(s => { b.cyl(0.08, 0.11, 0.2, STEEL, s * 1.12, 1.32, -3.0, { seg: 7 }); cleat(b, s * 0.6, 1.33, 4.0); cleat(b, s * 1.05, 1.1, -4.9); }); coil(b, 0.5, 1.2, 3.6, 0.22);
    return { top: 14.2, moor: [1.42, 1.15], ...lamps(b, [0.42, 1.62, 4.55], [0, 13.95, 0.9], [0, 1.35, -5.3], 0.6), smoke: [[0, 1.4, -2.5]] };
  },

  fishing(b) {
    const h = hull(b, { z0: -6.3, z1: 6.5, beam: 4.4, draft: 1, boot: 0.28, rake: 1.5, sternRake: 0.1, sternW: 0.86, full: 0.55, fullW: 0.42, p: 2.4, pw: 1.8, wl: 0.88, wall: 0.13, n: 13, bootColor: WHITE,
      top: t => 1.55 + 1.15 * t ** 2.6 + 0.08 * (1 - t) ** 2, bands: [[0, 0.8, WHITE, PAINT], [0.8, 0.9, WHITE, RUST], [0.9, 1, WHITE, PAINT]], capColor: PLANK, decks: [[0, 0.74, 0.72, PLANK], [0.74, 1, 0.32, PLANK]] });
    sides(s => b.rod(0.09, [s * 2.2, 1.38, -5.9], [s * 2.2, 1.42, 1.2], RUBBER, { seg: 5 }));
    // Wheelhouse well forward.
    house(b, { w: 2.8, z0: 0.5, z1: 3.5, y: 0.95, h: 2.65, cf: 0.85, rf: -0.25, ra: 0.1, taper: 0.08, band: [0.56, 0.86], posts: 3, roof: [0.22, 0.14, WHITE, TRIM], o: { rust: 0.5 } });
    b.box(0.8, 1.75, 0.06, '#6d4b2f', 0.6, 0.9, 0.49); b.box(1.2, 0.35, 0.9, WHITE, 0, 3.74, 1.6); b.cyl(0.13, 0.13, 1.5, DARK, -1.15, 3.7, 0.9, { seg: 7 }); b.cyl(0.4, 0.4, 0.28, WHITE, 0.55, 4.1, 1.7, { seg: 8 });
    // Mast with derrick, aft gantry with blocks, net drum with nets.
    b.cyl(0.07, 0.1, 3.8, WHITE, 0, 3.7, 1.0, { seg: 6 }); b.rod(0.03, [-0.8, 6.4, 1], [0.8, 6.4, 1], WHITE, { seg: 4 }); b.rod(0.055, [0, 4.1, 0.75], [0, 5.9, -3.6], YELLOW, { seg: 5 }); b.rod(0.018, [0, 7.4, 1], [0, 5.9, -3.6], DARK, { seg: 3 }); b.rod(0.018, [0, 7.4, 1], [0, 2.7, 6.3], DARK, { seg: 3 });
    sides(s => { b.rod(0.1, [s * 1.75, 0.9, -5.0], [s * 1.35, 4.0, -5.5], YELLOW, { seg: 6 }); b.rod(0.07, [s * 1.7, 0.9, -3.7], [s * 1.38, 3.6, -5.35], YELLOW, { seg: 5 }); b.cyl(0.18, 0.18, 0.14, DARK, s * 0.9, 3.55, -5.5, { rz: Math.PI / 2, seg: 8 }); });
    b.rod(0.11, [-1.45, 4.0, -5.5], [1.45, 4.0, -5.5], YELLOW, { seg: 6 });
    b.add(new THREE.CylinderGeometry(0.62, 0.62, 2.0, 10), '#3f8a72', 0, 1.65, -3.5, { rz: Math.PI / 2 }); sides(s => { b.add(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 10), DARK, s * 1.08, 1.65, -3.5, { rz: Math.PI / 2 }); b.box(0.14, 0.8, 0.5, DARK, s * 1.24, 0.85, -3.5); });
    b.box(2.0, 0.24, 1.0, '#3f8a72', 0, 0.86, -5.2, { ry: 0.1 }); b.ball(0.2, ORANGE, 0.6, 1.2, -5.1, { seg: 6, rings: 4 }); b.ball(0.2, ORANGE, -0.4, 1.2, -5.3, { seg: 6, rings: 4 });
    // Catch boxes, hatch, crewman.
    b.box(1.5, 0.35, 1.3, OFF, 0, 0.85, -1.5); for (const [x, z, k, c] of [[-1.4, -1.0, 0, '#3b7fa8'], [-1.4, -1.0, 1, ORANGE], [-1.35, -2.0, 0, '#3b7fa8'], [1.4, -0.7, 0, ORANGE], [1.4, -1.5, 0, '#3b7fa8'], [1.4, -1.5, 1, '#3b7fa8']]) b.box(0.78, 0.34, 0.62, c, x, 0.86 + k * 0.36, z);
    person(b, 0.95, 0.86, -2.35, YELLOW, false, MAN, 1);
    sides(s => { for (const z of [-3.6, 0.6]) b.add(new THREE.TorusGeometry(0.3, 0.12, 5, 8), RUBBER, s * 2.24, 0.75, z, { ry: Math.PI / 2 }); });
    rail(b, [[1.2, 2.1, 4.1], [0.75, 2.4, 5.5], [0, 2.65, 6.3], [-0.75, 2.4, 5.5], [-1.2, 2.1, 4.1]], 0.55, { bars: 1, r: 0.03 });
    b.box(0.3, 0.2, 0.16, '#fff6dc', 0, 3.75, -5.62, { glow: 1.6 });
    anchor(b, h, 0.93, 0.72, 0.75); for (const [x, z, L] of [[1.1, 1.2, 2.6], [-1.1, 2.6, 2.2]]) aerial(b, x, 3.7, z, L); coil(b, -0.9, 0.86, -2.9, 0.34); coil(b, -0.9, 0.98, -2.9, 0.28); sides(s => { cleat(b, s * 1.0, 2.35, 4.9); cleat(b, s * 1.76, 1.6, -5.6); });
    return { top: 7.9, moor: [2.55, 1.7], ...lamps(b, [1.62, 3.0, 2.4], [0, 7.55, 1.0], [0, 4.22, -5.5]), smoke: [[-1.15, 5.3, 0.9]] };
  },

  tug(b) {
    const h = hull(b, { z0: -7.8, z1: 7.7, beam: 5.7, draft: 1.6, boot: 0.35, rake: 0.7, sternRake: 0.35, sternW: 0.8, full: 0.62, fullW: 0.5, p: 2.8, pw: 2.3, wl: 0.9, wall: 0.2, n: 14, bootColor: WHITE,
      top: t => 1.75 + 1.75 * smooth((t - 0.42) / 0.55), bands: [[0, 0.5, '#23282c', RUST], [0.5, 0.78, WHITE, PAINT], [0.78, 1, RUBBER]], capColor: RUBBER, decks: [[0, 0.5, 0.75, RED_DECK], [0.5, 1, 0.8, RED_DECK]], innerColor: CREAM });
    // Rubber bow fender and tyres along the sides.
    for (const [t, v] of [[0.985, 0.88], [0.985, 0.6]]) { const q = h.at(t, v); b.add(new THREE.SphereGeometry(0.62, 9, 6), RUBBER, 0, q[1], q[2] - 0.05, { sx: 1.7, sy: 0.62, sz: 0.85 }); }
    for (const t of [0.1, 0.23, 0.36, 0.5, 0.64, 0.78]) { const q = h.at(t, 0.55); sides(s => b.add(new THREE.TorusGeometry(0.42, 0.17, 5, 9), RUBBER, s * (q[0] + 0.08), q[1] + 0.1, q[2], { ry: Math.PI / 2 - s * (t > 0.7 ? 0.45 : 0) })); }
    // Deckhouse, tall bridge with all-round windows, twin funnels.
    house(b, { w: 4.0, z0: -1.4, z1: 4.8, y: 1.3, h: 2.5, color: CREAM, cf: 0.9, ca: 0.4, taper: 0.06, roof: [0.25, 0.14, OFF], o: { rust: 0.6 } }); windows(b, 2.0, 2.45, -0.4, 3.3, 4, 0.55, 0.55, 3, 0.8);
    house(b, { w: 3.3, z0: 0.7, z1: 4.2, y: 3.94, h: 2.55, color: CREAM, cf: 0.7, ca: 0.45, rf: -0.3, ra: -0.1, taper: -0.08, band: [0.42, 0.86], posts: 3, roof: [0.3, 0.16, WHITE, TRIM], o: { rust: 0.3 } });
    rail(b, [[2.15, 3.94, 4.0], [2.15, 3.94, -1.2], [-2.15, 3.94, -1.2], [-2.15, 3.94, 4.0]], 0.9, { r: 0.035 });
    sides(s => { b.cyl(0.42, 0.5, 2.7, WHITE, s * 1.35, 3.9, -0.65, { seg: 9, paint: 1 }); b.cyl(0.44, 0.44, 0.3, WHITE, s * 1.35, 5.5, -0.65, { seg: 9 }); b.cyl(0.43, 0.43, 0.55, BLACK, s * 1.35, 6.5, -0.65, { seg: 9 }); });
    b.cyl(0.09, 0.14, 3.6, WHITE, 0, 6.6, 1.7, { seg: 6 }); b.rod(0.05, [-1, 8.6, 1.7], [1, 8.6, 1.7], WHITE, { seg: 4 }); b.box(1.5, 0.14, 0.24, WHITE, 0, 7.7, 2.0); b.cyl(0.22, 0.22, 0.4, '#d8a02a', 0.95, 6.66, 3.2, { seg: 7, rx: Math.PI / 2 }); b.cyl(0.22, 0.22, 0.4, '#d8a02a', -0.95, 6.66, 3.2, { seg: 7, rx: Math.PI / 2 });
    // Towing winch, tow bar, bitts, bow winch.
    b.add(new THREE.CylinderGeometry(0.62, 0.62, 1.7, 10), '#b99b63', 0, 1.85, -2.7, { rz: Math.PI / 2 }); sides(s => { b.add(new THREE.CylinderGeometry(0.86, 0.86, 0.14, 10), DARK, s * 0.95, 1.85, -2.7, { rz: Math.PI / 2 }); b.cyl(0.16, 0.16, 0.8, DARK, s * 1.9, 1.0, -6.6, { seg: 6 }); b.rod(0.09, [s * 1.9, 1.05, -5.1], [s * 1.2, 2.5, -5.1], YELLOW, { seg: 5 }); });
    b.rod(0.09, [-1.2, 2.5, -5.1], [1.2, 2.5, -5.1], YELLOW, { seg: 5 }); b.cyl(0.4, 0.4, 0.3, '#b99b63', 0, 1.02, -4.0, { seg: 8 }); b.add(new THREE.CylinderGeometry(0.4, 0.4, 1.3, 8), DARK, 0, 3.1, 5.9, { rz: Math.PI / 2 });
    sides(s => b.add(new THREE.TorusGeometry(0.32, 0.09, 4, 9), ORANGE, s * 2.04, 3.0, -0.95, { ry: Math.PI / 2 }));
    anchor(b, h, 0.9, 0.7, 0.9); for (const x of [1.3, -1.3]) aerial(b, x, 6.6, 1.2, 2.8); coil(b, 1.2, 1.02, -5.9, 0.45); coil(b, 1.2, 1.14, -5.9, 0.38);
    return { top: 10.7, moor: [3.5, 1.8], ...lamps(b, [1.75, 5.0, 3.2], [0, 10.3, 1.7], [0, 4.3, -1.55]), smoke: [[1.35, 7.2, -0.65], [-1.35, 7.2, -0.65]] };
  },

  yacht(b) {
    const h = hull(b, { z0: -11.2, z1: 12, beam: 6, draft: 1.2, boot: 0.22, rake: 3.4, sternRake: -0.2, sternW: 0.88, full: 0.45, fullW: 0.3, p: 2.15, pw: 1.7, wl: 0.84, wall: 0.12, n: 15, bootColor: DARK, under: '#2a3b49',
      top: t => 2.0 + 1.35 * smooth(t / 0.9), bands: [[0, 0.62, WHITE, TRIM], [0.62, 0.7, '#d9b45c'], [0.7, 1, WHITE]], capColor: WHITE, decks: [[0, 0.3, 0.55, TEAK], [0.3, 1, 0.35, TEAK]], innerColor: WHITE });
    b.box(4.7, 0.2, 1.5, TEAK, 0, 0.42, -11.45); b.box(4.75, 0.16, 1.54, WHITE, 0, 0.28, -11.45);
    sides(s => { b.box(0.8, 0.5, 1.0, WHITE, s * 1.9, 0.6, -10.95); });
    { const g = new Quads(); for (const t of [0.42, 0.48, 0.54, 0.6, 0.66]) sides(s => { const q = (u, v) => { const r = h.at(u, v); return [s * (r[0] + 0.03), r[1], r[2]]; }; g.quad(q(t, 0.34), q(t + 0.042, 0.34), q(t + 0.042, 0.55), q(t, 0.55), [s, 0, 0]); }); g.into(b, GLASS, LIT); }
    // Main saloon, upper deck, fly bridge: each shorter and more raked than the one below.
    house(b, { w: 4.5, z0: -5.4, z1: 6.2, y: 2.05, h: 2.05, cf: 2.0, rf: 2.0, ra: -0.3, taper: 0.18, band: [0.36, 0.84] });
    { const r = plan(5.2, -8.6, 4.5, { cf: 1.3, ca: 0.4 }); prism(b, r, plan(5.0, -8.8, 4.3, { cf: 1.3, ca: 0.4 }), 4.1, 4.34, WHITE, {}, TEAK); }
    house(b, { w: 4.0, z0: -4.2, z1: 3.7, y: 4.34, h: 2.1, cf: 1.0, rf: 2.0, ra: -0.2, taper: 0.2, band: [0.28, 0.84] });
    { const r = plan(4.2, -6.4, 2.2, { cf: 1.0, ca: 0.4 }); prism(b, r, plan(4.0, -6.6, 2.0, { cf: 1.0, ca: 0.4 }), 6.44, 6.66, WHITE, {}, TEAK); }
    prism(b, plan(3.3, 0.5, 2.1, { cf: 0.8 }), plan(2.9, 0.1, 1.2, { cf: 0.7 }), 6.66, 7.35, GLASS, { glow: 0.2 }, GLASS); b.box(1.8, 0.75, 0.5, WHITE, 0, 6.66, 0.4);
    sides(s => { prism(b, plan(0.24, -3.6, -2.2).map(q => [q[0] + s * 1.75, q[1]]), plan(0.2, -2.9, -2.0).map(q => [q[0] + s * 1.5, q[1]]), 6.6, 8.5, WHITE); b.rod(0.05, [s * 1.45, 6.6, 0.6], [s * 1.35, 8.5, 0.2], WHITE, { seg: 4 }); });
    prism(b, plan(3.5, -3.4, 0.9, { cf: 0.8, ca: 0.3 }), plan(3.1, -3.2, 0.5, { cf: 0.8, ca: 0.3 }), 8.5, 8.68, WHITE, TRIM); b.cyl(0.06, 0.1, 1.5, WHITE, 0, 8.68, -2.2, { seg: 5 }); b.ball(0.42, WHITE, 0.95, 8.95, -2.3, { seg: 8, rings: 6 }); b.ball(0.42, WHITE, -0.95, 8.95, -2.3, { seg: 8, rings: 6 }); b.box(1.3, 0.12, 0.2, WHITE, 0, 9.4, -2.1);
    // Aft decks: sofas, table, loungers, tender on the boat deck.
    b.box(3.4, 0.45, 0.8, WHITE, 0, 1.45, -9.6); b.box(3.2, 0.14, 0.7, WHITE, 0, 1.9, -9.6, TRIM); b.cyl(0.7, 0.7, 0.08, TEAK, 0, 2.15, -8.2, { seg: 10 }); b.cyl(0.1, 0.1, 0.7, STEEL, 0, 1.45, -8.2, { seg: 5 });
    b.ball(1, '#e9e6dc', -0.5, 4.75, -7.2, { seg: 8, rings: 5, sx: 1.5, sy: 0.42, sz: 0.7 }); b.box(1.6, 0.15, 0.6, DARK, -0.5, 5.0, -7.2); sides(s => b.box(0.75, 0.24, 1.8, CREAM, s * 0.95, 6.66, -4.9));
    b.box(2.4, 0.3, 1.8, WHITE, 0, 2.85, 7.6, { rx: -0.03 }); b.box(2.2, 0.12, 1.6, CREAM, 0, 3.14, 7.6, { rx: -0.03 });
    rail(b, [[2.2, 3.05, 6.4], [1.5, 3.25, 9.2], [0, 3.35, 11.6], [-1.5, 3.25, 9.2], [-2.2, 3.05, 6.4]], 0.7, { bars: 1, r: 0.03, color: STEEL }); rail(b, [[2.45, 4.34, -4.4], [2.45, 4.34, -8.5], [-2.45, 4.34, -8.5], [-2.45, 4.34, -4.4]], 0.85, { bars: 1, r: 0.03, color: STEEL });
    rail(b, [[1.95, 6.66, -3.8], [1.95, 6.66, -6.3], [-1.95, 6.66, -6.3], [-1.95, 6.66, -3.8]], 0.8, { bars: 1, r: 0.03, color: STEEL });
    anchor(b, h, 0.93, 0.80, 0.8); for (const x of [0.55, -0.55]) aerial(b, x, 8.7, -2.6, 2.4); sides(s => { cleat(b, s * 1.4, 3.15, 9.0); cleat(b, s * 2.42, 2.0, -9.8); });
    return { top: 10.6, moor: [3.3, 2.1], ...lamps(b, [2.05, 5.0, 1.8], [0, 10.25, -2.2], [0, 4.2, -8.85]), smoke: [[0, 2.0, -9]] };
  },

  ferry(b) {
    const h = hull(b, { z0: -20.6, z1: 21, beam: 11, draft: 2.4, boot: 0.5, rake: 3.2, sternRake: 0.5, sternW: 0.94, full: 0.72, fullW: 0.56, p: 2.6, pw: 1.9, wl: 0.9, wall: 0.22, n: 15, bootColor: WHITE,
      top: t => 4.1 + 1.5 * smooth((t - 0.72) / 0.26), bands: [[0, 0.8, WHITE, PAINT], [0.8, 0.9, WHITE, RUST], [0.9, 1, WHITE, PAINT]], capColor: WHITE, decks: [[0, 0.8, 0.12, GREEN_DECK], [0.8, 1, 0.9, GREEN_DECK]] });
    b.box(7.4, 3.0, 0.24, '#5c666b', 0, 1.0, -20.62); for (const x of [-2.4, 0, 2.4]) b.box(0.25, 2.8, 0.14, DARK, x, 1.1, -20.8); sides(s => b.rod(0.08, [s * 3.5, 3.8, -20.7], [s * 3.5, 6.2, -19.4], YELLOW, { seg: 4 }));
    // Car deck: open sides with stout pillars, cars inside.
    b.box(10.3, 0.3, 32, WHITE, 0, 6.75, -3.2); house(b, { w: 10.3, z0: 6.5, z1: 13.4, y: 4.05, h: 2.72, cf: 2.4, o: { rust: 0.4 } }); b.box(10.3, 2.75, 3.0, WHITE, 0, 4.02, -17.9, { rust: 0.4 });
    b.box(7.4, 2.75, 23, '#39434a', 0, 4.02, -5); for (let i = 0; i < 6; i++) b.box(10.2, 2.75, 0.55, WHITE, 0, 4.02, -15 + i * 4.2, { rust: 0.5 });
    for (let i = 0; i < 10; i++) { const z = -14.5 + (i >> 1) * 4.2 + 1.7, x = i % 2 ? 4.45 : -4.45, c = ['#b84a3a', '#c9ccce', '#2f5a86', '#d7b24a', '#59646b'][Math.floor(hash(i + 3) * 5)]; b.box(1.25, 0.65, 3.0, c, x, 4.15, z); b.box(1.1, 0.5, 1.6, GLASS, x, 4.8, z - 0.1); }
    // Passenger deck with a long window row, open upper deck, full-width bridge with wings.
    house(b, { w: 10.3, z0: -16.4, z1: 13.4, y: 7.05, h: 2.6, cf: 2.4, rf: 0.5, o: { rust: 0.2 } }); windows(b, 5.18, 7.95, -15, 9.6, 17, 1.05, 0.95, 5, 0.85); windowsFront(b, 7.95, 13.3, -1.9, 1.9, 3, 1.2, 0.95); windowsFront(b, 7.9, -16.43, -3.6, 3.6, 5, 1.0, 1.0, -1);
    { const r = plan(10.45, -16.5, 13.5, { cf: 2.4 }); prism(b, r, r, 7.02, 7.36, WHITE, TRIM); } { const r = plan(10.9, -18.6, 13.6, { cf: 2.4 }); prism(b, r, r, 9.65, 9.87, WHITE, {}, GREEN_DECK); }
    house(b, { w: 7.2, z0: -4.5, z1: 8.4, y: 9.87, h: 2.4, cf: 0.4, ca: 0.4, roof: [0.25, 0.16, OFF] }); windows(b, 3.63, 10.75, -3.3, 5.6, 7, 0.9, 0.85, 9, 0.7);
    house(b, { w: 9.4, z0: 6.6, z1: 11.6, y: 9.87, h: 2.55, cf: 1.4, rf: -0.35, taper: -0.05, band: [0.42, 0.84], posts: 4, roof: [0.3, 0.2, WHITE, TRIM] }); b.box(12.0 - 1.2, 1.1, 1.5, WHITE, 0, 9.87, 8.6); b.box(10.9, 0.14, 1.7, WHITE, 0, 12.4, 8.6);
    sides(s => {                                                               // twin funnels, lifeboats, benches
      prism(b, plan(1.9, -10.4, -6.8, { cf: 0.5, ca: 0.5 }).map(q => [q[0] + s * 3.3, q[1]]), plan(1.6, -10.6, -7.6, { cf: 0.45, ca: 0.45 }).map(q => [q[0] + s * 3.3, q[1]]), 9.8, 14.2, WHITE, TRIM); b.box(1.72, 0.7, 2.94, WHITE, s * 3.3, 12.5, -9.02); b.box(1.5, 0.6, 2.7, BLACK, s * 3.3, 14.2, -9.1);
      lifeboat(b, s * 4.75, 11.2, -1.2, 5.2); for (let i = 0; i < 3; i++) b.box(3.0, 0.5, 0.6, ORANGE, s * 2.4, 9.87, -12.6 - i * 1.8);
      rail(b, [[s * 5.35, 9.87, 5.8], [s * 5.35, 9.87, -4.8], [s * 5.35, 9.87, -11.5], [s * 5.35, 9.87, -18.4]], 1.05, { r: 0.05 }); });
    rail(b, [[5.35, 9.87, -18.4], [0, 9.87, -18.4], [-5.35, 9.87, -18.4]], 1.05, { r: 0.05 });
    b.cyl(0.12, 0.2, 5, WHITE, 0, 12.4, 6.5, { seg: 6 }); b.box(2.6, 0.16, 0.3, WHITE, 0, 14.6, 6.8); b.rod(0.07, [-1.6, 15.9, 6.5], [1.6, 15.9, 6.5], WHITE, { seg: 4 }); b.ball(0.6, WHITE, 1.9, 13.2, 6.4, { seg: 8, rings: 6 });
    b.add(new THREE.CylinderGeometry(0.5, 0.5, 2.6, 8), DARK, 0, 5.2, 17.2, { rz: Math.PI / 2 }); b.cyl(0.08, 0.12, 3.4, WHITE, 0, 4.8, 19.2, { seg: 5 });
    anchor(b, h, 0.93, 0.62, 1.5); for (const x of [3.6, -3.6]) aerial(b, x, 12.6, 9.5, 3.6); for (const z of [-14.4, -5.6]) b.cyl(0.3, 0.3, 0.9, OFF, 0, 9.87, z, { seg: 7 });
    return { top: 18.4, moor: [5.6, 4.2], stand: [4.2, 16.4, 1.5], ...lamps(b, [5.45, 11.2, 8.8], [0, 17.5, 6.5], [0, 10.9, -18.5]), smoke: [[3.3, 15, -9.1], [-3.3, 15, -9.1]] };
  },

  liner(b) {
    const h = hull(b, { z0: -28.4, z1: 29, beam: 12, draft: 2.8, boot: 0.6, rake: 6.5, sternRake: 2.2, sternW: 0.72, full: 0.5, fullW: 0.36, p: 2.2, pw: 1.75, wl: 0.9, wall: 0.2, n: 18, bootColor: '#b0352a',
      top: t => 5.2 + 2.0 * smooth((t - 0.55) / 0.42) + 0.5 * (1 - smooth(t / 0.2)), bands: [[0, 0.74, WHITE, PAINT], [0.74, 0.79, YELLOW], [0.79, 1, WHITE, RUST]], capColor: WHITE, decks: [[0, 0.74, 0.1, TEAK], [0.74, 1, 0.8, TEAK]], innerColor: WHITE });
    windows(b, 5.92, 2.4, -17, 6, 20, 0.5, 0.5, 11, 0.6);
    // Five stacked decks, stepped fore and aft, balconies along the sides.
    const D = [[11.2, -23.5, 17.4], [11.2, -21.6, 16.4], [11.0, -19.4, 15.2], [10.6, -16.8, 14.0]];
    D.forEach(([w, a, f], i) => {
      const y = 5.2 + i * 2.6; const cf = i ? 1.6 : 3; house(b, { w, z0: a, z1: f - 1.6, y, h: 2.4, cf, arc: 1.4, rf: 0.5 }); { const r = plan(w + 0.5, a - 1.9, f - 1.3, { cf, arc: 1.4 }); prism(b, r, r, y + 2.4, y + 2.6, WHITE, {}, TEAK); }
      if (i === 0) windows(b, w / 2 + 0.03, y + 0.7, a + 1.5, f - 5, 26, 0.85, 0.95, 21, 0.75); else if (i === 1) windows(b, w / 2 + 0.03, y + 0.9, a + 1.5, f - 5, 14, 1.5, 0.9, 25, 0.7);
      else { windows(b, w / 2 + 0.03, y + 0.35, a + 1.2, f - 5.2, 17, 1.35, 1.75, 30 + i, 0.6); sides(s => b.box(0.1, 0.8, f - a - 6, '#7fa3b4', s * (w / 2 + 0.3), y + 0.05, (a + f) / 2 - 1.6)); }
      windowsFront(b, y + 0.8, f - 0.33, -1.5, 1.5, 3, 1.0, 0.8);
      rail(b, [[-w / 2 - 0.1, y + 2.6, a + 1.5], [-w / 2 - 0.1, y + 2.6, a - 1.7], [w / 2 + 0.1, y + 2.6, a - 1.7], [w / 2 + 0.1, y + 2.6, a + 1.5]], 0.95, { r: 0.045 });
    });
    for (const z of [-15.5, -9.3, -3.1, 3.1, 9.3]) sides(s => lifeboat(b, s * 6.0, 9.35, z, 4.9));
    // Bridge with wings, top deck: pool, screens, raked funnel, mast.
    house(b, { w: 11.4, z0: 8.2, z1: 11.0, y: 15.6, h: 2.3, cf: 1.2, arc: 1.1, rf: -0.3, band: [0.34, 0.8], posts: 3, roof: [0.25, 0.2, WHITE] }); b.box(12.6 - 0.8, 1.0, 1.3, WHITE, 0, 15.6, 9.8); house(b, { w: 8.6, z0: -5.5, z1: 8.2, y: 15.6, h: 2.2, band: [0.25, 0.8], posts: 7, roof: [0.3, 0.18, WHITE] });
    b.box(6.4, 0.5, 7.6, WHITE, 0, 15.6, -12.4); b.box(5.2, 0.06, 6.2, '#49b3cf', 0, 16.08, -12.4, { glow: 0.5 }); sides(s => { for (let i = 0; i < 6; i++) b.box(0.7, 0.24, 1.6, i % 2 ? WHITE : ORANGE, s * 4.3, 15.62, -15.2 + i * 1.5); });
    prism(b, plan(3.6, -5.6, 0.2, { cf: 1.2, ca: 1.0 }), plan(3.0, -8.2, -3.4, { cf: 1.0, ca: 0.9 }), 17.9, 23.4, WHITE, TRIM, DARK); prism(b, plan(3.42, -7.1, -1.6, { cf: 1.15, ca: 0.98 }), plan(3.33, -7.5, -2.15, { cf: 1.12, ca: 0.97 }), 20.6, 21.6, WHITE, {}, null);
    { const r = plan(4.2, -9.4, -2.6, { cf: 1.0, ca: 1.0 }); prism(b, r, r, 23.4, 23.7, BLACK); }
    b.cyl(0.12, 0.24, 5.2, WHITE, 0, 18.1, 7.4, { seg: 6 }); b.box(3, 0.18, 0.3, WHITE, 0, 20.6, 7.7); b.rod(0.08, [-1.8, 22, 7.4], [1.8, 22, 7.4], WHITE, { seg: 4 }); sides(s => b.ball(0.85, WHITE, s * 2.9, 18.8, 5.4, { seg: 8, rings: 6 }));
    b.box(2.6, 0.7, 1.6, WHITE, 0, 6.2, 21.5); b.cyl(0.1, 0.14, 3.6, WHITE, 0, 6.6, 26.2, { seg: 5 }); b.box(0.2, 1.4, 1.9, WHITE, 0, 7.4, -27.9, TRIM); b.cyl(0.05, 0.05, 2.4, WHITE, 0, 5.7, -27.9, { seg: 4 });
    anchor(b, h, 0.92, 0.55, 1.7); for (const x of [3.8, -3.8]) aerial(b, x, 18.1, 6.5, 4);
    return { top: 25, moor: [7.2, 5.6], stand: [4.4, 22, 3], ...lamps(b, [5.95, 16.8, 9.8], [0, 23.3, 7.4], [0, 8.2, -25.3]), smoke: [[0, 24, -6]] };
  },

  cargo(b) {
    const h = hull(b, { z0: -33.4, z1: 33.2, beam: 13, draft: 3.2, boot: 0.9, rake: 3.8, sternRake: 2.4, sternW: 0.74, full: 0.82, fullW: 0.66, p: 2.6, pw: 2.0, wl: 0.94, wall: 0.2, n: 18, bootColor: '#d8d4c6',
      top: t => 5.0 + 2.3 * smooth((t - 0.86) / 0.04) + 0.5 * clamp01((t - 0.9) * 10), bands: [[0, 0.93, WHITE, PAINT], [0.93, 1, WHITE, RUST]], capColor: WHITE, decks: [[0, 0.87, 0.75, RED_DECK], [0.87, 1, 0.85, RED_DECK]], innerColor: '#9b5e4e' });
    b.ball(1, UNDER, 0, -1.55, 30.4, { seg: 10, rings: 7, sx: 1.35, sy: 1.5, sz: 3.6 });
    // Three holds with coamings and hatch covers; walkways between them.
    for (const z of CARGO.holds) { b.box(10.9, 0.95, 12.9, OFF, 0, 4.25, z, RUST); b.box(10.6, 0.28, 12.6, GREEN_DECK, 0, 5.2, z); for (const k of [-3.2, 0, 3.2]) b.box(10.7, 0.08, 0.14, DARK, 0, 5.47, z + k); sides(s => { for (let i = 0; i < 5; i++) b.box(0.16, 0.9, 0.3, STEEL, s * 5.5, 4.27, z - 5 + i * 2.5, RUST); }); }
    // Two deck cranes with their jibs stowed over the hatches.
    for (const z of CARGO.cranes) {
      b.cyl(0.78, 0.95, 8.2, YELLOW, 0, 4.2, z, { seg: 10, rust: 0.6 }); b.cyl(1.15, 1.0, 0.5, DARK, 0, 12.4, z, { seg: 10 }); b.box(2.3, 2.5, 2.5, YELLOW, 0, 12.9, z - 0.2, { rust: 0.5 }); b.box(1.5, 1.0, 0.1, GLASS, 0, 13.9, z + 1.1, LIT);
      sides(s => { b.rod(0.17, [s * 0.75, 13.2, z + 1.0], [s * 0.3, 12.2, z + 12.6], YELLOW, { seg: 4 }); b.rod(0.05, [s * 0.4, 16.2, z - 0.3], [s * 0.3, 12.3, z + 12.4], DARK, { seg: 3 }); }); for (let i = 1; i < 6; i++) b.box(1.5 - i * 0.16, 0.12, 0.12, YELLOW, 0, 13.0 - i * 0.18, z + 1 + i * 2);
      b.rod(0.12, [0, 15.3, z - 0.8], [0, 16.3, z - 0.3], YELLOW, { seg: 4 }); b.box(0.5, 0.7, 0.5, DARK, 0, 11.4, z + 12.4);
    }
    // Aft accommodation block with bridge wings, funnel, free-fall lifeboat.
    house(b, { w: 11.2, z0: -29.2, z1: -18.6, y: 4.2, h: 2.7, o: { rust: 0.5 } }); windows(b, 5.63, 5.2, -28, -20, 6, 0.7, 0.8, 41, 0.5);
    for (let i = 0; i < 4; i++) { const y = 6.9 + i * 2.6; house(b, { w: 9.8, z0: -27.2, z1: -18.9, y, h: 2.6, o: { rust: 0.35 } }); b.box(10.6, 0.16, 9.4, OFF, 0, y, -23.1); windows(b, 4.93, y + 0.95, -26, -20.2, 5, 0.75, 0.85, 50 + i, 0.55); windowsFront(b, y + 0.95, -18.87, -3.6, 3.6, 5, 0.75, 0.85, 1, i % 2 ? DIM : LIT); }
    house(b, { w: 10.4, z0: -25.2, z1: -18.6, y: 17.3, h: 2.6, cf: 0.8, rf: -0.35, band: [0.42, 0.84], posts: 4, roof: [0.3, 0.2, WHITE, TRIM] }); b.box(13, 0.2, 2.2, OFF, 0, 17.2, -19.9); b.box(13, 1.0, 0.14, WHITE, 0, 17.4, -18.85); sides(s => b.box(0.14, 1.0, 2.1, WHITE, s * 6.45, 17.4, -19.9));
    prism(b, plan(3.4, -31.4, -27.4, { cf: 0.7, ca: 0.7 }), plan(3.0, -31.2, -27.8, { cf: 0.7, ca: 0.7 }), 6.8, 18.6, WHITE, TRIM, BLACK); { const r = plan(3.32, -31.42, -27.62, { cf: 0.72, ca: 0.72 }); prism(b, r, r, 15.4, 16.6, WHITE, {}, null); } b.box(2.4, 0.8, 2.4, BLACK, 0, 18.6, -29.5); for (const x of [-0.6, 0.4]) b.cyl(0.25, 0.25, 1.2, DARK, x, 19.2, -29.5, { seg: 6 });
    b.ball(1, ORANGE, 3.9, 9.0, -30.4, { seg: 8, rings: 5, sx: 1.0, sy: 1.05, sz: 2.8, rx: 0.5 }); sides(s => b.rod(0.12, [3.9 + s * 0.7, 4.4, -31.6], [3.9 + s * 0.7, 9.4, -28.4], WHITE, { seg: 4 })); lifeboat(b, -5.4, 8.6, -23, 4.6);
    b.cyl(0.14, 0.26, 4.6, WHITE, 0, 20.1, -21.8, { seg: 6 }); b.box(3, 0.18, 0.3, WHITE, 0, 22.6, -21.4); b.rod(0.08, [-1.8, 23.6, -21.8], [1.8, 23.6, -21.8], WHITE, { seg: 4 }); b.ball(0.7, WHITE, 2.8, 20.9, -23.2, { seg: 8, rings: 6 });
    // Forecastle: windlasses, breakwater plate, foremast.
    sides(s => { b.add(new THREE.CylinderGeometry(0.55, 0.55, 1.3, 8), DARK, s * 1.7, 7.4, 28.4, { rz: Math.PI / 2 }); { const q = h.at(0.93, 0.62); b.box(0.3, 1.4, 0.9, BLACK, s * (q[0] + 0.05), q[1] - 0.7, q[2], { ry: -s * 0.45 }); } }); b.box(7.4, 1.2, 0.16, WHITE, 0, 6.5, 26.6, { rx: 0.25, rust: 0.6 }); b.cyl(0.14, 0.26, 8.2, WHITE, 0, 6.9, 30.0, { seg: 6 }); b.box(1.7, 0.12, 0.7, WHITE, 0, 12.6, 30.0);
    rail(b, [[-3.6, 4.35, -31.6], [0, 4.35, -32.6], [3.6, 4.35, -31.6]], 1.6, { r: 0.05 });
    anchor(b, h, 0.955, 0.62, 1.9); for (const x of [4.2, -4.2]) aerial(b, x, 20.1, -20.4, 4);
    return { top: 26, moor: [7.8, 5.2], stand: [7.6, 21.2, -19], ...lamps(b, [6.45, 18.6, -19.9], [0, 24.9, -21.8], [0, 5.9, -33.0]), fore: [0, 15.3, 30], smoke: [[0, 20.6, -29.5]] };
  },
};

// Container places on the cargo ship, in loading order: 3 holds, 2 long, 4 wide, 2 high.
const CARGO = { holds: [-10, 4, 18], cranes: [-3, 11] };
export const CONTAINER = { w: 2.44, h: 2.59, l: 6.06 };
export const CONTAINER_SPOTS = (() => {
  const a = [];
  for (let tier = 0; tier < 2; tier++) for (let hold = 0; hold < 3; hold++) for (let end = -1; end < 2; end += 2) for (let i = 0; i < 4; i++) a.push([(i - 1.5) * 2.56, 5.5 + tier * 2.62, CARGO.holds[hold] + end * 3.1]);
  return a;
})();
export const CONTAINER_COLORS = ['#a63b2c', '#2d5f86', '#3f7358', '#c97a2b', '#8f979b', '#dcd8cc', '#6a3f56', '#24505c'];

export const SHIP_TYPES = Object.keys(HULLS);
// { geo, top, moor: [height of the mooring lines fore, aft], stand?, port, mast, stern, fore?, smoke }: lamp and smoke points in model space; stand = where the camera rides along on a big ship.
export function buildShip(type) { const b = new Baker(), info = BUILD[type](b); info.geo = b.bake(); return info; }

// Sails of the sailboat, set at sea. y = 0 is the boom, so the instance can hoist them by its height scale.
export const SAIL_Y = 2.8;
export function buildSails() {
  const b = new Baker();
  const sheet = (tack, head, clew, belly, color, o, n = 7) => {                  // triangle tack-head-clew with a belly toward +x
    const p = [], idx = [], at = (u, v) => { const x = [0, 1, 2].map(k => lerp(lerp(tack[k], head[k], v), lerp(clew[k], head[k], v), u)); x[0] += belly * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.03)) * (1 - v) ** 0.6 * (0.35 + v) * 1.7; return x; };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= 5; i++) p.push(...at(i / 5, j / n * 0.985));
    for (let j = 0; j < n; j++) for (let i = 0; i < 5; i++) { const a = j * 6 + i; idx.push(a, a + 1, a + 7, a, a + 7, a + 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); b.add(g, color, 0, 0, 0, o);
  };
  sheet([0, 0.1, 0.75], [0, 10.6, 0.8], [0.35, 0.05, -3.9], 0.6, '#f6f1e2'); sheet([0, -1.1, 5.05], [0, 8.9, 1.35], [0.75, -0.5, 0.35], 0.75, '#efe7d2');
  sheet([0.02, 7.2, 0.78], [0.02, 10.62, 0.8], [0.34, 7.2, -0.72], 0.12, '#f6f1e2', TRIM, 2);
  return b.bake();
}

/* The surface of every vessel, for an InstancedMesh with the instanced attributes aLivery (vec3, linear colour) and
   aState (vec3: wear 0 new .. 1 ruined, lights 0..1, fade 0..1). aMask: paint (takes the livery), glow (above 1 it shines in the part's own colour), rust (how much of it the part takes). */
export function shipMaterial(extra) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, ...extra });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, skyU, { uNight: shared.night, uWet: shared.wet });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aMask, aLivery, aState; varying vec3 vMask, vLocal, vLivery, vState, vWPos, vWNor;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vMask = aMask; vLocal = position; vLivery = aLivery; vState = aState; vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vWNor = mat3(instanceMatrix) * objectNormal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uNight, uWet; uniform sampler2D uNoise; varying vec3 vMask, vLocal, vLivery, vState, vWPos, vWNor; ${SKY_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vState.z < 0.999 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > vState.z) discard;
      vec3 wn = normalize(vWNor); float wear = vState.x, side = 1.0 - smoothstep(0.35, 0.75, abs(wn.y)); bool pane = vMask.y > 0.02 && vMask.y < 0.6 && dot(diffuseColor.rgb, vec3(1.0)) < 0.10;
      vec3 c = mix(diffuseColor.rgb, vLivery, vMask.x);
      #ifndef DOUBLE_SIDED
      if (!pane) {
        float along = vLocal.z + vLocal.x, run = smoothstep(0.46, 0.78, texture2D(uNoise, vec2(along * 0.15, vLocal.y * 0.013)).g), spot = texture2D(uNoise, vec2(along, vLocal.y + vLocal.z * 0.5) * 0.13).g;
        c = mix(c, vec3(dot(c, vec3(0.33))) * 1.05 + 0.02, 0.38 * wear * vMask.x); c *= 0.90 + 0.16 * spot;                                  // old paint turns chalky
        c *= 1.0 - (0.10 + 0.50 * wear) * run * side; c *= 1.0 - (0.10 + 0.30 * wear) * smoothstep(0.45, 0.75, spot) * (1.0 - side);         // dirt that ran down, dirt that was walked in
        float rust = max(0.0, (wear - 0.4) / 0.6), eat = smoothstep(0.62 - 0.35 * wear, 0.80 - 0.30 * wear, texture2D(uNoise, vec2(along * 0.31, vLocal.y * 0.05)).g);
        c = mix(c, vec3(0.20, 0.075, 0.03) * (0.6 + 0.8 * spot), vMask.z * clamp(0.5 * smoothstep(0.12, 0.5, wear) * eat + rust * (0.22 + 0.6 * eat), 0.0, 0.9));
        float line = vLocal.y + (texture2D(uNoise, vec2(along * 0.09, 0.3)).g - 0.5) * 0.45;                                                  // weed and slime at the waterline
        c *= 1.0 - 0.28 * (1.0 - smoothstep(0.25, 0.80, line)); c = mix(c, vec3(0.040, 0.052, 0.028), (0.55 + 0.35 * wear) * (1.0 - smoothstep(0.06, 0.34, line)));
      }
      #endif
      diffuseColor.rgb = c * (1.0 - 0.25 * uWet * smoothstep(0.0, 0.7, wn.y));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += (vMask.y > 1.01 ? diffuseColor.rgb * 1.5 : vec3(1.0, 0.66, 0.32) * vMask.y) * uNight * vState.y * 1.6;
      totalEmissiveRadiance += diffuseColor.rgb * vec3(0.16, 0.26, 0.27) * uSunCol * (0.35 * side * (1.0 - smoothstep(0.0, 4.0, vLocal.y)) + max(0.0, -wn.y));      // light that comes back from the water`)
      .replace('#include <opaque_fragment>', `
      vec3 vd = normalize(vWPos - cameraPosition), rr = reflect(vd, wn); float fr = pow(1.0 - max(dot(-vd, wn), 0.0), 4.0);
      vec3 seen = skyCol(normalize(vec3(rr.x, abs(rr.y) * 0.5, rr.z))) * mix(0.25, 0.85, smoothstep(-0.25, 0.10, rr.y));
      outgoingLight = mix(outgoingLight, seen, (pane ? 0.16 + 0.70 * fr : (0.02 + 0.30 * fr) * (1.0 - 0.85 * wear)) * (1.0 - 0.6 * uNight));
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'harbor-ship';
  return m;
}
export function containerMaterial() {
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = s => {                                                     // corrugated sides, faded out before they shimmer
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBox;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBox = position * vec3(2.44, 2.59, 6.06);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBox;').replace('#include <color_fragment>', `#include <color_fragment>
      float ribAt = (abs(vBox.x) > 1.2 ? vBox.z : vBox.x) * 21.0;
      diffuseColor.rgb *= 1.0 - 0.28 * (0.5 + 0.5 * sin(ribAt)) * (1.0 - smoothstep(0.5, 1.6, fwidth(ribAt)));
      float lid = step(1.29, abs(vBox.y));
      diffuseColor.rgb *= 1.0 - 0.3 * (1.0 - lid) * step(1.2, abs(vBox.y)) - 0.12 * lid;`);
  };
  m.customProgramCacheKey = () => 'harbor-container';
  return m;
}
