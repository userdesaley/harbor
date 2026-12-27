// The people of the harbor: they stroll, sit on the benches, talk and fish. One instanced mesh; the shader bends the joints and picks the clothes.
import * as THREE from 'three';
import { DOCKS, PIER_Y, QUAY } from './layout.js';
import { unit } from './gfx.js';
import { clamp, landMaterial, seeded, smooth } from './sky.js';
import { Kit } from './terrain.js';

const PI = Math.PI, PEOPLE = 60, HOLES = [[186, 198], [-267, -257]];             // the crane and the boat on its stand
const EARLY = [.02, .02, .03, .05, .07, .1, .13, .17];                            // how many people walk there in the beginning, by step
const FISHING = [-24, 29, -106, 101, 186];
const SHIRTS = ['#c8503c', '#3f7fa6', '#e6ded0', '#d9a63a', '#4d8a62', '#8b5a86', '#2f4a63', '#e08a5b', '#9fc0cc', '#7c8a94', '#efe9dc', '#39424a'];

// aMask of a part: paint 1 = shirt, glow = kind of colour (LEGS, SKIN ..), rust = joint. The colours of LEGS, SKIN and HAIR come from aLook.
const LEGS = .1, SKIN = .2, HAIR = .3, SLEEVE = .4, SKIRT = .5, HAT = .9, GOWN = 1, LONG = 1.1, ROD = 1.2;
const POSE = `
attribute vec4 aPose, aLook;                                                      // aPose: step, how much she walks, sits, gesture (1 holds a rod, 2 talks); aLook: four random numbers
bool gown(){ return aLook.y > 0.72 && aPose.z < 0.5; }
void turn(inout vec3 p, inout vec3 n, float y, float a){ float c = cos(a), s = sin(a); mat2 m = mat2(c, -s, s, c); p.yz = m * (p.yz - vec2(y, 0.0)) + vec2(y, 0.0); n.yz = m * n.yz; }
void pose(inout vec3 p, inout vec3 n){
  int part = int(aMask.z * 10.0 + 0.5); float walk = aPose.y, sit = aPose.z, act = aPose.w, side = part % 2 == 1 ? 1.0 : -1.0, foot = aPose.x + (side > 0.0 ? 0.0 : 3.1416);
  if (part == 9 && aLook.x > 0.28 || part == 10 && !gown() || part == 11 && aLook.y < 0.5 || part == 12 && abs(act - 1.0) > 0.1) { p = vec3(0.0, 1.2, 0.0); return; }
  if (part >= 1 && part <= 4) {
    if (part > 2) turn(p, n, 0.48, -mix(walk * (0.10 + 0.85 * max(0.0, cos(foot))), 1.5, sit));
    turn(p, n, 0.90, mix(walk * (0.06 + 0.44 * sin(foot)), 1.5, sit));
  } else if (part >= 5 && part <= 8) {
    float talk = step(1.5, act), fish = step(0.5, act) - talk, lift = part % 2 == 1 ? 0.5 + 0.35 * sin(uTime * 1.9 + aPose.x) : 0.15;
    if (part > 6) turn(p, n, 1.14, 0.18 + 0.30 * walk + 0.55 * sit + fish * 0.8 + talk * lift * 2.0);
    turn(p, n, 1.43, 0.03 - walk * 0.42 * sin(foot) + 0.35 * sit + fish * 0.7 + talk * lift * 0.5);
  }
  p.y += walk * 0.018 * cos(2.0 * aPose.x) - sit * 0.38;
}`;
const COLORS = `
  const vec3 LEG[5] = vec3[5](vec3(0.035, 0.06, 0.11), vec3(0.03, 0.035, 0.04), vec3(0.28, 0.20, 0.11), vec3(0.09, 0.055, 0.035), vec3(0.20, 0.25, 0.30));
  const vec3 LOCK[5] = vec3[5](vec3(0.02, 0.014, 0.01), vec3(0.05, 0.028, 0.015), vec3(0.24, 0.14, 0.055), vec3(0.36, 0.34, 0.31), vec3(0.14, 0.045, 0.015));
  int hue = int(aMask.y * 10.0 + 0.5); vec3 skin = mix(vec3(0.66, 0.40, 0.27), vec3(0.12, 0.055, 0.03), aLook.z * aLook.z * aLook.z);
  if (hue == 1) vColor.rgb = gown() ? skin : LEG[int(aLook.w * 4.99)]; else if (hue == 2 || hue == 4 && fract(aLook.x * 7.0) > 0.45) vColor.rgb = skin;
  else if (hue == 3) vColor.rgb = LOCK[int(fract(aLook.w * 13.0) * 4.99)]; else if (hue == 5) vColor.rgb = LEG[int(aLook.w * 4.99)] * 1.3;`;

// A limb from rings [y, half width, half depth, x, z], listed from the bottom up.
function limb(k, rings, color, seg, o) {
  const p = [], n = [], ix = [], m = rings.length;
  rings.forEach(([y, rx, rz = rx, x = 0, z = 0], j) => {
    const a = rings[Math.max(0, j - 1)], b = rings[Math.min(m - 1, j + 1)], lean = (a[1] - b[1]) / Math.max(b[0] - a[0], .01);
    for (let i = 0; i < seg; i++) { const t = (i + .5) / seg * PI * 2, c = Math.cos(t), s = Math.sin(t); p.push(x + c * rx, y, z + s * rz); n.push(...unit(c, lean, s)); if (!j) continue; const A = (j - 1) * seg + i, B = (j - 1) * seg + (i + 1) % seg; if (rings[j - 1][1]) ix.push(A, A + seg, B); if (rx) ix.push(B, A + seg, B + seg); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); k.add(g, color, 0, 0, 0, o);
}
// 1.8 m tall, looks along +z.
function body() {
  const k = new Kit(), W = '#ffffff';
  for (const s of [-1, 1]) {
    const q = s > 0 ? 0 : .1, x = s * .095, a = s * .235;
    limb(k, [[.46, .058, .062, x], [.88, .085, .095, x * .95]], W, 5, { glow: LEGS, rust: .1 + q }); limb(k, [[.07, .045, .05, x, -.01], [.50, .058, .062, x]], W, 5, { glow: LEGS, rust: .3 + q }); k.box(.095, .08, .26, '#2a2522', x, 0, .04, { rust: .3 + q });
    limb(k, [[1.13, .040, .045, a], [1.42, .052, .058, s * .205], [1.475, 0, 0, s * .18]], W, 4, { paint: 1, rust: .5 + q }); limb(k, [[.90, .028, .03, s * .24], [1.15, .040, .043, a]], W, 4, { paint: 1, glow: SLEEVE, rust: .7 + q }); limb(k, [[.79, 0, 0, s * .235, .015], [.91, .036, .032, s * .24]], W, 4, { glow: SKIN, rust: .7 + q });
  }
  limb(k, [[.82, .13, .10], [1, .145, .108]], W, 6, { glow: LEGS }); limb(k, [[.96, .152, .114], [1.30, .186, .122], [1.44, .172, .095], [1.50, .06, .055]], W, 6, { paint: 1 });
  limb(k, [[1.46, .048, .05], [1.56, .050, .056, 0, .01], [1.63, .080, .093, 0, .015], [1.73, .083, .096, 0, .01]], W, 6, { glow: SKIN }); limb(k, [[1.60, .068, .058, 0, -.045], [1.70, .096, .100, 0, -.018], [1.78, .078, .088, 0, -.004], [1.815, 0]], W, 6, { glow: HAIR });
  limb(k, [[1.42, .075, .04, 0, -.075], [1.64, .098, .07, 0, -.048]], W, 5, { glow: HAIR, rust: LONG }); limb(k, [[1.735, .17, .18, 0, .01], [1.75, .10, .11], [1.85, .083, .092], [1.86, 0]], '#d8c79a', 7, { rust: HAT }); limb(k, [[.48, .215, .19], [.80, .168, .13], [1.0, .146, .11]], W, 7, { glow: SKIRT, rust: GOWN });
  k.rod(.013, [.24, 1.16, .34], [.2, 2.6, 3.1], '#5a4a36', { seg: 3, rust: ROD }); return k.bake();
}
function cloth() {
  const m = landMaterial({ tint: true }), base = m.onBeforeCompile;
  m.onBeforeCompile = s => { base(s); s.vertexShader = s.vertexShader.replace('varying vec3 vMask,', `${POSE.trim()}\nvarying vec3 vMask,`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 posed = position; pose(posed, objectNormal);')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = posed;').replace('#include <project_vertex>', `#include <project_vertex>\nvMask.yz = vec2(0.0); ${COLORS}`); };
  m.customProgramCacheKey = () => 'harbor-folk'; return m;
}
function shade() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = s => { s.uniforms.uTime = { value: 0 }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aMask; uniform float uTime;${POSE}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 aside = vec3(0.0); pose(transformed, aside);'); };
  return m;
}

export class Folk {
  // seats: { x, y, z, yaw } of the benches.
  constructor(scene, seats) {
    const r = seeded(61), g = body(), look = new Float32Array(PEOPLE * 4).map(r), c = new THREE.Color(); this.seats = seats; this.o = new THREE.Object3D(); this.q = 2;
    this.pose = new THREE.InstancedBufferAttribute(new Float32Array(PEOPLE * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPose', this.pose); g.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
    const m = this.mesh = new THREE.InstancedMesh(g, cloth(), PEOPLE); m.customDepthMaterial = shade(); m.frustumCulled = false; m.receiveShadow = true; scene.add(m);
    this.all = Array.from({ length: PEOPLE }, (_, i) => { m.setColorAt(i, c.set(SHIRTS[r() * SHIRTS.length | 0])); return { x: 0, y: 0, z: 0, yaw: 0, act: 0, path: null, len: 1, d: r() * 200, sp: .95 + r() * .5, size: 0, h: r() < .08 ? .62 + r() * .1 : .93 + r() * .12 }; });
  }
  setQuality(q) { this.q = q; this.mesh.castShadow = q > 1; }

  // Gives everyone something to do near the open docks: a third of them on the docks, the rest on the promenade.
  assign(open) {
    const r = seeded(97), docks = DOCKS.filter(d => open.includes(d.id)), seats = this.seats.slice(), hub = i => docks.length ? docks[i % docks.length].x : 0;
    const walk = (w, ax, az, bx, bz, y) => { w.path = [ax, az, bx, bz]; w.len = Math.hypot(bx - ax, bz - az); w.y = y; w.act = 0; }, stand = (w, x, y, z, yaw, act) => Object.assign(w, { path: null, x, y, z, yaw, act });
    this.all.forEach((w, i) => {
      const k = i % 12, before = this.all[i - 1];
      if (i % 3 === 0 && docks.length) { const d = docks[(i / 3 | 0) % docks.length], x = d.x + (r() - .5) * (d.w - 2.2); return walk(w, x, 3.4 + r() * d.len * .3, x + (r() - .5) * .8, d.len - 4 - r() * d.len * .25, PIER_Y); }
      if ((k === 1 || k === 8) && seats.length) { const near = seats.map(q => Math.abs(q.x - hub(i)) + r() * 90), j = near.indexOf(Math.min(...near)), [q] = seats.splice(j, 1), e = r() < .5 ? -.4 : .4; return stand(w, q.x + Math.cos(q.yaw) * e, q.y, q.z - Math.sin(q.yaw) * e, q.yaw, 3); }
      if (k === 7) return stand(w, FISHING[(i / 12 | 0) % 5], QUAY.y + .1, -.2, (r() - .5) * .5, 1);
      if (k === 4) { let x = clamp(hub(i >> 2) + (r() - .5) * 60, QUAY.x0 + 20, 180); if (Math.abs(x - 30) < 7) x += 14; return stand(w, x, QUAY.y + .05, -11.6 + r() * .8, r() * 6.3, 2); }
      if (k === 5 && before.act === 2) return stand(w, before.x + Math.sin(before.yaw) * .95, before.y, before.z + Math.cos(before.yaw) * .95, before.yaw + PI + .3, 2);
      if (k === 11 && before.path) { const [a, b, c, d] = before.path; w.sp = before.sp; w.d = before.d; return walk(w, a, b + .62, c, d + .62, before.y); }          // two who walk together
      let a, b, n = 0; do { a = clamp((r() < .65 ? hub(i) : 0) + (r() - .5) * 170, QUAY.x0 + 6, QUAY.x1 - 50); b = Math.min(QUAY.x1 - 6, a + 18 + r() * 60); } while (n++ < 30 && HOLES.some(q => a < q[1] && b > q[0]));
      const z = -9.9 + r() * 3.4; walk(w, a, z, b, z + (r() - .5) * .6, QUAY.y + .05);
    });
  }

  update(dt, env, s) {
    const o = this.o, P = this.pose.array, share = s.hands ? EARLY[s.hands.step] : clamp(s.rep / 100, .12, 1), hurry = 1 + env.rain * .7;
    const want = Math.round(share * PEOPLE * [.4, .75, 1][this.q] * (.35 + .65 * (1 - env.night)) * (1 - .55 * env.rain) * (env.look === 'storm' ? .3 : 1)); let n = 0;
    for (let i = 0; i < PEOPLE; i++) {
      const w = this.all[i], here = i < want && (w.path || env.rain < .3); w.size = clamp(w.size + (here ? dt : -dt) * .8 + (dt === 0 && here ? 1 : 0)); if (w.size > 0) n = i + 1;
      let going = 0, foot = i;
      if (w.path) {
        w.d += dt * w.sp * hurry; const [ax, az, bx, bz] = w.path, u = w.d % (w.len * 2), back = u > w.len, at = back ? 2 * w.len - u : u, end = Math.min(at, w.len - at), round = (1 - smooth(0, .5, end)) * (at < w.len / 2 === back ? 1 : -1);          // she turns round on the last half metre
        w.x = ax + (bx - ax) * at / w.len; w.z = az + (bz - az) * at / w.len; w.yaw = Math.atan2(bx - ax, bz - az) + (back ? PI : 0) + round * PI / 2; going = Math.min(1, .5 + end) * Math.min(1, w.sp * hurry * .75); foot = w.d * 4.2 / w.h;
      }
      P[i * 4] = foot % (PI * 2); P[i * 4 + 1] = going; P[i * 4 + 2] = w.act === 3 ? 1 : 0; P[i * 4 + 3] = w.act % 3;
      o.position.set(w.x, w.y, w.z); o.rotation.set(0, w.yaw, 0); o.scale.setScalar(w.h * w.size); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix);
    }
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = this.pose.needsUpdate = true;
  }
}
