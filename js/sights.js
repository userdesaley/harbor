// Rare things to see: a whale, dolphins, a balloon, shooting stars, the old ship and fireworks. Built when first needed, drawn only while they are there.
import * as THREE from 'three';
import { SIGHTS } from './people.js';
import { waveHeight } from './waves.js';
import { landMaterial, seeded } from './sky.js';
import { Kit } from './terrain.js';

const PI = Math.PI, TAU = PI * 2, SPRAY = 60, BURSTS = 7, SPARKS = 80, STARS = 7;
const smooth = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };

export class Sights {
  constructor(scene) { this.scene = scene; this.made = {}; this.kind = null; this.reduced = false; this.onBoom = null; this.o = new THREE.Object3D(); this.c = new THREE.Color(); this.rnd = seeded(5); this.part = 0; }
  setReducedMotion(on) { this.reduced = on; }
  // Where to look. The balloon and the old ship move, so their place depends on the time.
  point(kind, sight, now) {
    const S = SIGHTS[kind], u = sight ? (now - sight.from) / (sight.until - sight.from) : .5, p = { x: S.x, y: S.y, z: S.z, dist: S.dist, pitch: S.pitch, yaw: S.yaw };
    if (this.opening && kind === 'fireworks') { p.x = 176; p.y = 34; p.dist = 290; p.pitch = .17; p.yaw = -.22; } if (kind === 'balloon') p.x += (u - .5) * 130; else if (kind === 'ghost') p.x += (.5 - u) * 90; return p;
  }
  update(dt, env, sim) {
    const v = sim.s.sight, kind = v ? v.kind : null, L = sim.s.lights; this.opening = !!L?.over && !!v && v.from >= L.to && v.from < L.to + 60;      // the fireworks of the Night of Lights rise in front of the Grand Harbor
    if (kind !== this.kind) { if (this.kind) this.made[this.kind].visible = false; if (this.spray) this.spray.visible = false; this.kind = kind; if (kind) { this.made[kind] ||= this[kind](); this.made[kind].visible = true; } }
    if (!kind) return; const u = (sim.s.now - v.from) / (v.until - v.from), q = this.point(kind, v, sim.s.now);
    this.part = smooth(Math.min(u, 1 - u) * 18); this[`${kind}Move`](this.made[kind], q, env, Math.min(dt, .1), u);
  }
  add(m) { this.scene.add(m); return m; }
  mesh(kit, mat = landMaterial()) { const m = new THREE.Mesh(kit.bake(), mat); m.castShadow = true; m.frustumCulled = false; return m; }

  /* ---------- white water, shared by the animals ---------- */
  splash(x, y, z, n, up, wide) {
    if (!this.spray) {
      this.spray = this.add(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.5, 0), new THREE.MeshLambertMaterial({ color: '#f2f8fa', emissive: '#6f8790', transparent: true, opacity: .75, depthWrite: false }), SPRAY)); this.spray.frustumCulled = false;
      this.drops = Array.from({ length: SPRAY }, () => ({ t: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1 })); this.drop = 0;
    }
    for (let i = 0; i < n; i++) { const d = this.drops[this.drop = (this.drop + 1) % SPRAY], a = this.rnd() * TAU, r = this.rnd() * wide; d.t = 0; d.x = x + Math.cos(a) * r * .3; d.y = y; d.z = z + Math.sin(a) * r * .3; d.vx = Math.cos(a) * r; d.vz = Math.sin(a) * r; d.vy = up * (.5 + this.rnd() * .5); d.s = .7 + this.rnd() * 1.5; }
  }
  sprayMove(dt) {
    if (!this.spray) return; const o = this.o; let live = false; o.rotation.set(0, 0, 0);
    for (let i = 0; i < SPRAY; i++) { const d = this.drops[i]; d.t += dt; if (d.t < 2.2) { live = true; d.vy -= 9 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; } o.position.set(d.x, d.y, d.z); o.scale.setScalar(d.t < 2.2 && d.y > -1 ? d.s * (1 - d.t / 2.4) : 0); o.updateMatrix(); this.spray.setMatrixAt(i, o.matrix); }
    this.spray.visible = live; this.spray.instanceMatrix.needsUpdate = true;
  }

  /* ---------- whale: rolls at the surface, blows, and now and then jumps ---------- */
  whale() {
    const k = new Kit(), top = '#3f5868', low = '#c9d6d9'; k.ball(1, top, 0, 0, 0, { seg: 18, rings: 12, sx: 2.3, sy: 2.1, sz: 7 }); k.ball(1, low, 0, -.5, 1.2, { seg: 16, rings: 10, sx: 2.05, sy: 1.75, sz: 5.4 });
    k.ball(1, top, 0, .1, -6.4, { seg: 10, rings: 8, sx: 1, sy: .9, sz: 3.6 }); for (const s of [-1, 1]) { k.ball(1, top, s * 1.9, .2, -9.9, { seg: 8, rings: 6, sx: 2.3, sy: .22, sz: 1, ry: s * .45 }); k.ball(1, low, s * 3, -.7, 2.2, { seg: 8, rings: 6, sx: 2.5, sy: .25, sz: .85, ry: s * .5, rz: -s * .35 }); k.ball(.16, '#11181c', s * 1.92, .1, 4.6, { seg: 6, rings: 4 }); }
    k.ball(1, top, 0, 2, -2.6, { seg: 6, rings: 5, sx: .2, sy: .75, sz: .9 }); const m = this.add(this.mesh(k)); this.wt = 1; m.scale.setScalar(1.25); this.wasUp = false; m.rotation.order = 'YXZ'; return m;
  }
  whaleMove(m, q, env, dt) {
    this.wt += dt * (this.reduced ? .6 : 1); const T = 8.500, n = Math.floor(this.wt / T), u = this.wt / T - n, jump = n % 3 === 1, a = n * 1.9, sea = waveHeight(q.x, q.z, env.time, env.amp);
    const dx = Math.sin(a), dz = Math.cos(a), way = (u - .5) * (jump ? 24 : 34), x = q.x + dx * way, z = q.z + dz * way; let y, tilt;
    if (jump) { const h = Math.max(0, 1 - ((u - .5) / .17) ** 2); y = u > .33 && u < .67 ? -5 + h * 11 : -9; tilt = -(.5 - u) * 5.200; if (u > .33 && !this.wasUp) { this.wasUp = true; this.splash(x, 0, z, 16, 8, 5); } if (u > .62 && this.wasUp !== 2) { this.wasUp = 2; this.splash(x + dx * 4, 0, z + dz * 4, 34, 11, 9); } }
    else { y = -3.600 + Math.sin(Math.max(0, Math.min(1, (u - .05) / .9)) * PI) ** .7 * 3.700; tilt = -(.5 - u) * .8; if (u > .3 && this.wasUp !== 3) { this.wasUp = 3; this.splash(x + dx * 6, 2.500, z + dz * 6, 22, 11, 1.600); } }
    if (u < .1) this.wasUp = false; m.position.set(x, sea + y - (1 - this.part) * 8, z); m.rotation.set(Math.max(-1.1, Math.min(1.1, tilt)), a, jump ? Math.sin(u * PI) * .5 : 0); this.sprayMove(dt);
  }

  /* ---------- dolphins: three in a row, jumping one after the other ---------- */
  dolphins() {
    const k = new Kit(), c = '#6d8ea1'; k.ball(1, c, 0, 0, 0, { seg: 12, rings: 8, sx: .42, sy: .45, sz: 1.5 }); k.ball(1, '#dbe5e8', 0, -.12, .2, { seg: 10, rings: 7, sx: .36, sy: .36, sz: 1.2 }); k.ball(1, c, 0, -.02, 1.6, { seg: 8, rings: 5, sx: .12, sy: .1, sz: .4 }); k.ball(1, c, 0, 0, -1.5, { seg: 8, rings: 5, sx: .16, sy: .18, sz: .7 });
    k.ball(1, c, 0, .55, -.15, { seg: 6, rings: 5, sx: .06, sy: .34, sz: .28, rx: -.5 }); for (const s of [-1, 1]) { k.ball(1, c, s * .35, 0, -2.1, { seg: 6, rings: 4, sx: .42, sy: .06, sz: .2, ry: s * .5 }); k.ball(1, c, s * .55, -.25, .5, { seg: 6, rings: 4, sx: .4, sy: .05, sz: .17, ry: s * .6, rz: -s * .5 }); }
    const m = this.add(new THREE.InstancedMesh(k.bake(), landMaterial(), 3)); m.castShadow = true; m.frustumCulled = false; this.dt = 0; this.dip = [0, 0, 0]; return m;
  }
  dolphinsMove(m, q, env, dt) {
    this.dt += dt * (this.reduced ? .6 : 1); const o = this.o; o.rotation.order = 'YXZ';
    for (let i = 0; i < 3; i++) {
      const t = this.dt - i * .55, a = t * .5 + i * .06, r = 15 + i * 1.6, hop = ((t / 2.1) % 1 + 1) % 1, up = hop < .5, h = Math.sin(hop * TAU), x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r;
      if (up !== !!this.dip[i]) { this.dip[i] = up; this.splash(x, .1, z, 5, 3.500, 1.600); }
      o.position.set(x, waveHeight(x, z, env.time, env.amp) * .5 - .4 + h * (up ? 2.700 : 1.100) - (1 - this.part) * 4, z); o.rotation.set(-Math.cos(hop * TAU) * .85, -a, 0); o.scale.setScalar(1.450); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    o.rotation.order = 'XYZ'; m.instanceMatrix.needsUpdate = true; this.sprayMove(dt);
  }

  /* ---------- balloon ---------- */
  balloon() {
    const k = new Kit(), col = ['#c8503c', '#f4eddc', '#1f5c7d', '#f4eddc']; for (let i = 0; i < 16; i++) k.add(new THREE.SphereGeometry(9, 3, 12, i * TAU / 16, TAU / 16, 0, PI * .74), col[i % 4], 0, 12, 0, { sy: 1.08 });
    k.cyl(6.250, 2.200, 5, '#1f5c7d', 0, .9, 0, { seg: 16 }); k.box(2.400, 1.700, 2.400, '#8a6238', 0, -5, 0); k.box(2.700, .3, 2.700, '#5b3f22', 0, -3.400, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod(.06, [x * 1.1, -3.300, z * 1.1], [x * 1.600, 1, z * 1.600], '#4a3a2a');
    k.cyl(.25, .28, 1.300, '#c8503c', -.4, -3.400, 0, { seg: 6 }); k.ball(.3, '#dcaf8c', -.4, -1.800, 0, { seg: 8, rings: 6 }); k.cyl(.25, .28, 1.100, '#d9a63a', .5, -3.400, .2, { seg: 6 }); k.ball(.28, '#b97a4b', .5, -2, .2, { seg: 8, rings: 6 }); return this.add(this.mesh(k));
  }
  balloonMove(m, q, env) { m.position.set(q.x, q.y - 5 + Math.sin(env.time * .35) * 1.500 + (1 - this.part) * 110, q.z); m.rotation.set(Math.sin(env.time * .5) * .03, env.time * .05, Math.cos(env.time * .4) * .03); }

  /* ---------- shooting stars ---------- */
  stars() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STARS * 12), 3)); const c = new Float32Array(STARS * 12); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(Array.from({ length: STARS }, (_, i) => [i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2]).flat());
    for (let i = 0; i < STARS; i++) for (let j = 2; j < 4; j++) c.set([1, .95, .8], (i * 4 + j) * 3);          // dark at the tail, bright at the head
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 3;
    this.streak = Array.from({ length: STARS }, (_, i) => ({ t: -i * 1.1, x: 0, y: 0, dx: 1, dy: -1, len: 1 })); return this.add(m);
  }
  starsMove(m, q, env, dt) {
    const P = m.geometry.attributes.position.array, z = 1500;
    for (let i = 0; i < STARS; i++) {
      const s = this.streak[i]; s.t += dt; if (s.t > 1.300) { s.t = -this.rnd() * (this.reduced ? 14 : 6); s.x = (this.rnd() - .5) * 1700; s.y = 330 + this.rnd() * 330; const a = -.35 - this.rnd() * .5, w = this.rnd() < .5 ? -1 : 1; s.dx = Math.cos(a) * w; s.dy = Math.sin(a); s.len = 90 + this.rnd() * 130; }
      const on = s.t > 0 && s.len > 1, k = on ? s.t / 1.300 : 0, hx = q.x + s.x + s.dx * k * 420, hy = s.y + s.dy * k * 420, l = on ? s.len * Math.sin(k * PI) : 0, w = on ? 2.200 * Math.sin(k * PI) : 0, nx = -s.dy * w, ny = s.dx * w, o = i * 12;
      P[o] = hx - s.dx * l + nx * .1; P[o + 1] = hy - s.dy * l + ny * .1; P[o + 2] = z; P[o + 3] = hx - s.dx * l - nx * .1; P[o + 4] = hy - s.dy * l - ny * .1; P[o + 5] = z; P[o + 6] = hx + nx; P[o + 7] = hy + ny; P[o + 8] = z; P[o + 9] = hx - nx; P[o + 10] = hy - ny; P[o + 11] = z;
    }
    m.geometry.attributes.position.needsUpdate = true; m.material.opacity = this.part;
  }

  /* ---------- the ship that is not there ---------- */
  ghost() {
    const k = new Kit(), c = '#9fd3c6', hull = new THREE.CylinderGeometry(3.600, 2, 5, 12, 1, false); k.add(hull, '#5f9a90', 0, 1.500, 0, { sz: 5 }); k.box(6, 2.600, 7, '#5f9a90', 0, 4, -14); k.rod(.25, [0, 4, 16], [0, 9, 27], c);
    for (const [z, h] of [[-9, 22], [1, 28], [11, 23]]) { k.cyl(.2, .4, h, c, 0, 4, z, { seg: 6 }); let y = 8; for (const w of [15, 12, 8.500]) { const t = h * .27; const s = new THREE.CylinderGeometry(w * .75, w * .78, t, 8, 1, true, -.75, 1.500); k.add(s, c, 0, y + t / 2, z - w * .55 + .6); y += t + .5; } }
    const m = this.mesh(k, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .4, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.castShadow = false; m.renderOrder = 3; m.rotation.order = 'YXZ'; return this.add(m);
  }
  ghostMove(m, q, env) {
    const sway = Math.sin(env.time * .5); m.position.set(q.x, .3 + sway * .5, q.z); m.rotation.set(0, -PI / 2 + .25, sway * .05); m.material.opacity = this.part * (.3 + .1 * Math.sin(env.time * .9) + (this.reduced ? 0 : .05 * Math.sin(env.time * 7.300) * Math.sin(env.time * 1.700)));
  }

  /* ---------- fireworks ---------- */
  fireworks() {
    const n = BURSTS * SPARKS, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-500), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'), r = x.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(.35, '#ffffffc0'); r.addColorStop(1, '#ffffff00'); x.fillStyle = r; x.fillRect(0, 0, 32, 32);
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 3.800, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 5;
    this.vel = new Float32Array(n * 3); this.burst = Array.from({ length: BURSTS }, (_, i) => ({ t: -.3 - i * .55, x: 0, y: 60, z: 90, col: this.c.clone(), up: false })); for (const b of this.burst) this.load(b); return this.add(m);
  }
  load(b) {
    const S = SIGHTS.fireworks; b.x = (this.opening ? 176 : S.x) + (this.rnd() - .5) * (this.opening ? 200 : 110); b.z = S.z + 30 + this.rnd() * 40; b.y = 48 + this.rnd() * 34; b.up = false; b.kind = this.rnd() * 3 | 0; b.col.set(['#ffd24a', '#ff6a4d', '#7fd4ff', '#8dff9a', '#ff8ad0', '#fff1d0'][this.rnd() * 6 | 0]);
    const j = this.burst.indexOf(b) * SPARKS; for (let i = 0; i < SPARKS; i++) { const u = this.rnd() * 2 - 1, a = this.rnd() * TAU, r = Math.sqrt(1 - u * u), v = b.kind === 1 ? 29 : 14 + this.rnd() * 20, o = (j + i) * 3; this.vel[o] = Math.cos(a) * r * v; this.vel[o + 1] = u * v; this.vel[o + 2] = Math.sin(a) * r * v; if (b.kind === 2) { this.vel[o + 1] *= .15; this.vel[o] *= 1.300; this.vel[o + 2] *= 1.300; } }
  }
  fireworksMove(m, q, env, dt, u) {
    m.material.size = this.opening ? 4.9 : 3.8;
    const P = m.geometry.attributes.position.array, C = m.geometry.attributes.color.array, RISE = 1.300, LIFE = 2.700;
    for (let k = 0; k < BURSTS; k++) {
      const b = this.burst[k]; b.t += dt; const j = k * SPARKS;
      if (b.t > RISE + LIFE && u < .97) { this.load(b); b.t = -this.rnd() * (this.reduced ? 5 : 1.500); }
      const t = b.t - RISE; if (t > 0 && !b.up) { b.up = true; this.onBoom?.(); }
      for (let i = 0; i < SPARKS; i++) {
        const o = (j + i) * 3; let e = 0;
        if (t > 0 && t < LIFE) { const f = (1 - Math.exp(-1.500 * t)) / 1.500; P[o] = b.x + this.vel[o] * f; P[o + 1] = b.y + this.vel[o + 1] * f - 2.600 * t * t; P[o + 2] = b.z + this.vel[o + 2] * f; e = (1 - t / LIFE) ** 1.300 * (t > 1.300 && !this.reduced ? .6 + .4 * Math.sin(i * 7 + t * 34) : 1) * 1.900; }
        else if (b.t > 0 && t <= 0 && i < 6) { const h = Math.max(0, b.t - i * .035) / RISE; P[o] = b.x; P[o + 1] = 2 + (b.y - 2) * (1 - (1 - h) ** 2); P[o + 2] = b.z; e = .6 * (1 - i / 6); }
        else P[o + 1] = -500;
        C[o] = b.col.r * e; C[o + 1] = b.col.g * e; C[o + 2] = b.col.b * e;
      }
    }
    m.geometry.attributes.position.needsUpdate = m.geometry.attributes.color.needsUpdate = true;
  }
}
