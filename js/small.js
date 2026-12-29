// Small things that happen in the water by themselves: a fish that jumps in the basin, with a few drops and a ring that runs out. One at a time, made once and hidden in between.
import * as THREE from 'three';
import { DOCKS } from './layout.js';
import { Kit } from './terrain.js';
import { landMaterial } from './sky.js';
import { waveHeight } from './waves.js';

const PI = Math.PI, AIR = 0.95, RINGS = 6, RING = 2.6;                                // seconds in the air, rings on the water at the same time, and how long they last

export class Small {
  constructor(scene) {
    const k = new Kit(), top = '#5f7f8c', low = '#e3ebea'; k.ball(1, top, 0, 0, 0, { seg: 10, rings: 7, sx: .1, sy: .16, sz: .42 }); k.ball(1, low, 0, -.05, .04, { seg: 8, rings: 5, sx: .09, sy: .13, sz: .34 });
    for (const s of [-1, 1]) k.ball(1, top, 0, s * .1, -.5, { seg: 5, rings: 4, sx: .02, sy: .13, sz: .1, rx: s * .5 }); k.ball(1, top, 0, .16, 0, { seg: 5, rings: 4, sx: .02, sy: .08, sz: .13 });
    this.fish = new THREE.Mesh(k.bake(), landMaterial({})); this.fish.visible = false; this.fish.frustumCulled = false; this.fish.rotation.order = 'YXZ'; scene.add(this.fish);
    const g = new THREE.RingGeometry(.86, 1, 28).rotateX(-PI / 2); this.rings = Array.from({ length: RINGS }, () => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#dfeef2', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.renderOrder = 4; scene.add(m); return { m, t: RING, size: 1 }; });
    this.t = -1; this.next = 0; this.from = { x: 0, z: 0, h: 0, len: 1.6, up: 1 }; this.size = 1; this.drops = null;
  }
  // Free water near a point of the harbor, away from the docks, or null.
  static place(x, z, rnd = Math.random) {
    for (let i = 0; i < 12; i++) { const px = x + (rnd() - .5) * 44, pz = Math.max(7, z + (rnd() - .5) * 36); if (pz < 90 && Math.abs(px) < 330 && !DOCKS.some(d => Math.abs(px - d.x) < d.w / 2 + 11 && pz < d.len + 8)) return { x: px, z: pz }; } return null;
  }
  // size: seen from far away it is a bigger fish.
  jump(x, z, size = 1) { if (this.t >= 0) return false; this.from = { x, z, h: Math.random() * PI * 2, len: 1.5 * size, up: 1.25 * size }; this.size = size; this.t = 0; this.wet = 0; return true; }
  ring(x, z, size = this.size) { const r = this.rings[this.next++ % RINGS]; r.t = 0; r.size = size; r.m.position.set(x, 0, z); r.m.visible = true; }
  // spray(x, y, z, vx, vy, vz, size): a drop of water.
  update(dt, env, spray) {
    const t = env.time, F = this.from;
    if (this.t >= 0) {
      this.t += dt; const u = Math.min(1, this.t / AIR), dx = Math.sin(F.h) * F.len * (u - .5), dz = Math.cos(F.h) * F.len * (u - .5), x = F.x + dx, z = F.z + dz, sea = waveHeight(x, z, t, env.amp), y = sea - .35 + 4 * u * (1 - u) * (F.up + .35), m = this.fish;
      m.visible = true; m.position.set(x, y, z); m.rotation.set((u - .5) * 2.1, F.h, Math.sin(u * 9) * .25); m.scale.setScalar(this.size);
      if (this.wet < 1 && u > .08 || this.wet < 2 && u > .9) { this.wet++; this.ring(x, z); for (let i = 0; i < 7; i++) { const a = Math.random() * PI * 2; spray?.(x, sea + .1, z, Math.cos(a) * .7, 1.2 + Math.random() * 1.3, Math.sin(a) * .7, .1 * this.size); } this.onSplash?.(x, z, this.wet); }
      if (u >= 1) { this.t = -1; m.visible = false; }
    }
    for (const r of this.rings) if (r.t < RING) { r.t += dt; const k = Math.min(1, r.t / RING); r.m.scale.setScalar((.3 + k * 2.6) * r.size); r.m.position.y = waveHeight(r.m.position.x, r.m.position.z, t, env.amp) + .06; r.m.material.opacity = .55 * (1 - k) * (1 - k) * (1 - env.night * .7); if (k >= 1) r.m.visible = false; }
  }
}
