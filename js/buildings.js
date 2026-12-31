// The eight plots, the Grand Harbor site, scaffolding, name boards, and the placement overlay with its ghost.
import * as THREE from 'three';
import { wreck } from './tempest.js';
import { BERTH, BERTHS, DESTS, DOCKS, HULLS, ISLANDS, PIER_Y, PLOTS, PLOT_SIZE, QUAY, VERRAN } from './layout.js';
import { BUILDINGS, FINALE } from './data.js';
import { MIRRORED } from './gfx.js';
import { S, clamp, landMaterial, seeded } from './sky.js';
import { COL, Kit, boulder } from './terrain.js';

const PI = Math.PI, Y = QUAY.y, MAX_BOARDS = 128;
export const FINALE_SITE = { x: 295, z: -35, w: 70, d: 50 };

// ---- parts used by several buildings. Local origin: centre of the plot, y = 0 at the ground, +z faces the sea. ----
const yard = (k, color = '#b9b4a6', paint = S.slab) => { k.box(39.4, .1, 29.4, color, 0, 0, 0, { paint }); kerb(k); };
const kerb = k => { for (const s of [-1, 1]) { k.box(40, .22, .35, '#d4cfc0', 0, 0, s * 14.8); k.box(.35, .22, 29.6, '#d4cfc0', s * 19.8, 0, 0); } };
const lawn = (k, x, z, w, d) => k.box(w, .14, d, COL.grass, x, .04, z, { paint: S.grass });
const parasol = (k, x, y, z, c) => { k.cyl(.05, .05, 2.3, COL.white, x, y, z, { seg: 5 }); k.cyl(.06, 1.5, .55, c, x, y + 2.1, z, { seg: 8 }); };
const table = (k, x, y, z, c, shade = true) => { k.cyl(.5, .5, .08, '#efe9dc', x, y + .72, z, { seg: 10 }); k.cyl(.05, .05, .72, COL.dark, x, y, z, { seg: 5 }); for (const [a, b] of [[.85, 0], [-.85, 0], [0, .85]]) { k.box(.4, .08, .4, COL.wood, x + a, y + .42, z + b); k.box(a ? .08 : .4, .45, a ? .4 : .08, COL.wood, x + a * 1.22, y + .45, z + b * 1.22); } if (shade) parasol(k, x, y, z, c); };
const rail = (k, x0, z0, x1, z1, y, color = COL.white, h = 1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.6)); k.rod(.04, [x0, y + h, z0], [x1, y + h, z1], color, { seg: 4 }); k.rod(.03, [x0, y + h * .5, z0], [x1, y + h * .5, z1], color, { seg: 4 }); for (let i = 0; i <= n; i++) k.box(.06, h, .06, color, x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n); };
const wallLight = (k, x, y, z, pool = 4) => { k.box(.3, .3, .3, '#fff0cc', x, y, z, { glow: 1 }); k.light(x, y + .1, z + .3, { pool, floor: .1, size: .7 }); };
const rollDoor = (k, x, z, w, h, color) => { k.box(w + .5, h + .3, .16, '#e8e3d6', x, 0, z); k.box(w, h, .24, color, x, 0, z, { paint: S.plank }); };
function hull(L) { // open-topped lofted hull, bow at +z, 1 m high
  const p = [], idx = [], n = 7; for (let i = 0; i <= n; i++) { const t = i / n, b = L * .15 * (t < .45 ? .88 + .27 * t : 1 - Math.pow((t - .45) / .55, 2.2)), z = (t - .5) * L, h = .95 + .45 * t * t, k = .35 * t * t; p.push(-b, h, z + k, -b * .72, .3, z, 0, .06 * t, z - k, b * .72, .3, z, b, h, z + k); if (i) for (let j = 0; j < 4; j++) { const a = i * 5 + j; idx.push(a - 5, a - 4, a, a - 4, a + 1, a); } }
  idx.push(0, 4, 2, 0, 2, 1, 4, 3, 2); for (let i = 1; i <= n; i++) { const a = i * 5; idx.push(a - 5, a, a - 1, a, a + 4, a - 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
const cradle = (k, x, y, z, L, c, yaw = 0) => { // a boat on stands
  const m = k.M.clone(), a = k.yaw, was = k.moved, p = k.point(x, y, z).clone(); k.at(p.x, p.y, p.z, a + yaw);
  k.add(hull(L), c, 0, 1.05, 0); k.add(hull(L), '#7e2f28', 0, .72, 0, { sx: .86, sy: .42, sz: .95 }); k.box(L * .22, .1, L * .55, COL.wood, 0, 2.02, -L * .16, { paint: S.plank }); k.box(L * .2, .9, L * .2, '#efeadd', 0, 2, -L * .1); k.box(L * .19, .45, L * .16, COL.glass, 0, 2.3, -L * .06, { paint: S.glass });
  for (const s of [-1, 1]) for (const q of [-.3, .1]) k.rod(.07, [s * L * .2, 0, L * q], [s * L * .12, 1.3, L * q], COL.orange); k.M.copy(m); k.yaw = a; k.moved = was;
};

const MODEL = {
  // Fuel: one pump and tank, canopy, three tanks.
  fuel(k, L) {
    yard(k, '#aeaaa0'); const pump = (x, z) => { k.box(2.2, .22, 1.3, '#d8d3c5', x, .1, z); k.box(.95, 1.75, .6, COL.red, x, .32, z); k.box(.7, .45, .64, '#f2efe6', x, 1.35, z, { glow: .5 }); k.rod(.04, [x + .5, 1.5, z], [x + .75, .6, z + .1], COL.rubber); };
    if (L === 1) {
      k.box(4.6, 2.8, 3.6, COL.white, -9, .1, -6, { paint: S.plaster }); k.box(5.2, .3, 4.4, COL.red, -9, 2.9, -5.8); k.windows(-9, -6, 4.6, 3.6, 1.1, { f: 1, r: 1 }, { ww: 1.6, wh: 1.1 }); k.door(-10.4, .1, -4.2, .9, 2, COL.teal);
      pump(0, 3); k.cyl(1.7, 1.7, 7, '#e8e4d8', 9, -1.2, -6, { rz: PI / 2, seg: 16 }); for (const s of [-2, 2]) k.box(.5, 1.2, 3, COL.stone, 9 + s, .1, -6); k.cyl(1.73, 1.73, .5, COL.red, 9, 2.05, -6, { rz: PI / 2, seg: 16 }); k.rod(.08, [6, .4, -4.4], [.4, .3, 2.6], COL.steel);
      k.rod(.09, [-5, 0, 10], [-5, 4.4, 10], COL.dark); k.box(3.4, 1, .16, COL.red, -5, 3.9, 10); k.sign(-5, 4.4, 10.12, 0, 3.2, 'FUEL'); k.lamp(5, .1, 6, { h: 4.6, dir: PI }); for (let i = 0; i < 5; i++) k.barrel(13 + i % 3 * .8, .1, 4 + (i / 3 | 0) * .85, [COL.blue, COL.red][i % 2]); wallLight(k, -7.6, 2.4, -4.1); k.shrub(-15, .1, 8, 1); k.shrub(-16, .1, 6, .8); return;
    }
    const w = L === 3 ? 20 : 13, h = L === 3 ? 6 : 5.2, x = L === 3 ? -5 : -3; // canopy
    k.box(w, .75, 9, '#f1ede2', x, h, 4); k.box(w + .1, .35, 9.1, COL.red, x, h + .2, 4); k.box(w - 1, .08, 8, '#fff3d6', x, h - .06, 4, { glow: .7 }); for (const s of L === 3 ? [-7, 0, 7] : [-4.5, 4.5]) { for (const z of [2, 6]) k.box(.35, h, .35, COL.steel, x + s, 0, z); pump(x + s + 1.5, 4); k.light(x + s, h - .3, 4, { pool: 6, floor: .1, size: 1.1 }); }
    k.sign(x, h + .38, 8.6, 0, L === 3 ? 5 : 3.6, 'FUEL');
    k.box(L === 3 ? 12 : 8, 3.6, 5.4, COL.white, -9, .1, -8.5, { paint: S.plaster }); k.box(L === 3 ? 13 : 9, .35, 6.4, COL.red, -9, 3.7, -8.3); k.windows(-9, -8.5, L === 3 ? 12 : 8, 5.4, .8, { f: 3, r: 1 }, { ww: 2, wh: 1.9 }); k.door(-13 + (L === 3 ? -1 : .6), .1, -5.8, 1, 2.2, COL.teal);
    const tank = (tx, tz, r, H) => { k.cyl(r, r, H, '#e9e5d9', tx, .1, tz, { seg: 22, paint: S.plaster }); k.cyl(.3, r, r * .28, '#dcd7ca', tx, H + .1, tz, { seg: 22 }); k.cyl(r + .04, r + .04, .7, COL.red, tx, H * .68, tz, { seg: 22 }); for (let i = 0; i < H / .5; i++) k.box(.5, .05, .05, COL.steel, tx, .4 + i * .5, tz + r + .1); k.rod(.03, [tx - .25, .1, tz + r + .1], [tx - .25, H + .6, tz + r + .1], COL.steel); k.rod(.03, [tx + .25, .1, tz + r + .1], [tx + .25, H + .6, tz + r + .1], COL.steel); };
    if (L === 2) { tank(10, -7, 3, 6); k.cyl(1.4, 1.4, 6, '#e8e4d8', 15.5, -1.2, 3, { rx: PI / 2, seg: 14 }); for (const s of [-1.6, 1.6]) k.box(2.4, 1, .5, COL.stone, 15.5, .1, 3 + s); }
    else { tank(8, -8, 3.4, 9.5); tank(15.4, -8, 3.4, 9.5); tank(12, 1.5, 3, 7.4); k.rod(.13, [8, 1, -4], [12, 1, -1.2], COL.yellow); k.rod(.13, [15.4, 1, -4], [12.6, 1, -1.2], COL.yellow); k.rod(.1, [8, 10.4, -8], [15.4, 10.4, -8], COL.steel); k.box(16, .8, .3, COL.stone, 11.7, .1, 5.6, { paint: S.brick }); k.box(.3, .8, 18, COL.stone, 4, .1, -3.2, { paint: S.brick }); k.light(11.7, 9, -4, { pool: 0, size: .9 }); }
    k.rod(.12, [-15, 0, 11], [-15, 7, 11], COL.dark); k.box(3, 3.4, .3, COL.red, -15, 5, 11); k.sign(-15, 7.4, 11.18, 0, 2.9, 'FUEL'); k.box(2.4, .5, .34, '#f5efdc', -15, 5.6, 11, { glow: .8 }); k.lamp(16, .1, 11, { h: 5, dir: PI }); lawn(k, -12, 12.6, 10, 2.6); k.shrub(-10, .1, 12.6, .8); k.shrub(-13, .1, 12.7, .7);
  },
  // Workshop: shed, slipway, gantry dock.
  workshop(k, L) {
    yard(k, '#a29e93'); const w = [13, 16, 20][L - 1], h = [5, 6, 8][L - 1], d = [9, 11, 13][L - 1], x = L === 1 ? -6 : -8, z = -5, wall = ['#7f9299', '#6d8791', '#5f7f8c'][L - 1];
    k.box(w, h, d, wall, x, .1, z, { paint: S.metal }); k.box(w + .1, 1.1, d + .1, COL.stone, x, .1, z, { paint: S.brick });
    if (L < 3) k.gable(w + 1, h * .36, d + 1.2, '#4b565d', x, h + .1, z, { paint: S.metal }); else for (let i = 0; i < 4; i++) { const q = x - w / 2 + (i + .5) * w / 4; k.gable(d + .8, 2.3, w / 4 + .1, '#4b565d', q, h + .1, z, { ry: PI / 2, paint: S.metal }); k.box(.12, 1.2, d - 2, COL.glass, q + w / 16 + .55, h + .55, z, { rz: .85, paint: S.glass, glow: .9 }); }
    const f = z + d / 2; if (L === 1) { rollDoor(k, x - 1.5, f, 5, 3.9, '#c46a34'); k.windows(x + 4, z, 3.6, d, 1.6, { f: 1 }, { ww: 1.8, wh: 1.3, pad: .1 }); } else { rollDoor(k, x - w * .24, f, 5.6, h * .72, '#c46a34'); k.box(5.4, h * .72, .12, '#1d2327', x + w * .2, .1, f + .02); k.box(4.8, .2, .3, '#ffe2ac', x + w * .2, h * .72, f + .1, { glow: 1 }); k.light(x + w * .2, h * .6, f + .8, { pool: 6, floor: .1 }); k.windows(x, z, w, d, h * .5, { l: 3 }, { ww: 1.8, wh: 1.4 }); }
    k.sign(x, h - (L === 3 ? .95 : .4), f + .14, 0, L === 1 ? 4.4 : 6, 'REPAIRS'); wallLight(k, x - w / 2 + .8, h * .62, f + .2);
    if (L > 1) { // slipway with a boat
      for (const s of [-1.2, 1.2]) k.box(.22, .2, 24, COL.steel, 9 + s, .1, 1); for (let i = 0; i < 15; i++) k.box(3.6, .1, .4, COL.darkwood, 9, .06, -10.4 + i * 1.6); cradle(k, 9, .3, -1, 9.5, L === 3 ? '#f0ece0' : '#2f6e78'); k.box(1.8, 1.4, 1.8, COL.yellow, 9, .1, -12); k.rod(.05, [9, .8, -11], [9, .7, -5], COL.dark);
    }
    if (L === 3) { // travelling gantry
      for (const s of [-1, 1]) { for (const q of [-4.5, 4.5]) { k.box(.8, 11, .8, COL.blue, 9 + s * 5.4, .6, q); k.cyl(.6, .6, .5, COL.rubber, 9 + s * 5.4, .35, q + .7, { rz: PI / 2, seg: 10 }); } k.box(.9, 1, 11, COL.blue, 9 + s * 5.4, 11.4, 0); k.box(.4, .4, 9, COL.blue, 9 + s * 5.4, 3, 0); } for (const q of [-4.5, 4.5]) { k.box(11.6, 1, .9, COL.blue, 9, 12.2, q); for (const s of [-2, 2]) k.rod(.05, [9 + s, 12.2, q], [9 + s, 1.6, q * .6], COL.dark); } k.box(1.6, 1.4, 1.6, COL.yellow, 14.4, 5, -4.4); k.sign(9, 12.7, 5, 0, 5, 'REPAIRS'); k.light(9, 12, 4.8, { pool: 7, floor: .1 });
    }
    const rnd = seeded(3); for (let i = 0; i < 4 + L * 2; i++) k.barrel(-17.6 + (i % 4) * .8, .1, 4 + (i / 4 | 0) * .85, [COL.blue, '#7c8a8f', COL.orange][rnd() * 3 | 0]); k.crate(-17, .1, 8.6, 1.2, COL.wood, .3); k.crate(-15.4, .1, 8.8, .9, COL.wood, .8);
    if (L === 1) { cradle(k, 9.5, .1, -1, 7.5, '#c9a13a', .5); k.box(4, 1, 1.2, COL.wood, 14, .1, -9, { paint: S.plank }); k.cyl(.7, .7, .3, COL.rubber, 4, .1, 7, { seg: 10 }); } for (let i = 0; i < 5; i++) k.box(5.5, .24, .3, COL.wood, -14 + (i % 3) * .05, .1 + (i / 3 | 0) * .26, 10.8 + (i % 3) * .36, { paint: S.plank }); k.lamp(3.4, .1, 9, { h: 5, dir: PI });
  },
  // Office: cabin, two floors, tower with flags.
  office(k, L) {
    yard(k, '#c8b494', S.paver); lawn(k, -13.5, 6, 11, 13); lawn(k, 13.5, 6, 11, 13); const wall = L === 1 ? '#e9e0cb' : '#eadfca';
    if (L === 1) { k.box(11, .5, 8, COL.stone, 0, 0, -5, { paint: S.brick }); k.box(10, 3.2, 7, wall, 0, .5, -5, { paint: S.plank }); k.gable(11.4, 2.6, 8.4, COL.slate, 0, 3.7, -5, { paint: S.tile }); k.windows(0, -5, 10, 7, 1.4, { f: 4, l: 2, r: 2 }, { ww: 1.2, wh: 1.4, frame: COL.navy }); k.box(3.4, .4, 2, COL.stone, 0, 0, -.9, { paint: S.slab }); k.box(3.2, .2, 2.2, COL.navy, 0, 3.1, -.6); for (const s of [-1.4, 1.4]) k.box(.16, 2.7, .16, COL.white, s, .4, .3); k.door(0, .5, -1.5, 1.2, 2.3, COL.navy); k.sign(0, 3.55, .55, 0, 4.4, 'HARBOR OFFICE'); }
    else {
      const w = 18, d = 10, z = -5.5, fl = L === 2 ? 2 : 3; k.box(w + .6, .8, d + .6, COL.stone, 0, 0, z, { paint: S.brick }); k.box(w, fl * 3.5, d, wall, 0, .8, z, { paint: S.plaster }); for (let f = 1; f < fl; f++) k.box(w + .3, .25, d + .3, '#d6c9ae', 0, .7 + f * 3.5, z); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(.7, fl * 3.5, .7, '#d6c9ae', sx * (w / 2 - .2), .8, z + sz * (d / 2 - .2));
      for (let f = 0; f < fl; f++) k.windows(0, z, w, d, 1.7 + f * 3.5, { f: 6, b: 5, l: 3, r: 3 }, { ww: 1.3, wh: f ? 1.8 : 2, sill: '#d6c9ae' }); k.box(w + 1.2, .4, d + 1.2, '#efe8d6', 0, .8 + fl * 3.5, z); k.hip(w + .8, 2.6, d + .8, COL.slate, 0, 1.2 + fl * 3.5, z);
      k.box(4.6, .3, 2.6, COL.stone, 0, 0, .7, { paint: S.slab }); k.box(4, .55, 1.6, COL.stone, 0, 0, .3, { paint: S.slab }); for (const s of [-1.7, 1.7]) k.cyl(.2, .24, 3.1, '#efe8d6', s, .8, .9, { seg: 10 }); k.box(4.6, .5, 2.4, '#efe8d6', 0, 3.9, .5); k.door(0, .8, -.45, 1.7, 2.6, COL.navy); k.sign(0, 4.15, 1.74, 0, 4.5, 'HARBOR OFFICE'); k.light(0, 3.7, .9, { pool: 5, floor: .1, size: .9 });
      if (L === 2) { k.box(3.4, 1.8, 2.6, COL.slate, 4, 9.4, z); k.windows(4, z, 3.4, 2.6, 9.7, { f: 1 }, { ww: 2, wh: 1 }); k.rod(.06, [-5, 9, z], [-5, 14, z], COL.white); k.flag(-5, 13.8, z, '#26465d', 2.2); }
      else { const tx = 11.4, tz = -6; k.box(6.4, 20, 6.4, wall, tx, 0, tz, { paint: S.plaster }); k.box(6.8, 1, 6.8, COL.stone, tx, 0, tz, { paint: S.brick }); for (const y of [4.3, 7.8, 11.3, 14.8]) k.windows(tx, tz, 6.4, 6.4, y, { f: 2, r: 2, l: y > 11 ? 2 : 0, b: 2 }, { ww: 1.1, wh: 1.9, sill: '#d6c9ae' }); k.box(8, .5, 8, '#efe8d6', tx, 19.6, tz); k.box(6.8, 2.6, 6.8, COL.glass, tx, 20.1, tz, { paint: S.glass, glow: .9 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(.35, 2.6, .35, COL.white, tx + a * 3.4, 20.1, tz + b * 3.4); k.box(8, .4, 8, COL.slate, tx, 22.7, tz); rail(k, tx - 3.9, tz + 3.9, tx + 3.9, tz + 3.9, 20.1); rail(k, tx + 3.9, tz + 3.9, tx + 3.9, tz - 3.9, 20.1); k.hip(6, 1.8, 6, COL.slate, tx, 23.1, tz); k.rod(.08, [tx, 24.5, tz], [tx, 30, tz], COL.white); k.box(2.4, .12, .12, COL.dark, tx, 26, tz); k.flag(tx, 29.7, tz, '#b0382c', 3); k.light(tx, 25, tz, { pool: 0, color: '#ff5a46', size: .9, blink: 2 }); }
      if (L === 3) for (let i = 0; i < 5; i++) { const x = -16 + i * 2.6; k.rod(.06, [x, 0, 12.8], [x, 7, 12.8], COL.white); k.flag(x, 6.8, 12.8, ['#b0382c', '#26465d', '#dda32a', '#2f6e52', '#ebe6da'][i], 1.9); }
    }
    for (const s of [-1, 1]) { k.tree(s * 14.5, .1, 9, 1.05, '#58793a'); k.tree(s * 16.5, .1, L === 3 && s > 0 ? 3 : -1, .9, '#6c8440'); k.planter(s * 4.4, .1, 3.4, 3); k.lamp(s * 3.2, .1, 11.5, { h: 4, dir: PI, pool: 5 }); k.bench(s * 6.4, .1, 6, s > 0 ? -PI / 2 : PI / 2); }
  },
  // Restaurant: kiosk, terrace with parasols, two floors with a roof deck.
  restaurant(k, L) {
    yard(k, '#c9b08e', S.paver); const c = ['#d9653b', '#ebe6da', '#e0a93a'];
    if (L === 1) { k.box(7, 3, 4.6, '#f0e6cf', -4, .1, -5, { paint: S.plank }); k.box(5, 1.3, .3, '#2b2622', -4, 1.4, -2.7); k.box(4.6, .2, .3, '#ffe0a4', -4, 2.55, -2.8, { glow: 1 }); k.box(5.6, .16, .9, COL.wood, -4, 1.25, -2.4, { paint: S.plank }); for (let i = 0; i < 7; i++) k.box(.86, .12, 1.9, i % 2 ? '#f3efe4' : COL.red, -4 - 2.6 + i * .86, 2.85, -1.8, { rx: .28 }); k.hip(8, 1.5, 5.6, COL.terra, -4, 3.1, -5); k.sign(-4, 3.55, -2.05, 0, 3.4, 'CAFE'); k.light(-4, 2.4, -1.8, { pool: 5, floor: .1 }); table(k, 3, .1, 2, c[0]); table(k, -3, .1, 4, c[0]); table(k, 6.5, .1, -2.4, c[0]); lawn(k, 13.5, -2, 11, 22); k.tree(14, .1, -7, 1.25); k.tree(12, .1, 5, 1); k.tree(-15, .1, -7, 1.15, '#6c8440'); k.planter(-10, .1, 1, 3); }
    else {
      const w = 17, d = 10, x = -3, z = -7, fl = L === 3 ? 2 : 1; k.box(w, .5, d, COL.stone, x, 0, z, { paint: S.brick }); k.box(w, 3.7 * fl, d, '#f0e3c8', x, .4, z, { paint: S.plaster }); k.windows(x, z, w, d, .9, { f: 5, r: 3, l: 2 }, { ww: 2.1, wh: 2.4, frame: '#7a4a35' }); if (fl === 2) { k.windows(x, z, w, d, 5.2, { f: 6, r: 3, l: 3 }, { ww: 1.4, wh: 1.9, frame: '#7a4a35', shutter: '#3f7a72' }); k.box(w + .3, .25, d + .3, '#d6bf96', x, 4, z); }
      const top = .4 + 3.7 * fl; if (L === 2) { k.hip(w + 1.6, 3, d + 1.6, COL.terra, x, top, z); k.box(1, 2.2, 1, '#a5583d', x + 5, top + .8, z - 1.5, { paint: S.brick }); }
      else { k.box(w + 1, .4, d + 1, '#efe5cf', x, top, z); rail(k, x - w / 2, z + d / 2, x + w / 2, z + d / 2, top + .4); rail(k, x + w / 2, z + d / 2, x + w / 2, z - d / 2, top + .4); rail(k, x - w / 2, z + d / 2, x - w / 2, z - d / 2, top + .4); k.box(6, 2.8, 4, '#f0e3c8', x - 4.6, top + .4, z - 2.6, { paint: S.plaster }); k.hip(6.8, 1.4, 4.8, COL.terra, x - 4.6, top + 3.2, z - 2.6); for (const [a, b] of [[1.5, 1.6], [5.6, 2.2], [5, -2], [-3.4, 2.6]]) table(k, x + a, top + .4, z + b, c[0]); for (let i = 0; i < 8; i++) { const q = x - w / 2 + 1 + i * 2.15; k.ball(.12, '#ffe0a0', q, top + 2.9 + Math.sin(i * 1.4) * .12, z + d / 2, { glow: 1, seg: 5, rings: 3 }); } k.rod(.02, [x - w / 2 + 1, top + 3, z + d / 2], [x + w / 2 - 1, top + 3, z + d / 2], COL.dark); for (const s of [-1, 1]) k.rod(.05, [x + s * (w / 2 - .9), top + .4, z + d / 2], [x + s * (w / 2 - .9), top + 3.1, z + d / 2], COL.white); k.light(x, top + 2.8, z + d / 2, { pool: 0, size: 1.4 }); }
      for (let i = 0; i < 10; i++) k.box(1.64, .1, 2.4, i % 2 ? '#f3efe4' : COL.red, x - w / 2 + 1.05 + i * 1.66, 3.5, z + d / 2 + 1, { rx: .24 }); k.sign(x, 4.15 + (fl === 2 ? .5 : .1), z + d / 2 + .3 + (fl === 2 ? .02 : .7), 0, 5.2, 'RESTAURANT');
      k.box(27, .3, 10, '#a98c66', 0, .1, 6.4, { paint: S.plank }); for (const [i, p] of [[-10, 3.6], [-4.6, 4], [1, 3.6], [6.6, 4], [-7.5, 8.6], [-1.6, 9], [4.2, 8.6], [10.6, 8.4]].entries()) table(k, p[0], .4, p[1], c[i % 2 ? 1 : 0]); rail(k, -13.4, 11.3, -2, 11.3, .4, COL.wood); rail(k, 2, 11.3, 13.4, 11.3, .4, COL.wood); rail(k, -13.4, 1.6, -13.4, 11.3, .4, COL.wood); rail(k, 13.4, 1.6, 13.4, 11.3, .4, COL.wood); k.light(-6, 3, 5, { pool: 7, floor: .4 }); k.light(6, 3, 5, { pool: 7, floor: .4 });
      for (const p of [[-13, 11], [13, 11], [0, 11.2]]) k.lamp(p[0], .3, p[1], { h: 3, dir: PI, pool: 4 }); k.tree(12.5, .1, -8, 1.3); k.tree(16.6, .1, -3, 1.05, '#6c8440'); k.tree(-16, .1, -9, 1.2); k.planter(9, .1, -1, 3.4); k.planter(-15.8, .1, 4, 3);
    }
  },
  // Warehouse: shed, two bays with crates, crane loft. o.fill 0..6 shows the fish in store.
  warehouse(k, L, o = {}) {
    yard(k, '#a5a196'); const bays = L === 1 ? 1 : 2, w = L === 1 ? 18 : 15, d = 15, h = [6, 7, 8][L - 1], z = -5, wall = ['#a3634a', '#9d5f48', '#96583f'][L - 1];
    for (let b = 0; b < bays; b++) { const x = bays === 1 ? -5 : -10.5 + b * 15.4; k.box(w, h, d, wall, x, .1, z, { paint: S.brick }); k.box(w + .1, .9, d + .1, COL.stone, x, .1, z, { paint: S.slab }); k.gable(d + 1, 3.4, w + .6, '#59646a', x, h + .1, z, { ry: PI / 2, paint: S.metal }); k.box(6, 4.4, .2, '#dcd5c4', x, .1, z + d / 2 + .02); k.box(5.4, 4, .3, b ? '#22282c' : '#2f6b70', x, .1, z + d / 2 + .02, { paint: b ? 0 : S.plank }); if (b) k.box(5, .2, .3, '#ffe2ac', x, 4, z + d / 2 + .16, { glow: 1 }); k.windows(x, z, w, d, h - 1.7, { f: 2 }, { ww: 1.8, wh: .9, frame: '#dcd5c4' }); k.windows(x, z, w, d, 3.6, b === 0 ? { l: 4 } : { r: 4 }, { ww: 1.6, wh: 1.4, frame: '#dcd5c4' }); k.box(1.4, 1.4, .2, '#dcd5c4', x, h + .9, z + d / 2 + .1); k.light(x, 4.9, z + d / 2 + 1, { pool: 7, floor: .1 }); k.box(.6, .25, .8, COL.dark, x, 4.9, z + d / 2 + .4); }
    k.sign(bays === 1 ? -5 : -10.5, h - .78, z + d / 2 + .18, 0, 5, 'WAREHOUSE'); k.box(L === 1 ? 20 : 33, .5, 2.6, '#8f8b80', L === 1 ? -5 : -2.8, .1, z + d / 2 + 1.5, { paint: S.slab });
    if (L === 3) { const x = -2.8, y = h + 2.6; k.box(9, 5.4, 8, '#7f9299', x, y - 1, z + .5, { paint: S.metal }); k.gable(10, 2.2, 9, '#4b565d', x, y + 4.4, z + .5, { paint: S.metal }); k.windows(x, z + .5, 9, 8, y + 1.4, { f: 4, l: 2, r: 2 }, { ww: 1.3, wh: 1.6 }); k.box(.6, .6, 12, COL.yellow, x, y + 3.6, z + 9); k.box(1.2, .8, 1.2, COL.dark, x, y + 2.9, z + 13.4); k.rod(.05, [x, y + 3, z + 13.4], [x, 5.4, z + 13.4], COL.dark); k.crate(x, 4, z + 13.4, 1.4); k.light(x, y + 3.3, z + 14.6, { pool: 0, color: '#ffb35a', size: .8 }); for (const s of [-1, 1]) k.rod(.12, [x, y + 4.4, z + 4.5], [x + s * .3, y + 3.9, z + 12], COL.yellow); }
    // stacks grow with the stock
    const n = Math.round((o.fill ?? 0) * [2, 3.4, 5][L - 1]), ox = L === 1 ? 8.5 : -16, rnd = seeded(21); for (let i = 0; i < n; i++) { const c = i % (L === 1 ? 6 : 14), l = i / (L === 1 ? 6 : 14) | 0; k.crate(ox + (L === 1 ? c % 3 : c % 14) * 1.75 + (L > 1 && c % 14 > 6 ? 4 : 0), .1 + l * 1.45, L === 1 ? -2 + (c / 3 | 0) * 1.8 : 7.6 + (l % 2) * .1, 1.4, ['#a27c55', '#8fa9ad', '#b58c5e'][rnd() * 3 | 0], (rnd() - .5) * .12); }
    k.box(1.3, 1, 2, COL.yellow, 10.6, .45, 8.8, { ry: .5 }); k.box(1.2, 1.2, .1, COL.dark, 10.2, 1.3, 8.2, { ry: .5 }); for (const s of [-.3, .3]) k.box(.12, .08, 1.3, COL.steel, 11.3 + s, .2, 10.2, { ry: .5 }); for (let i = 0; i < 4; i++) k.box(1.3, .14, 1.2, COL.wood, 15.6, .1 + i * .18, 10.6, { paint: S.plank, ry: i * .05 }); k.lamp(16.5, .1, 4, { h: 5.4, dir: -PI / 2 }); if (L === 1) { k.barrel(15, .1, -9, COL.blue); k.barrel(15.9, .1, -9.4, COL.blue); k.box(5, .5, 3, '#4e6f74', 13, .1, -9, { paint: S.thatch }); }
  },
  // Terminal: shelter, hall, glass hall with a clock tower.
  terminal(k, L) {
    yard(k, '#c7bda6', S.paver);
    if (L === 1) { k.box(20, .35, 7, '#f1ede2', 0, 3.8, -2); k.box(20.1, .5, .2, COL.teal, 0, 3.7, 1.5); for (const x of [-9, -3, 3, 9]) for (const z of [-5, 1]) k.box(.24, 3.7, .24, COL.teal, x, .1, z); k.box(18, 2.6, .12, COL.glass, 0, .7, -5.2, { paint: S.glass, glow: .35 }); for (const x of [-9, -4.5, 0, 4.5, 9]) k.box(.14, 3, .2, COL.white, x, .4, -5.2); for (const x of [-6, 0, 6]) k.bench(x, .1, -4, 0); k.box(4, 3, 3.6, '#efe6d2', -14.4, .1, -4, { paint: S.plaster }); k.box(4.6, .3, 4.2, COL.teal, -14.4, 3.1, -4); k.windows(-14.4, -4, 4, 3.6, 1.2, { f: 1 }, { ww: 2, wh: 1.2 }); k.sign(0, 4.05, 1.64, 0, 5, 'FERRIES'); for (const x of [-5, 5]) k.light(x, 3.6, -1, { pool: 6, floor: .1 }); k.tree(15, .1, -6, 1.2); k.planter(13, .1, 3, 4); }
    else {
      const w = L === 2 ? 26 : 30, d = 13, z = -5, h = L === 2 ? 6.5 : 8.5; k.box(w + .6, .5, d + .6, COL.stone, 0, 0, z, { paint: S.slab });
      if (L === 2) { k.box(w, h, d, '#ece2cc', 0, .4, z, { paint: S.plaster }); k.windows(0, z, w, d, 1, { f: 7, l: 3, r: 3 }, { ww: 2.3, wh: 4.4, frame: COL.teal }); k.box(w + 2, .5, d + 2, '#f1ede2', 0, h + .4, z); k.gable(w, 2.8, d, '#58737c', 0, h + .9, z, { paint: S.metal }); }
      else { // steel ribs, glass skin, curved roof
        k.box(w, h, d, COL.glass, 0, .4, z, { paint: S.glass, glow: .55 }); for (let i = 0; i <= 10; i++) { const x = -w / 2 + i * w / 10; for (const s of [-1, 1]) k.box(.28, h, .4, '#eef0ec', x, .4, z + s * d / 2); } for (const y of [3.2, 6]) for (const s of [-1, 1]) { k.box(w + .1, .16, .3, '#eef0ec', 0, y, z + s * d / 2); k.box(.3, .16, d, '#eef0ec', s * w / 2, y, z); } for (const q of [-4, 0, 4]) for (const s of [-1, 1]) k.box(.34, h, .24, '#eef0ec', s * w / 2, .4, z + q);
        const n = 9, R = 9.6, a0 = .82; for (let i = 0; i < n; i++) { const a = -a0 + (i + .5) / n * a0 * 2, len = 2 * R * Math.sin(a0 / n) + .06; k.box(w + 2, .28, len, i % 3 === 1 ? '#9fb6bb' : '#e9ebe6', 0, h + .3 + (Math.cos(a) - Math.cos(a0)) * R, z + Math.sin(a) * R, { rx: a, paint: i % 3 === 1 ? S.glass : S.metal }); } for (const s of [-1, 1]) k.box(.2, 2.2, d - 1, COL.glass, s * (w / 2), h + .4, z, { paint: S.glass, glow: .5 });
        const tx = -16.5, tz = 4.2; k.box(4, 19, 4, '#ece2cc', tx, 0, tz, { paint: S.plaster }); k.box(4.6, 1.2, 4.6, COL.stone, tx, 0, tz, { paint: S.slab }); for (const y of [6, 12.4]) k.box(4.3, .3, 4.3, '#d6c9ae', tx, y, tz); k.box(4.6, .4, 4.6, '#d6c9ae', tx, 18.6, tz); for (const r of [0, PI / 2, PI, -PI / 2]) { const sx = Math.sin(r), cz = Math.cos(r); k.cyl(1.45, 1.45, .14, '#fdf6e2', tx + sx * 2.05, 15.3, tz + cz * 2.05, { rx: Math.abs(cz) > .5 ? PI / 2 : 0, rz: Math.abs(sx) > .5 ? PI / 2 : 0, seg: 20, glow: .9 }); k.box(Math.abs(sx) > .5 ? .06 : .14, 1, Math.abs(sx) > .5 ? .14 : .06, COL.dark, tx + sx * 2.16, 15.3, tz + cz * 2.16); k.box(Math.abs(sx) > .5 ? .06 : .8, .14, Math.abs(sx) > .5 ? .8 : .06, COL.dark, tx + sx * 2.16 + Math.abs(cz) * .35, 15.3, tz + cz * 2.16 + Math.abs(sx) * .35); } k.hip(5, 4.6, 5, COL.teal, tx, 19, tz); k.rod(.07, [tx, 23, tz], [tx, 26, tz], COL.yellow); k.light(tx, 15.4, tz + 2.6, { pool: 0, size: 1.6 }); }
      k.box(w * .6, .35, 4, COL.teal, 0, 4.4, z + d / 2 + 2); for (const x of [-.27, -.09, .09, .27]) k.box(.24, 4.4, .24, COL.white, x * w, 0, z + d / 2 + 3.6); k.box(4.4, 3, .3, COL.glass, 0, .5, z + d / 2 + .1, { paint: S.glass, glow: 1 }); k.sign(0, 5.4, z + d / 2 + 3.9, 0, 7, 'TERMINAL'); for (const x of [-6, 0, 6]) k.light(x, 4.2, z + d / 2 + 2, { pool: 6, floor: .1 });
      for (const x of [-11, 11]) { k.planter(x, .1, 7.4, 5); k.tree(x + Math.sign(x) * 4.4, .1, 10.6, .95, '#6c8440'); } for (const x of [-5, 5]) { k.bench(x, .1, 8, 0); k.rod(.06, [x * 1.7, 0, 12.6], [x * 1.7, 7.5, 12.6], COL.white); k.flag(x * 1.7, 7.3, 12.6, x > 0 ? COL.teal : COL.yellow, 2); } }
    k.lamp(-17, .1, 11.8, { h: 4.6, dir: PI / 2 }); k.lamp(17, .1, 11.8, { h: 4.6, dir: -PI / 2 });
  },
  lighttower(k) {
    yard(k, '#c8b494', S.paver); lawn(k, -11, -2, 16, 23); lawn(k, 13, 0, 12, 24); const bands = [[3, 3.6], [2.6, 3], [2.25, 2.6], [1.95, 2.25], [1.7, 1.95]]; k.cyl(5, 5.4, 1.2, COL.stone, 2, 0, -5, { seg: 24, paint: S.brick });
    bands.forEach(([a, b], i) => k.cyl(a, b, 4.8, i % 2 ? '#2b6b8c' : '#f2eee4', 2, 1.2 + i * 4.8, -5, { seg: 24, paint: S.plaster })); for (const [i, y] of [4, 9, 14, 19].entries()) k.box(.8, 1.4, .3, COL.glass, 2 + (i % 2 ? .6 : -.4), y, -5 + 3.45 - i * .42, { paint: S.glass, glow: 1 });
    k.cyl(2.7, 2.2, .6, COL.dark, 2, 25.2, -5, { seg: 24 }); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; k.rod(.04, [2 + Math.cos(a) * 2.55, 25.8, -5 + Math.sin(a) * 2.55], [2 + Math.cos(a) * 2.55, 26.8, -5 + Math.sin(a) * 2.55], COL.dark, { seg: 4 }); } k.add(new THREE.TorusGeometry(2.55, .05, 4, 24), COL.dark, 2, 26.8, -5, { rx: PI / 2 }); k.cyl(1.2, 1.2, 2.4, '#fff4d8', 2, 25.8, -5, { seg: 12, glow: 1 }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; k.rod(.06, [2 + Math.cos(a) * 1.35, 25.8, -5 + Math.sin(a) * 1.35], [2 + Math.cos(a) * 1.35, 28.3, -5 + Math.sin(a) * 1.35], COL.dark, { seg: 4 }); } k.cyl(.12, 1.7, 1.6, '#2b6b8c', 2, 28.2, -5, { seg: 18 }); k.ball(.24, COL.yellow, 2, 30, -5);
    k.light(2, 27, -5, { pool: 0, size: 4.4, color: '#ffe2a8' }); k.door(2, 1.2, -1.45, 1.2, 2.3, COL.navy); k.box(2, 1, 1.6, COL.stone, 2, .1, -.5, { paint: S.slab });
    k.box(9, 3.2, 6.4, '#f0ece0', -10, .1, -6, { paint: S.plaster }); k.gable(10, 2.6, 7.6, COL.terra, -10, 3.3, -6, { paint: S.tile }); k.windows(-10, -6, 9, 6.4, 1.1, { f: 3, l: 1 }, { ww: 1.1, wh: 1.4, shutter: '#2b6b8c' }); k.box(.9, 2, .9, '#a5583d', -7.6, 4.2, -7.4, { paint: S.brick }); k.box(2.6, .1, 12, '#cbb391', 2, .12, 6, { paint: S.paver }); k.box(3.4, .9, .16, COL.navy, 6.5, 1.1, 11); for (const s of [-1.5, 1.5]) k.box(.14, 1.5, .14, COL.darkwood, 6.5 + s, .1, 11); k.sign(6.5, 1.55, 11.12, 0, 3.3, 'HARBOR LIGHT');
    k.tree(14, .1, -8, 1.3); k.tree(16, .1, 2, 1); k.tree(-16.5, .1, 3, 1.1, '#6c8440'); for (let i = 0; i < 7; i++) k.shrub(-16 + i * 1.7, .1, 9.6, .7, i % 2 ? '#7a8f3f' : '#5f8440'); k.lamp(-1.6, .1, 9, { h: 4, dir: PI / 2 }); k.bench(11, .1, 7, 0);
  },
  boatyard(k) {
    yard(k, '#a89f8d'); const w = 19, d = 17, h = 8, x = -7, z = -4; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(.5, h, .5, '#6f5239', x + s * w / 2, .1, z - d / 2 + i * d / 4); k.box(w, h, .3, '#8fa3a2', x, .1, z - d / 2, { paint: S.metal }); k.box(.3, h * .55, d, '#8fa3a2', x - w / 2, h * .45, z, { paint: S.metal }); k.box(.3, h * .55, d, '#8fa3a2', x + w / 2, h * .45, z, { paint: S.metal }); k.gable(d + 1.4, 4, w + 1.4, '#a8503a', x, h + .1, z, { ry: PI / 2, paint: S.metal }); k.box(w, 1.2, .3, '#8fa3a2', x, h - 1, z + d / 2, { paint: S.metal }); k.sign(x, h - .4, z + d / 2 + .2, 0, 5.6, 'BOATYARD');
    // a hull in frame
    k.box(.5, .5, 13, '#9a7449', x, 1, z + .5, { paint: S.plank }); for (let i = 0; i < 13; i++) { const q = i / 12, b = 2.7 * Math.sin(Math.min(1, q * 1.5 + .28) * PI * .5) * (q > .7 ? 1 - Math.pow((q - .7) / .3, 2) * .85 : 1), zz = z - 5.5 + i; for (const s of [-1, 1]) { k.rod(.11, [x, 1.3, zz], [x + s * b * .75, 2, zz], '#c39a63', { seg: 4 }); k.rod(.11, [x + s * b * .75, 2, zz], [x + s * b, 4.3, zz], '#c39a63', { seg: 4 }); } if (i < 8) for (const s of [-1, 1]) k.box(.1, .5, 1.05, '#b0814c', x + s * b * .93, 2.6, zz + .5, { rz: -s * .15 }); } k.rod(.12, [x, 1.3, z + 6.5], [x, 4.8, z + 7.4], '#c39a63'); for (const q of [-4, 0, 4]) k.box(4, .9, .5, COL.darkwood, x, .1, z + q); for (const q of [-5, 3]) k.light(x, 7, z + q, { pool: 7, floor: .1 }); for (const q of [-5, 3]) k.box(1.2, .2, .5, '#fff0cc', x, 7.2, z + q, { glow: 1 });
    cradle(k, 10, .1, -5, 10, '#f0ece0'); cradle(k, 10.4, .1, 6.6, 7.5, '#26465d', -.4); for (let i = 0; i < 9; i++) k.box(.45, .32, 7, '#b98d5a', 16.6 + (i % 3) * .5, .1 + (i / 3 | 0) * .34, -5, { paint: S.plank }); k.box(6, 1, 1.4, COL.wood, -13, .1, 9, { paint: S.plank }); k.barrel(-8.4, .1, 9.4, COL.red); k.barrel(-7.6, .1, 9, COL.teal); k.lamp(4.6, .1, 10.6, { h: 5, dir: PI }); k.rod(.06, [17.6, 0, 12], [17.6, 7, 12], COL.white); k.flag(17.6, 6.8, 12, '#cf6b2c', 2);
  },
  beachclub(k) {
    k.box(39.4, .12, 29.4, '#e0cb9b', 0, 0, 0, { paint: S.sand }); kerb(k); k.box(17, .24, 10, '#cdb58c', 5, .06, 3, { paint: S.plank }); k.box(12.6, .1, 6, '#5fc3c6', 5, .27, 3, { paint: S.glass, glow: .35 }); for (const s of [-1, 1]) { k.box(13.4, .16, .5, '#f2eee4', 5, .27, 3 + s * 3.2); k.box(.5, .16, 6.8, '#f2eee4', 5 + s * 6.5, .27, 3); }
    k.box(13, .4, 8, COL.wood, -9, .1, -7.6, { paint: S.plank }); k.box(9, 3.2, 5, '#f3ead6', -10.4, .5, -9, { paint: S.plaster }); k.hip(14.6, 3.4, 9.6, '#b0955c', -9, 3.6, -7.6, { paint: S.thatch }); for (const [a, b] of [[-15, -4], [-9, -4], [-3, -4], [-3, -11.4]]) k.cyl(.16, .16, 3.4, '#8b6a47', a, .4, b, { seg: 7 }); k.box(8, 1.1, .8, '#8b5e3c', -9.6, .5, -5, { paint: S.plank }); k.box(8.4, .12, 1.1, '#e6d6b4', -9.6, 1.6, -5); for (let i = 0; i < 5; i++) { k.cyl(.22, .22, .1, COL.orange, -12.8 + i * 1.6, 1.25, -3.9, { seg: 8 }); k.cyl(.05, .05, .85, COL.dark, -12.8 + i * 1.6, .4, -3.9, { seg: 5 }); } k.sign(-9, 3.7, -2.7, 0, 5.4, 'BEACH CLUB'); k.light(-9, 3.2, -4.4, { pool: 7, floor: .5 }); k.light(5, .8, 3, { pool: 8, floor: .4, color: '#6fe6ea', size: .8 });
    const lounger = (x, z, r) => { k.box(.8, .3, 1.7, '#f4f0e6', x, .3, z, { ry: r }); k.box(.8, .1, .8, '#f4f0e6', x - Math.sin(r) * 1.1, .7, z - Math.cos(r) * 1.1, { ry: r, rx: .6 }); }; for (let i = 0; i < 5; i++) { lounger(-.4 + i * 2.8, -3.4, 0); if (i % 2 === 0) parasol(k, .9 + i * 2.8, .2, -3.6, i % 4 ? '#e0a93a' : '#d9653b'); } for (let i = 0; i < 4; i++) { lounger(-13 + i * 3.2, 8.6, 0); parasol(k, -11.7 + i * 3.2, .1, 8.4, i % 2 ? '#ebe6da' : '#3f9aa0'); }
    for (const [i, z] of [-9, -3.4, 3, 9].entries()) { k.box(2.8, .2, 2.8, COL.wood, 17.4, .1, z, { paint: S.plank }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(.12, 2.4, .12, COL.white, 17.4 + a * 1.3, .2, z + b * 1.3); k.box(3, .12, 3, i % 2 ? '#f3ead6' : '#e8b89a', 17.4, 2.6, z); k.box(2.2, .4, 1.6, '#f4f0e6', 17.4, .3, z); }
    k.palm(-17, .1, 2, 7); k.palm(-2, .1, 11, 6.2); k.palm(12.5, .1, -8, 7.6); k.palm(14, .1, 11.6, 6.4); k.palm(-16, .1, 11, 5.6); k.lamp(-4, .1, 5.6, { h: 3.4, dir: PI / 2, pool: 5 });
  },
};

function emptyPlot(k, id) {
  k.box(39.4, .12, 29.4, '#74863f', 0, 0, 0, { paint: S.grass }); kerb(k); const r = seeded(id * 97 + 13);
  k.cyl(3.5, 3.9, .05, '#b7a47c', (r() - .5) * 18, .1, (r() - .5) * 10, { seg: 9, paint: S.sand, sx: 1.5 }); for (let i = 0; i < 9; i++) { const x = (r() - .5) * 35, z = (r() - .5) * 25; k.shrub(x, .02, z, .35 + r() * .55, r() < .5 ? '#7f8f42' : '#5f7a38'); } for (let i = 0; i < 6; i++) { const q = .2 + r() * .3; k.add(boulder(), '#8b8578', (r() - .5) * 35, .08, (r() - .5) * 25, { paint: S.rock, sx: q * 1.3, sy: q, sz: q, ry: i }); }
  for (const s of [-1.4, 1.4]) k.box(.16, 2.2, .16, COL.darkwood, s, 0, 11.4); k.box(3.7, 1.02, .12, '#f0ead9', 0, 1.35, 11.4); k.sign(0, 1.86, 11.48, 0, 3.6, 'FOR BUILDING');
  if (id % 3 === 0) k.tree(-14 + r() * 5, .05, -8, 1 + r() * .3, '#6c8440'); if (id % 3 === 1) { k.box(2.4, .9, 1.2, COL.wood, 11, .1, -7, { paint: S.plank, ry: .4 }); k.crate(13, .1, -5.6, 1, '#7e6a50', .7); }
}
function scaffold(k, w, d, h, x = 0, z = 0) {
  const nx = Math.max(2, Math.round(w / 4.5)), nz = Math.max(2, Math.round(d / 4.5)), nl = Math.ceil(h / 2.6) + 1;
  for (let l = 1; l <= nl; l++) { const y = l * 2.6 - .8; for (const s of [-1, 1]) { k.box(w + 1, .1, .9, '#b98d5a', x, y, z + s * (d / 2 + .2), { paint: S.plank }); k.rod(.05, [x - w / 2 - .5, y + 1, z + s * (d / 2 + .7)], [x + w / 2 + .5, y + 1, z + s * (d / 2 + .7)], COL.yellow, { seg: 4 }); k.box(.9, .1, d, '#b98d5a', x + s * (w / 2 + .2), y, z, { paint: S.plank }); } }
  const H = nl * 2.6; for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) for (const o of [-.25, .7]) k.box(.09, H, .09, COL.steel, x - w / 2 + i * w / nx, 0, z + s * (d / 2 + o)); for (let i = 0; i <= nz; i++) for (const s of [-1, 1]) for (const o of [-.25, .7]) k.box(.09, H, .09, COL.steel, x + s * (w / 2 + o), 0, z - d / 2 + i * d / nz);
  for (let i = 0; i < nx; i++) k.rod(.045, [x - w / 2 + i * w / nx, .2, z + d / 2 + .75], [x - w / 2 + (i + 1) * w / nx, Math.min(H, 5), z + d / 2 + .75], COL.steel, { seg: 4 });
}
function siteCrane(k, x, z, h, L) { // tower crane that is never cut off by the construction height
  const o = { rust: 1 }, c = COL.yellow; for (const a of [-.6, .6]) for (const b of [-.6, .6]) k.box(.16, h, .16, c, x + a, 0, z + b, o); const n = Math.round(h / 2.2); for (let i = 0; i < n; i++) { const y = i * h / n, y1 = (i + 1) * h / n, s = i % 2 ? .6 : -.6; k.rod(.06, [x - s, y, z + .6], [x + s, y1, z + .6], c, { ...o, seg: 4 }); k.rod(.06, [x + .6, y, z - s], [x + .6, y1, z + s], c, { ...o, seg: 4 }); }
  k.box(3, .8, 3, COL.stone, x, 0, z, o); k.box(1.5, 1.9, 1.5, '#ece7da', x + 1, h - 2, z + .9, o); const s = x > 0 ? -1 : 1; for (const [y, b] of [[h, .5], [h, -.5], [h + 1.1, 0]]) k.box(L + 9, .16, .16, c, x + s * (L / 2 - 4.5), y, z + b, o); for (let i = 0; i < L / 2; i++) k.rod(.05, [x + s * i * 2, h, z + (i % 2 ? .5 : -.5)], [x + s * (i * 2 + 1), h + 1.1, z], c, { ...o, seg: 4 }); k.box(2.6, 1.8, 1.4, COL.stone, x - s * 7.6, h - 1.6, z, o); k.box(.25, 4.4, .25, c, x, h, z, o); k.rod(.04, [x, h + 4.3, z], [x + s * L * .75, h + 1.1, z], COL.dark, { ...o, seg: 4 }); k.rod(.04, [x, h + 4.3, z], [x - s * 7.6, h + 1, z], COL.dark, { ...o, seg: 4 }); k.rod(.04, [x + s * L * .62, h, z], [x + s * L * .62, h * .62, z], COL.dark, { ...o, seg: 4 }); k.box(1.6, .5, 1.6, COL.wood, x + s * L * .62, h * .62 - .5, z, o);
}
function siteClutter(k, w, d, text = true) { // fence, sand, mixer, stacked bricks
  for (let x = -w / 2 + 1; x < w / 2 - 2; x += 3) if (Math.abs(x + 1.5) > 3) { k.box(2.9, 1.1, .08, x % 2 ? '#e9e4d6' : COL.orange, x + 1.5, .2, d / 2 - 1); k.box(.1, 1.4, .1, COL.dark, x, 0, d / 2 - 1); }
  k.cyl(.1, 1.9, 1.3, '#d6bf8c', w / 2 - 5, .05, d / 2 - 4.5, { seg: 10, paint: S.sand }); k.box(1.8, 1.1, 1.2, '#a5583d', w / 2 - 9, .1, d / 2 - 4, { paint: S.brick }); k.cyl(.7, .45, 1.1, COL.orange, -w / 2 + 4, .9, d / 2 - 4, { seg: 10, rz: .5 }); k.box(1.2, .8, .8, COL.dark, -w / 2 + 4, .1, d / 2 - 4);
  if (text) k.sign(0, 1.5, d / 2 - .9, 0, 4.4, 'IN PROGRESS');
}

// The Grand Harbor. Every stage adds to the last one. y = 0 at the quay.
const GRAND = [
  k => { // 1: terrace, steps and two arcades
    k.box(66, 1.2, 40, '#d9ceb4', 0, 0, -3, { paint: S.slab }); for (let i = 0; i < 4; i++) k.box(26, .3, 1, '#e6dcc4', 0, .9 - i * .3, 17.5 + i * .9); for (const s of [-1, 1]) { k.box(14, 6.4, 26, '#eee3cb', s * 25, 1.2, -7, { paint: S.plaster }); k.box(15, .6, 27, '#d9c8a4', s * 25, 7.6, -7); k.windows(s * 25, -7, 14, 26, 2.4, { f: 3, [s > 0 ? 'r' : 'l']: 6 }, { ww: 1.8, wh: 3.4, frame: '#d9c8a4' }); k.hip(14.4, 2.4, 26.4, COL.teal, s * 25, 8.2, -7); for (let i = 0; i < 6; i++) k.cyl(.32, .36, 5, '#f3ead6', s * (19.5 + i * 2.2), 1.2, 8, { seg: 10 }); k.box(13.6, .7, 3, '#e6dcc4', s * 25, 6.2, 7.6); k.lamp(s * 14, 1.2, 14, { h: 4.4, dir: PI, pool: 6 }); k.light(s * 25, 5.6, 9, { pool: 7, floor: 1.2 }); }
  },
  k => { // 2: the great hall with arched windows
    k.box(36, 13, 24, '#f1e7d0', 0, 1.2, -8, { paint: S.plaster }); k.box(37, 1, 25, '#d9c8a4', 0, 14, -8); for (const x of [-13.5, -6.75, 0, 6.75, 13.5]) { k.box(4.7, 8, .5, '#d9c8a4', x, 1.6, 4); k.box(3.9, 7.6, .7, COL.glass, x, 1.7, 4, { paint: S.glass, glow: 1 }); k.cyl(1.95, 1.95, .7, COL.glass, x, 9, 4, { rx: PI / 2, seg: 20, paint: S.glass, glow: 1 }); k.add(new THREE.TorusGeometry(2.15, .22, 5, 14, PI), '#d9c8a4', x, 9.35, 4.2); k.box(.16, 9, .8, '#d9c8a4', x, 1.7, 4); } for (const x of [-10.1, -3.4, 3.4, 10.1]) { k.cyl(.6, .7, 12, '#f8f0dc', x, 1.6, 4.9, { seg: 14 }); k.box(1.8, .7, 1.8, '#d9c8a4', x, 13.4, 4.9); } k.box(37, 1.4, 3.4, '#f1e7d0', 0, 14.2, 4.4); k.windows(0, -8, 36, 24, 3, { l: 4, r: 4, b: 7 }, { ww: 2, wh: 6, frame: '#d9c8a4' }); k.sign(0, 14.95, 6.2, 0, 12, 'GRAND HARBOR'); for (const x of [-10, 0, 10]) k.light(x, 8, 6, { pool: 9, floor: 1.2, size: 1.4 });
  },
  k => { // 3: the tower
    const x = 0, z = -14; k.box(11, 30, 11, '#f1e7d0', x, 13, z, { paint: S.plaster }); for (const y of [22, 30, 38]) { k.box(11.8, .6, 11.8, '#d9c8a4', x, y, z); k.windows(x, z, 11, 11, y - 6, { f: 3, l: 3, r: 3, b: 3 }, { ww: 1.4, wh: 4, frame: '#d9c8a4' }); } k.box(13, 1, 13, '#d9c8a4', x, 43, z); for (const r of [0, 1, 2, 3]) { const a = r * PI / 2, s = Math.round(Math.sin(a)), c = Math.round(Math.cos(a)); k.cyl(2.4, 2.4, .3, '#fdf6e2', x + s * 5.6, 40.3, z + c * 5.6, { rx: c ? PI / 2 : 0, rz: s ? PI / 2 : 0, seg: 24, glow: 1 }); k.box(s ? .1 : .2, 1.8, s ? .2 : .1, COL.dark, x + s * 5.85, 40.4, z + c * 5.85); k.box(s ? .1 : 1.3, .2, s ? 1.3 : .1, COL.dark, x + s * 5.85 + (c ? .6 : 0), 40.3, z + c * 5.85 + (s ? .6 : 0)); } for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; k.cyl(.35, .4, 5, '#f8f0dc', x + Math.cos(a) * 4.2, 44, z + Math.sin(a) * 4.2, { seg: 8 }); } k.cyl(3.2, 3.2, 4.6, '#ffe9bd', x, 44, z, { seg: 12, glow: .8 }); k.cyl(5.2, 5.4, .8, '#d9c8a4', x, 49, z, { seg: 20 }); k.light(x, 47, z + 5, { pool: 0, size: 4, color: '#ffd890' });
  },
  k => { // 4: domes, spire, fountain, flags
    k.add(new THREE.SphereGeometry(5, 20, 9, 0, PI * 2, 0, PI / 2), COL.teal, 0, 49.8, -14, { sy: 1.05, paint: S.metal }); k.cyl(.8, 1, 1.8, '#e2b340', 0, 54.6, -14, { seg: 10 }); k.cyl(.04, .5, 6, '#e2b340', 0, 56.2, -14, { seg: 8 }); k.light(0, 62, -14, { pool: 0, size: 1.5, color: '#ff5a46', blink: 2 }); for (const s of [-1, 1]) { k.add(new THREE.SphereGeometry(5.4, 20, 9, 0, PI * 2, 0, PI / 2), COL.glass, s * 12, 15, -7, { paint: S.glass, glow: .7 }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI; k.add(new THREE.TorusGeometry(5.45, .12, 4, 20, PI), '#e2b340', s * 12, 15, -7, { ry: a }); } k.cyl(5.7, 5.9, .9, '#d9c8a4', s * 12, 14.6, -7, { seg: 24 }); k.cyl(.05, .35, 2.4, '#e2b340', s * 12, 20.3, -7, { seg: 8 }); }
    k.cyl(5.4, 5.7, .8, '#e6dcc4', 0, 1.2, 12, { seg: 28, paint: S.slab }); k.cyl(4.9, 4.9, .1, '#4f97a3', 0, 1.95, 12, { seg: 28, paint: S.glass, glow: .3 }); k.cyl(.9, 1.3, 2.2, '#e6dcc4', 0, 1.8, 12, { seg: 14 }); k.cyl(2.4, .6, .6, '#e6dcc4', 0, 3.8, 12, { seg: 18 }); k.cyl(.25, .35, 1.5, '#e2b340', 0, 4.3, 12, { seg: 8 }); k.light(0, 3, 12, { pool: 9, floor: 1.25, color: '#8fe0ea', size: 1.1 }); for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { k.rod(.08, [s * (16 + i * 4.6), .2, 21], [s * (16 + i * 4.6), 9.5, 21], COL.white); k.flag(s * (16 + i * 4.6), 9.2, 21, ['#b0382c', '#26465d', '#e2b340', '#2f6e52'][i], 2.6); } k.planter(s * 9.6, 1.2, 14.6, 4, 1); k.tree(s * 15, 1.2, 10.6, 1.2, '#58793a'); } }
];
const GRAND_H = [11, 15.6, 50, 63];
function finaleGround(k, unlocked) {
  if (!unlocked) { // overgrown and fenced
    k.box(69, .1, 49, '#66743c', 0, 0, 0, { paint: S.grass }); const r = seeded(31); for (let i = 0; i < 46; i++) k.shrub((r() - .5) * 64, 0, (r() - .5) * 44, .5 + r() * 1.3, ['#5d7434', '#7b8740', '#4c6630'][r() * 3 | 0]); for (let i = 0; i < 7; i++) k.tree((r() - .5) * 60, 0, (r() - .5) * 40, .8 + r() * .7, r() < .5 ? '#5d7434' : '#6c8440'); k.box(12, 2.6, 2.6, '#8a5a44', -20, .1, 6, { ry: .2, paint: S.metal }); k.box(20, 2.4, .6, '#a39a88', 8, 0, -12, { paint: S.brick }); k.box(.6, 3.8, 14, '#a39a88', 18, 0, -5, { paint: S.brick }); k.box(8, 1.2, .6, '#a39a88', -4, 0, -4, { paint: S.brick, ry: .3 });
  } else { k.box(69, .12, 49, '#cdbb98', 0, 0, 0, { paint: S.paver }); for (const s of [-1, 1]) k.box(12, .12, 6, COL.grass, s * 27, .06, 21, { paint: S.grass }); }
}
const fence = k => { const post = (x, z) => k.box(.12, 2.1, .12, '#8a8f8c', x, 0, z), run = (a, b, c, d) => { for (const y of [.5, 1.2, 1.95]) k.rod(.035, [a, y, b], [c, y, d], '#8a8f8c', { seg: 4 }); const n = Math.round(Math.hypot(c - a, d - b) / 3.5); for (let i = 0; i <= n; i++) post(a + (c - a) * i / n, b + (d - b) * i / n); }; run(-34.6, 24.6, -4, 24.6); run(4, 24.6, 34.6, 24.6); run(-34.6, -24.6, 34.6, -24.6); run(-34.6, -24.6, -34.6, 24.6); run(34.6, -24.6, 34.6, 24.6); for (const s of [-4, 4]) k.box(.5, 2.8, .5, COL.stone, s, 0, 24.6, { paint: S.brick }); k.box(7.4, 1.9, .14, '#7a4a33', 0, .3, 24.6, { paint: S.plank }); k.box(8.6, 2.2, .2, COL.navy, 0, 2.9, 24.6); k.sign(0, 4, 24.75, 0, 8.4, 'GRAND HARBOR'); };

// ---- name boards ----
const TEXTS = ['HARBOR', 'HARB   R', 'FOR BUILDING', 'HARBOR MASTER', 'FUEL', 'REPAIRS', 'HARBOR OFFICE', 'CAFE', 'RESTAURANT', 'WAREHOUSE', 'FERRIES', 'TERMINAL', 'BOATYARD', 'BEACH CLUB', 'GRAND HARBOR', 'CLOSED', 'NEW DOCK', 'NEW QUAY', 'GULL ISLAND', 'IN PROGRESS', 'HARBOR LIGHT', 'WELCOME'];
const PAPER = { 'FOR BUILDING': 1, CLOSED: 2, 'IN PROGRESS': 3, FUEL: 2, 'NEW DOCK': 1, 'NEW QUAY': 1, WELCOME: 4 };
class Boards {
  constructor(scene) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
    TEXTS.forEach((t, i) => { const x = (i % 4) * 256, y = (i >> 2) * 64, s = PAPER[t] || 0; g.fillStyle = ['#20394b', '#f0ead9', '#a93226', '#dda32a', '#2c7a58'][s]; g.fillRect(x, y, 256, 64); g.strokeStyle = g.fillStyle = ['#f4eddc', '#20394b', '#fff6e4', '#22282c', '#fff6e4'][s]; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, 246, 54); let f = 40; do g.font = `600 ${f}px Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif`; while (g.measureText(t).width > 224 && (f -= 2) > 14); g.fillText(t, x + 128, y + 34); });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const geo = new THREE.PlaneGeometry(1, .25); this.cell = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BOARDS * 2), 2); geo.setAttribute('aCell', this.cell);
    const m = new THREE.MeshLambertMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0 }); this.mat = m;
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vec2 cuv = vec2((aCell.x + uv.x) * 0.25, 1.0 - (aCell.y + 1.0 - uv.y) * 0.125); vMapUv = cuv; vEmissiveMapUv = cuv;'); };
    this.mesh = new THREE.InstancedMesh(geo, m, MAX_BOARDS); this.mesh.count = 0; this.mesh.frustumCulled = false; scene.add(this.mesh); this.o = new THREE.Object3D();
  }
  set(list) { const n = Math.min(MAX_BOARDS, list.length), o = this.o; for (let i = 0; i < n; i++) { const s = list[i], t = Math.max(0, TEXTS.indexOf(s.text)); o.position.set(s.x, s.y, s.z); o.rotation.set(0, s.yaw, 0); o.scale.setScalar(s.w); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); this.cell.setXY(i, t % 4, t >> 2); } this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = this.cell.needsUpdate = true; }
}

// ---- sites ----
export class Buildings {
  constructor(scene) {
    this.scene = scene; this.boards = new Boards(scene); this.sites = PLOTS.map(() => null); this.lamps = []; this.signs = []; this.flags = []; this.plants = []; this.ghosts = {};
    for (const p of PLOTS) this.sites[p.id] = { key: '', mat: landMaterial({ ao: true, rise: true }), scafMat: null, mesh: null, scaf: null, lists: null, h: 1, x: p.x, z: p.z };
    this.fin = { key: '', mat: landMaterial({ ao: true, rise: true }), mat2: landMaterial({ rise: true }), scafMat: landMaterial({ rise: true }), mesh: null, next: null, scaf: null, lists: null, h: 3 };
    this.zones(); this.ghostMat = this.makeGhost(); this.ghost = new THREE.Mesh(new THREE.BufferGeometry(), this.ghostMat); this.ghost.visible = false; this.ghost.renderOrder = 8; scene.add(this.ghost); this.paths(); this.place = null; this.sel = null; this.fronts = [];
  }
  show(site, slot, geo, mat, x, z, cast) { let m = site[slot]; if (!geo) { if (m) { m.geometry.dispose(); m.visible = false; } return; } if (!m) { m = site[slot] = new THREE.Mesh(geo, mat); m.position.set(x, Y, z); m.receiveShadow = true; m.layers.enable(MIRRORED); this.scene.add(m); } else { m.geometry.dispose(); m.geometry = geo; m.visible = true; } m.castShadow = cast; }

  // Compares with what is drawn; returns true when lamps, flags or boards changed.
  sync(s) {
    let changed = false;
    for (const p of PLOTS) {
      const q = s.plots[p.id], S0 = this.sites[p.id]; let key = 'empty';
      if (q) { const cap = BUILDINGS[q.type]?.lots?.[Math.max(0, q.level - 1)] || 1, fill = q.type === 'warehouse' && q.level ? Math.ceil(clamp(s.fish.stock / cap) * 6) : 0; key = `${q.type}:${q.level}:${q.work ? 'w' + q.work.to + (q.work.move ? 'm' : '') : ''}:${fill}:${q.hurt ? 'x' : ''}`; if (key !== S0.key) this.rebuild(p, S0, q, fill); }
      else if (key !== S0.key) { const k = new Kit(); emptyPlot(k, p.id); this.finish(S0, k, false); this.show(S0, 'scaf', null); }
      if (key !== S0.key) { S0.key = key; changed = true; }
      if (q && q.work) { const part = clamp(1 - q.work.left / (q.work.total || 1)), fresh = !q.level || q.work.move, top = S0.top; S0.mat.userData.u.uRise.value = fresh ? .3 + part * top : 1e6; S0.scafMat.userData.u.uRise.value = fresh ? 3 + part * (top + 1) : 2.5 + part * (top + 2.5); }
    }
    const f = s.finale || { stage: 0, left: 0 }, key = `${s.tier >= 5}:${f.stage}:${f.left > 0}`, F = this.fin;
    if (key !== F.key) { F.key = key; changed = true; this.rebuildFinale(s.tier >= 5, f.stage, f.left > 0); }
    if (f.left > 0) { const n = Math.min(3, f.stage), part = clamp(1 - f.left / FINALE.minutes), lo = n > 1 ? GRAND_H[n - 1] - 4 : 0; F.mat2.userData.u.uRise.value = .4 + lo + part * (GRAND_H[n] - lo); F.scafMat.userData.u.uRise.value = lo + 4 + part * (GRAND_H[n] - lo); }
    if (changed) this.collect(); return changed;
  }
  finish(site, k, cast) { const lists = { lamps: k.lamps, signs: k.signs, flags: k.flags, plants: k.plants }, g = k.bake(); for (const l of [k.lamps, k.signs, k.flags, k.plants]) for (const e of l) { e.x += site.x; e.y += Y; e.z += site.z; if (e.ground !== undefined) e.ground += Y; } site.lists = lists; site.top = g.boundingBox.max.y; this.show(site, 'mesh', g, site.mat, site.x, site.z, cast); }
  rebuild(p, site, q, fill) {
    const fresh = !q.level || (q.work && q.work.move), level = q.work && !q.level ? q.work.to : q.level || 1, k = new Kit(); (MODEL[q.type] || emptyPlot)(k, level, { fill });
    this.finish(site, k, true); site.mat.userData.u.uRise.value = 1e6;
    if (q.work) {
      if (!site.scafMat) site.scafMat = landMaterial({ rise: true });
      if (fresh) { site.lists = { lamps: [], signs: [], flags: [], plants: [] }; site.mesh.castShadow = false; }
      const c = new Kit(), top = Math.min(site.top, 24); scaffold(c, 30, 18, top + (fresh ? 0 : 2.5), -1, -4.5); siteClutter(c, 38, 29); const e = c.signs; for (const x of e) { x.x += site.x; x.y += Y; x.z += site.z; site.lists.signs.push(x); }
      if (site.top > 12 || level === 3) { siteCrane(c, 17, -11, 27, 24); }
      this.show(site, 'scaf', c.bake(), site.scafMat, site.x, site.z, true);
    } else if (q.hurt) {                                                          // broken by the Great Storm: no light, and planks until it is repaired
      if (!site.scafMat) site.scafMat = landMaterial({ rise: true }); site.scafMat.userData.u.uRise.value = 1e6; site.lists.lamps.length = 0;
      const c = new Kit(); wreck(c, site.top); this.show(site, 'scaf', c.bake(), site.scafMat, site.x, site.z, true);
    } else this.show(site, 'scaf', null);
  }
  rebuildFinale(open, stage, building) {
    const F = this.fin, X = FINALE_SITE; F.x = X.x; F.z = X.z; const k = new Kit(); finaleGround(k, open); if (!open || (!stage && !building)) fence(k); for (let i = 0; i < stage && i < 4; i++) GRAND[i](k);
    this.finish(F, k, true); F.mat.userData.u.uRise.value = 1e6;
    if (building && stage < 4) { const n = new Kit(); GRAND[stage](n); this.show(F, 'next', n.bake(), F.mat2, X.x, X.z, false); const c = new Kit(), z = stage === 2 ? -14 : -5, w = [60, 38, 14, 14][stage], d = [30, 27, 14, 14][stage]; scaffold(c, w, d, GRAND_H[stage], 0, stage === 3 ? -14 : z); siteClutter(c, 66, 49); for (const e of c.signs) { e.x += X.x; e.y += Y; e.z += X.z; F.lists.signs.push(e); } siteCrane(c, -26, -21, [26, 32, 66, 74][stage], 42); this.show(F, 'scaf', c.bake(), F.scafMat, X.x, X.z, true); }
    else { this.show(F, 'next', null); this.show(F, 'scaf', null); }
  }
  collect() { this.lamps.length = this.signs.length = this.flags.length = this.plants.length = 0; for (const s of [...this.sites, this.fin]) if (s.lists) { this.lamps.push(...s.lists.lamps); this.signs.push(...s.lists.signs); this.flags.push(...s.lists.flags); this.plants.push(...s.lists.plants); } }
  top(plot) { return this.sites[plot].top || 1; }

  // ---- overlay: one flat instanced quad per highlighted zone ----
  zones() {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2); this.za = new THREE.InstancedBufferAttribute(new Float32Array(16 * 4), 4); g.setAttribute('aZone', this.za);
    // state: 1 may build, 2 may not, 3 may build and under the pointer, 4 may not and under the pointer, 5 selected, 6 selected, round, 7 a dock that gains from the building, 8 a dock in front of it that does not
    this.zu = { uT: { value: 0 } };
    this.zone = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: this.zu, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: 'attribute vec4 aZone; varying vec4 vZ; varying vec2 vP; void main(){ vZ = aZone; vP = position.xz * aZone.xy; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uT; varying vec4 vZ; varying vec2 vP;
        void main(){
          int st = int(vZ.z + 0.5); vec2 h = vZ.xy * 0.5; float e = min(h.x - abs(vP.x), h.y - abs(vP.y)); vec2 q = abs(vP); float pulse = 0.5 + 0.5 * sin(uT * 3.0);
          if (st == 6) e = h.x - length(vP);
          if (e < 0.0) discard;
          vec3 c; float a = 0.0; bool good = st == 1 || st == 3;
          float line = 1.0 - smoothstep(0.55, 0.85, e);
          if (good) { c = st == 3 ? vec3(0.45, 1.0, 0.62) : vec3(0.36, 0.95, 0.85); a = max(line, 0.16 + 0.10 * pulse) * (st == 3 ? 1.0 : 0.85);
            if (st == 3) a = max(a, 0.34); else { float pl = max(step(q.x, 0.28) * step(q.y, 2.0), step(q.y, 0.28) * step(q.x, 2.0)); a = max(a, pl * 0.95); } }
          else if (st == 2 || st == 4) { c = st == 4 ? vec3(1.0, 0.30, 0.20) : vec3(0.09, 0.12, 0.15); float hatch = step(0.62, fract((vP.x + vP.y) / 3.0)); a = max(line * 0.9, 0.20 + hatch * 0.42); if (st == 4) { float r = min(abs(vP.x - vP.y), abs(vP.x + vP.y)); a = max(a, (1.0 - smoothstep(0.7, 1.0, r)) * step(q.x, 5.0)); } }
          else if (st == 7) { c = vec3(0.45, 1.0, 0.62); a = max((1.0 - smoothstep(0.25, 0.5, e)) * 0.9, exp(-e * 0.42) * (0.42 + 0.16 * pulse) + 0.05); }
          else if (st == 8) { c = vec3(0.86, 0.91, 0.96); a = (1.0 - smoothstep(0.25, 0.5, e)) * 0.7 * step(0.5, fract((q.x > h.x - 0.6 ? vP.y : vP.x) / 4.0)) + 0.03; }
          else { c = vec3(1.0, 0.80, 0.26); float dash = step(0.35, fract((q.x > h.x - 1.2 ? vP.y : vP.x) / 3.0 - uT * 0.5)); if (st == 6) dash = step(0.35, fract(atan(vP.y, vP.x) * 6.0 - uT * 0.5)); a = (1.0 - smoothstep(0.7, 1.0, st == 6 ? e * 0.35 : e)) * (0.45 + 0.55 * dash); a = max(a, 0.06); }
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }` }), 16);
    this.zone.count = 0; this.zone.visible = false; this.zone.frustumCulled = false; this.zone.renderOrder = 7; this.scene.add(this.zone); this.o = new THREE.Object3D(); this.zn = 0;
  }
  put(x, y, z, w, d, state) { const o = this.o; o.position.set(x, y, z); o.scale.set(w, 1, d); o.rotation.set(0, 0, 0); o.updateMatrix(); this.zone.setMatrixAt(this.zn, o.matrix); this.za.setXYZW(this.zn, w, d, state, 0); this.zn++; }
  /* The way from a plot to the docks in front of it, over the quay and out along the deck: one mesh, made anew when something else is pointed at. */
  paths() {
    this.path = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: { uT: this.zu.uT }, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
      vertexShader: 'attribute vec4 aWay; varying vec4 vW; void main(){ vW = aWay; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',      // across -1..1, metres from the plot, metres left, 1 = the dock gains
      fragmentShader: `uniform float uT; varying vec4 vW;
        void main(){
          float w = abs(vW.x), soft = 1.0 - smoothstep(0.72, 1.0, w), ends = smoothstep(0.0, 2.5, vW.y) * smoothstep(0.0, 9.0, vW.z); vec3 c = vec3(0.45, 1.0, 0.62); float a;
          if (vW.w > 0.5) { float k = fract((vW.y + (1.0 - w) * -1.7 - uT * 5.0) / 5.5), f = fwidth(vW.y) / 5.5; float on = smoothstep(0.0, 0.03 + f, k) * (1.0 - smoothstep(0.30, 0.34 + f, k)); c = mix(vec3(0.02, 0.30, 0.20), c, on); a = 0.40 + 0.55 * on; }      // light arrows on a dark band, seen on concrete as well as on planks
          else { c = vec3(0.86, 0.91, 0.96); a = 0.10 + 0.34 * step(0.5, fract(vW.y / 4.0)); }
          gl_FragColor = vec4(c, a * soft * ends);
          #include <colorspace_fragment>
        }` }));
    this.path.visible = false; this.path.frustumCulled = false; this.path.renderOrder = 7; this.scene.add(this.path);
  }
  drawPaths(fronts) {
    this.path.visible = fronts.length > 0; if (!fronts.length) return; const pos = [], way = [], ix = [], seen = new Set();
    for (const { plot, dock, on } of fronts) {
      const p = PLOTS[plot], d = DOCKS.find(q => q.id === dock), x0 = p.x + clamp(d.x - p.x, -14, 14), turn = -7, r = Math.min(5, Math.abs(d.x - x0) / 2), s = Math.sign(d.x - x0), pts = [], half = d.size === 'L' ? 2 : 1.25;
      const arc = (cx, cz, a, b) => { for (let i = 1; i <= 6; i++) { const q = a + (b - a) * i / 6; pts.push([cx + Math.cos(q) * r, cz + Math.sin(q) * r]); } };
      pts.push([x0, p.z + PLOT_SIZE.d / 2]); pts.push([x0, turn - r]); if (r > .2) { arc(x0 + s * r, turn - r, s > 0 ? PI : 0, PI / 2); pts.push([d.x - s * r, turn]); arc(d.x - s * r, turn + r, -PI / 2, s > 0 ? 0 : -PI); } pts.push([d.x, -.8], [d.x, 1.6]); if (!seen.has(dock)) { for (let z = 7; z < d.len - 1; z += 6) pts.push([d.x, z]); pts.push([d.x, d.len - 1]); }
      let L = 0; const at = pts.map((q, i) => i ? (L += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1])) : 0), first = pos.length / 3;
      pts.forEach((q, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * half, nz = (b[0] - a[0]) / l * half, y = (q[1] < 0 ? Y : PIER_Y) + .16;
        for (const e of [-1, 1]) { pos.push(q[0] + nx * e, y, q[1] + nz * e); way.push(e, at[i], L - at[i], on ? 1 : 0); } if (i) { const k = first + i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); }
      });
      if (!seen.has(dock)) this.put(d.x, .75, d.len / 2 + 1, d.size === 'L' ? 42 : d.w + (d.size === 'M' ? 50 : 27), d.len + 3, on ? 7 : 8); seen.add(dock);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aWay', new THREE.Float32BufferAttribute(way, 4)); g.setIndex(ix); this.path.geometry.dispose(); this.path.geometry = g;
  }
  makeGhost() {
    return new THREE.ShaderMaterial({ transparent: true, depthWrite: true, fog: false, uniforms: { uC: { value: new THREE.Color() }, uBad: { value: 0 }, uT: this.zu.uT },
      vertexShader: 'attribute vec3 color; varying vec3 vC, vN, vL; void main(){ vC = color; vN = normal; vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uC; uniform float uBad, uT; varying vec3 vC, vN, vL; void main(){ float l = 0.55 + 0.45 * dot(normalize(vN), normalize(vec3(0.4, 0.8, 0.5))); vec3 c = mix(vC, uC, 0.42 + 0.35 * uBad) * (0.5 + 0.8 * l); c += uC * 0.14 * smoothstep(0.86, 1.0, fract(vL.y * 0.25 - uT * 0.35)); if (uBad > 0.5 && fract((vL.x + vL.y + vL.z) * 0.6) < 0.34) discard; gl_FragColor = vec4(c, 0.80);
        #include <colorspace_fragment>
      }` });
  }
  ghostGeo(mode, type) { const id = mode + type; if (!this.ghosts[id]) { const k = new Kit(); if (mode === 'building') MODEL[type]?.(k, 1); else { const d = DOCKS.find(q => q.id === type); if (d) this.dockModel(k, { ...d, x: 0 }, 'open'); } this.ghosts[id] = k.parts.length ? k.bake() : null; } return this.ghosts[id]; }
  // fronts: [{ plot, dock, on }], what lies in front of what
  setPlacement(p, fronts = []) { this.place = p; this.fronts = fronts; this.refreshZones(); }
  setSelected(s, fronts = []) { this.sel = s; if (!this.place) this.fronts = fronts; this.refreshZones(); }
  refreshZones() {
    this.zn = 0; const p = this.place; let g = null, bad = false;
    if (p) {
      const ok = p.valid || [], hov = p.hover;
      if (p.mode === 'building') {
        for (const q of PLOTS) { const v = ok.includes(q.id), h = hov === q.id; this.put(q.x, Y + .5, q.z, PLOT_SIZE.w - .6, PLOT_SIZE.d - .6, v ? (h ? 3 : 1) : (h ? 4 : 2)); if (p.best === q.id) this.put(q.x, Y + .32, q.z, PLOT_SIZE.w + 3, PLOT_SIZE.d + 3, 5); }
        const q = PLOTS.find(e => e.id === hov); if (q) { g = this.ghostGeo('building', p.type); bad = !ok.includes(hov); this.ghost.position.set(q.x, Y + .55, q.z); }
      } else {
        for (const d of DOCKS) { const v = ok.includes(d.id), h = hov === d.id, w = d.size === 'L' ? 42 : d.w + (d.size === 'M' ? 50 : 27); this.put(d.x, 1.2, d.len / 2 + 1, w, d.len + 4, v ? (h ? 3 : 1) : (h ? 4 : 2)); }
        const d = DOCKS.find(e => e.id === hov); if (d) { g = this.ghostGeo('dock', d.id); bad = !ok.includes(hov); this.ghost.position.set(d.x, .06, 0); }
      }
    } else if (this.sel) {
      const s = this.sel;
      if (s.kind === 'plot') { const q = PLOTS[s.id]; if (q) this.put(q.x, Y + .32, q.z, PLOT_SIZE.w + 1.6, PLOT_SIZE.d + 1.6, 5); }
      else if (s.kind === 'dock') { const d = DOCKS.find(q => q.id === s.id); if (d) this.put(d.x, PIER_Y + .2, d.len / 2, d.w + 3, d.len + 3, 5); }
      else if (s.kind === 'berth') { const b = berthBox(BERTH[s.id]); if (b) this.put((b[0] + b[3]) / 2, .85, (b[2] + b[5]) / 2, b[3] - b[0], b[5] - b[2], 5); }
      else if (s.kind === 'finale') this.put(FINALE_SITE.x, Y + .35, FINALE_SITE.z, FINALE_SITE.w + 1, FINALE_SITE.d + 1, 5);
      else if (s.kind === 'dest' && DEST_BOX[s.id]) { const b = DEST_BOX[s.id]; if (b.r) this.put(b.x, 2.2, b.z, b.r * 2.3, b.r * 2.3, 6); else this.put(b.x, 2.2, b.z, b.w, b.d, 5); }
    }
    this.drawPaths(this.fronts); this.ghost.visible = !!g; if (g) { this.ghost.geometry = g; this.ghostMat.uniforms.uBad.value = bad ? 1 : 0; this.ghostMat.uniforms.uC.value.set(bad ? '#ff5038' : '#5cf0b0'); }
    this.zone.count = this.zn; this.zone.visible = this.zn > 0; this.zone.instanceMatrix.needsUpdate = this.za.needsUpdate = true;
  }
  update(env) { this.zu.uT.value = env.time; this.boards.mat.emissiveIntensity = env.night * .32; }
}

// ---- pick volumes: [x0, y0, z0, x1, y1, z1] ----
export function berthBox(b) {
  if (!b) return null; const near = b.x + b.side * b.w / 2;
  if (b.size === 'L') { const far = near + b.side * 15.5; return [Math.min(near, far), -1, 4, Math.max(near, far), 5, 82]; }
  const len = b.size === 'M' ? HULLS.yacht.len + 2 : HULLS.fishing.len + 1.5, far = near + b.side * len, hz = b.size === 'M' ? 6.5 : 5; return [Math.min(near, far), -1, b.z - hz, Math.max(near, far), b.size === 'M' ? 3 : 2, b.z + hz];
}
export const BERTH_BOX = BERTHS.map(b => [b.id, berthBox(b), b.dock]);
// Areas on the water stand for a destination; islands add their own volume.
export const DEST_BOX = (() => {
  const isl = Object.fromEntries(ISLANDS.map(i => [i.id, i])), row = (id, pad) => { const s = DESTS[id].slots, xs = s.map(p => p[0]), a = Math.min(...xs) - pad, b = Math.max(...xs) + pad; return { x: (a + b) / 2, z: s[0][1], w: b - a, d: pad * 2 }; };
  const round = i => ({ x: isl[i].x, z: isl[i].z, r: isl[i].r, top: isl[i].top + 6 });
  return { bay: row('bay', 34), shoal: row('shoal', 32), deep: row('deep', 40), isle: { ...round('lighthouse'), top: 46, row: row('isle', 26) }, cove: { ...round('palm'), row: row('cove', 24) }, gull: { ...round('gull'), row: row('gull', 34) }, coast: { x: VERRAN.x, z: VERRAN.z, w: VERRAN.w, d: 160, top: 80 }, ocean: { x: -480, z: 1060, w: 240, d: 120 }, edge: { x: 550, z: 1050, w: 130, d: 90 } };
})();
