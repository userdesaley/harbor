// You at the wheel: takes the keys, moves the boat through begin.js, and draws the rings and the arrow that show the way.
import * as THREE from 'three';
import { DOCKS, HULLS } from './layout.js';
import { berthPose } from './nav.js';
import { groundHeight } from './terrain.js';
import { Helm, JOBS, NOTES } from './begin.js';
import { HIT, ROUTES, tankOf } from './data.js';
import { Tow } from './tow.js';

const GOLD = new THREE.Color('#ffd24a'), GREEN = new THREE.Color('#5fe08a');

export class Wheel {
  constructor(scene, app) {
    this.app = app; this.keys = { go: 0, turn: 0 }; this.pads = { go: 0, turn: 0 }; this.H = null; this.others = []; this.time = 0; this.now = { go: 0, turn: 0 }; this.bump = -1;
    const basic = o => new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, fog: false, toneMapped: false, ...o });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 48).rotateX(Math.PI / 2), basic({ opacity: 0.95 }));
    const wall = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0), n = wall.attributes.position.count, c = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = wall.attributes.position.getY(i) > 0.5 ? 0 : 0.45; }
    wall.setAttribute('color', new THREE.BufferAttribute(c, 4));
    this.wall = new THREE.Mesh(wall, basic({ vertexColors: true, depthWrite: false, side: THREE.DoubleSide }));
    const s = new THREE.Shape(); s.moveTo(0, 2.2); s.lineTo(1.5, 0); s.lineTo(0.55, 0); s.lineTo(0.55, -1.8); s.lineTo(-0.55, -1.8); s.lineTo(-0.55, 0); s.lineTo(-1.5, 0); s.closePath();
    this.arrow = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false }).rotateX(Math.PI / 2), basic({ opacity: 0.95 }));   // the point looks along +z
    this.group = new THREE.Group(); this.group.add(this.ring, this.wall, this.arrow); this.group.visible = false; for (const m of this.group.children) m.frustumCulled = false; scene.add(this.group);
  }
  get on() { return !!this.H; }

  // In the beginning: one of the first trips on Sandpiper. Later: an ordinary trip of a small boat without a skipper.
  start(job) { const { sim, ui } = this.app; return sim.sail(job) ? this.go(sim.s.boats[0], job, null) : ui.refuse(sim.whyNotSail(job)); }
  take(id, route) { const { sim, ui } = this.app; return sim.steer(id, route) ? this.go(sim.boat(id), sim.helm.job, route) : ui.refuse(sim.whyNotSteer(id, route)); }
  // The piers as they stand now, with the short ones between the berths.
  piers() { const s = this.app.sim.s; return DOCKS.filter(d => s.docks.includes(d.id)).map(d => ({ x: d.x, hw: d.w / 2, len: d.len, finger: d.size === 'L' || s.closed.includes(d.id) ? null : { half: d.w / 2 + (d.size === 'M' ? 8 : 5.5), z: (d.slots[0] + d.slots[1]) / 2 } })); }
  go(b, job, route) {
    const { app } = this, { sim } = app, own = !!route; this.own = own;
    this.H = new Helm(job, b.berth, berthPose(b.berth, b.type), groundHeight, (sim.s.hands?.step ?? 8) > 5, own ? { type: b.type, piers: this.piers(), fuel: b.fuel, use: sim._fuelUse(b, route), leak: tankOf(b) * HIT.wheel.leak, bend: HIT.wheel.slow } : {}); if (own) this.label = ROUTES[route].label;
    sim.helm.pose = { x: this.H.x, z: this.H.z, h: this.H.h, v: 0 }; this.keys.go = this.keys.turn = this.pads.go = this.pads.turn = 0; this.bump = -1;
    app.select(null); app.ui.closeDrawer(false); app.setSpeed(1); app.cam.stop(); this.pose = { x: 0, y: 0, z: 0, h: this.H.h, top: 4 };
    this.ride(); app.play('horn'); app.ui.dirty = true; return true;
  }
  // Puts the view back behind the boat, also after the player has looked around.
  ride() { const { app } = this; if (!this.H) return; app.cam.stop(); app.following = false; app.riding = true; app.cam.ride(() => this.H && this.eye()); app.cam.look.dist = 2.3; app.ui.dirty = true; }
  // The camera turns a little later than the boat, and stands still while she backs out.
  eye() { const p = this.app.fleet.pose(this.app.sim.helm?.boat); if (!p) return null; const o = this.pose; o.x = p.x; o.z = p.z; o.y = 0; return o; }
  // The levers in the middle: when the phone is put away nobody holds them.
  rest() { this.pads.go = this.pads.turn = 0; this.app.ui.dirty = true; }
  stop() { this.H = this.T = null; this.group.visible = false; this.app.stopFollow(); }
  // A tug comes, takes her on a rope and brings her in. skip: straight to the dock.
  tow() {
    const { app } = this, H = this.H; if (!H || this.T || H.phase === 'done') return; const b = app.sim.boat(app.sim.helm.boat); app.sim.callTug(); H.phase = 'tow'; H.v = 0; this.T = new Tow(b.type, b.berth, H.x, H.z, H.h); app.sim.helm.pose.tow = this.T.tug; app.play('horn'); this.ride(); app.ui.dirty = true;
  }
  skip() {
    const { app } = this; if (!this.H) return; app.setSpeed(1); const calm = this.H.hearts; const { reached, used } = this.H; this.stop(); app.sim.land({ hearts: calm, towed: true, reached, used });
  }

  update(dt) {
    const { app } = this, { sim } = app; this.time += dt;
    if (this.H && app.ui.finger && app.riding && !app.cam.pointers.size) { const L = app.cam.look, k = Math.exp(-dt * 1.8); L.yaw *= k; L.pitch *= k; }          // a finger that looked around lets go: the view goes back behind the boat
    if (!this.H) return; if (!sim.helm) return this.stop();                          // another harbor was loaded
    if (!sim.speed || app.ui.dialogOpen()) return;
    if (this.T) {
      const T = this.T, H = this.H, q = sim.helm.pose, o = this.pose, was = T.t < 0; this.group.visible = false; T.step(dt * sim.speed); q.x = H.x = T.x; q.z = H.z = T.z; q.h = H.h = T.h; q.v = H.v = T.t < 0 ? 0 : T.v; if (was && T.t >= 0) app.ui.dirty = true;
      o.h += Math.atan2(Math.sin(H.h - o.h), Math.cos(H.h - o.h)) * (1 - Math.exp(-dt * 2)); if (T.done) this.skip(); return;
    }
    const H = this.H, k = this.now, others = this.others; k.go = this.keys.go || this.pads.go; k.turn = this.keys.turn || this.pads.turn; others.length = 0;
    for (const v of sim.s.visitors) { const p = app.fleet.pose(v.id); if (p && p.vis) others.push({ x: p.x, z: p.z, h: p.h, len: HULLS[v.type].len, beam: HULLS[v.type].beam }); }
    for (const b of sim.s.boats) if (b.id !== sim.helm.boat) { const p = app.fleet.pose(b.id); if (p && p.vis) others.push({ x: p.x, z: p.z, h: p.h, len: HULLS[b.type].len, beam: HULLS[b.type].beam }); }
    for (const o of sim.hazards()) others.push(o);
    let ev = ''; for (let i = 0; i < 2 && ev !== 'done'; i++) ev = H.step(dt / 2, k, others) || ev;
    const q = sim.helm.pose; q.x = H.x; q.z = H.z; q.h = H.h; q.v = H.v;
    const o = this.pose, d = Math.atan2(Math.sin(H.h - o.h), Math.cos(H.h - o.h)); o.h += d * (1 - Math.exp(-dt * (H.phase === 'launch' ? 1.6 : 3.2)));
    if (ev === 'ring' || ev === 'full') app.play('find');
    if (ev === 'full') app.ui.toast('The net is full. Bring her home.'); else if (ev === 'free') app.ui.toast(app.ui.finger ? NOTES.levers : NOTES.free); else if (ev === 'dry') { app.play('error'); app.ui.toast(NOTES.dry, true); }
    else if (ev === 'bump') { app.play('error'); app.phone?.buzz(60); this.bump = (this.bump + 1) % NOTES.bump.length; app.ui.toast(H.struck ? `${NOTES.hit[H.struck]}${this.own ? `${NOTES.hurt[H.struck]} You will be paid less for this trip.` : ''}` : NOTES.bump[this.bump], true); }
    else if (ev === 'moored') app.play('horn');
    if (ev === 'bump' && this.own && !H.hearts) { app.ui.toast(NOTES.wreck, true); this.tow(); }            // the third hard hit ends the trip; not while learning
    if (ev) app.ui.dirty = true;
    if (ev === 'done') { const { hearts, reached, used } = H; this.stop(); sim.land({ hearts, reached, used }); return; }
    this.draw();
  }
  draw() {
    const H = this.H, T = H.target(), g = this.group, pulse = this.app.settings.reduce ? 0 : Math.sin(this.time * 3), col = T.berth ? GREEN : GOLD; g.visible = !this.app.photo;
    const r = T.r * (1 + 0.025 * pulse); this.ring.position.set(T.x, 1.3, T.z); this.ring.scale.set(r, r, r); this.wall.position.set(T.x, 0.2, T.z); this.wall.scale.set(r, T.berth ? 6 : 13, r);
    for (const m of [this.ring, this.wall, this.arrow]) m.material.color.copy(col);
    const a = this.arrow, w = H.waypoint(); a.visible = H.phase === 'sail' && Math.hypot(T.x - H.x, T.z - H.z) > T.r * 0.7; a.position.set(H.x, 6.2 + pulse * 0.2, H.z); a.rotation.y = Math.atan2(w.x - H.x, w.z - H.z);
  }
  // What the panel shows.
  info() {
    const H = this.H, T = H.target(), J = JOBS[H.job], d = Math.hypot(T.x - H.x, T.z - H.z);
    const text = this.T ? this.T.t < 0 ? 'The tug is on its way to you' : 'The tug pulls you home' : H.phase === 'dry' ? 'Out of fuel. Call a tug.' : H.phase === 'launch' ? this.own ? 'She backs out of her berth' : 'Tomas pushes you off' : H.phase !== 'sail' ? 'Home' : T.berth ? (d < 40 + 3 * Math.abs(H.v) ? 'Slowly now. Touch the green ring to dock' : 'Back to the dock') : T.hold ? (d < T.r ? (Math.abs(H.v) < 3 ? 'The net is filling' : 'Slow down and stop here') : 'To the fishing spot') : H.i + 1 === H.pts.length ? 'Back through the harbor entrance' : H.i ? J.text : 'Out through the harbor entrance';
    return { label: J.label, text, left: Math.max(0, Math.round((d - T.r) / 5) * 5), hearts: this.own ? H.hearts : null, speed: Math.round(Math.abs(H.v) * 1.94), hold: T.hold ? H.hold / T.hold : null, fuel: this.own ? Math.round(H.left) : null, low: this.own && H.left < H.need * 1.3, dry: H.phase === 'dry', towed: !!this.T };
  }
}
