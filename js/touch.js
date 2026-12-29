// The harbor answers a touch that means nothing else: the water gives a ring and a note, now and then a fish jumps there, people look up and say something, and the church rings.
// It brings nothing and asks for nothing. While somebody learns the game it is quiet.
import { QUAY } from './layout.js';

const CHURCH = { x: -36, y: 14, z: -132 }, WIDE = 11;                             // where to press for the bell

export class Touch {
  constructor(app) { this.app = app; this.count = 0; this.fish = 5; }
  // x, y: a point of the screen with nothing to choose under it. ray: the line from the camera through it. True when something answered.
  at(x, y, ray) {
    const { app } = this, { ui, world, sim, cam } = app; if (!app.playing || sim.learning() || app.photo || app.wheel?.on || ui.scene()) return false;
    const near = p => ui.project({ top: 0, ...p }, p.up || 0) ? Math.hypot(ui.sx - x, ui.sy - y) : 1e9, size = Math.max(1, Math.min(3.4, cam.now.dist / 80));
    // Somebody on the quay or on a dock.
    const land = this.hit(ray, QUAY.y), man = land && (world.around?.(land.x, land.z, 30) || []).map(w => ({ w, d: near({ ...w, up: 1 }) })).sort((a, b) => a.d - b.d)[0];
    if (man && man.d < 24) { world.wave?.(man.w.x, man.w.z, 9); if (!ui.bubble || ui.bubble.t > 1.5) ui.whisper(man.w); return true; }
    // The church: as wide as it looks from here.
    if (near(CHURCH) < Math.max(20, this.wide(CHURCH))) { app.play('toll'); return true; }
    const sea = this.hit(ray, 0); if (!sea || sea.d > 1500 || world.groundHeight(sea.x, sea.z) > -0.5) return false;
    app.audio.drop?.(x / window.innerWidth); world.ripple?.(sea.x, sea.z, size); if (++this.count >= this.fish) { this.count = 0; this.fish = 4 + Math.floor(Math.random() * 5); world.leap?.(sea.x, sea.z, size); } return true;
  }
  // How many pixels the church is wide.
  wide(p) { const { ui } = this.app; if (!ui.project({ ...p, top: 0 }, 0)) return 0; const x = ui.sx; return ui.project({ ...p, x: p.x + WIDE, top: 0 }, 0) ? Math.abs(ui.sx - x) : 0; }
  hit(ray, y) { const k = (y - ray.origin.y) / ray.direction.y; if (!(k > 0)) return null; return { x: ray.origin.x + ray.direction.x * k, z: ray.origin.z + ray.direction.z * k, d: k }; }
}
