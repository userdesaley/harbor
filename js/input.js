// Mouse, touch and keyboard. Decides what was meant and calls the app; the camera handles its own dragging.
import * as THREE from 'three';
import { coarse } from './phone.js';
import { Touch } from './touch.js';

const HOVER_MS = 70, HOLD_MS = 520, TWICE_MS = 320;
const RING = [12, 22].flatMap(r => Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r]));      // what a finger may have meant, near to far
const isText = el => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button'].includes(el.type)));
const isField = el => isText(el) || (!!el && (el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type === 'range')));
const DRAWERS = { KeyB: 'build', KeyF: 'fleet', KeyC: 'contracts', KeyG: 'goals', KeyM: 'map', KeyN: 'money', KeyL: 'locals' };

export class Input {
  constructor(app) {
    this.app = app; app.touch = new Touch(app); this.caster = new THREE.Raycaster(); this.ndc = new THREE.Vector2(); this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); this.spot = new THREE.Vector3();
    this.keys = new Set(); this.byKeyboard = false; this.touch = coarse(); document.body.classList.toggle('touch', this.touch);
    this.mx = 0; this.my = 0; this.moved = false; this.over = false; this.lastHover = 0; this.pressed = -1; this.tapped = { t: 0, x: 0, y: 0 }; this.long = 0;
    const dom = app.dom;
    window.addEventListener('pointerdown', e => { this.byKeyboard = false; this.touch = e.pointerType === 'touch'; document.body.classList.toggle('touch', this.touch); app.unlockSound(); app.wake(); }, true);
    for (const n of ['pointerup', 'touchend', 'click']) window.addEventListener(n, () => app.unlockSound(), true);      // an iPhone allows sound only when the finger leaves the screen
    dom.addEventListener('pointerdown', e => {
      this.pressed = e.button; app.ui.hover(null); clearTimeout(this.long);
      if (e.pointerType === 'touch' && app.cam.pointers.size < 2) this.long = setTimeout(() => this.longPress(e.clientX, e.clientY), HOLD_MS);
      const a = document.activeElement; if (a && a !== document.body) a.blur();       // finishes a rename, gives the keys back to the game
    });
    dom.addEventListener('pointermove', e => { this.mx = e.clientX; this.my = e.clientY; this.over = e.pointerType !== 'touch'; if (!e.buttons) this.moved = true; });
    dom.addEventListener('pointerleave', () => { this.over = this.moved = false; app.hover(null); });
    // Otherwise the browser takes a flick over the harbor for scrolling, and the next tap on a button is lost. On the document, because the names of the boats lie over the picture.
    document.addEventListener('touchstart', e => { if (e.cancelable && (e.target === dom || e.target.closest?.('.lever'))) e.preventDefault(); }, { passive: false });
    dom.addEventListener('pointercancel', () => { clearTimeout(this.long); this.pressed = -1; });
    dom.addEventListener('pointerup', e => {
      clearTimeout(this.long); if (app.cam.dragged || this.pressed !== e.button) return;
      this.pressed = -1;
      if (e.pointerType === 'touch') return this.tap(e.clientX, e.clientY, e.timeStamp);
      if (e.button === 0 && !e.shiftKey) this.click(e.clientX, e.clientY);
      else if (e.button === 2) this.order(e.clientX, e.clientY);
    });
    dom.addEventListener('dblclick', e => { if (!this.touch) this.focus(e.clientX, e.clientY); });
    dom.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => this.keydown(e));
    window.addEventListener('keyup', e => {
      this.keys.delete(e.code); this.move();
      if (e.code === 'Space' && !this.byKeyboard && !isField(e.target)) e.preventDefault();
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.move(); });
  }

  ray(x, y) {
    this.ndc.set(x / window.innerWidth * 2 - 1, 1 - y / window.innerHeight * 2);
    this.caster.setFromCamera(this.ndc, this.app.camera); return this.caster.ray;
  }
  // What is under a screen point: { kind, id } or null. Vessels first, then the world.
  pick(x, y) {
    const { app } = this, r = this.ray(x, y);
    if (!app.placement) {
      const id = app.fleet.pick(r, app.camera);
      if (id) return { kind: app.kindOf(id), id };
    }
    const p = app.world.pick(r);
    if (app.placement?.mode === 'dock' && p?.kind === 'berth') return { kind: 'dock', id: p.id.split('.')[0] };
    return p || null;
  }
  // The same for a finger: the name over a boat counts as the boat, and near misses count too.
  pickNear(x, y) {
    const { app } = this; if (app.placement) { for (const [a, b] of [[0, 0], ...RING]) { const p = this.pick(x + a, y + b); if (p?.kind === app.placement.kind) return p; } return null; }
    const id = app.ui.tagAt(x, y) || app.fleet.pick(this.ray(x, y), app.camera, 26); if (id) return { kind: app.kindOf(id), id };
    for (const [a, b] of [[0, 0], ...RING]) { const p = app.world.pick(this.ray(x + a, y + b)); if (p) return p; } return null;
  }
  tap(x, y, t) {
    const { app } = this; if (!app.placement && app.ui.atSpot(x, y)) return app.ui.tellTrail(); if (app.ui.small && app.ui.drawer && !app.placement) return app.ui.closeDrawer(false);           // the harbor beside a page: a tap leads back to it
    const T = this.tapped, twice = t - T.t < TWICE_MS && Math.hypot(x - T.x, y - T.y) < 34; Object.assign(T, { t: twice ? 0 : t, x, y }); if (!app.playing || app.wheel?.on) return;
    if (twice) return this.focus(x, y); const p = this.pickNear(x, y); if (app.placement) return app.placementClick(p);
    app.clickWorld(p, x, y, p ? null : this.ray(x, y)); if (p && app.selection) app.ui.unhide(p);
  }
  // A long press on a place sends the selected boat there.
  longPress(x, y) {
    const { app } = this; if (app.cam.dragged || this.pressed !== 0 || !app.playing || app.placement || app.wheel?.on || app.selection?.kind !== 'boat') return;
    const p = app.world.pick(this.ray(x, y)); if (p?.kind !== 'dest') return; this.pressed = -1; app.phone?.buzz(20); app.sendTo(p.id);
  }
  click(x, y) {
    const { app } = this; if (!app.playing || app.wheel?.on) return;              // at the wheel a click on the sea leaves the view where it is
    if (!app.placement && app.ui.atSpot(x, y)) return app.ui.tellTrail(); const p = this.pick(x, y);
    if (app.placement) app.placementClick(p, this.touch); else app.clickWorld(p, x, y, p ? null : this.ray(x, y));
  }
  order(x, y) {
    const { app } = this; if (!app.playing) return;
    if (app.placement) return app.cancelPlacement();
    const p = this.pick(x, y); if (p?.kind === 'dest') app.sendTo(p.id);
  }
  focus(x, y) {
    const { app } = this; if (!app.playing || app.placement || app.wheel?.on) return;
    const p = this.pick(x, y); if (p) return app.focus(p);
    const hit = this.ray(x, y).intersectPlane(this.ground, this.spot);
    if (hit) app.cam.focus(hit, Math.max(60, app.cam.goal.dist * 0.6 / app.cam.far));
  }
  // Once per frame: at most one hover test every HOVER_MS, and only after the mouse moved.
  update(now) {
    if (!this.moved || !this.over || now - this.lastHover < HOVER_MS || !this.app.playing) return;
    this.moved = false; this.lastHover = now;
    this.app.hover(this.pick(this.mx, this.my), this.mx, this.my);
  }

  move() {
    const has = (...c) => c.some(k => this.keys.has(k)) ? 1 : 0, k = this.app.cam.moveKeys;
    k.forward = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown'); k.right = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft');
    const W = this.app.wheel; if (W) { W.keys.go = W.on ? k.forward : 0; W.keys.turn = W.on ? k.right : 0; if (W.on) k.forward = k.right = 0; }
    k.turn = has('KeyE') - has('KeyQ'); k.tilt = has('KeyR') - has('KeyT');
    k.zoom = has('Minus', 'NumpadSubtract') - has('Equal', 'NumpadAdd');
  }
  keydown(e) {
    const { app } = this, { ui } = app, t = e.target, code = e.code;
    app.unlockSound(); app.wake();
    if (code === 'Tab') {
      this.byKeyboard = true;
      if (!e.shiftKey && app.playing && !ui.dialogOpen() && (document.activeElement === document.body || !document.activeElement) && ui.nextAlert()) e.preventDefault();
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    if (code === 'F3') { e.preventDefault(); ui.togglePerf(); return; }
    if (code === 'Escape') { if (!e.defaultPrevented) ui.escape(); return; }
    if (code === 'KeyY' && !e.repeat && ui.dialogs.at(-1)?.name === 'today') return ui.closeDialog();
    if (isText(t) || ui.dialogOpen() || !app.playing) return;
    if (isField(t) && (code.startsWith('Arrow') || code === 'Home' || code === 'End')) return;
    // With the keyboard focus inside a panel the arrows scroll it and Space presses its buttons.
    const inPanel = this.byKeyboard && t !== document.body && !!t.closest?.('.ui');
    if (inPanel && code.startsWith('Arrow')) return;
    if (ui.tale && code === 'Escape') { e.preventDefault(); ui.hush(); return; }
    if (ui.scene() && (code === 'Space' || code === 'Enter' || code.startsWith('Digit')) && !t.closest?.('button')) { e.preventDefault(); if (!e.repeat) ui.sceneKey(code); return; }
    if (code === 'Space') { if (inPanel && t.closest('button, input, select')) return; e.preventDefault(); if (!e.repeat) app.togglePause(); return; }
    this.keys.add(code); this.move();
    if (app.wheel?.on && code === 'KeyV' && !e.repeat) return app.wheel.ride();
    if (e.repeat || app.wheel?.on) return;                                       // the keys belong to the boat
    const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(code) + 1 || ['Numpad1', 'Numpad2', 'Numpad3'].indexOf(code) + 1;
    if (n) app.setSpeed([1, 2, 4][n - 1]);
    else if (DRAWERS[code]) { e.preventDefault(); if (!app.placement) ui.press(DRAWERS[code]); }
    else if (code === 'KeyY') ui.openToday();
    else if (code === 'KeyH') app.home();
    else if (code === 'KeyO') app.above();
    else if (code === 'KeyV') app.toggleFollow();
    else if (code === 'KeyP') app.togglePhoto();
  }
}
