// Trees, palms, hedges and grass: one picture of leaves, crowns made of flat cards, and one instanced mesh for each kind.
import * as THREE from 'three';
import { S, clamp, landMaterial, seeded } from './sky.js';

const PI = Math.PI, N = 256;
const LEAF = [0, 0], NEEDLE = [1, 0], FROND = [0, 1], GRASS = [1, 1];             // cells of the picture, from the top left

// Grey leaves on nothing; the colour comes from the plant. A small solid square in a corner stands for bark.
function leafPicture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = N * 2; const g = cv.getContext('2d'), r = seeded(5);
  const grey = (a, b) => { const l = a + r() * (b - a) | 0; return `rgb(${l},${l},${l})`; }, cell = ([i, j], draw) => { g.save(); g.translate(i * N, j * N); g.beginPath(); g.rect(8, 8, N - 16, N - 16); g.clip(); draw(); g.restore(); };
  const stroke = (x, y, a, l, w, c, bend = 0) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.sin(a) * l * .5, y - Math.cos(a) * l * .5, x + Math.sin(a + bend) * l, y - Math.cos(a + bend) * l); g.stroke(); };
  g.lineCap = 'round';
  cell(LEAF, () => { for (let i = 0; i < 430; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 110, l = 5 + r() * 6; g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(r() * 6.283); g.fillStyle = grey(95 + i * .18, 170 + i * .18); g.beginPath(); g.ellipse(0, 0, l, l * .48, 0, 0, 6.3); g.fill(); g.restore(); } });
  cell(NEEDLE, () => { for (let i = 0; i < 26; i++) { const t = i / 26, y = 246 - t * 226, l = (1 - t) * 104 + 12; for (const s of [-1, 1]) { const a = s * (1.12 - t * .5); for (let k = 0; k <= 7; k++) { const u = k / 7, x0 = 128 + Math.sin(a) * l * u, y0 = y - Math.cos(a) * l * u; for (const q of [-1, 1]) stroke(x0, y0, a + q * .75, 15 * (1.1 - u * .5), 2.6, grey(110, 235)); } stroke(128, y, a, l, 2.4, grey(90, 130)); } } stroke(128, 250, 0, 236, 4, grey(80, 100)); });
  cell(FROND, () => { for (let i = 0; i < 46; i++) { const t = i / 46, y = 246 - t * 232, l = 116 * Math.sin(Math.min(1, t * 1.05 + .16) * PI) ** .7 + 8; for (const s of [-1, 1]) stroke(128, y, s * (1.15 - t * .75), l, 5.2, grey(130, 240), s * .22); } stroke(128, 250, 0, 236, 5, '#dcdcdc'); });
  cell(GRASS, () => { for (let i = 0; i < 74; i++) { const a = (r() - .5) * 1.5; stroke(128 + (r() - .5) * 120, 250, a * .5, 90 + r() * 140, 3 + r() * 3, grey(120, 240), a * .7); } });
  g.fillStyle = '#fff'; g.fillRect(N, N, 8, 8);
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 2; return t;
}
const BARK = [(N + 4) / (N * 2), 1 - (N + 4) / (N * 2)];

// Collects cards and stems into one geometry. Card normals point away from the middle of the crown, so its light is soft and round.
class Cards {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.mask = []; this.idx = []; }
  vertex(p, n, u, v, l, code) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v); if (l.length) this.col.push(...l); else this.col.push(l, l, l); this.mask.push(code, 0, 0); return this.pos.length / 3 - 1; }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
  // A strip along the points of `path`, w wide across `side`; k: how light it is.
  strip(path, side, w, normal, cell, k = 1) {
    const u0 = cell[0] / 2, v0 = 1 - (cell[1] + 1) / 2, e = .012; let last = null;
    path.forEach((q, i) => { const v = v0 + e + (.5 - 2 * e) * i / (path.length - 1), row = [-1, 1].map(s => this.vertex(q.clone().addScaledVector(side, s * w), normal, u0 + (s < 0 ? e : .5 - e), v, typeof k === 'function' ? k(i / (path.length - 1)) : k, S.leaf)); if (last) this.quad(last[0], last[1], row[1], row[0]); last = row; });
  }
  stem(path, color, seg) {
    const c = new THREE.Color(color).toArray(), n = new THREE.Vector3(); let last = null;
    for (const [x, y, z, r] of path) { const row = []; for (let i = 0; i < seg; i++) { const a = i / seg * PI * 2; n.set(Math.cos(a), 0, Math.sin(a)); row.push(this.vertex(new THREE.Vector3(x + n.x * r, y, z + n.z * r), n, BARK[0], BARK[1], c, 0)); } if (last) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; this.quad(last[j], last[i], row[i], row[j]); } last = row; }
  }
  geo() {
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['color', this.col, 3], ['aMask', this.mask, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    g.setIndex(this.idx); g.computeBoundingSphere(); return g;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// n cards on the skin of a few balls [x, y, z, radius]. Low and inner cards are darker.
function crown(k, n, seed, balls, size, sink = 0) {
  const r = seeded(seed), lo = Math.min(...balls.map(b => b[1] - b[3])), hi = Math.max(...balls.map(b => b[1] + b[3])), mid = V(0, lo + (hi - lo) * .32, 0);
  for (let i = 0; i < n; i++) {
    const b = balls[i % balls.length], u = Math.max(-1 + sink, r() * 2 - 1), a = r() * PI * 2, w = Math.sqrt(1 - u * u), out = V(w * Math.cos(a), u, w * Math.sin(a)), c = V(b[0], b[1], b[2]).addScaledVector(out, b[3] * .74), s = b[3] * size * (.8 + r() * .4);
    const f = out.clone().addScaledVector(V(r() - .5, r() - .5, r() - .5), 1.1).normalize(), right = V(r() - .5, (r() - .5) * .6, r() - .5).cross(f).normalize(), up = f.clone().cross(right), normal = c.clone().sub(mid).normalize().lerp(out, .4).normalize(), h = clamp((c.y - lo) / (hi - lo));
    k.strip([c.clone().addScaledVector(up, -s), c.clone().addScaledVector(up, s)], right, s, normal, LEAF, (.50 + .50 * h) * (.88 + r() * .24));
  }
}
const GEO = {
  tree() { const k = new Cards(); k.stem([[0, -.8, 0, .34], [.05, 1.6, 0, .22], [0, 4.2, .1, .12]], '#5a4838', 5); for (const [x, z] of [[1.3, -.4], [-1.3, .7]]) k.stem([[0, 2, 0, .13], [x, 4.4, z, .06]], '#5a4838', 3); crown(k, 38, 7, [[0, 4.2, 0, 2.3], [1.5, 5.2, -.5, 1.7], [-1.5, 4.9, .8, 1.7], [.2, 6.2, .2, 1.5], [.5, 4, 1.5, 1.5]], .74); return k.geo(); },
  far() { const k = new Cards(); k.stem([[0, -.8, 0, .4], [0, 3, 0, .24]], '#5a4838', 3); crown(k, 15, 11, [[0, 4.1, 0, 2.5], [1.2, 5.2, -.4, 2], [-1.2, 5, .7, 2]], .98); return k.geo(); },
  pine() {
    const k = new Cards(); k.stem([[0, -.8, 0, .32], [0, 7.6, 0, .08]], '#574536', 3); const r = seeded(3);
    for (let t = 0; t < 5; t++) for (let i = 0; i < 4; i++) { const h = t / 5, a = (i + t * .5) / 4 * PI * 2 + r() * .3, L = 3 * (1 - h) ** .85 + .5, o = V(Math.cos(a), 0, Math.sin(a)), y = 1.3 + h * 6.6; k.strip([V(0, y + .5, 0), o.clone().multiplyScalar(L).setY(y - L * .28)], V(-o.z, 0, o.x), L * .68, V(o.x * .8, .62, o.z * .8).normalize(), NEEDLE, s => .5 + .5 * s); }
    for (const a of [0, 1.57]) k.strip([V(0, 7, 0), V(0, 9.4, 0)], V(Math.cos(a), 0, Math.sin(a)), .55, V(.3, .9, .3).normalize(), NEEDLE); return k.geo();
  },
  palm() {
    const k = new Cards(); k.stem([[0, -.6, 0, .25], [.12, 2.2, 0, .18], [.1, 4.6, 0, .15], [-.1, 6.5, 0, .17]], '#85705a', 5); const r = seeded(9);
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2 + r() * .35, L = 2.9 + r() * .7, up = i % 3 ? .35 : 1.15, o = V(Math.cos(a), 0, Math.sin(a)); k.strip([0, .45, 1].map(t => o.clone().multiplyScalar(L * (t - .12 * t * t)).add(V(-.1, 6.45 + Math.sin(t * 2.2) * up - t * t * (1.7 + up * .3), 0))), V(-o.z, .12 * (i % 2 ? 1 : -1), o.x), .62, V(o.x * .5, .85, o.z * .5).normalize(), FROND, s => .62 + .4 * s); }
    return k.geo();
  },
  shrub() { const k = new Cards(); crown(k, 9, 21, [[0, .42, 0, .72], [.42, .4, .3, .55], [-.4, .36, -.25, .55]], .98, .75); return k.geo(); },
  tuft() { const k = new Cards(), r = seeded(4); for (let i = 0; i < 3; i++) { const a = i / 3 * PI + r() * .4; k.strip([V((r() - .5) * .3, -.08, (r() - .5) * .3), V((r() - .5) * .5, .8 + r() * .3, (r() - .5) * .5)], V(Math.cos(a), 0, Math.sin(a)), .62, V(0, 1, 0), GRASS, s => .45 + .6 * s); } return k.geo(); },
};
// Colour of a plant without one of its own; r is its random number 0..1. ROOM: how many more may stand on plots, docks and the quay.
const hue = (h0, h1, s, l0, l1) => (c, r) => c.setHSL(h0 + r * (h1 - h0), s, l0 + (r * 7 % 1) * (l1 - l0), THREE.SRGBColorSpace);
const HUE = { tree: hue(.18, .26, .33, .25, .36), pine: hue(.25, .34, .26, .20, .27), palm: hue(.18, .23, .36, .26, .34), shrub: hue(.18, .27, .36, .25, .36), tuft: hue(.13, .22, .34, .40, .52) };
const ROOM = { tree: 130, shrub: 330, palm: 8, tuft: 60 }, CASTS = { tree: true, palm: true };

/* A plant: { kind, x, y, z, s: size, r: random 0..1, color, h: height factor, w, l: width along x and z, yaw }.
   Kinds: tree, far (a tree with fewer leaves), pine, palm, shrub, tuft. */
export class Plants {
  constructor(scene) {
    const map = leafPicture(); this.scene = scene; this.kinds = {}; this.extra = []; this.q = 2; this.near = true;
    // the alpha picks the samples of a pixel and is not written, or the page behind the canvas would shine through the edges
    this.mat = landMaterial({ leaf: true, sway: true }, { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    this.mat.userData.u.uLeaf = { value: map };
    this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });      // three replaces the map and alphaTest of such a material, so the leaves are cut out here
    this.depth.onBeforeCompile = s => {
      s.uniforms.uLeaf = { value: map }; s.vertexShader = 'varying vec2 vLeaf;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLeaf = uv;');
      s.fragmentShader = 'uniform sampler2D uLeaf; varying vec2 vLeaf;\n' + s.fragmentShader.replace('#include <map_fragment>', 'if (texture2D(uLeaf, vLeaf, -1.0).a < 0.4) discard;');
    };
  }
  // The ones that always stand there. The first in the list are the last to go on lower quality.
  plant(list) {
    for (const kind in GEO) {
      const own = list.filter(p => p.kind === kind), m = new THREE.InstancedMesh(GEO[kind](), this.mat, own.length + (ROOM[kind] || 0)); m.count = 0; m.frustumCulled = false; m.customDepthMaterial = this.depth; m.setColorAt(0, new THREE.Color()); this.scene.add(m); this.kinds[kind] = { m, own, room: ROOM[kind] || 0, extra: 0 };
    }
    this.set([]);
  }
  // The ones on plots, docks and the quay come and go with what is built.
  set(extra) {
    const o = new THREE.Object3D(), c = new THREE.Color();
    for (const kind in this.kinds) {
      const K = this.kinds[kind], more = extra.filter(p => p.kind === kind).slice(0, K.room); if (!more.length && !K.extra && K.set) continue; K.extra = more.length; K.set = true;
      [...more, ...K.own].forEach((p, i) => {
        const r = p.r ?? Math.abs(Math.sin(p.x * 12.9 + p.z * 78.2) * 43758.5) % 1; o.position.set(p.x, p.y, p.z); o.rotation.y = p.yaw ?? r * 40; o.scale.set(p.s * (p.w || 1), p.s * (p.h || .9 + r * .25), p.s * (p.l || 1)); o.updateMatrix();
        K.m.setMatrixAt(i, o.matrix); K.m.setColorAt(i, p.color ? c.set(p.color) : (HUE[kind] || HUE.tree)(c, r));
      });
      K.m.instanceMatrix.needsUpdate = K.m.instanceColor.needsUpdate = true;
    }
    this.use();
  }
  use() { for (const kind in this.kinds) { const K = this.kinds[kind]; K.m.count = K.extra + Math.round(K.own.length * [.5, .8, 1][this.q]); K.m.castShadow = this.near && this.q > 0 && !!CASTS[kind]; } }
  setQuality(q) { this.q = q; this.use(); }
  cast(near) { if (near !== this.near) { this.near = near; this.use(); } }
}
