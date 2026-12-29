// What moves or shines: people, gulls, vehicles, the quay crane, flags, buoys, fuel carts, lamp light and the lighthouse beam.
import * as THREE from 'three';
import { BERTH, DESTS, PIER_Y, QUAY } from './layout.js';
import { Folk } from './folk.js';
import { WAVE_GLSL, waveHeight } from './waves.js';
import { poseAt } from './nav.js';
import { MIRRORED } from './gfx.js';
import { S, clamp, landMaterial, seeded, skyU } from './sky.js';
import { COL, Kit, ROAD_Z, roadY } from './terrain.js';
import { RIPPLE_GLSL } from './water.js';

const PI = Math.PI, MAX_LAMPS = 200, GULLS = 36, CREW = [4, 11], CRANE = [192, -8.6], ROAD0 = -740, ROAD1 = 760;

export class Life {
  constructor(scene, beamAt, water, seats) {
    this.scene = scene; this.o = new THREE.Object3D(); this.c = new THREE.Color(); this.q = 2; this.reduced = false; this.beamAt = beamAt; this.walkKey = ''; this.towerAt = null;
    this.folk = new Folk(scene, seats); this.gulls(); this.traffic(); this.crane(); this.flagMesh(); this.buoys(); this.carts(); this.wrecks(); this.lights(water); this.beams();
  }
  inst(geo, mat, n, cast = false) { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = cast; m.frustumCulled = false; this.scene.add(m); return m; }

  gulls() {
    const k = new Kit(); k.ball(.2, '#f4f4f0', 0, 0, 0, { seg: 6, rings: 5, sz: 2.4 }); k.ball(.13, '#ffffff', 0, .08, .5, { seg: 6, rings: 4 }); k.cyl(.01, .05, .18, '#e0a030', 0, -.02, .66, { rx: PI / 2, seg: 4 });
    const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute([.1, .05, .22, .1, .05, -.2, .75, .16, .12, .75, .16, -.2, 1.45, .06, -.32], 3)); w.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3]); w.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    const w2 = w.clone(), p = w2.attributes.position; for (let i = 0; i < 5; i++) p.setX(i, -p.getX(i)); w2.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); k.add(w, '#c3cacf', 0, 0, 0); k.add(w2, '#c3cacf', 0, 0, 0);
    const g = k.bake(), r = seeded(23), seed = new Float32Array(GULLS); this.bird = []; const at = [[40, 62, 60], [250, 285, 55], [-170, 60, 55], [210, 430, 55], [170, 60, 60], [-455, 400, 60], [-160, 300, 70], [480, 700, 80], [30, -20, 50]];
    for (let i = 0; i < GULLS; i++) { const h = at[i < 14 ? i % 3 * 2 : i % at.length]; seed[i] = r(); this.bird.push({ x: h[0] + (r() - .5) * 40, z: h[1] + (r() - .5) * 40, r: 12 + r() * h[2] * .6, y: 12 + r() * 20, sp: (.10 + r() * .09) * (r() < .5 ? 1 : -1), ph: r() * 6.3, s: .85 + r() * .4 }); }
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1)); this.flock = this.inst(g, landMaterial({ flap: true }, { side: THREE.DoubleSide }), GULLS);
  }
  traffic() {
    const wheels = (k, w, zs, r) => { for (const s of [-1, 1]) for (const z of zs) k.cyl(r, r, .26, COL.rubber, s * w, r - .13, z, { rz: PI / 2, seg: 9 }); }, P = { paint: 1 };
    const c = new Kit(); c.box(1.8, .62, 4.2, '#ffffff', 0, .38, 0, P); c.box(1.62, .58, 2.3, COL.glass, 0, 1, -.25, { paint: S.glass }); c.box(1.5, .08, 1.9, '#ffffff', 0, 1.56, -.25, P); wheels(c, .82, [-1.3, 1.35], .34); for (const s of [-.6, .6]) { c.box(.34, .18, .08, '#fff4d8', s, .68, 2.1, { glow: 1 }); c.box(.34, .16, .08, '#8a1d14', s, .7, -2.1, { glow: .5 }); }
    const t = new Kit(); t.box(2.2, 2.1, 1.9, '#ffffff', 0, .6, 2.5, P); t.box(2.24, .8, 1.5, COL.glass, 0, 1.7, 2.75, { paint: S.glass }); t.box(2.35, 2.6, 5.2, '#dcd7ca', 0, .85, -1.2, { paint: S.metal }); t.box(2, .4, 7, COL.dark, 0, .5, 0); wheels(t, .98, [-2.9, -1.9, 2.4], .48); for (const s of [-.8, .8]) { t.box(.36, .22, .08, '#fff4d8', s, .9, 3.46, { glow: 1 }); t.box(.3, .2, .08, '#8a1d14', s, .8, -3.82, { glow: .5 }); }
    const m = landMaterial({ tint: true }); this.cars = this.inst(c.bake(), m, 7, true); this.trucks = this.inst(t.bake(), m, 3, true);
    ['#b8402f', '#e8e4d8', '#3c5a70', '#d2a23b', '#7f9aa3', '#4a6b4f', '#2c3338'].forEach((x, i) => this.cars.setColorAt(i, this.c.set(x))); ['#b8402f', '#2f6b8a', '#e8e4d8'].forEach((x, i) => this.trucks.setColorAt(i, this.c.set(x)));
  }
  crane() {
    const k = new Kit(), Yl = '#d99a2b', R = { rust: 1 }; for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box(.55, 5.4, .55, Yl, a * 2.4, .3, b * 2.4); k.box(1.1, .5, 1.1, COL.dark, a * 2.4, 0, b * 2.4); } k.box(5.8, .7, 5.8, Yl, 0, 5.6, 0); for (const s of [-1, 1]) k.rod(.1, [s * 2.4, .8, -2.4], [s * 2.4, 5.4, 2.4], Yl); k.cyl(1.1, 1.3, 1, COL.dark, 0, 6.3, 0, { seg: 12 });
    k.box(3.4, 3, 4.4, Yl, 0, 7.3, -1.2, R); k.box(1.6, 1.7, 1.6, COL.glass, 1.3, 8, 1.6, { ...R, paint: S.glass, glow: .7 }); k.box(3, 1.6, 1.6, COL.dark, 0, 7.4, -3.8, R); const J = (x, y0, z0, y1, z1, r) => k.rod(r, [x, y0, z0], [x * .35, y1, z1], Yl, R); J(1, 9.8, .6, 20, 15, .13); J(-1, 9.8, .6, 20, 15, .13); J(1, 11.6, .4, 20.6, 14.6, .09); J(-1, 11.6, .4, 20.6, 14.6, .09);
    for (let i = 0; i < 8; i++) { const a = i / 8, b = (i + 1) / 8, p = q => [9.8 + 10.2 * q, .6 + 14.4 * q], u = q => [11.6 + 9 * q, .4 + 14.2 * q], s = i % 2 ? 1 : -1, w = q => 1 - .65 * q; k.rod(.06, [s * w(a), ...p(a)], [s * w(b), ...u(b)], Yl, R); k.rod(.06, [-s * w(a), ...u(a)], [-s * w(b), ...p(b)], Yl, R); k.rod(.05, [-w(a), ...p(a)], [w(b), ...p(b)], Yl, R); }
    k.rod(.1, [0, 10, -2.6], [0, 15, -1.6], Yl, R); k.rod(.05, [0, 15, -1.6], [0, 20.6, 14.8], COL.dark, R); k.rod(.05, [0, 15, -1.6], [0, 9, -3.6], COL.dark, R); k.rod(.04, [0, 20, 15], [0, 10.5, 15], COL.dark, R); k.box(.5, .7, .5, COL.red, 0, 9.8, 15, R);
    this.jib = new THREE.Mesh(k.bake(), landMaterial({ spin: true })); this.jib.position.set(CRANE[0], QUAY.y, CRANE[1]); this.jib.receiveShadow = true; this.jib.visible = false; this.jib.layers.enable(MIRRORED); this.scene.add(this.jib);
  }
  flagMesh() {
    const k = new Kit(); k.add(new THREE.PlaneGeometry(1, .62, 7, 2), '#ffffff', .5, -.31, 0, { paint: 1 }); k.cyl(.022, .022, 1.75, '#e9e4d8', 0, -1.7, 0, { seg: 5 }); this.flags = this.inst(k.bake(), landMaterial({ wave: true, tint: true }, { side: THREE.DoubleSide }), 72); this.flags.count = 0;
  }
  setFlags(list, rented) {
    const o = this.o, n = Math.min(72, list.length + rented.length); o.rotation.set(0, 0, 0);
    for (let i = 0; i < n; i++) { const f = i < list.length ? list[i] : rented[i - list.length]; o.position.set(f.x, f.y, f.z); o.scale.setScalar(f.size); o.updateMatrix(); this.flags.setMatrixAt(i, o.matrix); this.flags.setColorAt(i, this.c.set(f.color)); }
    this.flags.count = n; this.flags.instanceMatrix.needsUpdate = true; if (this.flags.instanceColor) this.flags.instanceColor.needsUpdate = true;
  }
  buoys() {
    const k = new Kit(), P = { paint: 1 }; k.cyl(1, .8, .8, '#ffffff', 0, -.35, 0, { seg: 10, ...P }); k.cyl(1.05, 1.05, .14, COL.dark, 0, .4, 0, { seg: 10 }); k.cyl(.22, .72, 1.7, '#ffffff', 0, .5, 0, { seg: 8, ...P }); k.cyl(.45, .53, .4, '#f2eee4', 0, 1.1, 0, { seg: 8 }); k.cyl(.1, .1, .5, COL.dark, 0, 2.2, 0, { seg: 4 }); k.ball(.18, '#fff0cc', 0, 2.75, 0, { glow: 1, seg: 6, rings: 3 });
    const L = this.buoy = []; const add = (x, z, s, color, dest, slot) => L.push({ x, z, s, color, dest, slot, hide: 0 });
    DESTS.bay.slots.forEach(([x, z], i) => add(x, z, 1.15, i % 2 ? '#c8402e' : '#e07a2c', 'bay', i)); DESTS.shoal.slots.forEach(([x, z], i) => { add(x - 2, z - 1.5, .42, '#e0702c', 'shoal', i); add(x + 2.4, z + .4, .36, '#e8e2d2', 'shoal', i); add(x - .4, z + 3, .38, '#e0702c', 'shoal', i); });
    const d = DESTS.deep.slots, xs = d.map(p => p[0]); add(Math.max(...xs) + 48, d[0][1], 1.5, '#c8402e', '', -1); add(Math.min(...xs) - 48, d[0][1], 1.5, '#c8402e', '', -1);
    this.floats = this.inst(k.bake(), landMaterial({ tint: true }), L.length); L.forEach((b, i) => this.floats.setColorAt(i, this.c.set(b.color)));
  }
  // What boats can hit: rocks, drifting logs and lost crates. The rules know where, see hazards.js.
  wrecks() {
    const r = new Kit(), R = seeded(9); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2, d = i ? 1.5 : 0; r.ball(i ? 1 + R() * .7 : 1.9, i % 2 ? '#6d6f6c' : '#5b5f60', Math.cos(a) * d * .85, -.5 + (i ? R() * .5 : .5), Math.sin(a) * d, { seg: 6, rings: 5, sz: 1.1 }); } for (let i = 0; i < 4; i++) r.ball(.35 + R() * .2, '#e9ece8', Math.cos(i * 1.7) * 1.2, .85, Math.sin(i * 1.7) * 1.1, { seg: 5, rings: 4 });
    r.ball(3.1, '#4d5352', 0, -3.1, 0, { seg: 8, rings: 6, sz: 1.1 });          // the foot of the rock, for the trough of a storm wave
    // Kit.cyl stands on its y, also when it is turned on its side: a trunk of length h that lies at y starts at y - h / 2.
    const l = new Kit(), lie = (a, b, h, color, z, x = 0, y = 0) => l.cyl(a, b, h, color, x, y - h / 2, z, { rx: PI / 2, seg: 10 }); lie(.5, .42, 6.2, '#8a6440', 0); lie(.4, .4, .05, '#d0a878', 3.11); lie(.2, .2, .05, '#a97c50', 3.14); lie(.33, .33, .05, '#d0a878', -3.11); lie(.15, .15, .05, '#a97c50', -3.14);
    for (const [a, h, z, m] of [[.5, 2.6, 1.1, .43], [1.5, 3.4, -.6, .41], [2.5, 2.2, .9, .42]]) lie(.06, .05, h, '#6b4b2f', z, Math.cos(a) * m, Math.sin(a) * m); l.rod(.12, [.1, .2, 1], [.62, .95, 1.5], '#7a5636'); l.rod(.09, [-.1, .2, -1.2], [-.6, .75, -1.6], '#7a5636');
    const c = new Kit(); c.box(2.4, 1.9, 3.2, '#d0672c', 0, -.9, 0); for (const s of [-1, 1]) for (const z of [-1.2, -.4, .4, 1.2]) c.box(.08, 1.7, .14, '#a94e1e', s * 1.2, -.8, z); c.box(2.46, .12, 3.26, '#f0ead8', 0, .92, 0); c.box(1, .02, 1, '#ffffff', 0, 1.05, 0);
    this.wreck = { rock: this.inst(r.bake(), landMaterial({}), 12, true), log: this.inst(l.bake(), landMaterial({}), 12, true), crate: this.inst(c.bake(), landMaterial({}), 12, true) };
  }
  drift(list, t, env) {
    const o = this.o, n = { rock: 0, log: 0, crate: 0 }; o.scale.setScalar(1);
    for (let i = 0; i < list.length; i++) {
      const w = list[i], still = w.kind === 'rock'; if (n[w.kind] > 11) continue; let y = 0, pitch = 0, roll = 0;
      if (!still) {                                                                // she lies on the wave from end to end and from side to side
        const L = w.kind === 'log' ? 2.6 : 1.3, B = 1, S = Math.sin(w.h), C = Math.cos(w.h), at = (f, q) => waveHeight(w.x + S * f + C * q, w.z + C * f - S * q, t, env.amp), a = at(L, 0), b = at(-L, 0);
        y = (a + b) / 2 - (w.kind === 'log' ? .08 : 0); pitch = Math.atan2(b - a, 2 * L) + Math.sin(t * .9 + i) * .02; roll = w.kind === 'log' ? Math.sin(t * .5 + i * 2) * .18 : Math.atan2(at(0, B) - at(0, -B), 2 * B) + Math.sin(t * .7 + i * 2) * .05;
      }
      o.position.set(w.x, y, w.z); o.rotation.set(pitch, w.h, roll, 'YXZ'); o.updateMatrix(); this.wreck[w.kind].setMatrixAt(n[w.kind]++, o.matrix);
    }
    o.rotation.order = 'XYZ';
    for (const k in n) { const m = this.wreck[k]; m.count = n[k]; m.visible = n[k] > 0; if (n[k]) m.instanceMatrix.needsUpdate = true; }
  }
  carts() {
    const k = new Kit(); k.box(1, .16, 1.7, COL.dark, 0, .22, 0); k.cyl(.42, .42, 1.3, COL.red, 0, .16, -.1, { rx: PI / 2, seg: 12, sy: 1 }); k.box(.5, .8, .35, '#ece7da', 0, .36, .75); for (const s of [-1, 1]) for (const z of [-.6, .6]) k.cyl(.17, .17, .1, COL.rubber, s * .5, .12, z, { rz: PI / 2, seg: 8 }); k.rod(.035, [.1, .9, .8], [.9, .5, 1.5], COL.rubber); k.rod(.035, [.9, .5, 1.5], [1.7, .3, 1.3], COL.rubber);
    this.cart = this.inst(k.bake(), landMaterial({}), 10); this.cart.count = 0;
    // a workbench with planks, a toolbox and a ladder
    const w = new Kit(); w.box(1.5, .1, .7, '#a5875f', 0, .8, 0); for (const s of [-1, 1]) for (const z of [-1, 1]) w.box(.1, .8, .1, COL.darkwood, s * .62, 0, z * .26); w.box(.55, .3, .34, COL.red, -.35, .9, 0); w.box(1.9, .07, .22, '#d8b078', .15, .9, .22); w.box(1.9, .07, .22, '#c9a063', .2, .97, .16);
    for (const s of [-1, 1]) w.rod(.04, [s * .22, 0, -1.5], [s * .22, 2.7, -.9], COL.yellow); for (let i = 1; i < 7; i++) w.rod(.03, [-.22, i * .4, -1.5 + i * .089], [.22, i * .4, -1.5 + i * .089], COL.yellow);
    this.bench = this.inst(w.bake(), landMaterial({}), 10); this.bench.count = 0;
  }

  lights(water) {
    const g = new THREE.BufferGeometry(); this.hp = new THREE.BufferAttribute(new Float32Array(MAX_LAMPS * 3), 3); this.hc = new THREE.BufferAttribute(new Float32Array(MAX_LAMPS * 3), 3); this.hs = new THREE.BufferAttribute(new Float32Array(MAX_LAMPS * 2), 2); g.setAttribute('position', this.hp); g.setAttribute('aCol', this.hc); g.setAttribute('aSB', this.hs);
    const U = this.lu = { uN: { value: 0 }, uPx: { value: 700 }, uTime: skyU.uTime, uFog: skyU.uFog }, base = { transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: U }, end = '\n#include <colorspace_fragment>\n}', blink = 'float on = aSB.y > 0.0 ? 0.12 + 0.88 * smoothstep(0.42, 0.34, fract(uTime / aSB.y)) : 1.0;';
    this.halo = new THREE.Points(g, new THREE.ShaderMaterial({ ...base,
      vertexShader: `attribute vec3 aCol; attribute vec2 aSB; uniform float uPx, uTime, uN; uniform vec2 uFog; varying vec3 vC; void main(){ ${blink} vec4 v = viewMatrix * vec4(position, 1.0); float d = max(-v.z, 1.0); v.z += min(0.8, d * 0.3); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * 2.6 * aSB.x / d, 2.5 + 1.5 * aSB.x, 170.0) * step(0.01, uN); vC = aCol * on * (1.0 - 0.85 * smoothstep(uFog.x, uFog.y, d)); }`,
      fragmentShader: `uniform float uN; varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 2.6) * 0.75 + smoothstep(0.22, 0.05, r) * 0.7; gl_FragColor = vec4(vC * a * uN, 1.0);${end}` }));
    this.halo.frustumCulled = false; this.halo.renderOrder = 12; this.scene.add(this.halo);
    // pools of light on the ground
    const p = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2)); this.pa = new THREE.InstancedBufferAttribute(new Float32Array(MAX_LAMPS * 4), 4); this.pc = new THREE.InstancedBufferAttribute(new Float32Array(MAX_LAMPS * 3), 3); p.setAttribute('aP', this.pa); p.setAttribute('aCol', this.pc);
    this.pool = new THREE.Mesh(p, new THREE.ShaderMaterial({ ...base, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: 'attribute vec4 aP; attribute vec3 aCol; uniform vec2 uFog; varying vec2 vP; varying vec3 vC; void main(){ vP = position.xz; vec4 v = viewMatrix * vec4(aP.xyz + vec3(position.x, 0.0, position.z) * aP.w, 1.0); vC = aCol * (1.0 - smoothstep(uFog.x, uFog.y, -v.z)); gl_Position = projectionMatrix * v; }', fragmentShader: `uniform float uN; varying vec2 vP; varying vec3 vC; void main(){ float r = length(vP); if (r > 1.0) discard; float a = pow(1.0 - r, 1.7) * 0.34; gl_FragColor = vec4(vC * a * uN, 1.0);${end}` }));
    this.pool.frustumCulled = false; this.pool.renderOrder = 10; this.scene.add(this.pool);
    // Lamp light on the water. It reaches the eye wherever a ripple leans the right way, so it is a broken path from below the lamp towards the camera.
    // The quad covers the spots where a slope of 0.25 is enough; the ripples are the ones the water draws.
    const s = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 1, 1, 10).translate(0, .5, 0)); this.sa = new THREE.InstancedBufferAttribute(new Float32Array(MAX_LAMPS * 4), 4); this.sc = new THREE.InstancedBufferAttribute(new Float32Array(MAX_LAMPS * 3), 3); this.sb = new THREE.InstancedBufferAttribute(new Float32Array(MAX_LAMPS * 2), 2); s.setAttribute('aP', this.sa); s.setAttribute('aCol', this.sc); s.setAttribute('aSB', this.sb);
    this.streak = new THREE.Mesh(s, new THREE.ShaderMaterial({ ...base, uniforms: { ...U, ...water }, defines: { TAPS: 2 }, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aP; attribute vec3 aCol; attribute vec2 aSB; uniform float uTime, uAmp; uniform vec2 uFog; varying vec3 vC, vL; varying vec2 vU, vW; ${WAVE_GLSL}
        void main(){ ${blink} vec2 to = cameraPosition.xz - aP.xz; float D = max(length(to), 1.0), H = max(cameraPosition.y, 1.0), a = aP.y / (0.5 + H / D), b = clamp(D - H / (0.5 + aP.y / D), a + 0.1, a + 80.0), t = mix(a, b, position.y); vec2 d = to / D;
          vec2 q = aP.xz + d * t + vec2(-d.y, d.x) * position.x * (0.4 + 0.26 * (aP.y * (D - t) + H * t) / D); vU = position.xy; vW = q; vL = aP.xyz;
          vec4 v = viewMatrix * vec4(q.x, waveH(q, uTime, uAmp) + 0.05, q.y, 1.0); vC = aCol * on * aP.w * (1.0 - smoothstep(uFog.x, uFog.y, -v.z)); gl_Position = projectionMatrix * v; vec4 n = projectionMatrix * vec4(v.xyz * 0.988, 1.0); gl_Position.z = n.z / n.w * gl_Position.w; }`,
      fragmentShader: `uniform float uN; varying vec3 vC, vL; varying vec2 vU, vW; ${WAVE_GLSL} ${RIPPLE_GLSL}
        void main(){
          bool front = vW.x > ${QUAY.x0}.0 && vW.x < ${QUAY.x1}.0; if (front && vW.y < 0.15) discard;
          vec3 P = vec3(vW.x, 0.0, vW.y), c = cameraPosition - P, l = vL - P; float dc = length(c), dl = length(l); c /= dc; vec3 h = c + l / dl; vec2 off = ripples(vW, dc, shelter(vW)) + h.xz / h.y;
          float fine = 0.030 + 0.050 * smoothstep(10.0, 240.0, dc), e = dot(off, off), facing = 1.0 - dot(c, normalize(h));
          float a = (exp(-e / (fine * fine)) * 0.034 / fine + 0.045 * exp(-e / 0.012)) * (0.10 + 0.90 * facing * facing * facing) * smoothstep(1.0, 0.7, abs(vU.x)) * smoothstep(0.0, 0.1, vU.y) * smoothstep(1.0, 0.85, vU.y) / (1.0 + dl * dl * 0.004);
          if (front && vL.z < 0.0) a *= smoothstep(${(QUAY.y - .3).toFixed(1)}, ${(QUAY.y + .3).toFixed(1)}, vL.y * vW.y / (vW.y - vL.z));      // the edge of the quay stands in the light
          gl_FragColor = vec4(vC * a * uN * 4.0 * smoothstep(0.15, 0.55, uN), 1.0);      // the first lamps on a dark day leave no trace on the bright water${end}` }));
    this.streak.frustumCulled = false; this.streak.renderOrder = 11; this.scene.add(this.streak);
  }
  setLamps(...lists) {
    let n = 0, p = 0, s = 0; const c = this.c;
    for (const list of lists) for (const l of list) {
      if (n >= MAX_LAMPS) break; c.set(l.color); this.hp.setXYZ(n, l.x, l.y, l.z); this.hc.setXYZ(n, c.r, c.g, c.b); this.hs.setXY(n, l.size, l.blink); n++;
      if (l.pool) { this.pa.setXYZW(p, l.x, l.ground + .1, l.z, l.pool); this.pc.setXYZ(p, c.r, c.g, c.b); p++; }
      if (l.streak) { this.sa.setXYZW(s, l.x, l.y, l.z, l.pool > 6 ? 1.3 : 1); this.sc.setXYZ(s, c.r, c.g, c.b); this.sb.setXY(s, 1, l.blink); s++; }
    }
    this.halo.geometry.setDrawRange(0, n); this.pool.geometry.instanceCount = p; this.streak.geometry.instanceCount = s; for (const a of [this.hp, this.hc, this.hs, this.pa, this.pc, this.sa, this.sc, this.sb]) a.needsUpdate = true;
  }
  beams() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([1, -1, 0, 1, 1, 0, 1, -1, 1, 1, 1, 1, -1, -1, 0, -1, 1, 0, -1, -1, 1, -1, 1, 1], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6]);   // two ribbons turned to the camera: x = side of the lamp, y = across, z = along
    this.beamU = { uA: { value: 0 } }; this.beam = this.inst(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.beamU, vertexShader: 'varying vec2 vD; void main(){ vec3 o = instanceMatrix[3].xyz, d = normalize(instanceMatrix[0].xyz) * position.x; float L = 230.0 * length(instanceMatrix[0].xyz); vec3 p = o + d * L * position.z, s = normalize(cross(d, cameraPosition - o)); p += s * position.y * (0.9 + 13.0 * position.z); vD = vec2(position.y * (0.9 + 13.0 * position.z), position.z); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }', fragmentShader: 'uniform float uA; varying vec2 vD; void main(){ float c = clamp(1.0 - abs(vD.x) / (0.9 + 13.0 * vD.y), 0.0, 1.0); gl_FragColor = vec4(vec3(1.0, 0.86, 0.58) * uA * c * c * pow(1.0 - vD.y, 1.6), 1.0);\n#include <colorspace_fragment>\n}' }), 2); this.beam.renderOrder = 13;
  }
  // The fishing boat that brings her catch home, nearest to the camera: some of the gulls go along with her.
  host(s, camera, dt) {
    if ((this.look = (this.look ?? 0) - dt) <= 0) { this.look = 1; let best = 700; this.hostId = null; for (const b of s.boats) if (b.nav.st === 'back' && b.trip?.lots > 0) { const p = poseAt(b, s.now, this.hp0 ??= {}), d = p.vis ? Math.hypot(p.x - camera.position.x, p.z - camera.position.z) : 1e9; if (d < best) { best = d; this.hostId = b.id; } } }
    const b = this.hostId && s.boats.find(b => b.id === this.hostId && b.nav.st === 'back'); if (!b) return null; const p = poseAt(b, s.now, this.hp0 ??= {}); return p.vis ? p : null;
  }
  setQuality(q) { this.q = q; const m = this.streak.material, t = q ? 2 : 1; if (m.defines.TAPS !== t) { m.defines.TAPS = t; m.needsUpdate = true; } this.folk.setQuality(q); this.cars.castShadow = this.trucks.castShadow = q > 0; }
  setReducedMotion(on) { this.reduced = on; }

  update(dt, env, sim, camera, renderer) {
    const s = sim.s, o = this.o, t = env.time;
    const key = s.docks.length * 16 + s.closed.length; if (key !== this.walkKey) { this.walkKey = key; this.openDocks = s.docks.filter(d => !s.closed.includes(d)); this.folk.assign(this.openDocks); this.jib.visible = this.openDocks.some(d => d[0] === 'q') || s.tier >= 3; }
    this.folk.update(dt, env, s, camera.position);
    // gulls
    const birds = Math.round(GULLS * (this.reduced ? .35 : 1) * [.4, .8, 1][this.q] * (1 - env.night) * (1 - .8 * env.rain)); this.flock.count = birds; this.flock.visible = birds > 0;
    const host = birds > CREW[0] && this.host(s, camera, dt);
    for (let i = 0; i < birds; i++) {
      const b = this.bird[i], mine = host && i >= CREW[0] && i <= CREW[1], X = mine ? host.x : b.x, Z = mine ? host.z : b.z, far = Math.hypot(X - (b.cx ??= b.x), Z - (b.cz ??= b.z)), k = far > .1 ? Math.min(1, 34 * dt / far, 1.6 * dt) : 0; b.cx += (X - b.cx) * k; b.cz += (Z - b.cz) * k; b.near = clamp((b.near ?? 0) + (mine && far < 60 ? dt : -dt) * .4);
      const a = b.ph + t * b.sp * (1 + b.near * 3), r = b.r * (1 + .3 * Math.sin(t * .07 + b.ph)) * (1 - b.near * .72), y = b.y * (1 - b.near * .45); o.position.set(b.cx + Math.cos(a) * r, y + Math.sin(t * .23 + b.ph * 2) * 4 * (1 - b.near * .6), b.cz + Math.sin(a) * r); o.rotation.set(0, b.sp > 0 ? -a : PI - a, b.sp > 0 ? -.3 : .3); o.scale.setScalar(b.s * .7); o.updateMatrix(); this.flock.setMatrixAt(i, o.matrix);
    }
    if (birds) this.flock.instanceMatrix.needsUpdate = true;
    // vehicles keep one speed per lane, so none runs into another
    const span = ROAD1 - ROAD0; for (let i = 0; i < 10; i++) {
      const lane = i % 2, u = ((t * (lane ? 10.5 : 11.5) / span + i * .1 + (lane ? .037 : 0) * i) % 1 + 1) % 1, x = lane ? ROAD1 - u * span : ROAD0 + u * span, e = Math.min(1, u * 30, (1 - u) * 30), y = roadY(x) + .1, sl = (roadY(x + 2) - roadY(x - 2)) / 4;
      o.position.set(x, Math.abs(x) < 300 ? QUAY.y + .07 : y, ROAD_Z + (lane ? -2 : 2)); o.rotation.set(0, lane ? -PI / 2 : PI / 2, 0); if (sl) o.rotation.set(0, lane ? -PI / 2 : PI / 2, lane ? -sl : sl); o.scale.setScalar(Math.max(.001, e)); o.updateMatrix(); if (i < 7) this.cars.setMatrixAt(i, o.matrix); else this.trucks.setMatrixAt(i - 7, o.matrix);
    }
    this.cars.instanceMatrix.needsUpdate = this.trucks.instanceMatrix.needsUpdate = true;
    if (this.jib.visible) this.jib.material.userData.u.uSpin.value = .9 + Math.sin(t * .06) * .8;
    // buoys ride the waves; one sinks out of sight while a rescue tug lies on its spot
    const L = this.buoy; for (let i = 0; i < L.length; i++) {
      const b = L[i]; let tug = false; if (b.dest) for (let j = 0; j < s.boats.length; j++) { const N = s.boats[j].nav; if (N.dest === b.dest && N.slot === -(b.slot + 1)) tug = true; }
      b.hide = clamp(b.hide + (tug ? dt : -dt) * .5); const y = waveHeight(b.x, b.z, t, env.amp), dx = waveHeight(b.x + 1.5, b.z, t, env.amp) - y, dz = waveHeight(b.x, b.z + 1.5, t, env.amp) - y;
      o.position.set(b.x, y - b.hide * 5, b.z); o.rotation.set(dz * .5 + Math.sin(t * 1.3 + i) * .06, 0, -dx * .5 + Math.sin(t * 1.1 + i * 2) * .07); o.scale.setScalar(b.s); o.updateMatrix(); this.floats.setMatrixAt(i, o.matrix);
    }
    this.floats.instanceMatrix.needsUpdate = true;
    this.drift(sim.hazards(), t, env);
    // a fuel cart stands on the pier beside every boat that is taking fuel, a workbench beside every boat in repair
    let c = 0, w = 0; for (let j = 0; j < s.boats.length && c < 10; j++) { const b = s.boats[j], B = b.busy; if (!B || (B.kind !== 'fuel' && B.kind !== 'repair') || B.waiting || b.nav.st !== 'berth') continue; const q = BERTH[b.berth], big = q.size === 'L'; o.position.set(q.x + q.side * (q.w / 2 - (big ? 1.6 : .75)), PIER_Y, big ? 26 : q.z + .2); o.rotation.set(0, q.side > 0 ? 0 : PI, 0); o.scale.setScalar(big ? 1.5 : 1); o.updateMatrix(); if (B.kind === 'fuel') this.cart.setMatrixAt(c++, o.matrix); else if (w < 10) this.bench.setMatrixAt(w++, o.matrix); }
    this.cart.count = c; this.cart.visible = c > 0; if (c) this.cart.instanceMatrix.needsUpdate = true; this.bench.count = w; this.bench.visible = w > 0; if (w) this.bench.instanceMatrix.needsUpdate = true;
    // light
    const N = this.lu, on = env.night > .02; N.uN.value = clamp(env.night * 1.15); N.uPx.value = renderer.domElement.height; this.halo.visible = this.pool.visible = on; this.streak.visible = N.uN.value > .15 && camera.position.z > -30;
    const beam = env.night > .15; this.beam.visible = beam; if (beam) {
      this.beamU.uA.value = env.night * (env.look === 'clear' ? .16 : .26); const a = t * (this.reduced ? .12 : .45); o.scale.setScalar(1); o.position.copy(this.beamAt); o.rotation.set(0, a, 0); o.updateMatrix(); this.beam.setMatrixAt(0, o.matrix); this.beam.count = 1;
      if (this.towerAt) { o.position.copy(this.towerAt); o.scale.setScalar(.7); o.rotation.set(0, -a * 1.2 + 1, 0); o.updateMatrix(); this.beam.setMatrixAt(1, o.matrix); this.beam.count = 2; } this.beam.instanceMatrix.needsUpdate = true;
    }
  }
}
