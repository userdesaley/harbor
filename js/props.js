// What can be seen of the trails (trails.js): a lantern on a raft, a dog on the rocks, a letter box in the surf. Only the one that is going on now is there, made when it is first needed.
// Each has a maker, which gets a Kit and says how it moves; where it stands is in PLACES (trails.js).
import * as THREE from 'three';
import { Kit } from './terrain.js';
import { landMaterial } from './sky.js';
import { waveHeight } from './waves.js';
import { PLACES } from './trails.js';

const PI = Math.PI, WOOD = '#8a6440', DARK = '#2c3338';

const MAKE = {
  light(k) {
    for (const x of [-1.1, -.37, .37, 1.1]) k.cyl(.34, .34, 3, WOOD, x, -1.45, 0, { rx: PI / 2, seg: 8 }); for (const z of [-.9, .9]) k.box(3, .12, .3, '#a5875f', 0, .22, z);
    k.cyl(.3, .34, .14, DARK, 0, .3, 0, { seg: 10 }); k.cyl(.24, .24, .62, '#ffe2a0', 0, .44, 0, { seg: 10, glow: 1 }); for (let i = 0; i < 4; i++) k.cyl(.03, .03, .66, DARK, Math.cos(i * PI / 2) * .27, .43, Math.sin(i * PI / 2) * .27, { seg: 4 }); k.cyl(.02, .32, .26, DARK, 0, 1.08, 0, { seg: 10 }); k.cyl(.13, .13, .34, '#bcd6d2', .8, .3, .5, { seg: 8 });
    return (m, t, s) => { m.rotation.set(Math.sin(t * .9) * .05, .4, Math.sin(t * .7) * .05); };
  },
  dog(k) {
    const c = '#b98a55'; k.ball(1, c, 0, .62, -.1, { seg: 10, rings: 7, sx: .24, sy: .3, sz: .42 }); k.ball(1, c, 0, .92, .2, { seg: 8, rings: 6, sx: .2, sy: .34, sz: .2 }); k.ball(.2, c, 0, 1.28, .32, { seg: 9, rings: 7 }); k.box(.15, .13, .22, c, 0, 1.17, .5); k.ball(.05, '#1c1a18', 0, 1.25, .72, { seg: 5, rings: 4 });
    for (const s of [-1, 1]) { k.box(.07, .22, .13, '#8a5f33', s * .18, 1.24, .28, { rz: s * .25 }); k.cyl(.06, .06, .62, c, s * .13, 0, .26, { seg: 6 }); k.ball(1, c, s * .2, .22, -.2, { seg: 7, rings: 5, sx: .13, sy: .24, sz: .24 }); k.ball(.03, '#1c1a18', s * .09, 1.33, .49, { seg: 4, rings: 3 }); }
    k.cyl(.17, .17, .06, '#b0483a', 0, 1.06, .24, { seg: 10 }); k.rod(.05, [0, .4, -.45], [0, .75, -.85], c);
    return (m, t) => { m.rotation.y = .35 + Math.sin(t * .5) * .12; m.position.y += Math.max(0, Math.sin(t * 5)) * (Math.sin(t * .33) > .8 ? .12 : 0); };
  },
  piano(k, step) {
    // First only a float that marks the place. Later the piano comes up beside it.
    k.cyl(.55, .4, .7, '#e0702c', 0, -.3, 0, { seg: 10 }); k.cyl(.04, .04, 2.4, DARK, 0, .3, 0, { seg: 5 }); k.box(.04, .5, .8, '#e0702c', 0, 2.1, .42);
    if (step > 1) { const p = '#4a2c20'; k.box(2.2, 1.9, .9, p, 2.6, -.9, 0); k.box(2.3, .1, 1, '#5a382a', 2.6, 1, 0); k.box(2.1, .12, .5, p, 2.6, .02, .66); k.box(2, .04, .34, '#f2eee4', 2.6, .14, .7); for (let i = 0; i < 9; i++) if (i % 3 !== 2) k.box(.09, .05, .2, '#1c1a18', 1.75 + i * .21, .17, .63); }
    return (m, t) => { m.rotation.set(Math.sin(t * .8) * .06, .5, Math.sin(t * .6 + 1) * .07); };
  },
  umbrellas(k, step) {
    const c = '#f0c02e', n = step > 1 ? 3 : 4; for (let i = 0; i < n; i++) { const x = [0, 3.4, -2.8, 1.2][i], z = [0, 1.8, 2.4, -3][i], r = i * .8; k.box(1.7, 1.1, 1.2, c, x, -.45, z, { ry: r }); k.box(1.74, .1, 1.24, '#d9a21c', x, .2, z, { ry: r }); k.box(1.74, .1, 1.24, '#d9a21c', x, .6, z, { ry: r }); }
    return (m, t) => { m.rotation.set(Math.sin(t * .8) * .05, t * .03, Math.sin(t * .65) * .06); };
  },
  letters(k) {
    for (let i = 0; i < 7; i++) { const x = Math.sin(i * 2.4) * 1.6 + (i - 3) * 1.1, z = Math.cos(i * 1.9) * 1.5, r = i * .7 + .4, s = Math.sin(r), c = Math.cos(r); for (const q of [-1, 1]) k.box(.03, .22, .72, '#fbf7ea', x + c * q * .13, 0, z - s * q * .13, { ry: r, rz: -q * .5 }); k.box(.02, .42, .34, '#ffffff', x, .1, z, { ry: r + PI / 2 }); k.box(.3, .02, .6, '#efe8d3', x, .02, z, { ry: r }); }
    return (m, t) => { m.rotation.set(Math.sin(t * 1.1) * .03, .3 + Math.sin(t * .1) * .3, Math.sin(t * .9) * .04); };
  },
  singing(k) {
    k.cyl(1.5, 1.2, 1, '#8c4a30', 0, -.5, 0, { seg: 12 }); k.cyl(1.55, 1.55, .16, '#5e3223', 0, .45, 0, { seg: 12 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4; k.rod(.07, [Math.cos(a) * 1.2, .5, Math.sin(a) * 1.2], [Math.cos(a) * .3, 3.4, Math.sin(a) * .3], '#8c4a30'); } k.cyl(.42, .5, .9, '#a35a38', 0, 1.6, 0, { seg: 10 }); k.cyl(.12, .12, .08, '#1c1a18', 0, 1.95, .47, { rx: PI / 2, seg: 8 }); k.cyl(.36, .36, .4, '#5e3223', 0, 3.3, 0, { seg: 10 }); k.box(.5, .34, .04, '#c3ccd1', 0, 2.6, .5, { rx: -.28 });
    return (m, t) => { m.rotation.set(.16 + Math.sin(t * .6) * .12, .4, Math.sin(t * .75) * .14); };
  },
  flashes(k, step) {
    // Children between the rocks. The boxes they flash with are drawn as lights.
    const S = ['#d9a63a', '#3f7fa6', '#b0483a', '#4a7a5a', '#7a5276'], n = step > 1 ? 5 : 2; for (let i = 0; i < n; i++) { const x = (i - 2) * 1.7, z = Math.sin(i * 2.1) * 1.1; k.cyl(.16, .2, .55, S[i], x, .45, z, { seg: 8 }); k.ball(.17, ['#d9a273', '#8a5a3a', '#e8c0a0'][i % 3], x, 1.18, z, { seg: 8, rings: 6 }); k.ball(1, ['#33261f', '#8a4b2a'][i % 2], x, 1.25, z - .03, { seg: 8, rings: 5, sx: .19, sy: .14, sz: .19 }); for (const s of [-1, 1]) k.cyl(.07, .07, .45, '#2f4a63', x + s * .09, 0, z, { seg: 5 }); k.box(.26, .18, .05, '#e8eef0', x, .82, z + .3); }
    return (m, t, x) => { m.rotation.y = .3; x.flash(n, t); };
  },
  seals(k, step) {
    const n = step > 1 ? 2 : 1; for (let i = 0; i < n; i++) { const x = i * 2.2, z = i * .9, c = i ? '#7d8587' : '#5d686c'; k.ball(1, c, x, .28, z, { seg: 12, rings: 9, sx: .36, sy: .36, sz: .42 }); k.ball(1, c, x, -.2, z - .2, { seg: 10, rings: 7, sx: .42, sy: .55, sz: .5 }); k.ball(1, '#aab1b0', x, .2, z + .34, { seg: 8, rings: 6, sx: .2, sy: .15, sz: .16 }); k.ball(.06, '#15181a', x, .27, z + .5, { seg: 5, rings: 4 }); for (const s of [-1, 1]) k.ball(.065, '#0d0f10', x + s * .19, .42, z + .29, { seg: 6, rings: 5 }); }
    k.box(.24, .18, .6, '#6b4a2e', .7, .05, 1.1, { ry: .5 }); k.cyl(.13, .13, .4, '#6b4a2e', .55, .1, .85, { seg: 7, rx: .5 });
    return (m, t) => { m.rotation.y = .5 + Math.sin(t * .4) * .25; m.position.y += -.12 + Math.sin(t * .9) * .14; };
  },
  garden(k) {
    k.box(4.4, .16, 2.6, '#5b4330', 0, 0, 0); for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const x = (i - 2) * .82, z = (r - 1) * .8; k.ball(1, '#4f7d3a', x, .45, z, { seg: 7, rings: 5, sx: .26, sy: .38, sz: .26 }); if ((i + r) % 2) k.ball(.1, '#d23c2a', x + .2, .5, z + .16, { seg: 6, rings: 4 }); }
    k.cyl(.26, .3, .5, '#2f7fc0', 2.9, 0, .6, { seg: 10 }); k.rod(.05, [3.1, .2, .6], [3.65, .56, .6], '#2f7fc0'); k.cyl(.13, .07, .1, '#2f7fc0', 3.68, .54, .6, { seg: 8, rz: -.8 }); k.rod(.03, [2.66, .5, .6], [2.9, .72, .6], '#2f7fc0'); k.rod(.03, [2.9, .72, .6], [3.14, .5, .6], '#2f7fc0');
    return m => { m.rotation.y = .9; };
  },
  mail(k) {
    k.cyl(.12, .15, 6, WOOD, 0, -3, 0, { seg: 7 }); k.box(1, .1, .7, '#a5875f', 0, 2.9, 0); k.box(.86, .56, .56, '#b0483a', 0, 3, 0); k.cyl(.28, .28, .86, '#b0483a', 0, 3.13, 0, { seg: 12, rz: PI / 2 }); k.box(.04, .4, .06, '#ffd24a', .46, 3.4, .2); for (let i = 0; i < 4; i++) k.box(.36, .02, .24, '#fbf7ea', -.1 + i * .08, 3.12 + i * .06, .34, { ry: i * .3 - .4, rx: .2 });
    return (m, t) => { m.rotation.set(Math.sin(t * .7) * .03, -.7, .06 + Math.sin(t * .5) * .02); };
  },
  chair(k, step) {
    for (const [x, z, r] of [[0, 0, 2.6], [1.9, .8, 1.7], [-1.7, -.6, 1.8]]) k.ball(r, '#6d6f6c', x, -.9, z, { seg: 8, rings: 6, sy: .75 }); k.cyl(1.2, 1.3, .3, '#7b7d79', 0, .85, 0, { seg: 9 });
    if (step > 1) { const y = 1.12; for (const s of [-1, 1]) { k.rod(.04, [s * .36, y, -.36], [s * .36, y + .95, .36], WOOD); k.rod(.04, [s * .36, y, .36], [s * .36, y + 1.35, -.42], WOOD); } k.box(.76, .05, .7, '#c8503c', 0, y + .56, 0); k.box(.76, .66, .05, '#f4eddc', 0, y + .68, -.34, { rx: -.42 }); }
    return m => { m.rotation.y = .5; };
  },
};

export class Props {
  // ground(x, z): how high the land is there.
  constructor(scene, ground) { this.scene = scene; this.ground = ground; this.made = {}; this.on = null; this.lights = null; }
  // Where to look for the trail that is going on, or null. What happens under water or in the bay is looked for where the boats are.
  point() { const P = this.on && PLACES[this.on.id]; return P ? { x: this.on.x, y: this.on.y + 1.2, z: this.on.z, dist: P.dist, pitch: P.pitch, yaw: P.yaw } : null; }
  stand(id) {
    const P = PLACES[id]; let { x, z } = P, y = 0; if (P.to) for (let i = 0; i < 60; i++) { const h = this.ground(x, z); if (h > .9) { y = h; break; } const d = Math.hypot(P.to[0] - x, P.to[1] - z) || 1; x += (P.to[0] - x) / d * 1.5; z += (P.to[1] - z) / d * 1.5; } return { x, y, z };
  }
  update(dt, env, sim) {
    const T = sim.s.trail, key = T ? `${T.id} ${T.step}` : ''; if (key !== this.key) {
      this.key = key; if (this.on) this.on.m.visible = false; this.on = null; if (this.lights) this.lights.visible = false;
      if (T && MAKE[T.id]) { const O = this.made[key] ??= (() => { const k = new Kit(), move = MAKE[T.id](k, T.step), m = new THREE.Mesh(k.bake(), landMaterial({})); m.castShadow = true; m.receiveShadow = true; m.rotation.order = 'YXZ'; this.scene.add(m); return { id: T.id, m, move, ...this.stand(T.id) }; })(); O.m.visible = true; this.on = O; }
    }
    const O = this.on; if (!O) return; const t = env.time, P = PLACES[O.id]; O.m.position.set(O.x, P.float ? waveHeight(O.x, O.z, t, env.amp) : O.y, O.z); O.move(O.m, t, this);
  }
  // Three short, one long, from one box after the other.
  flash(n, t) {
    if (!this.lights) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(15), 3)); this.lights = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff6d8', size: 13, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: spark() })); this.lights.frustumCulled = false; this.lights.renderOrder = 12; this.scene.add(this.lights); }
    const L = this.lights, p = L.geometry.attributes.position, O = this.on, c = Math.cos(.3), s = Math.sin(.3), beat = q => { const u = ((q % 5) + 5) % 5; return u < .2 || u > .5 && u < .7 || u > 1 && u < 1.2 || u > 1.5 && u < 2.3; };
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 1.7, z = Math.sin(i * 2.1) * 1.1 + .4, lit = i < n && beat(t + i * .9); p.setXYZ(i, O.x + x * c + z * s, lit ? O.y + .92 : -50, O.z - x * s + z * c); } p.needsUpdate = true; L.visible = true;
  }
}
function spark() { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(c); return t; }
export const PROPS = Object.keys(MAKE);
