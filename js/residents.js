// The residents who come to the quay with a story. Each is a figure of her own, made from the same head and the same clothes as her portrait (tools/people/figures.py, docs/PEOPLE.md).
// models/cast/<name>.bin is the shape and <name>.webp the picture on it; both are fetched when somebody is first expected. She walks in, looks at whoever comes close, talks with her hands, and walks off when the story is told.
import * as THREE from 'three';
import { BERTH, DOCKS, PIER_Y, QUAY } from './layout.js';
import { clamp, landMaterial, smooth } from './sky.js';

const PI = Math.PI, FLOOR = QUAY.y + .05, Z = -3.4;                                  // how far from the edge they wait
export const MEET = { x: 14 };                                                     // where, for whoever comes from the town: between the first two docks, clear of those who stroll
// Who comes, how lively she is, how long her steps are (short under a long coat), and where the second of a couple stands. For Marta comes the man from the bank.
const WHO = { tomas: [{ name: 'tomas', life: .7 }], mia: [{ name: 'mia', life: 1.5, step: .8 }], ingrid: [{ name: 'ingrid', life: 1, step: .85 }], vales: [{ name: 'henry', life: .7, yaw: .16 }, { name: 'odette', life: .9, step: .55, off: .64, yaw: -.16 }],
  bruno: [{ name: 'bruno', life: 1.3, step: .75 }], vivian: [{ name: 'vivian', life: .55 }], rosa: [{ name: 'rosa', life: 1.1 }], marta: [{ name: 'bank', life: .5 }] };

// How far each joint is turned, in this order; all in radians, 0 = she stands with hanging arms.
const [SWING, OUT, TWIST, BEND, FAN] = [0, 1, 2, 3, 4], RIGHT = 5, HIP = 10, KNEE = 11, HIP2 = 12, KNEE2 = 13, LEAN = 14, TURN = 15, SHIFT = 16, YAW = 17, NOD = 18, TILT = 19, BOB = 20, ALL = 21;      // the left arm, the same for the right one, the legs, the trunk, the head
const POSE = `
attribute vec4 aBody;                                                              // the limb (1 and 2 the legs, 3 and 4 the arms, the even ones at +x), how far it follows the upper and the lower joint, and how far the head
uniform vec3 uHip, uKnee, uShoulder, uElbow, uNeck; uniform float uTurn[${ALL}];
void spin(inout vec2 p, inout vec2 n, vec2 at, float a){ float c = cos(a), s = sin(a); mat2 m = mat2(c, s, -s, c); p = m * (p - at) + at; n = m * n; }
void pose(inout vec3 p, inout vec3 n){
  int limb = int(aBody.x + 0.5); float side = limb % 2 == 0 ? 1.0 : -1.0, v = aBody.z / 255.0, h = aBody.w / 255.0, up = limb > 2 ? 1.0 : limb > 0 ? 0.0 : smoothstep(uHip.y, uShoulder.y, p.y); vec3 s = vec3(side, 1.0, 1.0);
  if (limb > 2) {
    int k = side > 0.0 ? 0 : ${RIGHT}; vec3 e = uElbow * s, o = uShoulder * s;
    spin(p.xz, n.xz, e.xz, side * uTurn[k + ${TWIST}] * smoothstep(0.1, 1.1, (e.y - p.y) / uNeck.x));
    spin(p.yz, n.yz, e.yz, -uTurn[k + ${BEND}] * v); spin(p.xy, n.xy, e.xy, side * uTurn[k + ${FAN}] * v);
    spin(p.yz, n.yz, o.yz, -uTurn[k + ${SWING}]); spin(p.xy, n.xy, o.xy, side * uTurn[k + ${OUT}]);
  } else if (limb > 0) {
    int k = side > 0.0 ? ${HIP} : ${HIP2}; spin(p.yz, n.yz, uKnee.yz, uTurn[k + 1] * v); spin(p.yz, n.yz, uHip.yz, -uTurn[k]);
  } else if (h > 0.0) {
    spin(p.yz, n.yz, uNeck.yz, -uTurn[${NOD}] * h); spin(p.xy, n.xy, vec2(0.0, uNeck.y), uTurn[${TILT}] * h); spin(p.xz, n.xz, vec2(0.0, uNeck.z), -uTurn[${YAW}] * h);
  }
  spin(p.yz, n.yz, uHip.yz, -uTurn[${LEAN}] * up); spin(p.xz, n.xz, vec2(0.0, uHip.z), -uTurn[${TURN}] * up);
  p.x += uTurn[${SHIFT}] * smoothstep(0.0, uHip.y, p.y); p.y += uTurn[${BOB}];
}`;

function cloth(J, map) {
  const m = landMaterial({}, { vertexColors: false, map, emissiveMap: map, emissive: new THREE.Color(.11, .11, .11) }), base = m.onBeforeCompile;
  m.onBeforeCompile = s => { base(s); Object.assign(s.uniforms, J); s.vertexShader = s.vertexShader.replace('attribute vec3 aMask;', `${POSE}\nattribute vec3 aMask;`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 posed = position; pose(posed, objectNormal);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = posed;'); s.fragmentShader = s.fragmentShader.replace('max(uWet, damp) > 0.01 &&', 'false &&'); };      // rain does not turn a coat into a mirror
  m.customProgramCacheKey = () => 'harbor-resident'; return m;
}
function shade(J) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, J); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${POSE}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 aside = vec3(0.0); pose(transformed, aside);'); };
  return m;
}
// Reads one figure: 17 numbers about the joints, then every point with its normal, its place in the picture and what it belongs to, then the triangles. She looks along +z and stands on y = 0; lengths in metres.
async function read(name) {
  const [b, map] = await Promise.all([fetch(`models/cast/${name}.bin`).then(r => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer(); }), new THREE.TextureLoader().loadAsync(`models/cast/${name}.webp`)]);
  const v = new DataView(b), n = v.getUint32(4, true), m = v.getUint32(8, true) * 3, J = Array.from({ length: 17 }, (_, i) => v.getFloat32(12 + i * 4, true)); let at = 80; const take = (T, k) => { const a = new T(b, at, k); at += a.byteLength; return a; };
  const p = take(Int16Array, n * 4), q = take(Int8Array, n * 4), uv = take(Uint16Array, n * 2), body = take(Uint8Array, n * 4), index = take(Uint16Array, m), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { const k = (i / 3 | 0) * 4 + i % 3; pos[i] = p[k] / 10000; nor[i] = q[k] / 127; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv.slice(), 2, true)); g.setAttribute('aBody', new THREE.BufferAttribute(body.slice(), 4)); g.setIndex(new THREE.BufferAttribute(index.slice(), 1));
  map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return { g, map, J };
}

class Figure {
  constructor(scene, { g, map, J }, { life = 1, step = 1 }) {
    this.life = life; this.step = step; this.tall = J[0]; this.now = new Float32Array(ALL); this.aim = new Float32Array(ALL); const V = i => ({ value: new THREE.Vector3(J[i], J[i + 1], J[i + 2]) });
    const U = { uHip: V(1), uKnee: V(4), uShoulder: V(7), uElbow: V(10), uNeck: { value: new THREE.Vector3(Math.max(.05, J[11] - J[13]), J[14], J[15]) }, uTurn: { value: this.now } };      // uNeck.x: how long the lower arm is
    const m = this.mesh = new THREE.Mesh(g, cloth(U, map)); m.customDepthMaterial = shade(U); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; m.rotation.order = 'YXZ'; scene.add(m);
    this.size = 0; this.t = life * 7; this.foot = 0; this.yaw = this.face = 0; this.way = null; this.here = false;
  }
  stand(x, y, z, yaw) { this.x = x; this.y = y; this.z = z; this.yaw = this.face = yaw; this.way = null; }
  go(way, speed = 1.35) { this.way = way.slice(); this.speed = speed; }
  // Only the last few metres are left of the way: somebody is already looking for her.
  hurry(left) {
    const W = [[this.x, this.y, this.z], ...(this.way || [])]; let d = 0;
    for (let i = W.length - 1; i > 0; i--) { const [ax, ay, az] = W[i - 1], [bx, by, bz] = W[i], l = Math.hypot(bx - ax, bz - az), k = (left - d) / l; if (d + l > left) { this.x = bx + (ax - bx) * k; this.y = by + (ay - by) * k; this.z = bz + (az - bz) * k; this.way = W.slice(i); return; } d += l; }
  }
  // mood: 'wave', 'talk' or '' (she just waits). eye: where the camera is. Everything glides from one posture into the next.
  update(dt, mood, eye, { rain, night, shade = .3 }) {
    const A = this.aim, N = this.now, L = this.life; this.size = clamp(this.size + (this.here ? dt : -dt) * 2.2); this.mesh.visible = this.size > 0; if (!this.size) return; this.t += dt; const t = this.t;
    let walk = 0; if (this.way) {
      let left = dt * this.speed; while (left > 0 && this.way.length) { const [x, y, z] = this.way[0], dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz); if (d > .02) this.face = Math.atan2(dx, dz); if (d <= left) { this.x = x; this.y = y; this.z = z; this.way.shift(); left -= d; } else { this.x += dx / d * left; this.z += dz / d * left; this.y += (y - this.y) * left / d; left = 0; } }
      walk = 1; this.foot += dt * this.speed * 4.2 / (this.tall / 1.75) / Math.sqrt(this.step); if (!this.way.length) { this.way = null; this.face = this.rest ?? this.yaw; }
    }
    const dx = eye.x - this.x, dy = eye.y - this.y - this.tall * .9, dz = eye.z - this.z, far = Math.hypot(dx, dz), near = 1 - smooth(26, 48, far), turn = a => Math.atan2(Math.sin(a), Math.cos(a)), to = turn(Math.atan2(dx, dz)), body = walk ? this.face : this.face + clamp(turn(to - this.face), -.9, .9) * .55 * near;
    const dim = Math.max(night, smooth(.35, .8, shade)); this.mesh.material.color.setScalar(.98 + .3 * dim); this.mesh.material.emissiveIntensity = .6 + .6 * dim + 1.4 * night;      // under clouds and at night a little lighter than the rest, so that one can read the face
    this.yaw += turn(body - this.yaw) * (1 - Math.exp(-dt * (walk ? 7 : 2.6)));
    A.fill(0); const s = Math.sin, f = this.foot, arm = (k, swing, out, twist, bend, fan) => { A[k + SWING] = swing; A[k + OUT] = out; A[k + TWIST] = twist; A[k + BEND] = bend; A[k + FAN] = fan; };
    arm(0, .03 + .012 * s(t * .9), .05, 0, .20 + .02 * s(t * .7), 0); arm(RIGHT, .02 + .012 * s(t * .9 + .6), .05, 0, .17 + .02 * s(t * .8 + 2), 0);
    A[SHIFT] = .016 * s(t * .42); A[TILT] = -.02 * s(t * .42); A[TURN] = .03 * s(t * .31 + 1); A[LEAN] = .008 * s(t * 1.35);
    if (walk) {
      const w = .44 * this.step, k = .85 * Math.sqrt(this.step); A[HIP] = .06 + w * s(f); A[HIP2] = .06 - w * s(f); A[KNEE] = .1 + k * Math.max(0, Math.cos(f)); A[KNEE2] = .1 + k * Math.max(0, -Math.cos(f)); A[SWING] = -.4 * this.step * s(f); A[RIGHT + SWING] = .4 * this.step * s(f); A[BEND] = A[RIGHT + BEND] = .34; A[TURN] = -.07 * s(f); A[BOB] = .016 * Math.cos(2 * f) - .012; A[LEAN] = .03;
    } else if (mood === 'wave') { arm(RIGHT, .20, 1.72, 1.35, .1, .98 + .36 * s(t * (5.6 + 1.8 * L))); A[TILT] = .07; A[SHIFT] = -.02; A[BOB] = L > 1.4 ? .03 * Math.max(0, s(t * 9)) : 0; }
    else if (mood === 'talk') {
      const a = smooth(-.25, .55, s(t * .62 * (.7 + .3 * L))), b = smooth(.15, .8, s(t * .47 * (.7 + .3 * L) + 2.4)), g = .55 + .45 * Math.min(1.2, L);
      arm(RIGHT, .02 + .26 * a * g, .05 + .10 * a, .75 * a, .17 + a * g * (1.0 + .24 * s(t * 2.5)), .10 * a * s(t * 1.9)); arm(0, .03 + .22 * b * g, .05 + .10 * b, .75 * b, .20 + b * g * (.95 + .26 * s(t * 2.2 + 1)), .10 * b * s(t * 1.7 + 2));
      A[NOD] = .05 * s(t * 1.9) * (.4 + a); A[TILT] += .05 * s(t * .8 + 1); A[LEAN] = .035 * a; A[TURN] += .06 * (a - b);
    }
    const look = turn(to - this.yaw), sees = near * (1 - smooth(1.5, 2.2, Math.abs(look))) * (walk ? .5 : 1); A[YAW] = clamp(look, -.8, .8) * sees + (1 - near) * .35 * s(t * .37) * (walk ? .3 : 1); A[NOD] += clamp(-Math.atan2(dy, far), -.35, .3) * sees; A[SHIFT] *= this.tall / 1.75;
    if (rain > .4 && !mood) { A[NOD] += .10; A[LEAN] += .03; }
    const k = dt ? 1 - Math.exp(-dt * 9) : 1; for (let i = 0; i < ALL; i++) N[i] += (A[i] - N[i]) * (i === YAW || i === NOD ? k * .55 : k);
    this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.y = this.yaw; this.mesh.scale.setScalar(Math.max(.001, smooth(0, 1, this.size)));
  }
}

export class Residents {
  constructor(scene) { this.scene = scene; this.files = {}; this.on = []; this.who = ''; this.from = []; this.talks = false; this.x = MEET.x; this.age = 0; this.q = 2; }
  setQuality(q) { this.q = q; for (const F of this.on) for (const f of F.list) f.mesh.castShadow = q > 1; }
  // Fetches the figures of somebody who is expected, so that they stand there at once.
  expect(who) { if (WHO[who]) for (const p of WHO[who]) this.files[p.name] ??= read(p.name).then(d => (this.files[p.name].got = d), e => { console.warn('A figure is missing:', e.message); }); return Promise.all((WHO[who] || []).map(p => this.files[p.name])); }
  // Somebody with a story waits on the quay ('' = nobody). at: the berth she came with a boat to, or nothing if she comes from the town. talks: the story is being told.
  meet(who, talks = false, at = null, only = null) {
    this.talks = talks; if (who === this.who && (!who || this.on.some(F => F.who === who && !F.gone))) return; if (who !== this.who) { for (const F of this.on) if (!F.gone) this.leave(F); this.who = who; } this.from = [at, only];
    const L = WHO[who]?.filter(p => !only || only.includes(p.name)); if (!L) return; this.expect(who); if (!L.every(p => this.files[p.name].got)) return;
    const B = at && BERTH[at], D = B && DOCKS.find(d => d.id === B.dock); this.x = D ? D.x + D.w / 2 + 3.2 : MEET.x; let F = this.on.find(F => F.who === who); if (!F) { F = { who, list: L.map(p => new Figure(this.scene, this.files[p.name].got, p)) }; this.on.push(F); this.setQuality(this.q); }
    F.gone = false; const still = this.age < 3;                                        // the harbor has just been opened: she is there already
    F.list.forEach((f, i) => {
      const p = L[i], x = this.x + (p.off || 0); f.here = true; f.rest = .12 + (p.yaw || 0); if (still) return f.stand(x, FLOOR, Z, f.rest);
      if (D) { const px = D.x + (p.off ? .75 : 0), z = Math.min(B.z, 24) + (p.off || 0); f.stand(px, PIER_Y, z, PI); f.go([[px, PIER_Y, .6], [px + .3, FLOOR, -1.2], [x, FLOOR, Z]], 1.55); } else { f.stand(x - 15, FLOOR, -8.2 + i * .7, PI / 2); f.go([[x - 3, FLOOR, -8 + i * .5], [x, FLOOR, Z]], 1.45); }
    });
  }
  // The player comes to meet her.
  hurry() { for (const F of this.on) if (!F.gone) for (const f of F.list) f.hurry(3.3); }
  // She turns to the town, goes a few steps and is gone.
  leave(F) { F.gone = true; F.list.forEach((f, i) => { f.go([[f.x + 1.5, FLOOR, -7.4 - i * .6], [f.x + 13, FLOOR, -8.4 - i * .6]], 1.4); }); }
  // Where the one who waits stands, or will stand in a moment; now: where she is, on the way too. Null when nobody is there.
  point(now = false) { const F = this.on.find(F => F.who === this.who && !F.gone), f = F?.list[0], two = F?.list[1]; return F ? { x: now ? (f.x + (two || f).x) / 2 : this.x + (two ? .32 : 0), y: now ? f.y : FLOOR, z: now ? f.z : Z, tall: Math.max(...F.list.map(f => f.tall)) + .06 } : null; }
  update(dt, env, eye) {
    this.age += dt; if (this.who && !this.point()) this.meet(this.who, this.talks, ...this.from);
    for (const F of this.on) F.list.forEach((f, i) => { if (F.gone && !f.way) f.here = false; if (this.talks && f.way && !F.gone) f.speed = 2.6; const turn = env.time * .11 + i * .5; f.update(dt, F.gone ? '' : this.talks ? (F.list.length < 2 || turn % 1 < .55 ? 'talk' : '') : (env.time + i * 2.2) % 9 < 3.4 ? 'wave' : '', eye, env); });
    if (this.on.some(F => F.gone && F.list.every(f => !f.size))) this.on = this.on.filter(F => { const off = F.gone && F.list.every(f => !f.size); if (off) for (const f of F.list) { this.scene.remove(f.mesh); f.mesh.material.dispose(); f.mesh.customDepthMaterial.dispose(); } return !off; });
  }
}
