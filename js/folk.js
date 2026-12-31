// The people of the harbor: they stroll, sit on the benches, talk and fish. One instanced mesh for the men, one for the women and one for the children; the shader bends the joints and picks the clothes.
import * as THREE from 'three';
import { CHILD, HUE, MAN, SHOW, WOMAN, bodies, posed } from './bodies.js';
import { DOCKS, PIER_Y, QUAY } from './layout.js';
import { clamp, landMaterial, seeded, smooth } from './sky.js';

const PI = Math.PI, PEOPLE = 60, HOLES = [[186, 198], [-267, -257]];             // the crane and the boat on its stand
const EARLY = [.02, .02, .03, .05, .07, .1, .13, .17];                            // how many people walk there in the beginning, by step
const FISHING = [-24, 29, -106, 101, 186];
const SHIRTS = ['#b0483a', '#3a6f92', '#d8cfbd', '#c08f34', '#4a7a5a', '#7a5276', '#2f4a63', '#b8714c', '#8aa9b6', '#6c7a84', '#e2dbcb', '#39424a'];
// The residents who come with a story: which body, the shirt, how light or dark they are, hair (0 black, 1 brown, 2 fair, 3 grey, 4 red), trousers, long hair, a dress, a straw hat. off: where the second of a couple stands.
const CAST = { tomas: [{ kind: MAN, shirt: '#34444f', hair: 3 }], mia: [{ kind: CHILD, shirt: '#e0ac2a', hair: 1, long: 1 }], ingrid: [{ kind: WOMAN, shirt: '#3c9458', hair: 2, long: 1 }], vales: [{ kind: MAN, shirt: '#2c3742', hair: 3, legs: 1 }, { kind: WOMAN, shirt: '#8a3f78', hair: 3, dress: 1, hat: 1, off: .85 }],
  bruno: [{ kind: MAN, shirt: '#efe9dc', skin: .55, legs: 1 }], rosa: [{ kind: WOMAN, shirt: '#2a2c30', skin: .85, legs: 1 }], vivian: [{ kind: WOMAN, shirt: '#24262c', legs: 1, long: 1 }], marta: [{ kind: MAN, shirt: '#39424a', hair: 3, legs: 4 }] };          // for Marta comes the man from the bank
export const MEET = { x: 14, z: -3.4 };                                             // where they wait, between the first two docks and clear of those who stroll
const lookOf = ({ skin = .2, hair = 0, legs = 0, long, dress, hat }) => { let w = 0; for (let i = 0; i < 1000; i++) { const q = i / 1000; if ((q * 4.99 | 0) === legs && (q * 13 % 1 * 4.99 | 0) === hair) { w = q; break; } } return [hat ? .2 : .45, dress ? .8 : long ? .5 : .1, skin, w]; };
const NEAR = 42;                                                                    // from this far on the light figures do
const SEAT = .52;                                                                  // how high the hips are when somebody sits
const ROD = { upper: .73, lower: .98 };                                             // the arms of somebody who fishes

// aBody of a vertex: HUE, SHOW * 16 + limb, and how far it follows the upper and the lower joint, 0..255.
const POSE = `
attribute vec4 aBody, aPose, aLook; uniform vec4 uLeg, uArm; uniform float uKind;    // aPose: step, how much she walks, sits, gesture (1 holds a rod, 2 talks, 3 waves); aLook: four random numbers; uLeg, uArm: y and z of the upper and the lower joint
bool gown(){ return aLook.y > (uKind == 1.0 ? 0.62 : 2.0) && aPose.z < 0.5; }
void turn(inout vec3 p, inout vec3 n, vec2 at, float a){ float c = cos(a), s = sin(a); mat2 m = mat2(c, -s, s, c); p.yz = m * (p.yz - at) + at; n.yz = m * n.yz; }
void pose(inout vec3 p, inout vec3 n){
  int what = int(aBody.y + 0.5), show = what / 16, limb = what - show * 16; float walk = aPose.y, sit = aPose.z, act = aPose.w, side = limb % 2 == 0 ? 1.0 : -1.0, foot = aPose.x + (side > 0.0 ? 0.0 : 3.1416), w = aBody.z / 255.0, v = aBody.w / 255.0;
  if (show == ${SHOW.HAT} && aLook.x > 0.24 || show == ${SHOW.GOWN} && !gown() || show == ${SHOW.LONG} && aLook.y < (uKind == 0.0 ? 2.0 : 0.34) || show == ${SHOW.ROD} && abs(act - 1.0) > 0.1) { p = vec3(0.0, 1.1, 0.0); return; }
  if (gown() && aBody.x > 0.5 && aBody.x < 1.5) p -= n * 0.02;                       // bare legs are thinner than trousers
  if (limb == 1 || limb == 2) {
    turn(p, n, uLeg.zw, -v * mix(walk * (0.10 + 0.85 * max(0.0, cos(foot))), 1.5, sit));
    turn(p, n, uLeg.xy, w * mix(walk * (0.06 + 0.44 * sin(foot)), 1.5, sit));
  } else if (limb > 2) {
    float hail = step(2.5, act), talk = step(1.5, act) - hail, fish = step(0.5, act) - talk - hail, lift = side > 0.0 ? 0.5 + 0.35 * sin(uTime * 1.9 + aPose.x) : 0.15;
    float up = side > 0.0 ? hail : 0.0;                                             // one arm goes up, and the hand waves
    turn(p, n, uArm.zw, v * (0.18 + 0.30 * walk + 0.75 * sit + fish * 0.8 + talk * lift * 2.0 + up * (0.25 + 0.45 * sin(uTime * 8.0 + aPose.x))));
    turn(p, n, uArm.xy, w * (0.03 - walk * 0.42 * sin(foot) + 0.42 * sit + fish * 0.7 + talk * lift * 0.5 + up * 2.75));
  }
  float up = smoothstep(uLeg.x, uArm.x, p.y), a = walk * 0.08 * sin(aPose.x) * up + act * 0.03 * sin(uTime * 0.7 + aPose.x) * up; mat2 m = mat2(cos(a), -sin(a), sin(a), cos(a)); p.xz = m * p.xz; n.xz = m * n.xz;      // the shoulders swing against the legs
  p.y += walk * 0.018 * cos(2.0 * aPose.x) - sit * (uLeg.x - ${SEAT.toFixed(2)});
}`;
const COLORS = `
  const vec3 LEG[5] = vec3[5](vec3(0.035, 0.06, 0.11), vec3(0.03, 0.035, 0.04), vec3(0.24, 0.17, 0.10), vec3(0.09, 0.055, 0.035), vec3(0.16, 0.20, 0.24));
  const vec3 LOCK[5] = vec3[5](vec3(0.02, 0.014, 0.01), vec3(0.05, 0.028, 0.015), vec3(0.22, 0.13, 0.055), vec3(0.34, 0.32, 0.29), vec3(0.13, 0.042, 0.015));
  int hue = int(aBody.x + 0.5); vec3 skin = mix(vec3(0.60, 0.34, 0.22), vec3(0.12, 0.055, 0.03), aLook.z * aLook.z * aLook.z), leg = LEG[int(aLook.w * 4.99)];
  if (hue == ${HUE.LEGS}) vColor.rgb = gown() ? skin : leg; else if (hue == ${HUE.SKIN} || hue == ${HUE.SLEEVE} && fract(aLook.x * 7.0) > 0.55) vColor.rgb = skin; else if (hue == ${HUE.HAIR}) vColor.rgb = LOCK[int(fract(aLook.w * 13.0) * 4.99)];
  else if (hue == ${HUE.SKIRT}) vColor.rgb = leg * 1.4; else if (hue == ${HUE.SHOE}) vColor.rgb = vec3(0.022, 0.018, 0.016); else if (hue == ${HUE.DARK}) vColor.rgb = vec3(0.012, 0.009, 0.008); else if (hue == ${HUE.WHITE}) vColor.rgb = vec3(0.62, 0.58, 0.54);
  else if (hue == ${HUE.HAT}) vColor.rgb = vec3(0.68, 0.56, 0.32); else if (hue == ${HUE.LIPS}) vColor.rgb = skin * vec3(0.72, 0.40, 0.38); else if (hue == ${HUE.ROD}) vColor.rgb = vec3(0.10, 0.07, 0.035);`;

// Rings one above the other: [y, half width, half depth, z].
function rings(list, seg, hue, show, out) {
  const { pos, nor, body, index } = out, k = pos.length / 3; list.forEach(([y, rx, rz, z = 0], j) => { for (let i = 0; i < seg; i++) { const t = i / seg * PI * 2, c = Math.cos(t), s = Math.sin(t); pos.push(c * rx, y, z + s * rz); nor.push(c * .9, .43, s * .9); body.push(hue, show * 16, 0, 0); if (!j) continue; const a = k + (j - 1) * seg + i, b = k + (j - 1) * seg + (i + 1) % seg; index.push(a, a + seg, b, b, a + seg, b + seg); } });
}
// The mesh of one kind, with the hat and the rod that some of them carry.
function geometry(B) {
  const out = { pos: [...B.pos], nor: [...B.nor], body: [...B.body], index: [...B.index] }, T = B.height, z = .02;
  rings([[T - .108, .182, .202, z], [T - .088, .094, .117, z], [T - .008, .087, .108, z], [T + .016, .058, .074, z], [T + .019, .001, .001, z]], 12, HUE.HAT, SHOW.HAT, out);
  const f = posed(B, { arms: [ROD.upper, ROD.lower] }).pos, h = [0, 0, 0]; let n = 0; for (let i = 0; i < B.n; i++) if ((B.body[i * 4 + 1] & 15) === 4 && B.body[i * 4] === HUE.SKIN) { for (let k = 0; k < 3; k++) h[k] += f[i * 3 + k]; n++; }
  const c = h.map(q => q / n), a = [c[0] + .01, c[1] - .16, c[2] - .16], b = [c[0] - .05, c[1] + 1.42, c[2] + 2.75], k = out.pos.length / 3; for (const [q, r] of [[a, .014], [b, .005]]) for (let i = 0; i < 3; i++) { const t = i / 3 * PI * 2; out.pos.push(q[0] + Math.cos(t) * r, q[1] + Math.sin(t) * r, q[2]); out.nor.push(Math.cos(t), Math.sin(t), 0); out.body.push(HUE.ROD, SHOW.ROD * 16, 0, 0); } for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; out.index.push(k + i, k + 3 + i, k + j, k + j, k + 3 + i, k + 3 + j); }
  const g = new THREE.BufferGeometry(), N = out.pos.length / 3, mask = new Float32Array(N * 3); for (let i = 0; i < N; i++) mask[i * 3] = out.body[i * 4] === HUE.SHIRT || out.body[i * 4] === HUE.SLEEVE ? 1 : 0;
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3).fill(1), 3)); g.setAttribute('aMask', new THREE.BufferAttribute(mask, 3)); g.setAttribute('aBody', new THREE.BufferAttribute(new Uint8Array(out.body), 4)); g.setIndex(out.index); return g;
}
const joints = (B, kind) => ({ uLeg: { value: new THREE.Vector4(...B.hip, ...B.knee) }, uArm: { value: new THREE.Vector4(...B.shoulder, ...B.elbow) }, uKind: { value: kind } });
function cloth(J) {
  const m = landMaterial({ tint: true }), base = m.onBeforeCompile;
  m.onBeforeCompile = s => { base(s); Object.assign(s.uniforms, J); s.vertexShader = s.vertexShader.replace('varying vec3 vMask,', `${POSE.trim()}\nvarying vec3 vMask,`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 posed = position; pose(posed, objectNormal);')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = posed;').replace('#include <project_vertex>', `#include <project_vertex>\nvMask.yz = vec2(0.0); ${COLORS}`); };
  m.customProgramCacheKey = () => 'harbor-folk'; return m;
}
function shade(J) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = s => { s.uniforms.uTime = { value: 0 }; Object.assign(s.uniforms, J); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;${POSE}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 aside = vec3(0.0); pose(transformed, aside);'); };
  return m;
}

export class Folk {
  // seats: { x, y, z, yaw } of the benches.
  constructor(scene, seats) {
    const r = seeded(61), c = new THREE.Color(); this.seats = seats; this.o = new THREE.Object3D(); this.q = 2;
    this.all = Array.from({ length: PEOPLE }, (_, i) => ({ x: 0, y: 0, z: 0, yaw: 0, act: 0, path: null, len: 1, d: r() * 200, sp: .95 + r() * .5, size: 0, h: .95 + r() * .1, kind: r() < .1 ? CHILD : i % 2 ? WOMAN : MAN }));
    this.cast = Object.entries(CAST).flatMap(([who, L], i) => L.map((q, j) => ({ ...q, who, x: MEET.x + (q.off || 0) + i % 3 * 1.4 - 1.4, y: QUAY.y + .05, z: MEET.z, yaw: j ? -.3 : .15, h: 1, size: 0 }))); this.guest = ''; this.talks = false;
    const list = bodies(), ROOM = PEOPLE + this.cast.length; this.mesh = list.slice(0, 3).map((B, kind) => {
      const g = geometry(B), low = list[kind + 3] ? geometry(list[kind + 3]) : g, mine = [...this.cast, ...this.all].filter(w => w.kind === kind), J = joints(B, kind), pose = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage), look = new Float32Array(ROOM * 4); mine.forEach((w, i) => { const own = w.who && lookOf(w); for (let k = 0; k < 4; k++) look[i * 4 + k] = own ? own[k] : r(); });
      const looks = new THREE.InstancedBufferAttribute(look, 4); for (const q of [g, low]) { q.setAttribute('aPose', pose); q.setAttribute('aLook', looks); }
      const m = new THREE.InstancedMesh(low, cloth(J), ROOM); m.close = g; m.far = low; m.customDepthMaterial = shade(J); m.frustumCulled = false; m.receiveShadow = true; m.pose = pose; mine.forEach((w, i) => { w.at = i; m.setColorAt(i, c.set(w.shirt || SHIRTS[r() * SHIRTS.length | 0])); }); scene.add(m); return m;
    });
  }
  setQuality(q) { this.q = q; for (const m of this.mesh) m.castShadow = q > 1; }
  // Somebody with a story comes to the quay ('' = nobody) and waves until the story is told.
  meet(who, talks) { this.guest = who; this.talks = talks; }
  meetPoint() { const w = this.cast.find(w => w.who === this.guest); return w ? { x: w.x + (this.guest === 'vales' ? .4 : 0), y: w.y, z: w.z, tall: w.kind === CHILD ? 1.25 : 1.8 } : null; }
  // Whoever stands or walks close to a boat that comes or goes stops for a moment, turns to her and waves.
  wave(x, z, reach = 34) { let n = 0; for (const w of this.all) if (w.size > .8 && w.act !== 1 && w.act !== 3 && n < 7 && Math.hypot(w.x - x, w.z - z) < reach) { w.hail = 2.6 + Math.random() * 2; w.to = [x, z]; n++; } return n; }
  // Who can be seen there now, for the small talk: { x, y, z, rod, child, sits, at } where at() is where they are by then.
  around(x, z, reach) { return this.all.filter(w => w.size > .8 && Math.hypot(w.x - x, w.z - z) < reach).map(w => ({ x: w.x, y: w.y, z: w.z, rod: w.act === 1, child: w.kind === CHILD, sits: w.act === 3, at: () => w.size > .3 ? w : null })); }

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

  // eye: where the camera is.
  update(dt, env, s, eye) {
    const o = this.o, share = s.hands ? EARLY[s.hands.step] : clamp(s.rep / 100, .12, 1), hurry = 1 + env.rain * .7;
    const want = Math.round(share * PEOPLE * [.4, .75, 1][this.q] * (.35 + .65 * (1 - env.night)) * (1 - .55 * env.rain) * (env.look === 'storm' ? .3 : 1)), n = this.mesh.map(() => 0), near = n.map(() => 1e9); if (!n.length) return;
    for (let i = 0; i < PEOPLE; i++) {
      const w = this.all[i], here = i < want && (w.path || env.rain < .3); w.size = clamp(w.size + (here ? dt : -dt) * .8 + (dt === 0 && here ? 1 : 0)); const m = this.mesh[w.kind], P = m.pose.array, k = w.at; if (w.size > 0) { n[w.kind] = k + 1; if (eye) near[w.kind] = Math.min(near[w.kind], Math.hypot(eye.x - w.x, eye.y - w.y, eye.z - w.z)); }
      let going = 0, foot = i; const hail = w.hail > 0; if (hail) { w.hail -= dt; if (w.path) w.yaw = Math.atan2(w.to[0] - w.x, w.to[1] - w.z); }
      if (w.path && !hail) {
        w.d += dt * w.sp * hurry; const [ax, az, bx, bz] = w.path, u = w.d % (w.len * 2), back = u > w.len, at = back ? 2 * w.len - u : u, end = Math.min(at, w.len - at), round = (1 - smooth(0, .5, end)) * (at < w.len / 2 === back ? 1 : -1);          // she turns round on the last half metre
        w.x = ax + (bx - ax) * at / w.len; w.z = az + (bz - az) * at / w.len; w.yaw = Math.atan2(bx - ax, bz - az) + (back ? PI : 0) + round * PI / 2; going = Math.min(1, .5 + end) * Math.min(1, w.sp * hurry * .75); foot = w.d * 4.2 / w.h / (w.kind === CHILD ? .7 : 1);
      }
      P[k * 4] = foot % (PI * 2); P[k * 4 + 1] = going; P[k * 4 + 2] = w.act === 3 ? 1 : 0; P[k * 4 + 3] = hail ? 3 : w.act % 3;
      o.position.set(w.x, w.y, w.z); o.rotation.set(0, w.yaw, 0); o.scale.setScalar(w.h * w.size); o.updateMatrix(); m.setMatrixAt(k, o.matrix);
    }
    for (const w of this.cast) {
      const here = w.who === this.guest; w.size = clamp(w.size + (here ? dt : -dt) * 1.6 + (dt === 0 && here ? 1 : 0)); const m = this.mesh[w.kind], P = m.pose.array, k = w.at; if (w.size > 0) { n[w.kind] = Math.max(n[w.kind], k + 1); if (eye) near[w.kind] = Math.min(near[w.kind], Math.hypot(eye.x - w.x, eye.y - w.y, eye.z - w.z)); }
      P[k * 4] = k; P[k * 4 + 1] = P[k * 4 + 2] = 0; P[k * 4 + 3] = this.talks || env.time % 7 > 4 ? 2 : 3; o.position.set(w.x, w.y, w.z); o.rotation.set(0, w.yaw, 0); o.scale.setScalar(w.h * w.size); o.updateMatrix(); m.setMatrixAt(k, o.matrix);
    }
    this.mesh.forEach((m, i) => { m.geometry = near[i] < NEAR ? m.close : m.far; m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = m.pose.needsUpdate = true; });
  }
}
