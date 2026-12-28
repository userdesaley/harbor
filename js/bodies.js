// The figures of the harbor as low meshes: a man, a woman and a child, dressed, arms hanging. Made from the free body of MakeHuman (CC0), see docs/PEOPLE.md.
// Six meshes: man, woman, child, and the same three once more with few triangles, for a camera that is far away.
// The file is read once, before the harbor is built. A figure looks along +z and stands on y = 0; lengths in metres.
import * as THREE from 'three';

export const HUE = { SHIRT: 0, LEGS: 1, SKIN: 2, HAIR: 3, SLEEVE: 4, SKIRT: 5, SHOE: 6, DARK: 7, WHITE: 8, HAT: 9, LIPS: 10, ROD: 11 };
export const SHOW = { ALWAYS: 0, HAT: 1, GOWN: 2, LONG: 3, ROD: 4 };                 // parts that only some of them wear
export const MAN = 0, WOMAN = 1, CHILD = 2;
let kinds = [];
export const bodies = () => kinds;

// pos, normal: 3 numbers a vertex. body: what it is (HUE), when it shows (SHOW) * 16 + limb, and how far it follows the upper and the lower joint, 0..255.
// limb: 0 none, 1 and 2 the legs, 3 and 4 the arms; the even ones at +x.
export async function loadBodies(url = 'models/people.bin') {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); const b = await r.arrayBuffer(), v = new DataView(b), list = []; let at = 8;
  for (let i = v.getUint32(4, true); i > 0; i--) {
    const n = v.getUint32(at, true), m = v.getUint32(at + 4, true) * 3, J = Array.from({ length: 12 }, (_, k) => v.getFloat32(at + 8 + k * 4, true)); at += 56;
    const p = new Int16Array(b, at, n * 4); at += n * 8; const q = new Int8Array(b, at, n * 4); at += n * 4; const body = new Uint8Array(b, at, n * 4).slice(); at += n * 4; const index = new Uint16Array(b, at, m).slice(); at += m * 2 + (m * 2 % 4);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); for (let k = 0; k < n * 3; k++) { const s = (k / 3 | 0) * 4 + k % 3; pos[k] = p[s] / 12000; nor[k] = q[s] / 127; }
    list.push({ n, pos, nor, body, index, height: J[0], hip: [J[1], J[2]], knee: [J[3], J[4]], shoulder: [J[5], J[6]], elbow: [J[7], J[8]], hand: J.slice(9) });
  }
  kinds = list; return list;
}
const turn = (p, k, [y, z], a) => { const c = Math.cos(a), s = Math.sin(a), Y = p[k + 1] - y, Z = p[k + 2] - z; p[k + 1] = c * Y + s * Z + y; p[k + 2] = c * Z - s * Y + z; };
// A figure that holds still. legs, arms: [upper, lower] angles for both sides, or a pair of them; sit: she sits this high.
export function posed(B, { legs = [0, 0], arms = [.06, .22], sit = 0 } = {}) {
  const pos = B.pos.slice(), nor = B.nor.slice(), side = (a, s) => Array.isArray(a[0]) ? a[s] : a, O = [0, 0], down = sit ? B.hip[0] - sit : 0;
  for (let i = 0; i < B.n; i++) {
    const limb = B.body[i * 4 + 1] & 15, k = i * 3; if (limb) {
      const arm = limb > 2, [a, b] = side(arm ? arms : legs, limb % 2 ? 0 : 1), w = B.body[i * 4 + 2] / 255, v = B.body[i * 4 + 3] / 255, low = arm ? b : -b;
      turn(pos, k, arm ? B.elbow : B.knee, low * v); turn(nor, k, O, low * v); turn(pos, k, arm ? B.shoulder : B.hip, a * w); turn(nor, k, O, a * w);
    }
    pos[k + 1] -= down;
  }
  return { pos, nor };
}
// The parts of such a figure by colour, for things that are baked together: [{ hue, geo }].
export function pieces(B, pose, show = [SHOW.ALWAYS]) {
  const { pos, nor } = posed(B, pose), by = new Map();
  for (let i = 0; i < B.index.length; i += 3) { const t = [B.index[i], B.index[i + 1], B.index[i + 2]]; if (!t.every(q => show.includes(B.body[q * 4 + 1] >> 4))) continue; const h = B.body[t[0] * 4]; if (!by.has(h)) by.set(h, []); by.get(h).push(...t); }
  return [...by].map(([hue, ix]) => {
    const at = new Map(), p = [], n = [], out = ix.map(q => { if (!at.has(q)) { at.set(q, at.size); p.push(pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]); n.push(nor[q * 3], nor[q * 3 + 1], nor[q * 3 + 2]); } return at.get(q); }), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setIndex(out); return { hue, geo };
  });
}
