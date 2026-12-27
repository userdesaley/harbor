// Buoys at sea: a yellow one for every good trip waiting at a place, a black one with a flag where Vivian is or will be.
import * as THREE from 'three';
import { ROUTES } from './data.js';
import { MIRRORED } from './gfx.js';
import { landMaterial } from './sky.js';
import { COL, Kit } from './terrain.js';
import { shelter, waveHeight } from './waves.js';

const PI = Math.PI, ROW = 16, LAMP = 3.62, FAR = 1300;
/* The row of each place: middle x and z, metres between two buoys, how far its ends bend out to sea, and where the black one lies.
   All of it is water that no lane, no working boat and no island touches; the first buoy lies in the middle of the row. */
const ROWS = {
  bay: [-190, 362, 12, 0, -189, 375], shoal: [250, 217, 14, 0, 263, 229], deep: [-378, 753, 13, 5, -363, 768], isle: [162, 501, 8, -4, 172, 513],
  cove: [-382, 498, 9, 8, -370, 512], gull: [424, 807, 9, 8, 405, 819], coast: [308, 804, 9, 0, 321, 820], ocean: [-500, 845, 10, 0, -487, 860],
};

// Steel float with a weed line, a frame with crossed plates, a lantern and the diagonal cross of a special mark. y = 0 is the waterline.
function yellow() {
  const k = new Kit(), Y = '#ffc010', D = '#d2960c';
  k.cyl(1.3, 1.2, .5, '#454f2c', 0, -.42, 0, { seg: 12 }); k.cyl(1.3, 1.3, .52, Y, 0, .08, 0, { seg: 12 }); k.cyl(1.38, 1.38, .14, COL.rubber, 0, .42, 0, { seg: 12 }); k.cyl(.8, 1.3, .24, D, 0, .58, 0, { seg: 12 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod(.055, [a * .66, .78, b * .66], [a * .24, 3.3, b * .24], D, { seg: 3 });
  for (const r of [PI / 4, -PI / 4]) k.add(new THREE.CylinderGeometry(.34, .8, 1.5, 4, 1).rotateY(PI / 4).scale(1, 1, .04), Y, 0, 2.05, 0, { ry: r, flat: true });
  k.cyl(.42, .42, .08, D, 0, 3.28, 0, { seg: 8 }); k.cyl(.15, .15, .36, '#ffd36a', 0, 3.44, 0, { seg: 7, glow: 1 }); k.cyl(.05, .19, .1, COL.dark, 0, 3.8, 0, { seg: 7 }); k.cyl(.045, .045, .7, COL.dark, 0, 3.85, 0, { seg: 4 });
  for (const s of [-1, 1]) k.box(.17, 1.3, .1, Y, 0, 3.92, 0, { rz: s * PI / 4 }); return k.bake();
}
function black() {
  const k = new Kit(), B = '#1b1e23', R = '#b8222c';
  k.cyl(1.5, 1.35, .5, '#39412a', 0, -.42, 0, { seg: 12 }); k.cyl(1.5, 1.5, .4, B, 0, .08, 0, { seg: 12 }); k.cyl(1.52, 1.52, .24, R, 0, .48, 0, { seg: 12 }); k.cyl(.34, 1.5, .6, B, 0, .72, 0, { seg: 12 });
  k.cyl(.24, .3, .9, B, 0, 1.3, 0, { seg: 8 }); k.cyl(.23, .24, .6, R, 0, 2.2, 0, { seg: 8 }); k.cyl(.2, .23, .64, B, 0, 2.8, 0, { seg: 8 }); k.cyl(.22, .22, .36, '#ff6a50', 0, LAMP - .18, 0, { seg: 7, glow: 1 }); k.cyl(.05, .08, 5.1, '#e4dfd2', 0, 3.8, 0, { seg: 5 }); k.ball(.14, R, 0, 8.95, 0, { seg: 6, rings: 4 });
  for (const [h, y, c] of [[.92, 8.4, B], [.6, 7.64, R], [.92, 6.88, B]]) k.add(new THREE.PlaneGeometry(3.9, h, 8, 1), c, 2, y, 0, { rust: 1 }); return k.bake();
}
// The cloth, marked in the mask, blows with the wind; the rest of the buoy is stiff.
function flagMaterial() {
  const m = landMaterial({}, { side: THREE.DoubleSide }), base = m.onBeforeCompile;
  m.onBeforeCompile = s => { base(s); s.vertexShader = s.vertexShader.replace('vMask = aMask;', `vMask = aMask;
      if (aMask.z > 0.5) { float X = position.x; transformed.z += sin(X * 3.1 - uTime * (4.0 + 5.0 * uWindV.y)) * 0.11 * X; transformed.y -= X * X * max(0.0, 0.62 - uWindV.y) * 0.22; transformed.xz = vec2(transformed.x * uWindV.x - transformed.z * uWindV.z, transformed.x * uWindV.z + transformed.z * uWindV.x); }`); };
  m.customProgramCacheKey = () => 'land-buoyflag'; return m;
}

export class Buoys {
  // lamps: the uniforms of the lamps on land, so that all lights come on together
  constructor(scene, lamps) {
    this.o = new THREE.Object3D(); this.o.rotation.order = 'XZY'; this.s = null; this.calm = 1;
    this.list = Object.keys(ROWS).map(dest => {
      const [x, z, gap, bend, bx, bz] = ROWS[dest], at = [];
      for (let i = 0; i < ROW; i++) { const u = (i % 2 ? 1 : -1) * Math.ceil(i / 2), e = u / 8; at.push({ x: x + u * gap + Math.sin(i * 7.3) * 1.1, z: z + e * e * bend + Math.sin(i * 4.1 + x) * 1.2, k: 0, n: u + 8 }); }
      return { dest, x, z, at, black: { x: bx, z: bz, k: 0, n: 4 }, sh: shelter(x, z), routes: Object.keys(ROUTES).filter(r => ROUTES[r].dest === dest) };
    });
    const N = this.list.length, mesh = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, n); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.frustumCulled = false; q.count = 0; q.visible = false; q.layers.enable(MIRRORED); scene.add(q); return q; };
    this.good = mesh(yellow(), landMaterial({}), N * ROW); this.bad = mesh(black(), flagMaterial(), N);
    const g = new THREE.BufferGeometry(), max = N * (ROW + 1); this.lp = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage); this.lk = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.lp); g.setAttribute('aK', this.lk);
    // aK: strength, moment of the flash, 1 = red
    this.light = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: lamps,
      vertexShader: 'attribute vec3 aK; uniform float uPx, uTime; uniform vec2 uFog; varying vec3 vC; void main(){ float f = fract(uTime / 5.0 - aK.y); vec4 v = viewMatrix * vec4(position, 1.0); float d = max(-v.z, 1.0); v.z += min(0.8, d * 0.3); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * 2.3 / d, 4.0, 120.0); vC = mix(vec3(1.0, 0.62, 0.10), vec3(1.0, 0.10, 0.06), aK.z) * aK.x * (0.42 + 0.78 * smoothstep(0.0, 0.03, f) * smoothstep(0.30, 0.12, f)) * (1.0 - 0.85 * smoothstep(uFog.x, uFog.y, d)); }',
      fragmentShader: 'uniform float uN; varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 2.6) * 0.75 + smoothstep(0.22, 0.05, r) * 0.7; gl_FragColor = vec4(vC * a * uN, 1.0);\n#include <colorspace_fragment>\n}' }));
    this.light.frustumCulled = false; this.light.renderOrder = 12; scene.add(this.light);
  }
  // One buoy on the waves; k = 0 lies under water, 1 floats.
  place(b, mesh, i, sh, t, amp, deep) {
    const o = this.o, y = waveHeight(b.x, b.z, t, amp, sh), sx = waveHeight(b.x + 1.6, b.z, t, amp, sh) - y, sz = waveHeight(b.x, b.z + 1.6, t, amp, sh) - y, e = b.k * b.k * (3 - 2 * b.k), c = this.calm, w = (.035 + amp * .035) * c;
    o.position.set(b.x, y + (e - 1) * deep, b.z); o.rotation.set(sz * .42 * c + Math.sin(t * 1.23 + b.n * 1.7) * w + (1 - e) * .5, deep > 6 ? 0 : b.n * .8, -sx * .42 * c + Math.sin(t * 1.07 + b.n * 2.3) * w); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    const m = o.matrix.elements, n = this.lit++; this.lp.setXYZ(n, m[12] + m[4] * LAMP, m[13] + m[5] * LAMP, m[14] + m[6] * LAMP); this.lk.setXYZ(n, e * e, b.n * .055, deep > 6 ? 1 : 0);
  }
  update(dt, sim, env, camera) {
    const s = sim.s, now = s !== this.s, t = env.time; this.s = s; this.lit = 0; let n = 0, m = 0;
    for (let j = 0; j < this.list.length; j++) {
      const P = this.list[j]; let want = 0, flag = false;
      if (!s.hands) for (let r = 0; r < P.routes.length; r++) { const id = P.routes[r]; if (ROUTES[id].tier <= s.tier) want += s.sea[id]; if (s.black[id] || (s.flag && !s.flag.deal && s.flag.route === id)) flag = true; }
      const near = Math.hypot(P.x - camera.position.x, P.z - camera.position.z) < FAR;
      for (let i = 0; i < ROW; i++) {
        const b = P.at[i]; if (now) b.k = i < want ? 1 : 0; else if (i >= want) b.k = Math.max(0, b.k - dt * .45); else if (!i || P.at[i - 1].k > .25) b.k = Math.min(1, b.k + dt * .45);      // they come up one after the other
        if (b.k > 0 && near) this.place(b, this.good, n++, P.sh, t, env.amp, 5.6);
      }
      const b = P.black; b.k = now ? +flag : Math.min(1, Math.max(0, b.k + (flag ? dt : -dt) * .35)); if (b.k > 0 && near) this.place(b, this.bad, m++, P.sh, t, env.amp, 10);
    }
    this.good.count = n; this.good.visible = n > 0; this.bad.count = m; this.bad.visible = m > 0; if (n) this.good.instanceMatrix.needsUpdate = true; if (m) this.bad.instanceMatrix.needsUpdate = true;
    this.light.visible = this.lit > 0 && env.night > .02; if (this.light.visible) { this.light.geometry.setDrawRange(0, this.lit); this.lp.needsUpdate = this.lk.needsUpdate = true; }
  }
  // The mirror in the water leaves them out below High.
  setQuality(q) { for (const m of [this.good, this.bad]) if (q > 1) m.layers.enable(MIRRORED); else m.layers.disable(MIRRORED); }
  setReducedMotion(on) { this.calm = on ? .35 : 1; }
}
