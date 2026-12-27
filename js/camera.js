// The camera: turn, move, zoom to the cursor, glide to a place, follow a boat, ride along.
// Angles: yaw 0 = camera out at sea looking at the land, pitch = height above the horizon.
import * as THREE from 'three';

const LIMIT = { x0: -520, x1: 520, z0: -140, z1: 800, d0: 14, d1: 720, p0: 0.05, p1: 1.5 };
const clamp = THREE.MathUtils.clamp;
const HOME = { x: 0, y: 4, z: 8, yaw: 0.5, pitch: 0.24, dist: 135 }, HIGH = { x: 0, y: 2, z: 30, yaw: 0.3, pitch: 0.85, dist: 250 };
// The usual angle at a distance: low and close to the water near by, high enough to see over things from far away. Zooming follows it and keeps what the player tilted on top.
const lean = d => { const k = clamp(Math.log(d / 30) / Math.log(12), 0, 1.25); return 0.15 + k * k * 0.22 + k * 0.01; };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

const vA = new THREE.Vector3(), vB = new THREE.Vector3();

export class CameraRig {
  constructor(camera, dom) {
    this.camera = camera; this.dom = dom;
    this.target = new THREE.Vector3(HOME.x, HOME.y, HOME.z);
    this.now = { ...HOME }; this.goal = { ...HOME };
    this.moveKeys = { forward: 0, right: 0, turn: 0, tilt: 0, zoom: 0 };
    this.groundHeight = null;      // (x, z) => metres, set once the world exists
    this.invert = false; this.reduced = false; this.enabled = true; this.idle = false;
    this.dragged = false;          // true when the last press moved the camera, so it was not a click
    this.onFollowEnd = null;       // called when the player's own input ends following or riding
    this.w = 1; this.h = 1; this.inset = 0; this.insetGoal = 0; this.insetDrawn = 0;
    this.glide = null; this.saved = null; this.low = null; this.getPoint = null; this.getPose = null;
    this.track = null;             // { at, left, x, z }: a moving thing that was just looked at
    this.look = { yaw: 0, pitch: 0, dist: 1 }; this.lead = { x: 0, z: 0, on: false };
    this.pointers = new Map(); this.pinch = 0; this.pressX = 0; this.pressY = 0;
    dom.addEventListener('pointerdown', e => this.press(e));
    dom.addEventListener('pointermove', e => this.drag(e));
    dom.addEventListener('pointerup', e => this.release(e));
    dom.addEventListener('pointercancel', e => this.release(e));
    dom.addEventListener('wheel', e => { e.preventDefault(); this.wheel(e); }, { passive: false });
  }

  resize(w, h) {
    this.w = Math.max(1, w); this.h = Math.max(1, h);
    this.camera.aspect = this.w / this.h; this.insetDrawn = NaN; this.applyInset();
  }
  // Pixels covered at the bottom and at the top of the screen: the view shifts so that its centre lies in the middle of the rest.
  setInset(bottom, top = 0) { this.insetGoal = (bottom - top) / 2; this.free = Math.max(80, this.h - bottom - top); if (this.reduced) this.inset = this.insetGoal; }
  applyInset() {
    const y = Math.abs(this.inset) < 0.5 ? 0 : Math.round(this.inset);
    if (y === this.insetDrawn) return;
    this.insetDrawn = y;
    if (y) this.camera.setViewOffset(this.w, this.h, 0, y, this.w, this.h); else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  // --- mouse and touch
  press(e) {
    if (!this.enabled) return;
    if (this.pointers.size === 0) this.dragged = false;
    this.pressX = e.clientX; this.pressY = e.clientY;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button, shift: e.shiftKey });
    try { this.dom.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    if (this.pointers.size === 2) { this.pinch = this.spread(); this.dragged = true; }
  }
  release(e) { this.pointers.delete(e.pointerId); if (this.pointers.size === 2) this.pinch = this.spread(); }
  spread() { const [a, b] = [...this.pointers.values()]; return Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)); }
  drag(e) {
    const p = this.pointers.get(e.pointerId); if (!p || !this.enabled) return;
    if (!this.dragged) {
      if (Math.hypot(e.clientX - this.pressX, e.clientY - this.pressY) < 5) return;
      this.dragged = true; p.x = e.clientX; p.y = e.clientY; return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (this.pointers.size >= 2) {
      const s = this.spread(), k = this.pointers.size; this.zoomBy(this.pinch / s); this.pinch = s;
      this.pan(dx / k, dy / k);
    } else if (p.button === 2 || p.button === 1 || p.shift) this.pan(dx, dy);
    else this.turn(dx * -0.0052, dy * 0.0042);
  }
  wheel(e) {
    if (!this.enabled) return;
    const unit = e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 300 : 1;
    const f = Math.exp(clamp(e.deltaY * unit, -240, 240) * 0.0014);
    this.zoomBy(f, e.clientX, e.clientY);
  }

  stop() { this.glide = this.track = null; this.saved = null; this.idle = false; }
  turn(yaw, pitch) {
    const s = this.invert ? -1 : 1;
    if (this.getPose) { this.look.yaw = wrap(this.look.yaw - yaw * s); this.look.pitch = clamp(this.look.pitch + pitch * s, -0.6, 0.7); return; }
    this.stop(); this.goal.yaw += yaw * s; this.goal.pitch = clamp(this.goal.pitch + pitch * s, LIMIT.p0, LIMIT.p1);
  }
  pan(dx, dy) {
    this.stop(); this.endFollow();
    const g = this.goal, m = 2 * g.dist * Math.tan(this.camera.fov * Math.PI / 360) / this.h;
    this.shift(-dx * m, dy * m / Math.max(0.35, Math.sin(g.pitch)));
  }
  // right and forward in metres, relative to the view
  shift(right, forward) {
    const g = this.goal, s = Math.sin(g.yaw), c = Math.cos(g.yaw);
    g.x = clamp(g.x + c * right - s * forward, LIMIT.x0, LIMIT.x1); g.z = clamp(g.z - s * right - c * forward, LIMIT.z0, LIMIT.z1);
  }
  zoomBy(f, px = null, py = null) {
    if (this.getPose) { this.look.dist = clamp(this.look.dist * f, 0.6, 4); return; }
    this.stop();
    const g = this.goal, d = clamp(g.dist * f, LIMIT.d0, LIMIT.d1), k = 1 - d / g.dist;
    if (px !== null && !this.getPoint) {
      // Move towards the point of the ground under the cursor, so it stays under the cursor.
      vA.set(px / this.w * 2 - 1, 1 - py / this.h * 2, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
      if (vA.y < -0.02) {
        const t = (g.y - this.camera.position.y) / vA.y, x = this.camera.position.x + vA.x * t, z = this.camera.position.z + vA.z * t;
        if (Math.hypot(x - g.x, z - g.z) < g.dist * 2.5) {
          g.x = clamp(g.x + (x - g.x) * k, LIMIT.x0, LIMIT.x1); g.z = clamp(g.z + (z - g.z) * k, LIMIT.z0, LIMIT.z1);
        }
      }
    }
    g.pitch = clamp(g.pitch + lean(d) - lean(g.dist), LIMIT.p0, LIMIT.p1); g.dist = d;
  }

  // --- requests from the game
  glideTo(to, seconds) {
    if (this.getPose) this.leaveRide();
    if (this.reduced || seconds <= 0) { Object.assign(this.goal, to); Object.assign(this.now, this.goal); this.glide = null; return; }
    const end = { ...this.goal, ...to }; end.yaw = this.now.yaw + wrap(end.yaw - this.now.yaw);
    this.glide = { from: { ...this.now }, to: end, t: 0, seconds };
  }
  // getPoint, for things that move: the view arrives where the thing is by then and stays with it for a second more.
  focus(point, distance, seconds = 0.8, getPoint = null) {
    this.idle = false; this.saved = null;
    if (this.getPoint) this.endFollow();
    this.glideTo({ x: clamp(point.x, LIMIT.x0, LIMIT.x1), z: clamp(point.z, LIMIT.z0, LIMIT.z1), y: clamp(point.y || 0, 0, 40),
      dist: clamp(distance || this.goal.dist, LIMIT.d0, LIMIT.d1), pitch: clamp(this.goal.pitch + lean(distance || this.goal.dist) - lean(this.goal.dist), 0.24, 1.1) }, seconds);
    this.track = getPoint && { at: getPoint, left: seconds + 1 };
  }
  // getPoint() returns { x, y, z } or null while the boat cannot be seen; follow(null) stops.
  follow(getPoint) {
    this.idle = false; if (getPoint && this.getPose) this.leaveRide();
    this.getPoint = getPoint || null;
    this.track = null; this.lead.on = false;
    if (getPoint) { this.glide = null; this.saved = null; this.goal.dist = Math.min(this.goal.dist, 120); }
  }
  // getPose() returns { x, y, z, h, top } or null; ride(null) stops.
  ride(getPose) {
    if (getPose) { this.idle = false; this.glide = this.track = null; this.getPoint = null; this.getPose = getPose; this.look.yaw = this.look.pitch = 0; this.look.dist = 1; }
    else if (this.getPose) this.leaveRide();
  }
  leaveRide() {
    this.getPose = null;
    const n = this.now, p = this.camera.position;
    n.x = this.target.x; n.y = this.target.y; n.z = this.target.z;
    vA.copy(p).sub(this.target); n.dist = clamp(vA.length(), LIMIT.d0, LIMIT.d1);
    n.yaw = Math.atan2(vA.x, vA.z); n.pitch = clamp(Math.asin(clamp(vA.y / (vA.length() || 1), -1, 1)), 0.15, LIMIT.p1);
    Object.assign(this.goal, n); this.goal.dist = Math.max(60, n.dist); this.goal.pitch = Math.max(0.3, n.pitch);
  }
  endFollow() {
    if (!this.getPoint && !this.getPose) return;
    if (this.getPose) this.leaveRide(); this.getPoint = null;
    this.onFollowEnd?.();
  }
  // A high view of the area { x0, x1, z0, z1 } for choosing a building site, fitted to the part of the screen that no panel covers.
  // Switching it off returns to the old view unless the player moved.
  overview(on, area) {
    this.idle = false;
    if (on) {
      if (this.saved) return;
      this.endFollow();
      const keep = { ...this.goal }, pitch = 0.92, px = this.h / (2 * Math.tan(this.camera.fov * Math.PI / 360));                     // pixels of one metre at one metre
      const dist = Math.max((area.x1 - area.x0) * px / this.w, (area.z1 - area.z0) * Math.sin(pitch) * px / (this.free || this.h)) * 1.12;
      this.glideTo({ x: (area.x0 + area.x1) / 2, y: 2, z: (area.z0 + area.z1) / 2, yaw: 0, pitch, dist: clamp(dist, 200, LIMIT.d1) }, 0.8); this.saved = keep;
    } else if (this.saved) { const to = this.saved; this.saved = null; this.glideTo(to, 0.8); }
  }
  home() { this.idle = false; this.saved = null; this.endFollow(); this.glideTo({ ...HOME }, 0.9); }
  // The harbor from high above; the same key leads back.
  above() {
    if (this.getPose || this.saved) return; this.idle = false; this.endFollow();
    if (this.low && this.goal.pitch > 0.7) { this.glideTo(this.low, 0.9); this.low = null; } else { this.low = { ...this.goal }; this.glideTo({ ...HIGH }, 0.9); }
  }

  update(dt) {
    const g = this.goal, n = this.now, k = this.moveKeys;
    if (this.enabled) {
      if (k.forward || k.right) { this.stop(); this.endFollow(); const v = (22 + g.dist * 0.75) * dt; this.shift(k.right * v, k.forward * v); }
      if (k.turn || k.tilt) this.turn(k.turn * 1.5 * dt * (this.invert ? -1 : 1), k.tilt * 0.9 * dt * (this.invert ? -1 : 1));
      if (k.zoom) this.zoomBy(Math.exp(k.zoom * 1.3 * dt));
    }
    if (this.inset !== this.insetGoal) { this.inset += (this.insetGoal - this.inset) * (1 - Math.exp(-dt * 10)); if (Math.abs(this.inset - this.insetGoal) < 0.6) this.inset = this.insetGoal; }
    this.applyInset();
    if (this.getPose && this.rideUpdate(dt)) return;

    const T = this.track;
    if (T) {
      const p = T.at(); T.left -= dt;
      if (!p || T.left <= 0) this.track = null;
      else { const o = this.glide ? this.glide.to : g; o.x = clamp(p.x, LIMIT.x0, LIMIT.x1); o.z = clamp(p.z, LIMIT.z0, LIMIT.z1); }
    }
    if (this.glide) {
      const G = this.glide; G.t = Math.min(1, G.t + dt / G.seconds);
      const e = G.t * G.t * (3 - 2 * G.t), a = G.from, b = G.to;
      n.x = a.x + (b.x - a.x) * e; n.y = a.y + (b.y - a.y) * e; n.z = a.z + (b.z - a.z) * e;
      n.yaw = a.yaw + (b.yaw - a.yaw) * e; n.pitch = a.pitch + (b.pitch - a.pitch) * e; n.dist = a.dist + (b.dist - a.dist) * e;
      g.x = n.x; g.y = n.y; g.z = n.z; g.yaw = n.yaw; g.pitch = n.pitch; g.dist = n.dist;
      if (G.t >= 1) this.glide = null;
    } else {
      if (this.idle && !this.reduced) g.yaw += dt * 0.025;
      if (this.getPoint) {
        // The view first moves exactly as the boat did; only what is left over is smoothed, so a fast boat does not shake.
        const p = this.getPoint(), L = this.lead;
        if (p) { if (L.on && Math.hypot(p.x - L.x, p.z - L.z) < 40) { n.x += p.x - L.x; n.z += p.z - L.z; } L.x = p.x; L.z = p.z; g.x = p.x; g.y = Math.max(0, p.y) + 1; g.z = p.z; }
        L.on = !!p;
      }
      const a = 1 - Math.exp(-dt * 13), b = this.getPoint ? 1 - Math.exp(-dt * 8) : a;
      n.x += (g.x - n.x) * b; n.y += (g.y - n.y) * b; n.z += (g.z - n.z) * b;
      n.yaw += (g.yaw - n.yaw) * a; n.pitch += (g.pitch - n.pitch) * a; n.dist += (g.dist - n.dist) * a;
    }
    this.target.set(n.x, n.y, n.z);
    const c = Math.cos(n.pitch) * n.dist, p = this.camera.position;
    p.set(n.x + Math.sin(n.yaw) * c, n.y + Math.sin(n.pitch) * n.dist, n.z + Math.cos(n.yaw) * c);
    this.aboveGround(p); this.camera.lookAt(this.target);
  }
  aboveGround(p) { const y = this.groundHeight ? this.groundHeight(p.x, p.z) : 0; p.y = Math.max(p.y, (y > 0 ? y : 0) + 3); }

  rideUpdate(dt) {
    const o = this.getPose(); if (!o) { this.endFollow(); return false; }
    const top = o.top || 4, L = this.look, a = o.h + L.yaw, p = this.camera.position, lead = this.lead, S = o.stand;
    if (S) {                                                                      // a big ship: from beside the bridge, looking forward over her deck; zooming out steps back
      const s = Math.sin(o.h), c = Math.cos(o.h), back = (L.dist - 1) * 26;
      vA.set(o.x + s * S[2] + c * S[0] - Math.sin(a) * back, o.y + S[1] + (L.dist - 1) * 6, o.z + c * S[2] - s * S[0] - Math.cos(a) * back);
      vB.set(vA.x + Math.sin(a) * 40, vA.y - 8 + L.pitch * 40, vA.z + Math.cos(a) * 40);
    } else {
      const back = (5 + top * 1.7) * L.dist;
      vA.set(o.x - Math.sin(a) * back, o.y + top * 0.85 + 1.6 + (L.dist - 1) * 3, o.z - Math.cos(a) * back);
      vB.set(o.x + Math.sin(a) * 30, o.y + top * 0.6 + L.pitch * 30, o.z + Math.cos(a) * 30);
    }
    if (lead.on && Math.hypot(o.x - lead.x, o.z - lead.z) < 40) { p.x += o.x - lead.x; p.z += o.z - lead.z; } lead.x = o.x; lead.z = o.z; lead.on = true;
    const jump = p.distanceToSquared(vA) > 90000;
    p.lerp(vA, jump || this.reduced ? 1 : 1 - Math.exp(-dt * 7)); this.aboveGround(p);
    this.target.set(o.x, o.y, o.z); this.camera.lookAt(vB);
    return true;
  }
}
