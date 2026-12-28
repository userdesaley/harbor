// The boats of the cleaning company. They are only to be seen while the contract runs, and circle where no other boat ever sails (tools/tow.mjs checks it).
import { MIN_PER_SEC } from './nav.js';

export const CLEANERS = [[-32, 414, 14, 1], [-182, 424, 18, -1], [298, 360, 14, 1]].map(([x, z, r, turn], i) => ({ id: `clean:${i}`, type: 'fishing', berth: null, name: 'Cleaning boat', livery: 2, clean: i, nav: { st: 'work' }, x, z, r, turn }));
const SPEED = 3.2;
export function cleanerAt(i, now, o = {}) {
  const C = CLEANERS[i], a = C.turn * SPEED * (now % 14400) / MIN_PER_SEC / C.r + i * 2; o.x = C.x + C.r * Math.sin(a); o.z = C.z + C.r * Math.cos(a);
  o.h = Math.atan2(Math.cos(a) * C.turn, -Math.sin(a) * C.turn); o.v = SPEED; o.vis = true; o.fade = 1; return o;
}
