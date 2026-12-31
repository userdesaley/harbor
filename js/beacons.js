// How the Night of Lights looks: thick fog in slow banks, a glow around every light, and its shine on the water.
// Where the lights are comes from convoy.js. Three draw calls, and none at all on an ordinary night.
import * as THREE from 'three';
import { FLOCK, LANES } from './convoy.js';
import { HULLS } from './layout.js';
import { waveHeight } from './waves.js';
import { seeded, skyU } from './sky.js';

const MOST = 72, BANKS = 34, TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k;
const NOISE = `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
const END = '\n#include <colorspace_fragment>\n}', WARM = [1, .5, .15], COLD = [.42, .66, 1], GOLD = [1, .66, .3];

export class Beacons {
  constructor(scene) {
    this.scene = scene; this.q = 2; this.reduced = false; this.n = 0; this.thick = { cruise: 0, fish: 0, vivian: 0 };
    this.u = { uTime: skyU.uTime, uFog: skyU.uFog, uPx: { value: 700 }, uK: { value: 0 }, uCol: { value: new THREE.Color() } }; this.halos(); this.shine(); this.banks();
  }
  add(mesh, order) { mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false; this.scene.add(mesh); return mesh; }
  halos() {
    const g = new THREE.BufferGeometry(); this.hp = new THREE.BufferAttribute(new Float32Array(MOST * 3), 3); this.hc = new THREE.BufferAttribute(new Float32Array(MOST * 4), 4); g.setAttribute('position', this.hp); g.setAttribute('aC', this.hc);      // aC: colour, size
    this.halo = this.add(new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: `attribute vec4 aC; uniform float uPx; uniform vec2 uFog; varying vec3 vC; void main(){ vec4 v = viewMatrix * vec4(position, 1.0); float d = max(-v.z, 1.0); v.z += min(9.0, d * 0.3); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * 2.6 * aC.w / d, 10.0, 460.0); vC = aC.rgb * (1.0 - 0.45 * smoothstep(uFog.x, uFog.y * 1.3, d)) * smoothstep(4.0, 40.0, d); }`,
      fragmentShader: `uniform float uK; varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0, a = max(0.0, 1.0 - r); vec3 c = vC * (a * a * 0.26 + pow(a, 5.0) * 0.42) + mix(vC, vec3(1.0, 0.95, 0.85), 0.6) * smoothstep(0.10, 0.02, r) * 0.9 * max(vC.r, vC.b); gl_FragColor = vec4(c * uK, 1.0);${END}` })), 13);
  }
  // The light that falls on the sea around a boat, broken by the ripples.
  shine() {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)); this.sp = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.sc = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3); g.setAttribute('aP', this.sp); g.setAttribute('aC', this.sc);
    this.disc = this.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: this.u,
      vertexShader: 'attribute vec4 aP; attribute vec3 aC; uniform vec2 uFog; varying vec2 vP, vW; varying vec3 vC; void main(){ vP = position.xz; vW = aP.xz + position.xz * aP.w; vec4 v = viewMatrix * vec4(vW.x, aP.y, vW.y, 1.0); vC = aC * (1.0 - 0.8 * smoothstep(uFog.x, uFog.y * 1.2, -v.z)); gl_Position = projectionMatrix * v; }',
      fragmentShader: `uniform float uTime, uK; varying vec2 vP, vW; varying vec3 vC; ${NOISE} void main(){ float r = length(vP); if (r > 1.0) discard; float n = vn(vW * vec2(0.9, 1.3) + uTime * 0.35) * 0.45 + vn(vW * vec2(2.3, 3.1) - uTime * 0.5) * 0.55, a = pow(1.0 - r, 2.0) * (0.18 + 0.7 * smoothstep(0.38, 0.86, n)); gl_FragColor = vec4(vC * a * uK * 0.62, 1.0);${END}` })), 10);
  }
  // Banks of fog over the ways. A bank near a light takes its colour; over the group where it is worst they stand closer and higher.
  banks() {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 1).translate(0, .5, 0)), rnd = seeded(77); this.bp = new THREE.InstancedBufferAttribute(new Float32Array(BANKS * 4), 4); this.bs = new THREE.InstancedBufferAttribute(new Float32Array(BANKS * 4), 4); this.bc = new THREE.InstancedBufferAttribute(new Float32Array(BANKS * 3), 3);
    g.setAttribute('aP', this.bp); g.setAttribute('aS', this.bs); g.setAttribute('aC', this.bc);                                      // aP: place and how dense, aS: half width, height, a number of its own
    this.list = Array.from({ length: BANKS }, (_, i) => { const key = LANES[i % 3], P = FLOCK[key].lane, t = rnd(), a = P[0], b = P[1]; return { key: i < 21 ? key : null, x: i < 21 ? mix(a[0], b[0], t * 1.2 - .25) : -330 + rnd() * 740, z: i < 21 ? mix(a[1], b[1], t * 1.2 - .25) : 110 + rnd() * 340, dx: (rnd() - .5) * 80, dz: (rnd() - .5) * 50, w: 58 + rnd() * 62, h: 20 + rnd() * 22, s: rnd() * 50, p: rnd() * TAU }; });
    this.bank = this.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: 'attribute vec4 aP, aS; attribute vec3 aC; varying vec2 vU; varying float vA, vS; varying vec3 vC; void main(){ vec3 r = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])); vec3 p = aP.xyz + r * position.x * aS.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * position.y * aS.y; vec4 v = viewMatrix * vec4(p, 1.0); vU = vec2(position.x, position.y); vS = aS.z; vC = aC; vA = aP.w * smoothstep(25.0, 130.0, -v.z); gl_Position = projectionMatrix * v; }',
      fragmentShader: `uniform float uTime, uK; uniform vec3 uCol; varying vec2 vU; varying float vA, vS; varying vec3 vC; ${NOISE} void main(){ vec2 q = vec2(vU.x * 2.6 + vS + uTime * 0.035, vU.y * 1.7 - uTime * 0.012); float n = vn(q) * 0.55 + vn(q * 2.3 + 7.0) * 0.3 + vn(q * 5.1) * 0.15, m = (1.0 - vU.x * vU.x) * smoothstep(0.0, 0.3, vU.y) * smoothstep(1.0, 0.35, vU.y); float a = smoothstep(0.16, 0.62, n * (0.45 + 0.85 * m)) * m * vA * uK; if (a < 0.004) discard; gl_FragColor = vec4(uCol + vC, min(a, 0.8));${END}` })), 9);
  }

  // Before the sea is drawn: the fog closes in, and glows a little from below. The harbor itself can always be seen.
  fog(C, env, sky, dist) {
    const k = this.k = C ? C.k * env.night : 0; env.lights = k; if (!k) return; const F = skyU.uFog.value, L = skyU.uLow.value;
    F.x = mix(F.x, Math.max(20, dist * .3), k); F.y = mix(F.y, dist + 205, k); sky.scene.fog.near = F.x; sky.scene.fog.far = F.y;
    const lift = 1 + .75 * k; L.multiplyScalar(lift); env.fogColor.multiplyScalar(1 + .55 * k); skyU.uTop.value.lerp(L, .8 * k);
    sky.sun.intensity *= 1 - .9 * k; skyU.uSunCol.value.multiplyScalar(1 - .9 * k); sky.hemi.intensity *= 1 + .35 * k;      // the moon does not come through
  }
  put(x, y, z, c, size, pool, a) {
    const i = this.n; if (i >= MOST) return; this.n++; this.hp.setXYZ(i, x, y, z); this.hc.setXYZW(i, c[0] * a, c[1] * a, c[2] * a, size); this.sp.setXYZW(i, x, .5, z, pool); this.sc.setXYZ(i, c[0] * a, c[1] * a, c[2] * a);
  }
  update(dt, env, C, fleet, renderer, night) {
    const k = this.k || 0, show = k > .01; this.halo.visible = this.disc.visible = this.bank.visible = show; if (!show) return; const t = env.time, slow = this.reduced ? 0 : 1; this.n = 0;
    for (const l of C.lights) { const p = fleet.pose(l.id), x = p ? p.x : l.x, z = p ? p.z : l.z, H = HULLS[l.type], top = 3.4 + H.len * .1 + waveHeight(x, z, t, env.amp, 1), f = .92 + .08 * slow * Math.sin(t * 2.3 + l.x); this.put(x, top, z, WARM, 14 + H.len * .07, 22 + H.len * .3, f * .85); }
    // The ships that wait give a cold sign in the dark. It turns to gold when they are led.
    for (const o of C.ships) { const p = o.off, H = HULLS[o.type], i = +o.id.at(-1), beat = o.led ? 1 : .28 + .72 * Math.max(0, Math.sin(t * 1.5 - i * .7)) ** 3, a = p.fade * (o.led ? .6 : .85 * (slow ? beat : .6)); if (a > .02) this.put(p.x, 5 + H.len * .22, p.z, o.led ? GOLD : COLD, 9 + H.len * .13, 18 + H.len * .5, a); }
    for (const a of [this.hp, this.hc, this.sp, this.sc]) a.needsUpdate = true; this.halo.geometry.setDrawRange(0, this.n); this.disc.geometry.instanceCount = this.n;
    const u = this.u; u.uK.value = k; u.uPx.value = renderer.domElement.height; u.uCol.value.copy(env.fogColor).multiplyScalar(1.3); const n = Math.round(BANKS * [.35, .7, 1][this.q]);
    for (const key of LANES) this.thick[key] += ((night?.more === key ? 1 : 0) - this.thick[key]) * Math.min(1, dt * .5);
    for (let i = 0; i < n; i++) {
      const b = this.list[(i * 13) % BANKS], m = b.key ? this.thick[b.key] : 0, x = b.x + b.dx * Math.sin(t * .021 * slow + b.p), z = b.z + b.dz * Math.cos(t * .017 * slow + b.p); let r = 0, g = 0, c = 0;
      for (let j = 0; j < this.n; j++) { const dx = this.hp.getX(j) - x, dz = this.hp.getZ(j) - z, w = 1 / (1 + (dx * dx + dz * dz) / 1400); r += this.hc.getX(j) * w; g += this.hc.getY(j) * w; c += this.hc.getZ(j) * w; }
      const q = .075 / (1 + .16 * (r + g + c)); this.bp.setXYZW(i, x, -1, z, .72 + .28 * m); this.bs.setXYZW(i, b.w * (1 + .2 * m), b.h * (1 + .7 * m), b.s, 0); this.bc.setXYZ(i, r * q, g * q, c * q);
    }
    this.bp.needsUpdate = this.bs.needsUpdate = this.bc.needsUpdate = true; this.bank.geometry.instanceCount = n;
  }
  setQuality(q) { this.q = q; }
  setReducedMotion(on) { this.reduced = on; }
}
