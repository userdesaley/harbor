// Starts the game, connects the modules and runs the frame loop.
// Every other module is loaded here on purpose, so that one broken file gives a readable message instead of an empty page.
let tr = t => t;                                                        // the language, once it is loaded
const fail = (title, text) => window.harborFail ? window.harborFail(tr(title), tr(text), tr('Reload the page')) : (document.body.textContent = tr(title));
const URL_HELP = 'http://localhost/AIgames/harbor/';
const DEFAULTS = { quality: 'auto', master: 0.7, music: 0.5, ambience: 0.6, effects: 0.8, scale: 100, reduce: false, autoPause: true, invert: false, fastNights: true, talk: true, glide: true, full: true, held: 'any' };
const SAVE_EVERY = 15, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function openStorage() {
  try { const s = window.localStorage, k = 'harbor-test'; s.setItem(k, '1'); s.removeItem(k); return s; } catch { return null; }
}
function readSettings(storage) {
  const out = { ...DEFAULTS, reduce: matchMedia('(prefers-reduced-motion: reduce)').matches };
  try {
    const got = JSON.parse(storage?.getItem('harbor-settings') || '{}');
    for (const k in DEFAULTS) if (got && typeof got[k] === typeof DEFAULTS[k]) out[k] = got[k];
  } catch { /* unreadable settings: use the defaults */ }
  if (!['auto', 'low', 'medium', 'high'].includes(out.quality)) out.quality = 'auto';
  if (![90, 100, 115, 130].includes(out.scale)) out.scale = 100; if (!['any', 'flat', 'tall'].includes(out.held)) out.held = 'any';
  for (const k of ['master', 'music', 'ambience', 'effects']) out[k] = Math.min(1, Math.max(0, out[k]));
  return out;
}

// Stand-ins for a part of the picture or the sound that could not start. The rules and the panels go on without it.
const none = () => null;
const noWorld = (THREE, layout) => ({
  env: { time: 0, amp: 0.5, windX: 0, windZ: 1, wind: 0.2, night: 0, light: 1, sunDir: new THREE.Vector3(0.4, 0.8, 0.4), fogColor: new THREE.Color(0x9fc0cc), look: 'clear', rain: 0, lightning: 0 },
  update(dt) { this.env.time += dt; }, groundHeight: (x, z) => z < 0 ? 2.3 : -12, pick: none, setPlacement: none, setSelected: none, setQuality: none, setReducedMotion: none,
  focusPoint(sel) {
    const p = sel.kind === 'plot' ? layout.PLOTS[sel.id] : sel.kind === 'dock' ? layout.DOCKS.find(d => d.id === sel.id) : sel.kind === 'berth' ? layout.BERTH[sel.id] : null;
    const slot = sel.kind === 'dest' ? layout.DESTS[sel.id]?.slots[0] : null;
    return new THREE.Vector3(p ? p.x : slot ? slot[0] : 295, 2, p ? (sel.kind === 'dock' ? 30 : p.z) : slot ? slot[1] : -35);
  },
});
// A flat sea, the quay and daylight, so that the boats can still be seen and sent.
function plainScene(THREE, scene) {
  scene.clear(); scene.background = new THREE.Color(0xa9c6cd); scene.add(new THREE.HemisphereLight(0xffffff, 0x6d8a90, 2.6));
  const box = (w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color })); m.position.set(x, y, z); scene.add(m); };
  box(6000, 1, 6000, 0x3d7588, 0, -0.6, 2000); box(650, 6, 70, 0xb9b4a6, 25, -0.7, -35);
}
const noFleet = nav => ({
  update(dt, sim) { this.sim = sim; }, pick: none, preview: none, setQuality: none, setReducedMotion: none,
  pose(id) { const m = this.sim?.mover(id); if (!m) return null; const p = nav.poseAt(m, this.sim.s.now); return { x: p.x, y: 0, z: p.z, h: p.h, v: p.v, st: p.st, vis: p.vis, top: 6 }; },
});
const noAudio = () => ({ unlock: none, update: none, play: none, setVolume: none, attach: none });

async function part(path, needed = true) {
  try { return await import(path); } catch (e) {
    console.error(`Harbor: ${path} could not be loaded.`, e);
    if (needed) throw Object.assign(new Error(`A part of the game could not be loaded: ${path.replace('./', 'js/')}`), { cause: e });
    return null;
  }
}
const progress = (k, text) => window.harborProgress?.(k, tr(text));

async function start() {
  progress(0.02, 'Loading the game');
  const canvas = document.getElementById('view');
  const [THREE, layout, nav, data, Rules, Cam, In, Ui, Hands, Ph, W, F, A] = await Promise.all([
    part('three'), part('./layout.js'), part('./nav.js'), part('./data.js'), part('./sim.js'), part('./camera.js'), part('./input.js'), part('./ui.js'), part('./wheel.js'), part('./phone.js'),
    part('./world.js', false), part('./fleet.js', false), part('./audio.js', false)]);
  const Di = await part('./diary.js', false);
  tr = (await part('./lang.js', false))?.tr || tr;

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { console.error(e); return fail('This browser could not start 3D graphics.', 'Turn on hardware acceleration in the browser settings, then reload this page.'); }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; renderer.info.autoReset = false;      // the water's own picture counts too
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(48, 1, 1, 4000);

  const storage = openStorage(), settings = readSettings(storage), broken = [];
  const sim = new Rules.Sim({ storage });
  const cam = new Cam.CameraRig(camera, canvas);

  // --- the picture
  let world, fleet, audio;
  try { await (await import('./bodies.js')).loadBodies(); } catch (e) { console.error('Harbor: the people could not be loaded.', e); }      // without them nobody walks there, but the game works
  try { world = new W.World(scene, renderer); await world.init((k, text) => progress(0.1 + 0.65 * k, text || 'Building the harbor')); }
  catch (e) { console.error('Harbor: the scenery could not start.', e); broken.push('scenery'); world = noWorld(THREE, layout); plainScene(THREE, scene); }
  progress(0.78, 'Launching the boats');
  try { fleet = new F.Fleet(scene); await fleet.init(); }
  catch (e) { console.error('Harbor: the boats could not be drawn.', e); broken.push('boats'); fleet = noFleet(nav); }
  try { audio = new A.HarborAudio(); audio.fine = settings.quality !== 'low'; audio.attach(sim); }
  catch (e) { console.error('Harbor: no sound.', e); broken.push('sound'); audio = noAudio(); }
  const warned = new Set();
  const quietly = (name, fn) => { try { return fn(); } catch (e) { if (!warned.has(name)) { warned.add(name); console.error(`Harbor: ${name}`, e); } return null; } };

  const KEPT = 'harbor-save-kept', kept = () => { try { return storage?.getItem(KEPT) || ''; } catch { return ''; } };
  const app = {
    wheel: null, phone: null, diary: null, THREE, sim, world, fleet, audio, cam, camera, renderer, dom: canvas, settings, storage, broken, ui: null,
    playing: false, skipping: false, skipTo: 0, guided: null, placement: null, selection: null, selectedBoat: null, aboard: null, following: false, riding: false, photo: false,
    lastSpeed: 1, night: 0, rest: 99, holds: 0, resume: 0, autoSpeed: 0, frameMs: 0, fps: 0,

    // --- time
    setSpeed(v) { if (this.wheel?.on && !this.wheel.T && v > 1) v = 1; this.autoSpeed = 0; this.skipping = false; this.guided = null; if (v) this.lastSpeed = v; if (this.holds) this.resume = v; else sim.setSpeed(v); this.ui.dirty = true; },
    togglePause() { this.setSpeed(sim.speed ? 0 : this.lastSpeed); },
    hold() { this.endNight(); if (!this.holds++) { this.resume = sim.speed; sim.setSpeed(0); } },
    // Runs the clock fast while every boat waits for the morning or the end of a storm. It stops as soon as one may leave or a card comes.
    skip() { const why = sim.whyNotSkip(); if (why) return this.ui.refuse(why); this.skipTo = 0; this.setSpeed(4); this.lastSpeed = 1; this.skipping = true; },
    // The same until six in the morning, when every boat is in port. Boats on Repeat go on with their orders meanwhile. It stops for what cannot wait.
    toDawn() { const why = !sim.isNight() ? 'You can skip to the morning from 20:00 on.' : sim.allHome() ? sim.whyNotDawn() : 'Your boats are not all in port.'; if (why) return this.ui.refuse(why); this.setSpeed(4); this.lastSpeed = 1; this.skipTo = sim.nextMorning(); this.skipping = true; },
    // While somebody learns the game: until a boat may leave again, somebody asks, or the step is done. Afterwards the clock goes on as before.
    ahead() { const why = sim.whyNotAhead(); if (why) return this.ui.refuse(why); const back = sim.speed || this.lastSpeed; this.skipTo = 0; this.setSpeed(4); this.lastSpeed = back; this.skipping = true; this.guided = { back, cards: sim.s.cards.length, step: sim.s.guide.step, home: this.moored() }; },
    moored: () => sim.s.boats.filter(b => b.nav.st === 'berth').length,
    endSkip() {
      if (!this.skipping) return; const v = this.guided?.back || 1; this.skipping = false; this.guided = null; this.ui.dirty = true;
      if (this.autoSpeed) this.autoSpeed = v; if (this.holds) this.resume = v; else if (sim.speed) sim.setSpeed(v);
    },
    // Why the fast clock has to stop now, or ''.
    skipEnds() { const G = this.guided; return this.skipTo ? sim.whyNotDawn(this.skipTo) : !G ? sim.whyNotSkip() : sim.whyNotAhead() || (sim.s.cards.length > G.cards || sim.s.guide.step !== G.step || this.moored() > G.home ? 'Something new.' : ''); },
    skipOn(dt) { for (let i = 0; i < 9 && this.skipping; i++) { 
      const there = this.skipTo && sim.s.now >= this.skipTo; if (this.holds || !sim.speed || there || this.skipEnds()) { this.endSkip(); if (there && !this.holds) sim.setSpeed(this.ui.stored('harbor-today') === 'open' ? 0 : 1); }      // the new day goes on at normal speed
      else sim.tick(dt);
    } },
    // Nights with nothing to decide run at 4x from 22:00 to 05:30: no boat waits for you, and nothing urgent is open. A touch or a new card slows the clock down for a while.
    // night = the speed to go back to, rest = the seconds since the last touch.
    nightly(dt = 0.05) {
      const h = sim.s.now / 60 % 24, dark = (h >= 22 || h < 5.5) && !(sim.galeOn() && h >= 22) && !this.lightsNight(); this.rest += dt;      // nobody should miss the worst hours of the Great Storm
      const free = dark && settings.fastNights && this.playing && !sim.s.hands && !this.holds && !this.skipping && !this.placement && !this.photo && !this.following && !this.riding && this.rest > 12 && !ui.drawer && !ui.scene() && !sim.learning()
        && !sim.s.cards.some(c => c.kind === 'urgent') && !sim.waiting().length;
      if (this.night ? !free : free && sim.speed && sim.speed < 4) { if (this.night) this.endNight(); else { this.night = sim.speed; sim.setSpeed(4); ui.dirty = true; } }
    },
    // The church on the hill at eight, at noon and at six.
    chime() { const h = Math.floor(sim.s.now / 60) % 24; if (h === this.hour) return; const first = this.hour === undefined; this.hour = h; if (!first && [8, 12, 18].includes(h) && this.playing && sim.speed && sim.speed < 4 && !this.skipping && !sim.s.hands) this.play('bell'); },
    lightsNight() { const g = sim.s.lights; return !!g && sim.s.now >= g.at && sim.s.now < g.to + 200; },
    endNight() { if (!this.night) return; const v = this.night; this.night = 0; if (sim.speed) sim.setSpeed(v); this.ui.dirty = true; },
    wake() { this.rest = 0; this.endNight(); },
    unhold() { if (this.holds && !--this.holds) sim.setSpeed(this.resume); },

    // --- sound
    // The clock stands because somebody talks, a page is open, or the player has stopped it. While one learns the game it also stands to wait for a press, and that is no reason to go quiet.
    still() { return !!this.ui && this.playing && sim.speed === 0 && (this.holds > 0 || !!this.ui.scene() || !sim.learning()); },
    unlockSound() { quietly('sound', () => audio.unlock()); },
    play(name, step) { quietly('sound', () => audio.play(name, step)); },

    // --- selection: { kind: 'boat' | 'visitor' | 'berth' | 'dock' | 'plot' | 'dest' | 'finale', id }
    select(sel) {
      if (sim.s.hands) sel = null;                                               // in the beginning everything is done from the box at the top
      const old = this.selection;
      if (old && sel && old.kind === sel.kind && old.id === sel.id) { this.ui.dirty = true; return; }
      if ((this.following || this.riding) && !this.wheel?.on) this.stopFollow();
      this.selection = sel || null; this.selectedBoat = sel && (sel.kind === 'boat' || sel.kind === 'visitor') ? sel.id : null;
      fleet.preview(null); world.setSelected(sel && !this.selectedBoat && !['ask', 'rival'].includes(sel.kind) ? sel : null);
      this.ui.selected();
    },
    // ray: where nothing was hit. With nothing chosen and no page open the harbor itself answers.
    clickWorld(p, x, y, ray) {
      if (p) this.play('click'); else if (ray && !this.selection && !this.ui.drawer) quietly('touch', () => this.touch.at(x, y, ray));
      this.select(this.resolve(p));
    },
    // What a vessel in the picture is: yours, a guest, somebody who asks for a berth, or Vivian.
    kindOf(id) { return sim.boat(id) ? 'boat' : id === 'rival' ? 'rival' : sim.s.asks.some(a => a.id === id) ? 'ask' : 'visitor'; },
    // A berth with a vessel in it means the vessel; a berth of an unbuilt dock means the dock.
    resolve(p) {
      if (p?.kind !== 'berth') return p;
      const b = sim.berths().find(q => q.id === p.id); if (!b) return p;
      if (b.boat) return { kind: 'boat', id: b.boat };
      const v = b.visitor && sim.visitor(b.visitor); if (v && v.nav.st === 'berth') return { kind: 'visitor', id: b.visitor };
      return b.open ? p : { kind: 'dock', id: b.dock };
    },
    // Looks at something. Returns false when it cannot be seen now.
    focus(sel, seconds = 0.8) {
      sel = this.resolve(sel);
      if (['boat', 'visitor', 'ask', 'rival'].includes(sel.kind)) {
        const p = fleet.pose(sel.id); if (!p || !p.vis) return false;
        cam.focus(p, 42 + layout.HULLS[fleet.views.get(sel.id).type].len * 1.7, seconds, () => { const q = fleet.pose(sel.id); return q && q.vis ? q : null; }); return true;
      }
      cam.focus(world.focusPoint(sel), { plot: 95, berth: 75, dock: 135, dest: 190, finale: 150 }[sel.kind] || 120, seconds); return true;
    },
    // Turns the camera to what is going on out there, at normal speed.
    lookAt() {
      const v = sim.s.sight; if (sim.whyNotLook()) return this.ui.refuse(sim.whyNotLook());
      this.ui.turn.begin(); this.select(null); this.ui.closeDrawer(false); if (sim.speed > 1 && !this.holds) sim.setSpeed(1); const P = world.sightPoint(v.kind); sim.look();
      this.ui.notices = this.ui.notices.filter(n => n.key !== 'sight');
      cam.stop(); cam.endFollow(); cam.idle = false; cam.saved = null; cam.glideTo({ x: P.x, y: P.y, z: P.z, dist: P.dist * cam.far, pitch: P.pitch, ...(P.yaw !== undefined && { yaw: P.yaw }) }, 2.2); this.ui.turn.back(18);
    },
    // The Night of Lights: from the entrance out to sea, where the lights lie and the ships wait. Then the ships inside, with the new harbor behind them.
    seeLights() { this.lookOut({ x: 48, y: 4, z: 262, dist: 285 * (cam.tall ? 1.3 : 1), pitch: 0.3, yaw: Math.PI - 0.12 }); },
    seeOpening() { this.lookOut({ x: 176, y: 30, z: 84, dist: 290 * cam.far, pitch: 0.17, yaw: -0.22 }); },
    lookOut(to) { this.ui.turn.stop(); this.stopFollow(); this.select(null); this.ui.closeDrawer(false); if (sim.speed > 1 && !this.holds) sim.setSpeed(1); this.rest = 0; cam.stop(); cam.idle = false; cam.saved = null; cam.atHome = false; cam.glideTo(to, 2.4); },
    // Close to somebody on the quay; when the story is over the view goes back, unless the player has moved it.
    lookFrom(P) {
      this.ui.turn.stop(); this.select(null); if (sim.speed > 1 && !this.holds) sim.setSpeed(1); this.stopFollow(); this.from = { view: { ...cam.goal }, home: cam.atHome, moves: cam.moves }; cam.stop(); cam.idle = false;
      this.frameOn(P, [cam.h * 0.2, cam.h * 0.8]);
    },
    // So close that whoever stands there fills the free stretch of the screen, from y0 to y1; where that is low, the feet are left out. talk: a little closer, and no mark over the head.
    frameOn(P, [y0, y1], talk = false) {
      const H = cam.h, over = talk ? 16 : 84, room = y1 - y0 - over, most = clamp(H * 0.23, 122, 215) * (talk ? 1 : 0.82), px = clamp(room / (P.tall + 0.2), most * 0.8, most), head = y0 + over + Math.max(0, room - (P.tall + 0.1) * px) / 2;      // px: pixels of a metre
      cam.glideTo({ x: P.x, z: P.z, y: P.y + P.tall - (H / 2 - head) / px, dist: H / 2 / Math.tan(cam.camera.fov * Math.PI / 360) / px, pitch: 0.09, yaw: 0.3 }, 1.7);
    },
    lookBack() { const F = this.from; this.from = null; if (!F || F.moves !== cam.moves || this.selection) return; if (F.home) cam.home(); else cam.glideTo(F.view, 1.6); },
    visit(sel) { this.select(sel); this.focus(sel); },
    home() { if (this.wheel?.on) return; this.stopFollow(); if (sim.s.hands) this.dockView(); else cam.home(); },
    above() { if (this.wheel?.on || sim.s.hands || this.placement) return; this.stopFollow(); cam.above(); },
    // Close to the old dock, where the beginning is told.
    dockView(seconds = 1.4) { if (this.wheel?.on) return; this.stopFollow(); cam.idle = false; cam.saved = null; cam.glideTo({ x: 1, y: 3, z: 14, yaw: -0.42, pitch: 0.24, dist: 62 * cam.far }, seconds); },
    stopFollow() { this.following = this.riding = false; this.leave(); cam.follow(null); cam.ride(null); this.ui.dirty = true; },
    // Out to sea with a boat, with no panel over the view, until she lies at the dock again or the player has seen enough.
    along(id) { const p = fleet.pose(id); if (!p?.vis) return; this.ui.closeDrawer(false); this.select(null); this.stopFollow(); this.ui.turn.stop(); this.aboard = this.selectedBoat = id; this.landing = 2.5; this.riding = true; cam.ride(() => { const q = fleet.pose(id); return q && q.vis ? q : null; }); this.ui.dirty = true; },
    leave() { if (!this.aboard) return false; this.aboard = null; if (!this.selection) this.selectedBoat = null; return true; },
    ashore() { this.leave(); this.home(); },
    sailing(dt) { if (this.aboard && sim.boat(this.aboard)?.nav.st === 'berth' && (this.landing -= dt) <= 0) this.ashore(); },
    toggleFollow() {
      const id = this.selectedBoat; if (!id) return this.ui.toast('Select a boat first, then press V to follow it.');
      if (this.following) return this.stopFollow();
      this.stopFollow(); this.following = true; if (this.ui.small) this.ui.shorten(true); cam.follow(() => { const p = fleet.pose(id); return p && p.vis ? p : null; }); this.focusLost(id);
    },
    toggleRide() {
      const id = this.selectedBoat; if (!id) return;
      if (this.riding) return this.stopFollow();
      const p = fleet.pose(id); if (!p || !p.vis) return this.focusLost(id);
      this.stopFollow(); this.riding = true; if (this.ui.small) this.ui.shorten(true); cam.ride(() => { const q = fleet.pose(id); return q && q.vis ? q : null; });
    },
    focusLost(id) { const p = fleet.pose(id); if (!p || !p.vis) this.ui.toast(`${sim.mover(id)?.name || 'She'} is off the map. You will see her again on the way home.`); },

    // --- orders given in the world
    sendTo(dest) {
      const b = this.selection?.kind === 'boat' && sim.boat(this.selection.id), label = layout.DESTS[dest]?.label || 'there';
      if (!b) return this.ui.toast('Select one of your boats first, then right-click a place to send it there.');
      if (b.mine && !sim.s.hands) { const r = data.BOATS[b.type].routes.find(k => data.ROUTES[k].dest === dest); return r ? this.wheel.take(b.id, r) : this.ui.refuse(`${b.name} has no trips to ${label}.`); }
      const list = sim.quotes(b.id).filter(q => data.ROUTES[q.route].dest === dest);
      if (!list.length) return this.ui.refuse(`${b.name} has no trips to ${label}.`);
      const best = list.find(q => !q.why); if (!best) return this.ui.refuse(list[0].why);
      if (sim.send(b.id, best.route)) { this.play('click'); this.ui.toast(`${b.name}: ${best.label}.`); }
    },
    showPath(boatId, routeId) {
      const b = boatId && sim.boat(boatId), r = routeId && data.ROUTES[routeId];
      fleet.preview(b && r && b.nav.st === 'berth' ? nav.legPath(b.type, b.berth, r.dest, 0, 'out') : null);
    },
    hover(p, x, y) {
      if (this.placement) { if (p?.kind === this.placement.kind || !this.ui.stripFocus()) this.placementHover(p?.kind === this.placement.kind ? p.id : null); }
      else if (this.selection?.kind === 'boat') {
        const b = sim.boat(this.selection.id), r = p?.kind === 'dest' && b && data.BOATS[b.type].routes.find(k => data.ROUTES[k].dest === p.id);
        if (r) { this.showPath(b.id, r); this.pathHover = true; } else if (this.pathHover) { this.pathHover = false; fleet.preview(null); }
      }
      canvas.style.cursor = p ? 'pointer' : ''; this.ui.hover(p, x, y);
    },

    // --- placement: { mode: 'building' | 'dock', type, from: plot when moving, kind: 'plot' | 'dock', valid, hover }
    place(mode, type, from = null) {
      this.stopFollow(); this.select(null);
      this.placement = { mode, type, from, kind: mode === 'dock' ? 'dock' : 'plot', valid: [], hover: mode === 'dock' ? type : null, pick: mode === 'dock' && !sim.whyNotBuildDock(type) ? type : null, best: null, all: mode === 'dock' ? layout.DOCKS.map(d => d.id) : layout.PLOTS.map(p => p.id) };
      if (mode === 'building') { const best = this.ui.bestAt(type); this.placement.best = best !== null && !this.placementWhy(best) ? best : null; }
      this.placementCheck(true); this.ui.placing(true); cam.overview(true, mode === 'dock' ? { x0: -290, x1: 350, z0: -30, z1: 110 } : { x0: -265, x1: 255, z0: -70, z1: 25 });
    },
    placementWhy(id) {
      const p = this.placement;
      return p.mode === 'dock' ? sim.whyNotBuildDock(id) : p.from !== null ? sim.whyNotMoveBuilding(p.from, id) : sim.whyNotBuild(p.type, id);
    },
    placementCheck(force = false) {
      const p = this.placement, valid = p.all.filter(id => !this.placementWhy(id));
      if (force || valid.join() !== p.valid.join()) { p.valid = valid; this.placementDraw(); }
    },
    placementDraw() { const p = this.placement; world.setPlacement(p && { mode: p.mode, type: p.mode === 'dock' ? p.hover || p.type : p.type, valid: p.valid, hover: p.hover, best: p.best }); this.ui.dirty = true; },
    // Looking around shows each place, until one is chosen.
    placementHover(id) { const p = this.placement; if (p && p.pick === null && p.hover !== id) { p.hover = id; this.placementDraw(); } },
    // The first click only chooses a place. The button in the strip builds.
    placementPick(id) { const p = this.placement, why = this.placementWhy(id); if (why) return this.ui.refuse(why); p.pick = null; this.placementHover(id); p.pick = id; this.play('click'); this.ui.held = null; this.ui.dirty = true; },
    placementClick(pick) {
      const p = this.placement; if (pick?.kind !== p.kind) return;
      this.placementPick(pick.id);
    },
    placeAt(id) {
      const p = this.placement, why = this.placementWhy(id); if (why) return this.ui.refuse(why);
      const ok = p.mode === 'dock' ? sim.buildDock(id) : p.from !== null ? sim.moveBuilding(p.from, id) : sim.build(p.type, id);
      if (!ok) return;
      this.play('build'); this.endPlacement(); this.select({ kind: p.kind, id });
    },
    cancelPlacement() { if (this.placement) { const back = this.placement; this.endPlacement(); this.ui.placementCancelled(back); } },
    endPlacement() { this.placement = null; world.setPlacement(null); cam.overview(false); this.ui.placing(false); },

    togglePhoto() { this.photo = !this.photo; this.ui.photoMode(this.photo); },

    // --- starting and leaving a game
    begin(speed) {
      this.playing = true; cam.idle = false; this.stopFollow(); if (this.placement) this.endPlacement();
      this.select(null); this.holds = this.night = 0; this.rest = 99; this.autoSpeed = 0; this.lastSpeed = 1; sim.setSpeed(speed); this.wheel?.on && this.wheel.stop(); this.ui.begin(); this.home(); this.phone?.begin(); this.diary?.leave(); if (this.diary?.on) this.diary.begin();
      if (!storage) this.ui.onceNoSaving();
      if (broken.length) this.ui.notice({ key: 'broken', kind: 'bad', text: `Part of the game could not start (${broken.join(', ')}). You can still play. Reloading the page may help.`, long: true });
    },
    // The harbor you had is put aside, never thrown away. One is kept.
    newGame(difficulty) { this.putAside(); sim.newGame(difficulty, null, true); this.begin(1); this.save(); },
    putAside() { const s = sim.s; if (storage && (sim.hasSave || this.playing) && (!s.hands || !kept())) try { storage.setItem(KEPT, sim.exportText()); } catch { /* no room: Save a copy in Settings still works */ } },
    keptText() { return kept(); },
    openKept() {
      const text = kept(); if (!text) return; const now = sim.hasSave || this.playing ? sim.exportText() : '', why = this.importText(text); if (why) return this.ui.refuse(why);
      try { if (now) storage.setItem(KEPT, now); else storage.removeItem(KEPT); } catch { /* the kept one stays */ }
    },
    continueGame() { this.begin(0); this.ui.welcome(); },
    importText(text) {
      let why; try { why = sim.importText(text); } catch (e) { console.error(e); why = 'This text is not a Harbor save.'; }
      if (!why) { this.continueGame(); this.save(); }
      return why;
    },
    save() { if (!this.playing || !storage) return; try { sim.save(); } catch (e) { console.error(e); this.ui.onceNoSaving(); } },

    // --- settings
    set(key, value) {
      settings[key] = value;
      try { storage?.setItem('harbor-settings', JSON.stringify(settings)); } catch { this.ui.onceNoSaving(); }
      this.apply(key); this.ui.dirty = true;
    },
    apply(key) {
      const all = !key;
      if (all || key === 'scale') { document.documentElement.style.fontSize = `${settings.scale / 10}px`; this.ui?.layout(); }
      if (all || key === 'reduce') { document.body.classList.toggle('reduce', settings.reduce); cam.reduced = settings.reduce; quietly('motion', () => { world.setReducedMotion(settings.reduce); fleet.setReducedMotion(settings.reduce); }); }
      if (all || key === 'invert') cam.invert = settings.invert;
      for (const k of ['master', 'music', 'ambience', 'effects']) if (all || key === k) quietly('sound', () => audio.setVolume(k, settings[k]));
      if (all || key === 'quality') quality.choose(settings.quality);
    },
  };

  const finger = Ph.coarse();                                                     // a phone or a tablet
  // --- picture quality. Auto first gives up the reflections in the water, then lowers the resolution, then the effects, and goes up again when there is time to spare.
  // A step is [resolution, level, reflections].
  const quality = {
    steps: [], due: false, i: 0, slow: 0, fast: 0, wait: 5, patience: 10, sinceUp: 99, ratio: 1, level: 2, mirror: null, auto: true,
    choose(q) {
      const dpr = window.devicePixelRatio || 1; this.auto = q === 'auto';
      if (q === 'low') this.steps = [[0.85, 0, false]]; else if (q === 'medium') this.steps = [[Math.min(dpr, 1), 1, true]]; else if (q === 'high') this.steps = [[Math.min(dpr, 1.5), 2, true]];
      else this.steps = (finger ? [[2, 2, true], [1.6, 2, true], [1.6, 2, false], [1.3, 2, false], [1.3, 1, false], [1, 1, false], [1, 0, false], [0.8, 0, false]] : [[1.25, 2, true], [1.25, 2, false], [1, 2, false], [0.85, 2, false], [0.85, 1, false], [0.85, 0, false]]).map(([r, ...x]) => [Math.min(r, dpr), ...x]).filter((x, n, a) => !n || x.join() !== a[n - 1].join());
      // A phone begins in the middle, or where it was the last time, and climbs from there. A computer begins at the top.
      this.i = this.auto && finger ? this.recall() : 0; this.slow = this.fast = 0; this.wait = 5; this.patience = 10; this.due = true;
    },
    recall() { let i = NaN; try { i = parseInt(storage?.getItem('harbor-quality'), 10); } catch { /* begin in the middle */ } return Math.min(this.steps.length - 1, Math.max(0, i >= 0 ? i : 4)); },
    keep() { if (finger && this.auto) try { storage?.setItem('harbor-quality', String(this.i)); } catch { /* it is found again */ } },
    // Only at the start of a frame: a new size empties the canvas, and the picture has to be drawn before it is shown.
    use() {
      this.due = false; const [r, l, m] = this.steps[this.i]; this.ratio = r;
      if (l !== this.level || m !== this.mirror) { this.level = l; this.mirror = m; quietly('quality', () => { world.setQuality(l, m); fleet.setQuality(l); }); }
      resize();
    },
    // dt = real seconds of this frame, fps = smoothed.
    watch(dt, fps) {
      if (!this.auto) return;
      if (this.wait > 0) { this.wait -= dt; return; }
      this.sinceUp += dt;
      this.slow = fps < (finger ? 44 : 38) ? this.slow + dt : 0; this.fast = fps > 55 ? this.fast + dt : 0;
      if (this.slow > 3 && this.i < this.steps.length - 1) {
        if (this.sinceUp < 20) this.patience = Math.min(300, this.patience * 3);          // the last step up was too much: wait longer before the next try
        this.i++; this.slow = this.fast = 0; this.wait = 1; this.due = true; this.keep();
      } else if (this.fast > this.patience && this.i > 0) { this.i--; this.slow = this.fast = 0; this.wait = 1; this.sinceUp = 0; this.due = true; this.keep(); }
    },
    get label() { return `${['low', 'medium', 'high'][this.level]}, resolution ${Math.round(this.ratio * 100)}%${this.mirror ? ', reflections' : ''}`; },
  };
  app.quality = quality;

  function resize() {
    const w = window.innerWidth, h = window.innerHeight; if (!w || !h) return;
    renderer.setPixelRatio(quality.ratio); renderer.setSize(w, h, false); cam.resize(w, h); app.ui?.layout();
  }

  cam.groundHeight = (x, z) => world.groundHeight(x, z);
  cam.onFollowEnd = () => { app.following = app.riding = false; if (app.leave()) cam.home(); if (app.ui) app.ui.dirty = true; };
  progress(0.86, 'Opening the office');
  const ui = app.ui = new Ui.UI(app); app.phone = new Ph.Phone(app); app.phone.sheet(); try { app.wheel = new Hands.Wheel(scene, app); } catch (e) { console.error('Harbor: the wheel could not be made.', e); }
  const input = app.input = new In.Input(app); if (Di) try { app.diary = new Di.Diary(app); } catch (e) { console.error('Harbor: no diary.', e); }
  window.harbor = { sim, world, fleet, cam, app };
  // The keyboard of a phone covers a part of the page while a name is written. That is no new size.
  let wide = window.innerWidth, late = false;
  const typing = () => { const a = document.activeElement; return finger && !!a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && (a.type === 'text' || a.type === 'number'))); };
  window.addEventListener('resize', () => { if (typing() && window.innerWidth === wide) { late = true; return; } wide = window.innerWidth; quality.due = true; });
  document.addEventListener('focusout', () => setTimeout(() => { if (late && !typing()) { late = false; wide = window.innerWidth; quality.due = true; } }, 300));
  app.apply(); quality.use();
  window.addEventListener('pagehide', () => { app.save(); quietly('diary', () => app.diary?.leave()); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) app.save(); quietly('diary', () => document.hidden ? app.diary?.leave() : app.diary?.back()); });

  // An urgent card stops the clock when the player wants that, and the clock goes on once it is answered.
  sim.on('card', ({ card }) => {
    app.endNight(); app.rest = Math.min(app.rest, -8); if (card.kind === 'urgent') app.phone?.buzz(40); if (card.kind !== 'urgent' || !settings.autoPause || !sim.speed) return;
    const v = sim.speed; sim.setSpeed(0); app.autoSpeed = v; ui.dirty = true;
  });
  world.onBoom = () => app.play('boom'); world.fleet = fleet; if (fleet.convoy) { audio.convoy = fleet.convoy; fleet.convoy.onGate = (type, x, z) => audio.pass(type, x, z); fleet.convoy.onSail = () => ui.notice({ key: 'lights', kind: 'good', icon: 'star', text: 'The first ships follow your lights.', act: ['Look', () => app.seeLights()], go: () => app.seeLights() }); } world.onCrash = (x, z, size) => audio.crash(x, z, size); world.spray = (...a) => fleet.fx?.spray(...a); if (world.small) world.small.onSplash = () => app.play('plop');
  // People on the quay wave when a boat with passengers comes or goes.
  const wave = e => { const m = sim.mover(e.id), p = m && sim.speed < 4 && fleet.pose(e.id); if (p?.vis && (e.own === false || m.trip && data.ROUTES[m.trip.route]?.pax || !m.trip)) world.wave?.(p.x, p.z); }; sim.on('depart', wave); sim.on('arrive', wave);
  sim.on('cardClosed', () => {
    if (app.autoSpeed && !sim.speed && !sim.s.cards.some(c => c.kind === 'urgent')) { const v = app.autoSpeed; app.autoSpeed = 0; if (app.holds) app.resume = v; else sim.setSpeed(v); }
  });

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); app.save(); sim.setSpeed(0); fail('The graphics card stopped drawing.', 'Your harbor is saved. Reload the page to go on.', true); });
  canvas.addEventListener('webglcontextrestored', () => window.harborFail?.(null));

  // --- first picture
  progress(0.9, 'Preparing the view');
  cam.idle = true; cam.update(0);
  quietly('first picture', () => { world.update(0, sim, camera, cam.target); fleet.update(0, sim, world.env, camera, null); });
  const shaders = async () => { renderer.compile(scene, camera); quietly('reflections', () => world.compile?.(camera)); while (!renderer.info.programs.every(p => p.isReady())) await new Promise(r => setTimeout(r, 10)); };
  await Promise.race([shaders().catch(e => console.error(e)), new Promise(r => setTimeout(r, 10000))]);
  progress(1, 'Ready');

  // --- frame loop
  const errors = { rules: 0, scenery: 0, boats: 0, sound: 0, panels: 0 };
  const bad = (name, e) => {
    if (!errors[name]) console.error(`Harbor: error in the ${name}.`, e);
    if (++errors[name] === 120) ui.notice({ key: 'broken', kind: 'bad', text: `The ${name} stopped working properly. Save your harbor from Settings, then reload the page.`, long: true });
  };
  let last = performance.now(), saveClock = 0;
  function frame(t) {
    if (finger && t - last < 9.5) return;                                         // a screen with 120 pictures a second would only empty the battery
    const real = Math.max(0, (t - last) / 1000), dt = Math.min(0.1, real), began = performance.now(); last = t;
    const hidden = ui.covers() && !quality.due; if (quality.due) quality.use();
    renderer.info.reset();
    try { app.nightly(dt); app.chime(); app.sailing(dt); sim.tick(dt); if (app.skipping) app.skipOn(dt); } catch (e) { bad('rules', e); }
    try { app.wheel?.update(dt); } catch (e) { bad('boats', e); }
    try { fleet.update(dt, sim, world.env, camera, app.riding ? null : app.selectedBoat || (['ask', 'rival'].includes(app.selection?.kind) ? app.selection.id : !app.selection && app.playing && ui.turn.id || null)); } catch (e) { bad('boats', e); }      // before the camera, which follows them
    cam.update(dt);
    if (!hidden) try { world.update(dt, sim, camera, cam.target); } catch (e) { bad('scenery', e); }
    try { audio.update(dt, sim, world.env, camera, cam.target, app.still()); } catch (e) { bad('sound', e); }
    if (!hidden) renderer.render(scene, camera);
    try { input.update(t); ui.frame(dt); } catch (e) { bad('panels', e); }
    quietly('diary', () => app.diary?.frame(dt));
    app.frameMs += (performance.now() - began - app.frameMs) * 0.05;
    if (real > 0 && real < 0.5) { const f = 1 / real; app.fps += (f - app.fps) * Math.min(1, real * 2); if (!hidden) quality.watch(real, app.fps); }
    saveClock += dt; if (saveClock > SAVE_EVERY) { saveClock = 0; if (sim.speed || app.playing) app.save(); quietly('diary', () => app.diary?.save()); }
  }
  renderer.setAnimationLoop(frame);
  window.harborProgress?.(null);
  ui.title();
}

if (location.protocol === 'file:') fail('Harbor has to be opened through the web server.', `Start Apache, then open ${URL_HELP} in the browser.`);
else start().catch(e => { console.error(e); fail(e.message?.startsWith('A part') ? e.message : 'The game could not start.', 'Reload the page with Ctrl+F5. If this stays, the browser console (F12) shows the reason.'); });
