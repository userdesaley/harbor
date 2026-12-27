// Turns many coloured primitives into one geometry, so a whole building or ship is a single draw call.
import * as THREE from 'three';

// Uniforms shared by every material of baked parts. The world module sets night (0 day .. 1 night) and wet (0..1) each frame.
export const shared = { night: { value: 0 }, wet: { value: 0 } };
// Solid things near the water enable this layer and are then seen in it. Lights have it too.
export const MIRRORED = 1;

/* The colour curve of the whole picture: a little less colour, a soft film shoulder, a trace of warmth in the lights and of blue in the darks.
   It takes the place of three's empty CustomToneMapping, so every material follows. film() is the same curve for colours that skip the shaders. */
const FILM = { grey: .14, warm: [.010, .004, -.012], cool: [-.006, 0, .010] };
export function useFilm(renderer) {
  const C = THREE.ShaderChunk, v = a => `vec3(${a.map(n => n.toFixed(3)).join(', ')})`;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
    color *= toneMappingExposure; vec3 x = max(mix(color, vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), ${FILM.grey.toFixed(2)}), 0.0);
    x = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14); float m = dot(x, vec3(1.0 / 3.0));
    return clamp(x + ${v(FILM.warm)} * smoothstep(0.35, 0.95, m) + ${v(FILM.cool)} * (1.0 - smoothstep(0.0, 0.5, m)), 0.0, 1.0); }`);
  renderer.toneMapping = THREE.CustomToneMapping;
}
export function film(c, out, exposure) {
  const l = (c.r * .2126 + c.g * .7152 + c.b * .0722) * FILM.grey, fit = v => { v = Math.max(0, (v * (1 - FILM.grey) + l) * exposure); return v * (2.51 * v + .03) / (v * (2.43 * v + .59) + .14); };
  const r = fit(c.r), g = fit(c.g), b = fit(c.b), m = (r + g + b) / 3, s = THREE.MathUtils.smoothstep, w = s(m, .35, .95), d = 1 - s(m, 0, .5), ch = (v, i) => Math.min(1, Math.max(0, v + FILM.warm[i] * w + FILM.cool[i] * d));
  return out.setRGB(ch(r, 0), ch(g, 1), ch(b, 2));
}

export const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
// Collects quads; each is turned to face the given normal, so nobody has to think about winding.
export class Quads {
  constructor() { this.p = []; this.n = []; this.ix = []; this.s = []; }
  // shade: how light the corners are, for a colour that runs from dark to light.
  quad(a, b, c, d, n, na = n, nb = n, nc = n, nd = n, shade = null) {
    const k = this.p.length / 3, ux = b[0] - a[0] + c[0] - d[0], uy = b[1] - a[1] + c[1] - d[1], uz = b[2] - a[2] + c[2] - d[2], vx = d[0] - a[0] + c[0] - b[0], vy = d[1] - a[1] + c[1] - b[1], vz = d[2] - a[2] + c[2] - b[2];
    const dot = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
    this.p.push(...a, ...b, ...c, ...d); this.n.push(...na, ...nb, ...nc, ...nd); if (shade) this.s.push(...shade);
    if (dot >= 0) this.ix.push(k, k + 1, k + 2, k, k + 2, k + 3); else this.ix.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setIndex(this.ix); if (this.s.length) g.setAttribute('shade', new THREE.Float32BufferAttribute(this.s, 1));
    return g;
  }
  into(b, color, o, x = 0, y = 0, z = 0) { if (this.ix.length) b.add(this.geo(), color, x, y, z, o); }
}

const tmpM = new THREE.Matrix4(), tmpE = new THREE.Euler(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpC = new THREE.Color();

/* Options for every part: { rx, ry, rz, sx, sy, sz, paint, glow, rust, flat }
   paint 0..1: takes the boat's livery colour. glow 0..1: lights up at night. rust 0..1: takes rust. flat: faceted shading. */
export class Baker {
  constructor() { this.parts = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    let g = geo.index && o.flat ? geo.toNonIndexed() : geo.clone();
    if (o.flat) g.computeVertexNormals();
    tmpM.compose(tmpP.set(x, y, z), tmpQ.setFromEuler(tmpE.set(o.rx || 0, o.ry || 0, o.rz || 0)), tmpS.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1));
    g.applyMatrix4(tmpM);
    this.parts.push({ g, color, mask: [o.paint || 0, o.glow || 0, o.rust || 0] });
    return this;
  }
  // x, z = centre; y = underside.
  box(w, h, d, color, x, y, z, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, o); }
  cyl(top, bottom, h, color, x, y, z, o = {}) { return this.add(new THREE.CylinderGeometry(top, bottom, h, o.seg || 10), color, x, y + h / 2, z, o); }
  ball(r, color, x, y, z, o = {}) { return this.add(new THREE.SphereGeometry(r, o.seg || 10, o.rings || 7), color, x, y, z, o); }
  // Pitched roof: ridge along x, w long, d deep, h high; y = eaves.
  gable(w, h, d, color, x, y, z, o) {
    const g = new THREE.BufferGeometry(), a = w / 2, b = d / 2;
    const v = [[-a, 0, b], [a, 0, b], [a, h, 0], [-a, h, 0], [a, 0, -b], [-a, 0, -b]];
    const tri = [0, 1, 2, 0, 2, 3, 4, 5, 3, 4, 3, 2, 1, 4, 2, 5, 0, 3, 0, 5, 4, 0, 4, 1];
    g.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap(i => v[i]), 3)); g.computeVertexNormals();
    return this.add(g, color, x, y, z, o);
  }
  // Thin rod between two points, for masts, rails and rigging.
  rod(r, a, b, color, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const g = new THREE.CylinderGeometry(r, r, L, o.seg || 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    return this.add(g, color, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2, o);
  }
  // One geometry with position, normal, color (vec3, linear) and aMask (vec3).
  bake() {
    let n = 0, m = 0;
    for (const { g } of this.parts) { n += g.attributes.position.count; m += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), mask = new Float32Array(n * 3), idx = n > 65535 ? new Uint32Array(m) : new Uint16Array(m);
    let v = 0, k = 0;
    for (const { g, color, mask: a } of this.parts) {
      const c = g.attributes.position.count, sh = g.attributes.shade; tmpC.set(color);
      pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3);
      for (let i = v; i < v + c; i++) { const l = sh ? sh.getX(i - v) : 1; col[i * 3] = tmpC.r * l; col[i * 3 + 1] = tmpC.g * l; col[i * 3 + 2] = tmpC.b * l; mask.set(a, i * 3); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[k++] = g.index.array[i] + v; else for (let i = 0; i < c; i++) idx[k++] = i + v;
      v += c; g.dispose();
    }
    this.parts = [];
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('aMask', new THREE.BufferAttribute(mask, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere(); out.computeBoundingBox();
    return out;
  }
}
