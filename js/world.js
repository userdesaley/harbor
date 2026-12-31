// The place itself. Joins sky, water, land, buildings and life, and answers what the pointer touches.
import * as THREE from 'three';
import { BERTH, DOCKS, PIER_Y, PLOTS, PLOT_SIZE, QUAY } from './layout.js';
import { DOCKS as DOCK, FRONT } from './data.js';
import { FRONT_TEXT } from './content.js';
import { useFilm } from './gfx.js';
import { Sky } from './sky.js';
import { Water } from './water.js';
import { Terrain, groundHeight, shoreMap } from './terrain.js';
import { BERTH_BOX, Buildings, DEST_BOX, FINALE_SITE, berthBox } from './buildings.js';
import { Life } from './life.js';
import { Buoys } from './buoys.js';
import { Small } from './small.js';
import { Residents } from './residents.js';
import { Sights } from './sights.js';
import { Tempest } from './tempest.js';
import { Beacons } from './beacons.js';

const pause = () => new Promise(r => setTimeout(r, 0));

export class World {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; useFilm(renderer);
    this.sky = new Sky(scene, renderer); this.env = this.sky.env; this.ready = false; this.place = null; this.sel = null; this.q = 2;
    this.lastNow = null; this.lastSim = null; this.version = -1; this.frame = 0; this.openKey = ''; this.welcome = []; this.open = new Set(); this.quayDocks = false; this.mirror = true;
  }
  async init(onProgress = () => {}) {
    const T = this.terrain = new Terrain(this.scene), step = async (v, text) => { onProgress(v, text); await pause(); };
    await step(.05, 'Charting the coast'); T.build1();
    await step(.3, 'Planting trees'); T.build2(); await step(.5, 'Building the village'); T.finishVillage();
    await step(.6, 'Laying the quay'); T.build3(); T.finishQuay();
    await step(.75, 'Filling the bay'); this.water = new Water(this.scene, shoreMap());
    await step(.88, 'Opening the harbor'); this.buildings = new Buildings(this.scene); this.buildings.dockModel = (k, d, look) => T.dock(k, d, look);
    this.life = new Life(this.scene, T.beamAt, this.water.ripU, T.seats); this.sights = new Sights(this.scene); this.small = new Small(this.scene); this.tempest = new Tempest(this.scene); this.tempest.onCrash = (...a) => this.onCrash?.(...a); this.beacons = new Beacons(this.scene); this.residents = new Residents(this.scene); this.buoys = new Buoys(this.scene, this.life.lu); this.sights.onBoom = () => this.onBoom?.(); this.ready = true; this.setQuality(this.q); this.setReducedMotion(this.sky.reduced);
    this.setPlacement(this.place); this.setSelected(this.sel);
    await step(1, 'Ready');
  }

  update(dt, sim, camera, target) {
    const s = sim.s, now = s.now, jump = this.lastNow === null || sim !== this.lastSim || now < this.lastNow - .01 || now - this.lastNow > 45;
    const wx = sim.wx(), F = this.frame % 30 === 0 || jump ? (this.ahead = sim.forecast()) : this.ahead; let next = null, near = 0;
    if (F) for (let i = 0; i < F.length; i++) if (F[i].from > now) { const left = F[i].from - now; if (left < 180) { next = F[i].look; near = 1 - left / 180; } break; }
    this.sky.update(dt, now, wx ? wx.look : 'clear', next, near, jump, camera, target); this.lastNow = now; this.lastSim = sim;
    if (!this.ready) return; this.tempest.swell(s, this.env, this.sky); this.beacons.fog(this.fleet?.convoy, this.env, this.sky, camera.position.distanceTo(target));
    this.terrain.cull(target, this.sky.half);
    this.water.update(dt, this.env, this.sky.sun, target, this.sky.cur[5]);
    if (jump || this.version !== sim.version || this.frame % 12 === 0) { this.version = sim.version; this.sync(sim); }
    this.frame++;
    this.buildings.update(this.env); this.life.update(dt, this.env, sim, camera, this.renderer); this.sights.update(dt, this.env, sim); this.small.update(dt, this.env, this.spray); this.tempest.update(dt, this.env, sim, this.renderer, target); if (this.fleet) this.beacons.update(dt, this.env, this.fleet.convoy, this.fleet, this.renderer, s.lights); this.residents.update(dt, this.env, camera.position); this.buoys.update(dt, sim, this.env, camera);
    this.water.reflect(dt, this.renderer, camera, this.env, this.sky.sun);
  }
  // Redraws only what differs from the last look.
  sync(sim) {
    const s = sim.s, T = this.terrain, B = this.buildings, docks = T.setDocks(s.docks, s.dockWork, s.closed, s.hands ? s.hands.step : s.past ? 8 : -1), sites = B.sync(s);
    let free = ''; if (s.asks.length && !s.tomas) for (const z of ['S', 'M', 'L']) if (s.asks.some(a => a.size === z && (a.door || s.picks > 0))) free += sim.freeBerths(z).join() + ',';      // a sign on every berth that one of today's guests could have
    if (docks) { this.open.clear(); for (const d of s.docks) if (!s.closed.includes(d)) this.open.add(d); }
    const X = this.tempest, folk = this.life.folk; if (folk.walks !== this.walks) { this.walks = folk.walks; X.key = ''; } const storm = X.sync(s, folk);
    const dark = !!s.hands && s.hands.step < 5;                                    // no lamp burns on the quay before yours
    if (docks || sites || storm || free !== this.openKey || dark !== this.dark) {
      this.dark = dark; this.openKey = free; this.welcome.length = 0; const boards = [];
      for (const id of free.split(',')) { const b = BERTH[id]; if (!b) continue; const x = b.x + b.side * (b.w / 2 - .35), z = b.size === 'L' ? 14 : b.z - 1.4; this.welcome.push({ x, y: PIER_Y + 2.6, z, color: '#49b384', size: 1.5 }); for (const f of [1, -1]) boards.push({ x, y: PIER_Y + 1.35, z: z + f * .06, yaw: f > 0 ? 0 : Math.PI, w: 1.5, text: 'WELCOME' }); }
      const t = s.plots.findIndex(p => p && p.type === 'lighttower' && p.level); this.life.towerAt = t < 0 ? null : new THREE.Vector3(PLOTS[t].x + 2, QUAY.y + 27, PLOTS[t].z - 5);
      this.life.setLamps(X.lamps, dark || X.dark ? [] : T.lamps, T.dockLamps, dark ? [] : B.lamps); this.life.setFlags([...T.flags, ...T.dockFlags, ...B.flags], this.welcome); B.boards.set([...T.signs, ...T.dockSigns, ...B.signs, ...boards]); if (docks || sites) T.plants.set([...T.quayPlants, ...T.dockPlants, ...B.plants]);
      if (docks || sites) { this.setSelected(this.sel); if (this.place) this.setPlacement(this.place); }
    }
  }

  compile(camera) { if (this.ready) this.water.compile(this.renderer, camera); }

  groundHeight(x, z) { return groundHeight(x, z); }

  // Nearest of the simple boxes that stand for plots, docks, berths and destinations.
  pick(ray) {
    let best = Infinity, kind = '', id = null; const o = ray.origin, d = ray.direction, mode = this.place && this.place.mode;
    const box = (x0, y0, z0, x1, y1, z1, k, i) => {
      let a = 0, b = best;
      for (let ax = 0; ax < 3; ax++) { const p = ax === 0 ? o.x : ax === 1 ? o.y : o.z, v = ax === 0 ? d.x : ax === 1 ? d.y : d.z, lo = ax === 0 ? x0 : ax === 1 ? y0 : z0, hi = ax === 0 ? x1 : ax === 1 ? y1 : z1; if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return; continue; } let t0 = (lo - p) / v, t1 = (hi - p) / v; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; } if (t0 > a) a = t0; if (t1 < b) b = t1; if (a > b) return; }
      if (a < best) { best = a; kind = k; id = i; }
    };
    const w = PLOT_SIZE.w / 2, h = PLOT_SIZE.d / 2, Y = QUAY.y;
    if (mode !== 'dock') for (const p of PLOTS) { const top = mode ? 1 : Math.min(26, Math.max(1, this.ready ? this.buildings.top(p.id) : 1)); box(p.x - w, Y - 1, p.z - h, p.x + w, Y + .6, p.z + h, 'plot', p.id); if (top > 2) box(p.x - w * .8, Y, p.z - h * .85, p.x + w * .8, Y + top * .85, p.z + h * .5, 'plot', p.id); }
    if (mode === 'building') return kind ? { kind, id } : null;
    for (const q of DOCKS) {
      const open = this.open.has(q.id), hw = q.w / 2 + (open && mode !== 'dock' ? .4 : q.size === 'L' ? 16 : q.size === 'M' ? 20 : 12);
      box(q.x - hw, -1, -2, q.x + hw, PIER_Y + .4, q.len + 2, 'dock', q.id);
    }
    if (mode === 'dock') return kind ? { kind, id } : null;
    for (const [i, b, dock] of BERTH_BOX) if (this.open.has(dock)) box(b[0], b[1], b[2], b[3], b[4], b[5], 'berth', i);
    const f = FINALE_SITE; box(f.x - f.w / 2, Y - 1, f.z - f.d / 2, f.x + f.w / 2, Y + 3, f.z + f.d / 2, 'finale', null); const st = this.ready ? this.buildings.fin.top : 3; if (st > 4) box(f.x - 32, Y, f.z - 22, f.x + 32, Y + 12, f.z + 8, 'finale', null);
    for (const k in DEST_BOX) { const b = DEST_BOX[k]; if (b.r) { box(b.x - b.r * .9, -2, b.z - b.r * .9, b.x + b.r * .9, 3, b.z + b.r * .9, 'dest', k); box(b.x - b.r * .5, 0, b.z - b.r * .5, b.x + b.r * .5, b.top, b.z + b.r * .5, 'dest', k); } const r = b.row || b; if (r.w) box(r.x - r.w / 2, -2, r.z - r.d / 2, r.x + r.w / 2, r.top || 1, r.z + r.d / 2, 'dest', k); }
    if (this.ready) for (const P of this.buoys.list) { for (const b of P.at) if (b.k > .5) box(b.x - 3, -1, b.z - 3, b.x + 3, 6, b.z + 3, 'dest', P.dest); const b = P.black; if (b.k > .5) box(b.x - 3, -1, b.z - 3, b.x + 3, 9, b.z + 3, 'dest', P.dest); }      // a buoy stands for its place
    // hills, the quay and the islands hide what lies behind them
    if (!kind) return null; if (best > 30) for (let i = 1; i < 24; i++) { const t = best * i / 24, y = o.y + d.y * t; if (y < 72 && y > 3 && y < groundHeight(o.x + d.x * t, o.z + d.z * t) - 1.5) return null; }
    return kind === 'finale' ? { kind } : { kind, id };
  }
  // The docks in front of a plot. on = a building of this kind does something for the boats there.
  fronts(type, plot) {
    if (!this.lastSim || !FRONT_TEXT[type]) return []; const { good, bad } = this.lastSim.placement(type, plot), says = (list, d) => list.some(t => t.startsWith(DOCK[d].label));
    return Object.keys(FRONT).filter(d => FRONT[d].includes(plot)).map(dock => ({ plot, dock, on: says(good, dock) && !says(bad, dock) }));
  }
  // What a chosen plot helps, or what helps a chosen dock or berth.
  frontsOf(sel) {
    const P = this.lastSim?.s.plots; if (!P || !sel) return []; const of = i => P[i] ? this.fronts(P[i].type, i) : [];
    if (sel.kind === 'plot') return of(sel.id); const d = sel.kind === 'dock' ? sel.id : sel.kind === 'berth' ? BERTH[sel.id]?.dock : null; return d ? FRONT[d].flatMap(of).filter(f => f.dock === d && f.on) : [];
  }
  setPlacement(p) { this.place = p; if (this.ready) this.buildings.setPlacement(p, p ? (p.mode === 'building' && p.hover !== null && p.hover !== undefined ? this.fronts(p.type, p.hover) : []) : this.frontsOf(this.sel)); }
  setSelected(sel) { this.sel = sel; if (this.ready) this.buildings.setSelected(sel, this.frontsOf(sel)); }
  // mirror: whether the sea reflects the harbor; it costs the most and is the first thing to go
  setQuality(q, mirror = this.mirror) { this.q = q; this.mirror = mirror; this.sky.setQuality(q); if (this.ready) { this.water.setQuality(q, mirror); this.terrain.setQuality(q); this.life.setQuality(q); this.residents.setQuality(q); this.buoys.setQuality(q); this.tempest.setQuality(q); this.beacons.setQuality(q); } }
  setReducedMotion(on) { this.sky.setReducedMotion(on); if (this.ready) { this.life.setReducedMotion(on); this.sights.setReducedMotion(on); this.buoys.setReducedMotion(on); this.tempest.setReducedMotion(on); this.beacons.setReducedMotion(on); } }
  /* small things that happen by themselves: people wave, somebody can be heard, a fish jumps */
  wave(x, z, reach) { return this.ready ? this.life.folk.wave(x, z, reach) : 0; }
  around(x, z, reach) { return this.ready ? this.life.folk.around(x, z, reach) : []; }
  // A touch of the water: a ring, and a fish that jumps just there.
  ripple(x, z, size) { if (this.ready) this.small.ring(x, z, size); }
  leap(x, z, size) { return this.ready && this.small.jump(x, z, size); }
  jump(x, z, size) { const p = this.ready && Small.place(x, z); return !!p && this.small.jump(p.x, p.z, size); }
  // The resident who waits on the quay with a story (residents.js): who, whether she talks, the berth of the boat she came with, and, when not all of them come, who does.
  meet(who, talks, at, only) { if (this.ready) this.residents.meet(who, talks, at, only); }
  meetPoint(now) { return this.ready ? this.residents.point(now) : null; }
  hurry() { if (this.ready) this.residents.hurry(); }
  expect(who) { if (this.ready) this.residents.expect(who); }
  sightPoint(kind) { const s = this.lastSim?.s; return this.sights.point(kind, s?.sight, s ? s.now : 0); }
  focusPoint(sel) {
    const v = new THREE.Vector3(0, QUAY.y, 0); if (!sel) return v;
    if (sel.kind === 'plot') { const p = PLOTS[sel.id]; if (p) v.set(p.x, QUAY.y + 3, p.z + 4); }
    else if (sel.kind === 'dock') { const d = DOCKS.find(q => q.id === sel.id); if (d) v.set(d.x, PIER_Y, d.len / 2); }
    else if (sel.kind === 'berth') { const b = berthBox(BERTH[sel.id]); if (b) v.set((b[0] + b[3]) / 2, 1, (b[2] + b[5]) / 2); }
    else if (sel.kind === 'finale') v.set(FINALE_SITE.x, QUAY.y + 8, FINALE_SITE.z);
    else if (sel.kind === 'dest') { const b = DEST_BOX[sel.id]; if (b) { const r = b.row; if (r) v.set(b.x + (r.x - b.x) * .35, 4, b.z + (r.z - b.z) * .35); else v.set(b.x, 2, b.z); } }
    return v;
  }
}
