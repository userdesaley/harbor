// How the Great Storm looks: rollers that break on the quay, the docks and the breakwater, the teams at their places, and the old lamp.
// It only reads the state of the storm (gale.js) and changes no rule. Four draw calls, and none at all on an ordinary day.
import * as THREE from 'three';
import { BREAKWATER, DOCKS, PIER_Y, PLOTS, QUAY } from './layout.js';
import { WAVE_GLSL } from './waves.js';
import { GALE } from './data.js';
import { Kit } from './terrain.js';
import { clamp, landMaterial, skyU, smooth } from './sky.js';

const BREAKERS = 12, DROPS = 180, RUN = 2.6, WASH = 3.2;                          // waves at the same time, drops in each, seconds a roller needs to the wall, seconds its water stays
const FAR = 30, HOUR = 60;
export const OLD_LAMP = { x: 11, z: -1.7 };                                       // the lamp aunt Marta lit every night, on the edge of the quay beside the first dock
const GAPS = [[-278, 16], [-182, 20], [-98, 18], [-28, 20], [28, 20], [88, 22], [112, 18], [192, 20], [278, 18]];      // [x, width]: free water in front of the quay
const NOISE = `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
// uA: x, z where it breaks, the time it does, its size. uB: width, height of the edge, 1 when its water runs over the ground.
const HEAD = `uniform vec4 uA[${BREAKERS}]; uniform vec4 uB[${BREAKERS}]; uniform float uTime, uAmp, uLight; uniform vec2 uFog;`;
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

// 0..1: how strong the storm is at this minute.
export function force(g, now) { return !g || g.over ? 0 : smooth(g.at - HOUR, g.at + (GALE.hit - .5) * HOUR, now) * (1 - smooth(g.to - 2.5 * HOUR, g.to, now)); }

export class Tempest {
  constructor(scene) {
    this.scene = scene; this.k = 0; this.q = 2; this.reduced = false; this.next = 0; this.slot = 0; this.waiting = []; this.key = ''; this.lamps = []; this.crew = []; this.dark = false; this.out = undefined; this.onCrash = null;
    const A = Array.from({ length: BREAKERS }, () => new THREE.Vector4(0, 0, -1e4, 0)), B = Array.from({ length: BREAKERS }, () => new THREE.Vector4(1, 0, 0, 0));
    this.u = { uA: { value: A }, uB: { value: B }, uTime: skyU.uTime, uFog: skyU.uFog, uAmp: { value: 1 }, uLight: { value: 1 }, uPx: { value: 700 } };
    this.rollers(); this.wash(); this.spray(); this.props(); this.lamp();
  }
  add(mesh, order) { mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false; this.scene.add(mesh); return mesh; }
  quads(w, h) {
    const p = new THREE.PlaneGeometry(1, 1, w, h).rotateX(-Math.PI / 2).translate(0, 0, .5), g = new THREE.InstancedBufferGeometry(); g.setIndex(p.index); g.setAttribute('position', p.attributes.position);
    g.setAttribute('aId', new THREE.InstancedBufferAttribute(Float32Array.from({ length: BREAKERS }, (_, i) => i), 1)); g.instanceCount = BREAKERS; return g;
  }
  // The wave on its way to the wall: a ridge on the water that gets higher and white at the top.
  rollers() {
    this.roller = this.add(new THREE.Mesh(this.quads(18, 14), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `${HEAD} attribute float aId; varying vec2 vU, vW; varying float vK, vD, vTop; ${WAVE_GLSL}
        void main(){ int i = int(aId + 0.5); vec4 a = uA[i], b = uB[i]; float t = (uTime - a.z) / ${RUN.toFixed(1)} + 1.0, live = step(0.0, t) * step(t, 1.08);
          vU = vec2(position.x * 2.0, position.z); float away = (1.0 - t) * ${FAR.toFixed(1)} + 7.0 * (position.z - 0.5); vec2 p = vec2(a.x + position.x * b.x * 1.25, a.y + max(0.0, away) + 0.1);
          float ends = 1.0 - vU.x * vU.x, z = (position.z - 0.42) / 0.30; vTop = exp(-z * z) * ends; vK = live * smoothstep(0.0, 0.35, t) * a.w; float h = vTop * smoothstep(0.0, 0.9, t) * (0.5 + 0.7 * a.w);
          vW = p; vec4 v = viewMatrix * vec4(p.x, waveH(p, uTime, uAmp) + 0.1 + h, p.y, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; if (live < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `uniform float uTime, uLight; uniform vec2 uFog; varying vec2 vU, vW; varying float vK, vD, vTop; ${NOISE}
        void main(){ float n = vn(vW * 0.9 + vec2(0.0, uTime * 0.6)) * 0.6 + vn(vW * 2.7) * 0.4, foam = smoothstep(0.52, 0.90, vTop * 0.68 + (n - 0.5) * 1.5 + 0.12 * vU.y), a = smoothstep(0.02, 0.55, vTop) * (0.55 + 0.4 * foam) * min(1.0, vK);
          vec3 c = mix(vec3(0.03, 0.07, 0.09), vec3(0.80, 0.87, 0.90), foam) * uLight; gl_FragColor = vec4(c, a * (1.0 - smoothstep(uFog.x, uFog.y, vD))); if (gl_FragColor.a < 0.01) discard;${END}` })), 5);
  }
  // Its water on the stones: runs in, stops, and runs back into the sea.
  wash() {
    this.sheet = this.add(new THREE.Mesh(this.quads(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: this.u,
      vertexShader: `${HEAD} attribute float aId; varying vec2 vU, vW; varying float vT, vD, vS; void main(){ int i = int(aId + 0.5); vec4 a = uA[i], b = uB[i]; float t = (uTime - a.z) / ${WASH.toFixed(1)}; vT = t; vS = a.w;
          vU = vec2(position.x * 2.0, position.z); vec2 p = vec2(a.x + position.x * b.x, a.y - position.z * 12.0); vW = p; vec4 v = viewMatrix * vec4(p.x, b.y + 0.13, p.y, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; if (t < 0.0 || t > 1.0 || b.z < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `uniform float uTime, uLight; uniform vec2 uFog; varying vec2 vU, vW; varying float vT, vD, vS; ${NOISE}
        void main(){ float n = vn(vW * 0.7) * 0.6 + vn(vW * 2.3) * 0.4, side = 1.0 - pow(abs(vU.x), 3.0), reach = sin(min(1.0, vT * 1.25 + 0.12) * 3.14159) * (0.45 + 0.4 * vS) * (0.7 + 0.5 * n) * side;
          float in1 = smoothstep(reach, reach - 0.06, vU.y), edge = in1 * smoothstep(reach - 0.24, reach, vU.y), lace = smoothstep(0.48, 0.70, vn(vW * 3.1 + uTime * 0.2) * 0.6 + n * 0.4), a = in1 * (0.20 + 0.75 * edge + 0.45 * lace) * (1.0 - smoothstep(0.55, 1.0, vT));
          gl_FragColor = vec4(mix(vec3(0.16, 0.21, 0.23), vec3(0.85, 0.91, 0.93), clamp(edge + lace, 0.0, 1.0)) * uLight, clamp(a, 0.0, 0.9) * (1.0 - smoothstep(uFog.x, uFog.y, vD))); if (gl_FragColor.a < 0.01) discard;${END}` })), 6);
  }
  // What is thrown into the air: drops, and between them big soft ones for the white cloud.
  spray() {
    const n = BREAKERS * DROPS, a = new Float32Array(n * 4), p = new Float32Array(n * 3), g = new THREE.BufferGeometry(), r = Math.random; for (let i = 0; i < n; i++) { p[i * 3] = i % BREAKERS; p[i * 3 + 1] = (i / BREAKERS | 0) % 3 ? 0 : 1; for (let k = 0; k < 4; k++) a[i * 4 + k] = r(); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4));
    this.cloud = this.add(new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: `${HEAD} uniform float uPx; attribute vec4 aR; varying float vA; varying float vL; void main(){ int i = int(position.x + 0.5); vec4 a = uA[i], b = uB[i]; float x = aR.x * 2.0 - 1.0, t = uTime - a.z - abs(x) * 0.28 - aR.w * 0.14, big = position.y;
          float up = (4.8 + 8.0 * aR.y * aR.y) * (0.55 + 0.6 * a.w) * (1.0 - 0.55 * x * x) * mix(1.0, 0.78, big), T = up / 4.9 + 0.35, k = t / T; vec3 p = vec3(a.x + x * b.x * 0.5 + (aR.z - 0.5) * 2.0 * t, b.y - 0.4 + up * t - 4.9 * t * t, a.y + 0.3 - (0.8 + 3.8 * aR.z) * t);
          p.y = max(p.y, b.y - 0.4); vec4 v = viewMatrix * vec4(p, 1.0); float d = max(-v.z, 1.0), s = mix(0.16 + 0.22 * aR.w, 1.3 + 2.6 * k, big) * (0.7 + 0.5 * a.w) * clamp(sqrt(b.x / 5.0), 1.0, 2.0); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * s / d, 1.0, 190.0);
          vA = (k > 0.0 && k < 1.0 ? 1.0 : 0.0) * smoothstep(0.0, 0.08, k) * (1.0 - k * k) * mix(0.9, 0.46, big) * (1.0 - smoothstep(uFog.x, uFog.y, d)); vL = big; if (vA <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `uniform float uLight; varying float vA, vL; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; gl_FragColor = vec4(vec3(0.86, 0.92, 0.95) * uLight, vA * mix(1.0 - r * r, (1.0 - r) * (1.0 - r) * 1.6, vL));${END}` })), 9);
  }
  // What a team brings along: sandbags, a coil of rope and a lantern.
  props() {
    const k = new Kit(); for (let y = 0; y < 3; y++) for (let i = 0; i < 5 - y; i++) k.ball(1, ['#a8946a', '#b5a279', '#988560'][(i + y) % 3], (i - (4 - y) / 2) * .72, .14 + y * .24, 0, { seg: 7, rings: 5, sx: .38, sy: .15, sz: .24 });
    for (let i = 0; i < 3; i++) k.cyl(.3 - i * .03, .3 - i * .03, .08, '#c9b27c', 2.3, i * .08, .2, { seg: 10 });
    k.box(.24, .06, .24, '#2b2f31', -2.2, 0, .1); k.cyl(.09, .11, .26, '#fff0c8', -2.2, .06, .1, { glow: 1, seg: 7 }); k.cyl(.03, .13, .1, '#2b2f31', -2.2, .32, .1, { seg: 7 });
    this.bags = this.add(new THREE.InstancedMesh(k.bake(), landMaterial({}), 4), 0); this.bags.castShadow = this.bags.receiveShadow = true;
  }
  // The old lamp stands there on every day of the year.
  lamp() {
    const k = new Kit(), iron = '#26302f'; k.cyl(.42, .5, .35, '#8d887c', 0, 0, 0, { seg: 8 }); k.cyl(.07, .12, 3.1, iron, 0, .35, 0, { seg: 8 }); k.cyl(.14, .14, .08, iron, 0, 1.3, 0, { seg: 8 }); k.cyl(.3, .12, .16, iron, 0, 3.4, 0, { seg: 6 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.cyl(.02, .02, .52, iron, Math.cos(a) * .26, 3.55, Math.sin(a) * .26, { seg: 4 }); } k.cyl(.05, .36, .28, iron, 0, 4.07, 0, { seg: 6 }); k.ball(.07, iron, 0, 4.4, 0, { seg: 6, rings: 4 });
    const m = this.post = new THREE.Mesh(k.bake(), landMaterial({})); m.position.set(OLD_LAMP.x, QUAY.y, OLD_LAMP.z); m.castShadow = m.receiveShadow = true; this.scene.add(m);
    this.glass = new THREE.Mesh(new THREE.CylinderGeometry(.23, .2, .5, 6), new THREE.MeshBasicMaterial({ fog: false })); this.glass.position.set(OLD_LAMP.x, QUAY.y + 3.81, OLD_LAMP.z); this.scene.add(this.glass); this.lit = false;
  }

  /* Who stands where. Returns true when the lamps of the harbor have to be set again. folk: the people of the quay. */
  sync(s, folk) {
    const g = s.gale, on = !!g && !g.over, hit = on && !!g.out, first = !!s.hands && s.hands.step < 5, picks = on ? g.picks : [], key = `${on}${hit}${first}${picks}${s.docks.length}`; if (key === this.key) return false; this.key = key;
    const L = this.lamps = [], crew = this.crew = [], o = new THREE.Object3D(); let n = 0; this.dark = hit;                    // in the worst hour the lamps along the quay go out
    const light = (x, y, z, size, pool, floor) => L.push({ x, y, z, ground: floor, pool, streak: true, color: '#ffbe62', size, blink: 0 }), bags = (x, y, z, yaw) => { if (n > 3) return; o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.updateMatrix(); this.bags.setMatrixAt(n++, o.matrix); light(x - 2.2 * Math.cos(yaw), y + .25, z + 2.2 * Math.sin(yaw), 1.1, 5, y); };
    for (const key of picks) {
      const [kind, id] = key.split(':'), man = (x, y, z, yaw, act = 0, path = null) => crew.push({ x, y, z, yaw, act, path });
      if (kind === 'boats' || kind === 'guests') {
        const d = DOCKS.find(d => d.id === id); if (!d) continue; const e = d.w / 2 - .7, far = d.len - 4; bags(d.x, QUAY.y + .05, -2.4, 0);
        man(d.x - e, PIER_Y, d.size === 'L' ? 24 : d.slots[0] + .9, -Math.PI / 2, 2); man(d.x + e, PIER_Y, d.size === 'L' ? 40 : d.slots[1] - 1, Math.PI / 2, 2); man(0, PIER_Y, 0, 0, 0, [d.x - .3, 5, d.x + .3, far]);
      } else if (kind === 'house') {
        const i = s.plots.findIndex(p => p?.type === id), P = PLOTS[i]; if (!P) continue; const z = P.z + 17.2; bags(P.x - 5, QUAY.y + .05, z, 0); bags(P.x + 5, QUAY.y + .05, z, 0); man(P.x - 5.6, QUAY.y + .05, z - 1.1, 0, 2); man(P.x + 4.2, QUAY.y + .05, z + 1.1, Math.PI, 2); man(0, QUAY.y + .05, 0, 0, 0, [P.x - 9, z + 1.6, P.x + 9, z + 1.7]);
      } else { const { x, z } = OLD_LAMP; man(x - 1.1, QUAY.y + .05, z - .2, Math.PI / 2, 2); man(x + 1, QUAY.y + .05, z - .7, -1, 2); bags(x + 1.2, QUAY.y + .05, z + .9, 0); }
    }
    this.bags.count = n; this.bags.visible = n > 0; this.bags.instanceMatrix.needsUpdate = true; folk.setCrew(crew);
    const kept = picks.includes('lamp'), lit = this.lit = !first && (!hit || kept); if (lit) light(OLD_LAMP.x, QUAY.y + 3.8, OLD_LAMP.z, on && kept ? 3.6 : 1.6, on && kept ? 12 : 6.5, QUAY.y);
    return true;
  }

  /* ---------- the waves ---------- */
  // Where the next one breaks: [x, z, width, height of the edge, its water runs over the ground, size].
  // Every second one breaks where you look. at: the spot in the middle of the view.
  spot(s, at) {
    const near = Math.random() < .55, close = L => near ? L.sort((a, b) => Math.abs(a.x - at.x) - Math.abs(b.x - at.x)).slice(0, 2) : L, r = Math.random(), k = this.k, size = .35 + .65 * k * (.6 + .4 * Math.random()), g = s.gale, docks = DOCKS.filter(d => s.docks.includes(d.id));
    if (r < .42) { const L = close(GAPS.map(([x, w]) => ({ x, w }))), { x, w } = L[Math.random() * L.length | 0]; return [x + (Math.random() - .5) * 6, 0, w * (.7 + .4 * Math.random()), QUAY.y, 1, size]; }
    if (r < .68 && docks.length) { const bare = docks.filter(d => g.list.some(q => q.endsWith(`:${d.id}`) && !g.picks.includes(q))), from = bare.length && Math.random() < .5 ? bare : close(docks), d = from[Math.random() * from.length | 0]; return [d.x, d.len, d.w, PIER_Y, 1, size]; }
    const [a, b] = Math.random() < .5 ? BREAKWATER[0].slice(2) : BREAKWATER[1]; return [a[0] + (b[0] - a[0]) * (.06 + .88 * Math.random()), 196, 26 + 14 * Math.random(), 2.6, 0, size * 1.7];
  }
  send(t, at) { const i = this.slot++ % BREAKERS, [x, z, w, y, over, size] = at; this.u.uA.value[i].set(x, z, t + RUN, size); this.u.uB.value[i].set(w, y, over, 0); this.waiting.push({ t: t + RUN, x, z, size }); }
  update(dt, env, sim, renderer, at) {
    const s = sim.s, g = s.gale, t = env.time, k = this.k, on = k > .04, u = this.u; const glow = this.lit ? smooth(.1, .6, env.night) : 0; this.glass.material.color.setRGB(.16 + glow * 1.6, .18 + glow * 1.1, .19 + glow * .4);
    if (on && t >= this.next) { this.next = t + (2.6 - 1.95 * k) * (.6 + .8 * Math.random()) * (this.reduced ? 2.5 : 1); this.send(t, this.spot(s, at)); }
    // the worst moment: whatever nobody protects is hit by a big one
    const out = !!g?.out && !g.over; if (out && this.out === false && !this.reduced) for (const key of g.list) if (!g.picks.includes(key)) { const [kind, id] = key.split(':'), d = DOCKS.find(d => d.id === id), P = kind === 'house' ? PLOTS[s.plots.findIndex(p => p?.type === id)] : null; if (d) this.send(t, [d.x, d.len, d.w, PIER_Y, 1, 1.5]); else if (P) this.send(t, [P.x, 0, 30, QUAY.y, 1, 1.6]); else this.send(t, [OLD_LAMP.x + 6, 0, 16, QUAY.y, 1, 1.3]); } this.out = out;
    while (this.waiting.length && this.waiting[0].t <= t) { const w = this.waiting.shift(); if (t - w.t < .5) this.onCrash?.(w.x, w.z, w.size); }
    const show = on || t - Math.max(...u.uA.value.map(a => a.z)) < 4; this.roller.visible = this.sheet.visible = this.cloud.visible = show; if (!show) return;
    u.uAmp.value = env.amp; u.uLight.value = Math.max(.5, env.light) + (env.lightning || 0) * .8; u.uPx.value = renderer.domElement.height; this.cloud.geometry.setDrawRange(0, BREAKERS * Math.round(DROPS * [.35, .65, 1][this.q]));
  }
  // Before the sea is drawn: the storm makes it higher.
  swell(s, env, sky) { const k = this.k = clamp(force(s.gale, s.now)); env.gale = k; if (!k) return; env.amp += 1.1 * k; sky.hemi.intensity *= 1 + .55 * k * env.night; if (sky.nextFlash > 9 - 5 * k) sky.nextFlash = 3 + Math.random() * (6 - 5 * k); }
  setQuality(q) { this.q = q; this.bags.castShadow = q > 1; }
  setReducedMotion(on) { this.reduced = on; }
}

// What the storm leaves of a building until somebody repairs it: planks across the front, a sheet over the hole, a heap of wood and a fence.
export function wreck(k, top, w = 30) {
  const wood = ['#8a6a45', '#9b7b54', '#74583a'], z = 9.5, h = Math.min(top, 9); for (let i = 0; i < 9; i++) k.box(5.6 - i % 3, .16, .6, wood[i % 3], -7 + (i * 37 % 10) * .34, .12 + i * .13, z + 1.4 + (i * 53 % 10) * .16, { ry: i * 1.1, rz: (i % 3 - 1) * .16 });
  k.box(8.4, .06, 6.4, '#2f6d9c', 3, h * .86, 1.5, { rx: .42, rz: .05 }); for (const x of [-.8, 6.8]) k.rod(.06, [x, h * .82, 4.4], [x - .3, .1, z + 1.8], '#c9b27c');
  for (const x of [-w / 2 + 3, -w / 2 + 6.4, w / 2 - 6.4, w / 2 - 3]) { k.box(3, .3, .1, '#d8d4c8', x, .75, z + 3.4); k.box(1, .31, .11, '#b0483a', x, .75, z + 3.4); for (const q of [-1.2, 1.2]) k.box(.1, 1.1, .1, '#74583a', x + q, 0, z + 3.4); }
}
