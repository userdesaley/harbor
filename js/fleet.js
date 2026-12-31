// Every vessel on screen: places the instances, lets them ride the waves, and feeds the effects.
import * as THREE from 'three';
import { BERTH, DOCKS, HULLS, PIER_Y } from './layout.js';
import { MIN_PER_SEC, poseAt } from './nav.js';
import { shelter, waveHeight } from './waves.js';
import { CONTAINER, CONTAINER_COLORS, CONTAINER_SPOTS, LIVERIES, SAIL_Y, SHIP_TYPES, buildSails, buildShip, containerMaterial, shipMaterial } from './ships.js';
import { MIRRORED } from './gfx.js';
import { Effects } from './effects.js';
import { tugAt } from './tow.js';
import { CLEANERS, cleanerAt } from './cleaners.js';
import { Offshore } from './offshore.js';
import { Convoy } from './convoy.js';

const MAX = 32, MAX_BOXES = 8 * CONTAINER_SPOTS.length;
const FUNNEL = { fishing: 2.2, tug: 3.5, ferry: 5, liner: 5, cargo: 6 };      // smoke puffs per second under way
const LIVERY = LIVERIES.map(c => new THREE.Color(c)), BOX_COLOR = CONTAINER_COLORS.map(c => new THREE.Color(c));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// A mooring line from x = 0 to 1 that hangs through; y is in units of its sag.
const rope = () => { const g = new THREE.BufferGeometry(), p = [], ix = []; for (const flat of [0, 1]) for (let i = 0; i <= 6; i++) { const t = i / 6, y = -4 * t * (1 - t), k = p.length / 3; p.push(t, y - (flat ? 0 : .09), flat ? -1 : 0, t, y + (flat ? 0 : .09), flat ? 1 : 0); if (i) ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); return g; };
const M = new THREE.Matrix4(), R = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), A = new THREE.Vector3(), B = new THREE.Vector3();
const TUG = {};
const hashId = id => { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0; return Math.abs(h); };

export class Fleet {
  constructor(scene) {
    this.scene = scene; this.views = new Map(); this.ships = {}; this.ready = false; this.frame = 0; this.now = null; this.reduced = false; this.quality = 2;
    this.fx = new Effects(scene); this.offshore = new Offshore(); this.convoy = new Convoy();
  }

  async init() {
    const mat = shipMaterial();
    for (const type of SHIP_TYPES) {
      const info = buildShip(type); this.ships[type] = { ...info, ...this.instances(info.geo, mat) };
      await new Promise(r => setTimeout(r));                                      // let the loading bar move
    }
    this.sails = this.instances(buildSails(), shipMaterial({ side: THREE.DoubleSide }));
    const boxes = this.boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(CONTAINER.w, CONTAINER.h, CONTAINER.l).translate(0, CONTAINER.h / 2, 0), containerMaterial(), MAX_BOXES);
    boxes.setColorAt(0, BOX_COLOR[0]); boxes.instanceMatrix.setUsage(THREE.DynamicDrawUsage); boxes.frustumCulled = false; boxes.castShadow = boxes.receiveShadow = true; boxes.visible = false; boxes.layers.enable(MIRRORED); this.scene.add(boxes); this.boxKey = 0;
    this.ropes = new THREE.InstancedMesh(rope(), new THREE.MeshLambertMaterial({ color: '#b9aa86', side: THREE.DoubleSide }), MAX * 4); this.ropes.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.ropes.frustumCulled = false; this.ropes.count = 0; this.scene.add(this.ropes); this.lines = 0;
    this.setQuality(this.quality); this.ready = true;
  }
  instances(geo, mat) {
    const mesh = new THREE.InstancedMesh(geo, mat, MAX), livery = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3), state = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    livery.setUsage(THREE.DynamicDrawUsage); state.setUsage(THREE.DynamicDrawUsage); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aLivery', livery); geo.setAttribute('aState', state);
    mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.count = 0; mesh.visible = false; mesh.layers.enable(MIRRORED); this.scene.add(mesh);
    return { mesh, livery, state, n: 0 };
  }
  put(set, m, color, rust, lights, fade) {
    if (set.n >= MAX) return;
    const i = set.n++; m.toArray(set.mesh.instanceMatrix.array, i * 16); color.toArray(set.livery.array, i * 3);
    const s = set.state.array; s[i * 3] = rust; s[i * 3 + 1] = lights; s[i * 3 + 2] = fade;
  }
  flush(set) {
    const { mesh, n } = set; mesh.count = n; mesh.visible = n > 0; set.n = 0; if (!n) return;
    range(mesh.instanceMatrix, n * 16); range(set.livery, n * 3); range(set.state, n * 3);
  }

  view(m) {
    const seed = hashId(m.id);
    const v = { id: m.id, type: m.type, H: HULLS[m.type], seed, raw: {}, rx: 0, rz: 0, rh: 0, ox: 0, oz: 0, oh: 0, pitch: 0, roll: 0, turn: 0, seen: false, appear: 1, lights: 0.4, hoist: 0, load: -1,
      trail: this.fx.newTrail(), smoke: 0, spray: 0, spark: 0, stamp: 0, pose: { x: 0, y: 0, z: 0, h: 0, v: 0, st: 'berth', vis: false, top: this.ships[m.type].top, stand: this.ships[m.type].stand } };
    this.views.set(m.id, v); return v;
  }

  // Exact path position plus a leftover error that dies away, so a correction never shows as a jump.
  place(v, m, now, gdt, dt, fresh) {
    const r = v.raw, was = v.seen, W = this.helm, N = m.busy?.kind === 'lights' ? this.convoy.spots.get(m.id) : null, E = m.tow || m.clean !== undefined || m.trip?.helps ? this.escort(m, now) : null; if (E) { r.x = E.x; r.z = E.z; r.h = E.h; r.v = E.v; r.vis = E.vis; r.fade = E.fade; r.st = 'back'; }
    else if (N) { r.x = N.x; r.z = N.z; r.h = N.h; r.v = N.v; r.vis = true; r.fade = 1; r.st = 'work'; }      // out as a light, see convoy.js
    else if (W && W.boat === m.id) { const q = W.pose; r.x = q.x; r.z = q.z; r.h = q.h; r.v = q.v; r.vis = true; r.fade = 1; r.st = 'out'; } else { if (!m.off) poseAt(m, now, r); this.offshore.pose(m, now, r); }      // the helm is the player's
    v.seen = r.vis;
    if (!r.vis) { v.trail.n = 0; return; }
    const dx = r.x - v.rx, dz = r.z - v.rz, d = Math.hypot(dx, dz), dh = wrap(r.h - v.rh);
    if (fresh || !was) { v.ox = v.oz = v.oh = 0; v.appear = fresh === 2 ? 1 : 0; v.trail.n = 0; v.turn = 0; v.first = true; }
    else if (d > 60) { v.ox = v.oz = v.oh = 0; v.appear = 0; v.trail.n = 0; v.first = true; }
    else {
      if (d > 0.6 + v.H.vs * (v.H.quick || 1) * 1.7 * gdt) { v.ox -= dx; v.oz -= dz; }
      if (Math.abs(dh) > 0.3 + 4 * gdt) v.oh = wrap(v.oh - dh);
      else if (gdt > 0.001) v.turn += (clamp(dh / gdt, -1.2, 1.2) - v.turn) * (1 - Math.exp(-dt * 3));
    }
    v.rx = r.x; v.rz = r.z; v.rh = r.h;
    const k = Math.exp(-dt * 2.2); v.ox *= k; v.oz *= k; v.oh *= k; v.appear = Math.min(1, v.appear + dt * 1.6);
  }

  // Where a tug is while it fetches or tows somebody: a hired one, or your own.
  escort(m, now) {
    if (m.clean !== undefined) return cleanerAt(m.clean, now, TUG);
    if (m.tow) return m.tow === 'helm' ? this.helm.pose.tow : tugAt(m.tow, now, TUG); const o = this.sim.boat(m.trip.helps); return o?.trip && (o.trip.tow === m.id || o.trip.trouble?.tug === m.id) ? tugAt(o, now, TUG) : null;
  }
  // Hired tugs belong to nobody, so they are not in the list of the harbor.
  tugs(list, s, now) {
    if (this.sim.clean()) list = [...list, ...CLEANERS];
    if (this.helm?.pose.tow) list = [...list.filter(m => m.id !== this.helm.tug), { id: 'tow:helm', type: 'tug', berth: null, livery: s.boats.find(b => b.id === this.helm.tug)?.livery ?? 3, tow: 'helm', nav: { st: 'back' } }];
    for (const b of s.boats) { const t = b.trip; if (t && (t.tow === 'hired' || (t.tow && !s.boats.some(x => x.id === t.tow && x.trip?.helps === b.id)) || t.trouble?.state === 'hired') && tugAt(b, now, TUG)) list = [...list, { id: `tow:${b.id}`, type: 'tug', berth: null, livery: 3, tow: b, nav: { st: 'back' } }]; }
    return list;
  }

  update(dt, sim, env, camera, selectedId) {
    if (!this.ready) return;
    this.sim = sim; this.helm = sim.helm && sim.helm.pose ? sim.helm : null;
    const fx = this.fx, s = sim.s, now = s.now, jump = this.now === null || now < this.now - 0.01 || now - this.now > 240, movers = [...this.tugs(sim.movers(), s, now), ...this.offshore.update(s, now, this.now === null || now < this.now - 0.01)]; this.convoy.update(dt, sim, jump); this.convoy.movers(movers);
    const gdt = jump ? 0 : Math.max(0, now - this.now) / MIN_PER_SEC, stamp = ++this.frame; this.now = now;
    const night = clamp((env.night - 0.12) * 2.2, 0, 1), cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, calm = this.reduced ? 0.35 : 1;
    fx.begin(env, dt); const full = s.hands && s.hands.step === 0 ? 1 : 0;       // full of water
    let boxes = 0, key = 17, ring = false; this.lines = 0; const bm = this.boxes.instanceMatrix.array;

    for (const m of movers) {
      let v = this.views.get(m.id), fresh = 0;
      if (v && v.type !== m.type) v = null;                                       // another harbor was loaded
      if (!v) { v = this.view(m); fresh = jump || this.offshore.spots.has(m.id) && !m.off ? 2 : 1; } else if (jump) fresh = 2;
      v.stamp = stamp; this.place(v, m, now, gdt, dt, fresh);
      const r = v.raw, p = v.pose, H = v.H, ship = this.ships[v.type]; p.st = r.st; p.v = r.v; p.vis = r.vis; if (!r.vis) continue;
      const x = p.x = r.x + v.ox, z = p.z = r.z + v.oz, h = p.h = wrap(r.h + v.oh), sx = Math.sin(h), sz = Math.cos(h), t = env.time, amp = env.amp, speed = Math.abs(r.v), rel = Math.min(1, speed / H.vs), trouble = m.trip?.trouble || null, hurt = m.busy?.kind === 'storm' ? 1 : 0;      // hurt: the Great Storm has filled her with water

      // Ride the waves: the mean of four samples lifts, their slope tilts with the inertia of the hull.
      const fl = H.len * 0.38, fb = H.beam * 0.45, sh = shelter(x, z);
      const bow = waveHeight(x + sx * fl, z + sz * fl, t, amp, sh), aft = waveHeight(x - sx * fl, z - sz * fl, t, amp, sh), port = waveHeight(x + sz * fb, z - sx * fb, t, amp, sh), star = waveHeight(x - sz * fb, z + sx * fb, t, amp, sh);
      const ease = v.first ? 1 : 1 - Math.exp(-dt * 12 / H.len);
      const small = H.len < 26, heel = v.turn * rel * (H.size === 'S' ? -0.16 : v.type === 'yacht' ? -0.05 : 0.035) - (v.hoist * 0.13) + (trouble ? 0.05 : 0);
      v.pitch += (Math.atan2(aft - bow, 2 * fl) - (small ? rel * rel * (v.type === 'motorboat' ? 0.075 : 0.022) : 0) - v.pitch) * ease;
      v.roll += (Math.atan2(port - star, 2 * fb) * (small ? 0.85 : 0.6) + heel - v.roll) * ease; v.first = false;
      p.y = (bow + aft + port + star) / 4 - (m.mine ? full * 0.42 : 0) - hurt * H.beam * 0.05 + Math.sin(t * 0.9 + v.seed % 7) * 0.02;
      E.set(v.pitch * calm + (m.mine ? full * 0.05 : 0), h, v.roll * calm + (m.mine ? full * 0.13 : 0) + hurt * 0.11 + Math.sin(t * 1.1 + v.seed % 11) * 0.008 * calm); Q.setFromEuler(E); M.compose(P.set(x, p.y, z), Q, ONE);

      const fade = r.fade * v.appear, idle = r.st === 'berth' && !m.busy && !m.trip, dist = Math.hypot(x - cx, p.y - cy, z - cz); p.vis = fade > 0.03;
      let lights = idle ? 0.45 : 1; if (trouble && trouble.state !== 'limping') lights = Math.sin(t * 7 + v.seed) > -0.4 ? 0.7 : 0.15;
      v.lights += (lights - v.lights) * Math.min(1, dt * 4);
      this.put(ship, M, LIVERY[(m.livery | 0) % LIVERY.length], m.condition === undefined ? v.seed % 6 * 0.05 : 1 - m.condition / 100, v.lights, fade); if (r.st === 'berth' && fade > 0.9 && dist < 500) this.moor(ship, H, BERTH[m.berth]);
      const T = !m.trip || m.trip.helps ? this.helm?.boat === m.id ? this.helm.pose.tow : null : m.trip.tow ? tugAt(m, now, TUG) : null;      // the rope to the tug that pulls her
      if (T?.rope && T.vis) { const X = T.x - Math.sin(T.h) * 7, Z = T.z - Math.cos(T.h) * 7; this.line(0, ship.moor[0], H.len * 0.46, X, waveHeight(X, Z, t, amp) + 1.7, Z, 0.09); }

      if (v.type === 'sailboat') {                                                // sails go up outside the breakwater
        const up = r.st !== 'berth' && z > 225 && env.look !== 'storm' && !trouble; v.hoist = clamp(v.hoist + (up ? 0.35 : -0.45) * dt, 0, 1);
        if (v.hoist > 0.03) { const w = M.elements, s = v.hoist; w[12] += w[4] * SAIL_Y; w[13] += w[5] * SAIL_Y; w[14] += w[6] * SAIL_Y; w[4] *= s; w[5] *= s; w[6] *= s; this.put(this.sails, M, LIVERY[(m.livery | 0) % LIVERY.length], 0, 0, fade); w[4] /= s; w[5] /= s; w[6] /= s; w[12] = x; w[13] = p.y; w[14] = z; }
      } else if (v.type === 'cargo') {                                            // containers come and go while the ship lies alongside
        const all = CONTAINER_SPOTS.length, busy = m.busy; let want = 14;
        if (r.st !== 'berth' || m.trip) want = all - v.seed % 9; else if (busy?.kind === 'turn') { const k = 1 - busy.left / (busy.total || 1); want = k < 0.6 ? (all - v.seed % 9) * (1 - k / 0.6) : 14 * (k - 0.6) / 0.4; }
        if (v.load < 0 || jump) v.load = want; else v.load += clamp(want - v.load, -dt * 12, dt * 12);
        const w = M.elements, n = Math.min(MAX_BOXES - boxes, Math.round(v.load));
        if (fade > 0.5) {
          for (let i = 0; i < n; i++) {
            const s = CONTAINER_SPOTS[i], o = (boxes + i) * 16; for (let k = 0; k < 12; k++) bm[o + k] = w[k];
            bm[o + 12] = w[0] * s[0] + w[4] * s[1] + w[8] * s[2] + w[12]; bm[o + 13] = w[1] * s[0] + w[5] * s[1] + w[9] * s[2] + w[13]; bm[o + 14] = w[2] * s[0] + w[6] * s[1] + w[10] * s[2] + w[14]; bm[o + 15] = 1;
          }
          v.boxAt = boxes; v.boxN = n; boxes += n; key = (key * 31 + n * 7 + v.seed) | 0;
        } else v.boxN = 0;
      }

      // Water and air around the hull.
      fx.addContact(x, z, sx, sz, H.len, H.beam, ship.top, fade, Math.min(1, rel * 3));
      if (dist < 1100) fx.addWake(v.trail, H, x, z, sx, sz, r.v, Math.pow(rel, 0.7) * fade, gdt); else v.trail.n = 0;
      if (dist < 600 && fade > 0.6) this.air(v, m, ship, r, rel, dt, gdt, env, trouble, dist, sx, sz);
      if (night > 0 && fade > 0.4) this.lamps(ship, r.st === 'berth', night * fade, H);
      if (trouble && trouble.state !== 'limping') { const k = Math.max(0, Math.sin(t * 4)); this.at(ship.mast); fx.glow(A.x, A.y + 0.4, A.z, 2.3, 1, 0.42, 0.06, k * k * 0.9); }
      if (m.id === selectedId) { ring = true; fx.select(true, H, x, z, sx, sz, t); }
    }

    for (const v of this.views.values()) if (v.stamp !== stamp) this.views.delete(v.id);
    for (const type of SHIP_TYPES) this.flush(this.ships[type]);
    this.flush(this.sails);
    this.ropes.count = this.lines; this.ropes.visible = this.lines > 0; if (this.lines) range(this.ropes.instanceMatrix, this.lines * 16);
    this.boxes.count = boxes; this.boxes.visible = boxes > 0;
    if (boxes) {
      range(this.boxes.instanceMatrix, boxes * 16);
      if (key !== this.boxKey) {                                                  // colours only change when a ship or a load changes
        for (const v of this.views.values()) if (v.type === 'cargo' && v.boxN) for (let i = 0; i < v.boxN; i++) BOX_COLOR[Math.imul(i * 13 + v.seed, -1640531527) >>> 29].toArray(this.boxes.instanceColor.array, (v.boxAt + i) * 3);
        this.boxes.instanceColor.needsUpdate = true;
      }
    }
    for (let i = 0; i < DOCKS.length; i++) { const d = DOCKS[i]; if (s.docks.includes(d.id)) fx.addContact(d.x, d.len / 2, 0, 1, d.len, d.w, 1.6, 1, -1); }
    this.boxKey = key; if (!ring) fx.select(false); fx.end();
  }

  // Lines from a berthed vessel, whose matrix is in M, to the pier: small ones lie with the bow to it, big ones alongside.
  moor(ship, H, b) {
    const s = b.side, [fore, aft] = ship.moor, edge = b.x + s * (b.w / 2 - 0.3); if (H.size !== 'L') { for (const k of [-1, 1]) this.line(k * H.beam * 0.16, fore, H.len * 0.42, edge, PIER_Y + 0.22, b.z - s * k * 1.7, 0.022); return; }
    const x = b.x + s * (b.w / 2 - 0.9), z = 9 + H.len / 2, L = H.len; for (const [q, y, l, to] of [[0.1, fore, 0.45, z - L / 2 - 1], [0.36, fore, 0.33, z - L / 2 + 17], [0.3, aft, -0.44, Math.min(80, z + L / 2 + 5)], [0.42, aft, -0.32, z + L / 2 - 18]]) this.line(s * q * H.beam, y, l * L, x, PIER_Y + 0.5, to, 0.045);
  }
  line(x, y, z, X, Y, Z, r) {
    if (this.lines >= MAX * 4) return; A.set(x, y, z).applyMatrix4(M); const dx = X - A.x, dy = Y - A.y, dz = Z - A.z, h = Math.hypot(dx, dz) || 1, sag = clamp(Math.hypot(h, dy) * 0.06, 0.12, 0.7);
    R.set(dx, 0, -dz / h * r, A.x, dy, sag, 0, A.y, dz, 0, dx / h * r, A.z, 0, 0, 0, 1).toArray(this.ropes.instanceMatrix.array, this.lines++ * 16);
  }

  at(q) { return A.set(q[0], q[1], q[2]).applyMatrix4(M); }                       // model point to world, in A
  lamps(ship, moored, k, H) {
    const fx = this.fx, size = 0.8 + H.len * 0.022;
    this.at(ship.mast); fx.glow(A.x, A.y, A.z, size, 1, 0.9, 0.68, k * (moored ? 0.45 : 0.9)); if (moored) return;
    this.at(ship.port); fx.glow(A.x, A.y, A.z, size, 1, 0.08, 0.05, k); const p = ship.port; A.set(-p[0], p[1], p[2]).applyMatrix4(M); fx.glow(A.x, A.y, A.z, size, 0.06, 1, 0.3, k);
    this.at(ship.stern); fx.glow(A.x, A.y, A.z, size * 0.8, 1, 0.92, 0.75, k * 0.8); if (ship.fore) { this.at(ship.fore); fx.glow(A.x, A.y, A.z, size, 1, 0.9, 0.68, k * 0.9); }
  }
  air(v, m, ship, r, rel, dt, gdt, env, trouble, dist, sx, sz) {
    const fx = this.fx, H = v.H, wx = (env.windX || 0) * 3, wz = (env.windZ || 0) * 3, big = H.size === 'L';
    const rate = trouble ? (trouble.state === 'limping' ? 4 : 9) : (rel > 0.04 && gdt > 0 && FUNNEL[v.type]) || 0;
    for (v.smoke = Math.min(3, v.smoke + rate * dt); v.smoke >= 1; v.smoke--) { const q = ship.smoke[(Math.random() * ship.smoke.length) | 0]; this.at(q); fx.smoke(A.x, A.y, A.z, trouble ? (big ? 2.6 : 1.1) : big ? 1.7 : 0.55, !!trouble, wx, wz); }
    if (dist < 280 && gdt > 0 && rel > 0.45) {                                    // bow spray, heavier in a sea
      const out = (big ? 7 : 13) * (rel - 0.35) * (0.5 + env.amp * (r.z > 200 ? 1 : 0.15));
      for (v.spray = Math.min(4, v.spray + out * dt); v.spray >= 1; v.spray--) {
        const s = Math.random() < 0.5 ? -1 : 1, f = (r.v < 0 ? -1 : 1) * H.len * (0.3 + Math.random() * 0.08), b = H.beam * 0.42 * s, side = (1.2 + Math.random() * 1.8) * s, fwd = Math.abs(r.v) * 0.25;
        fx.spray(v.pose.x + sx * f + sz * b, v.pose.y + 0.25, v.pose.z + sz * f - sx * b, sx * fwd + sz * side, 1.6 + Math.random() * 1.8 * (0.6 + env.amp * 0.4), sz * fwd - sx * side, big ? 0.9 : 0.42);
      }
    } else v.spray = 0;
    if (m.busy && (m.busy.kind === 'repair' || m.busy.kind === 'refit') && !m.busy.waiting && dist < 350) {      // welding comes in bursts
      const on = Math.sin(env.time * 1.7 + v.seed) + Math.sin(env.time * 4.1) > 0.1; if (!on) { v.spark = 0; return; }
      const spot = Math.floor(env.time / 5 + v.seed), s = spot % 2 ? 1 : -1; B.set(s * H.beam * 0.47, 0.9 + H.len * 0.02, H.len * (((spot * 37) % 60) / 100 - 0.32)).applyMatrix4(M);
      fx.glow(B.x, B.y, B.z, 1.3 + Math.random() * 0.9, 0.75, 0.88, 1, 0.9); for (v.spark = Math.min(4, v.spark + 26 * dt); v.spark >= 1; v.spark--) fx.spark(B.x, B.y, B.z);
    }
  }

  pose(id) { return this.views.get(id)?.pose || null; }
  // A sausage along the hull, at least 14 px thick on screen. A direct hit on the nearest hull wins, then the closest miss.
  // reach: how many pixels beside a small boat still count as the boat. A finger needs more than a mouse.
  pick(ray, camera, reach = 14) {
    const px = 2 * Math.tan(camera.fov * Math.PI / 360) / (typeof innerHeight === 'number' && innerHeight || 768) / (camera.zoom || 1); let best = null, score = 1, near = Infinity;
    for (const v of this.views.values()) {
      const p = v.pose, H = v.H; if (!p.vis || /^(tow|clean|light):/.test(v.id)) continue;
      const big = H.size === 'L', l = (H.len - H.beam) / 2, sx = Math.sin(p.h) * l, sz = Math.cos(p.h) * l, y = p.y + (big ? p.top * 0.32 : H.len * 0.09), solid = Math.max(H.beam * 0.6 + 0.4, big ? p.top * 0.32 : 0);
      const d = Math.sqrt(ray.distanceSqToSegment(A.set(p.x - sx, y, p.z - sz), B.set(p.x + sx, y, p.z + sz), P)), far = P.sub(ray.origin).length();
      if (P.dot(ray.direction) <= 0) continue;
      if (d < solid) { if (far < near) { near = far; best = v.id; } } else if (near === Infinity) { const s = d / Math.max(solid, reach * px * far); if (s < score) { score = s; best = v.id; } }
    }
    return best;
  }
  preview(path) { this.fx.preview(path || null); }
  setQuality(q) { this.quality = q; this.fx.setQuality(q); if (this.boxes) this.boxes.castShadow = this.sails.mesh.castShadow = q > 0; }
  setReducedMotion(on) { this.reduced = !!on; this.fx.setReducedMotion(!!on); }
}
function range(a, count) { a.clearUpdateRanges(); a.addUpdateRange(0, count); a.needsUpdate = true; }
