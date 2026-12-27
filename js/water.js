// The sea: a polar grid that follows the camera target, shaped by the same waves the boats ride on.
import * as THREE from 'three';
import { WAVES, WAVE_GLSL, shelter } from './waves.js';
import { QUAY } from './layout.js';
import { MIRRORED } from './gfx.js';
import { CLOUD_GLSL, SKY_GLSL, seeded, skyU, smooth } from './sky.js';

const SECTORS = 128, RINGS = 96, REACH = 3400, STEP = 4;
const f = n => n.toFixed(5);

// Tiling slope map: a sum of sine waves whose wave numbers are whole, looked up in a table.
function rippleTexture() {
  const N = 256, rnd = seeded(77), cos = new Float32Array(N), bend = new Float32Array(N * N), sx = new Float32Array(N * N), sy = new Float32Array(N * N);
  for (let i = 0; i < N; i++) cos[i] = Math.cos(i / N * Math.PI * 2);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) bend[y * N + x] = 12 * cos[(x + 2 * y) & 255] + 9 * cos[(3 * x - 2 * y + 90) & 255];
  // Endless straight waves would cross in a regular lattice, so each one lives only in a few patches of the tile and is bent a little.
  for (let w = 0; w < 70; w++) {
    const mx = 1 + rnd() * 3 | 0, my = (rnd() * 7 | 0) - 3, mp = rnd() * N | 0;
    const a = (rnd() - .5) * 3.0 + .5, k = 6 + 38 * Math.pow(rnd(), 1.3), kx = Math.round(Math.sin(a) * k), ky = Math.round(Math.cos(a) * k), ph = rnd() * N | 0, len = Math.hypot(kx, ky) || 1, s = Math.pow(len, -.2);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const e = cos[(mx * x + my * y + mp) & 255], c = e <= 0 ? 0 : cos[(kx * x + ky * y + bend[y * N + x] + ph) & 255] * s * e; sx[y * N + x] += c * kx / len; sy[y * N + x] += c * ky / len; }
  }
  let m = 0; for (let i = 0; i < N * N; i++) m = Math.max(m, Math.abs(sx[i]), Math.abs(sy[i]));
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), im = g.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { im.data[i * 4] = 127.5 + sx[i] / m * 127; im.data[i * 4 + 1] = 127.5 + sy[i] / m * 127; im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 2; return t;        // more would keep only the ripples that run away from the eye, which look like streaks
}

/* What the water sees: the harbor drawn from a camera mirrored at sea level, at half size and in every second frame, always between two shadow maps.
   Only things on the layer MIRRORED are in it. `at` leads from a spot on the sea to its place in the picture as it was drawn, so nothing swims while the camera moves on. */
const EDGE = .95, KEEL = 1;                                                       // the picture shows a little more than the screen, and hulls down to 1 m below the surface
class Mirror {
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
    this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(MIRRORED); this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false;
    this.at = new THREE.Matrix4(); this.flip = new THREE.Matrix4().makeScale(1, -1, 1); this.toUv = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, 1, 0, 0, 0, 0, 1);
    this.size = new THREE.Vector2(); this.plane = new THREE.Plane(); this.up = new THREE.Vector3(0, 1, 0); this.sea = new THREE.Vector3(0, -KEEL, 0); this.q = new THREE.Vector4(); this.v = new THREE.Vector4(); this.back = new THREE.Color();
    this.ready = false; this.age = 9; this.was = new THREE.Matrix4();
  }
  aim(camera) {
    const c = this.cam, e = c.projectionMatrix.copy(camera.projectionMatrix).elements, p = this.plane, v = this.v, q = this.q;
    this.was.copy(camera.matrixWorld);
    c.matrixWorld.copy(this.flip).multiply(camera.matrixWorld).multiply(this.flip); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    e[0] *= EDGE; e[8] *= EDGE; e[5] *= EDGE; e[9] *= -EDGE;
    this.at.copy(this.toUv).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // The near plane is laid along the sea, so that what is under water does not hide what is above it.
    p.setFromNormalAndCoplanarPoint(this.up, this.sea).applyMatrix4(c.matrixWorldInverse); v.set(p.normal.x, p.normal.y, p.normal.z, p.constant);
    q.set((Math.sign(v.x) + e[8]) / e[0], (Math.sign(v.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v.multiplyScalar(2 / v.dot(q));
    e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  into(renderer, draw) {
    const map = renderer.shadowMap, due = map.needsUpdate, alpha = renderer.getClearAlpha(); renderer.getClearColor(this.back);
    map.needsUpdate = false; renderer.setClearColor(0, 0); renderer.setRenderTarget(this.rt);
    try { draw(); } finally { renderer.setRenderTarget(null); renderer.setClearColor(this.back, alpha); map.needsUpdate = due; }
  }
  // Makes the second set of shaders while the loading screen is still up.
  compile(renderer, scene, camera) {
    const seen = new Set(); this.aim(camera);
    this.into(renderer, () => scene.traverse(o => { if (o.material && o.layers.isEnabled(MIRRORED) && !seen.has(o.material)) { seen.add(o.material); renderer.compile(o, this.cam, scene); } }));
    this.ready = true;
  }
  draw(renderer, scene, camera) {
    if (!this.ready) return; this.age++;
    const a = this.was.elements, b = camera.matrixWorld.elements, cut = Math.abs(a[12] - b[12]) + Math.abs(a[13] - b[13]) + Math.abs(a[14] - b[14]) > 4 + b[13] * .1 || a[8] * b[8] + a[9] * b[9] + a[10] * b[10] < .9994;
    if (this.age < 2 && !cut || renderer.shadowMap.needsUpdate && !cut) return;
    renderer.getDrawingBufferSize(this.size); this.rt.setSize(Math.ceil(this.size.x / 2), Math.ceil(this.size.y / 2));
    this.age = 0; this.aim(camera); this.into(renderer, () => renderer.render(scene, this.cam));
  }
}

const f3 = a => `vec3(${a.map(f).join(',')})`, inQuay = `p.x > ${f(QUAY.x0)} && p.x < ${f(QUAY.x1)}`;
// vec2 ripples(p, dist, sh): slope of the sea at a spot seen from dist metres. The water and the lamp light on it use the same one, so both break at the same places.
export const RIPPLE_GLSL = `
uniform sampler2D uNoise, uRip; uniform vec4 uFlow; uniform float uTime, uAmp; vec4 zone; float puff;
// One ripple layer: q in tiles. Every patch of sea reads its own part of the texture and blends into its neighbours, so no period shows.
// Where a pixel covers a good part of a tile the layer fades out.
vec2 fadeRip(vec2 q, vec2 t){ vec2 w = fwidth(q); return t * (1.0 - smoothstep(0.08, 0.42, max(w.x, w.y))); }
vec2 patchRip(vec2 q, float k){
  float i = floor(k), f = smoothstep(0.25, 0.75, k - i); vec2 dx = dFdx(q), dy = dFdy(q), o1 = sin(vec2(37.0, 71.0) * i) * 7.0, o2 = sin(vec2(37.0, 71.0) * (i + 1.0)) * 7.0;
  return fadeRip(q, mix(textureGrad(uRip, q + o1, dx, dy).rg, textureGrad(uRip, q + o2, dx, dy).rg, f) * 2.0 - 1.0);
}
vec2 waveG(vec2 p, float t){ return ${WAVES.map(([kx, kz, w, a]) => `vec2(${f(kx)},${f(kz)})*cos(p.x*${f(kx)}+p.y*${f(kz)}+t*${f(w)})*${f(a)}`).join('+')}; }
vec2 ripples(vec2 p, float dist, float sh){
  zone = texture2D(uNoise, p.yx / 530.0 + 0.37, 2.0);
  vec2 s = patchRip(p / 31.0 + uFlow.xy, zone.r * 9.0) * 0.32 * mix(1.0, 0.42, smoothstep(140.0, 700.0, dist));
  #if TAPS > 1
  { const mat2 R = mat2(0.7986, 0.6018, -0.6018, 0.7986); s += (patchRip(R * p / 12.7 + uFlow.zw, zone.b * 17.0) * R) * 0.20 / (1.0 + dist * 0.0030); }      // turned by 37 degrees
  #endif
  #if TAPS > 2
  { const mat2 R = mat2(0.3256, 0.9455, -0.9455, 0.3256); bool near = dist < 60.0;         // turned by 71 degrees: fine ripples close by, broad ones far away
    s += (patchRip(near ? R * p / 4.6 - uFlow.zw * 2.0 : R * p / 83.0 - uFlow.zw * 0.24, zone.g * 7.0) * R) * (near ? 0.15 * smoothstep(60.0, 14.0, dist) : 0.19 * smoothstep(60.0, 320.0, dist)); }
  #endif
  puff = smoothstep(0.36, 0.66, texture2D(uNoise, p / 270.0 - uFlow.xy * 0.16, 1.0).b);   // cat's paws of wind, 40 to 90 m wide
  s *= mix(0.60, 0.62 + 0.42 * uAmp, sh) * (0.65 + 0.7 * texture2D(uNoise, p / 610.0 + uFlow.xy * 0.02).r) * (0.72 + 0.56 * puff) * mix(1.0, 0.45, smoothstep(200.0, 1400.0, dist));
  return s + waveG(p + (zone.rg - 0.5) * 22.0, uTime) * (0.7 + 0.6 * zone.b) * uAmp * sh * mix(1.0, 0.5, smoothstep(150.0, 900.0, dist)) * 1.25;
}`;

export class Water {
  constructor(scene, shore) {
    const pos = new Float32Array((SECTORS * RINGS + 1) * 3), idx = [], K = 5.3;
    for (let r = 0; r < RINGS; r++) for (let s = 0; s < SECTORS; s++) {
      const R = REACH * (Math.exp(K * (r + 1) / RINGS) - 1) / (Math.exp(K) - 1), a = (s + (r % 2) * .5) / SECTORS * Math.PI * 2, i = 1 + r * SECTORS + s;
      pos[i * 3] = Math.cos(a) * R; pos[i * 3 + 2] = Math.sin(a) * R;
      const n = 1 + r * SECTORS + (s + 1) % SECTORS;
      if (!r) idx.push(0, n, i);
      else { const p = i - SECTORS, q = n - SECTORS; if (r % 2) idx.push(p, q, i, q, n, i); else idx.push(p, q, n, p, n, i); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    const M = this.mirror = new Mirror(); this.scene = scene; this.q = 2; this.on = true;
    this.ripU = { uNoise: skyU.uNoise, uTime: skyU.uTime, uAmp: { value: .6 }, uRip: { value: rippleTexture() }, uFlow: { value: new THREE.Vector4() } };
    this.u = { ...skyU, ...this.ripU, uC: { value: new THREE.Vector2() }, uShore: { value: shore.tex }, uMap: { value: new THREE.Vector4(shore.x0, shore.z0, 1 / shore.w, 1 / shore.d) },
      uGlint: { value: new THREE.Color() }, uGlintDir: { value: new THREE.Vector3(0, 1, 0) }, uGreyness: { value: 0 },
      uMirror: { value: M.rt.texture }, uMirrorAt: { value: M.at }, uMir: { value: new THREE.Vector3() }, uShadow: { value: null }, uShadowAt: { value: new THREE.Matrix4() }, uShade: { value: new THREE.Vector3(0, 1, 0) } };
    this.mat = new THREE.ShaderMaterial({
      fog: false, uniforms: this.u, defines: { TAPS: 3 },
      vertexShader: `uniform float uTime, uAmp; uniform vec2 uC; varying vec3 vW; varying float vFogD, vH; ${WAVE_GLSL}
        void main(){ vec3 w = position; w.xz += uC; float r = length(position.xz); vH = waveH(w.xz, uTime, uAmp); w.y = vH * (1.0 - smoothstep(500.0, 1500.0, r)); vW = w;
          vec4 v = viewMatrix * vec4(w, 1.0); vFogD = -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform sampler2D uShore, uMirror, uShadow; uniform mat4 uMirrorAt, uShadowAt; uniform vec4 uMap; uniform float uGreyness; uniform vec3 uLit, uGlint, uGlintDir, uMir, uShade; varying vec3 vW; varying float vFogD, vH;
        #include <packing>
        ${SKY_GLSL} ${WAVE_GLSL} ${RIPPLE_GLSL} ${CLOUD_GLSL}
        // Sun on the water, 0..1, from the shadow map of the scene. uShade: on, one texel, light left in the shade.
        float sunAt(vec3 w){
          vec3 c = (uShadowAt * vec4(w, 1.0)).xyz; vec2 e = min(c.xy, 1.0 - c.xy); float in1 = smoothstep(0.0, 0.04, min(e.x, e.y)); if (in1 <= 0.0 || c.z > 1.0) return 1.0;
          c.z -= 0.0006; float t = uShade.y, r = 0.0;
          r += step(c.z, unpackRGBAToDepth(texture2D(uShadow, c.xy + t * vec2(-0.9, -0.5)))); r += step(c.z, unpackRGBAToDepth(texture2D(uShadow, c.xy + t * vec2(0.5, -0.9))));
          r += step(c.z, unpackRGBAToDepth(texture2D(uShadow, c.xy + t * vec2(-0.5, 0.9)))); r += step(c.z, unpackRGBAToDepth(texture2D(uShadow, c.xy + t * vec2(0.9, 0.5))));
          return mix(1.0, r * 0.25, in1);
        }
        // The mirror picture at p. A ripple that leans shows something higher, lower or beside: much from close by, little from far above, for things of about 3 m.
        // What the ripples too small to draw would do is a blur, longer up and down than across. uMir: strength, picture heights per radian, picture widths per radian.
        vec4 mirrored(vec2 p, vec2 s, vec3 v, float dist){
          vec4 h = uMirrorAt * vec4(p.x, 0.0, p.y, 1.0); vec2 e = normalize(v.xz); float k = 6.0 / (3.0 + cameraPosition.y), up = -dot(s, e) * k;
          vec2 uv = h.xy / h.w + vec2(dot(s, vec2(-e.y, e.x)) * v.y * k * uMir.z, up * (up > 0.0 ? 1.0 : 0.5) * uMir.y);
          float w = (0.012 + 0.035 * smoothstep(8.0, 260.0, dist)) * (0.6 + 0.6 * uAmp) * k * uMir.y;
          return textureGrad(uMirror, uv, vec2(w * max(0.2, v.y), 0.0), vec2(0.0, w));
        }
        void main(){
          vec2 p = vW.xz; vec3 toC = cameraPosition - vW; float dist = length(toC); vec3 v = toC / dist;
          float sh = shelter(p), nf = 1.0 / (1.0 + dist * 0.0030), clearK = 1.0 - uGreyness;
          vec4 dm = texture2D(uShore, (p - uMap.xy) * uMap.zw); float depth = dm.r * 12.0, edge = dm.g * 24.0, nz = texture2D(uNoise, p / 610.0 + uFlow.xy * 0.02).g;
          vec2 s = ripples(p, dist, sh);
          vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
          float nv = max(dot(n, v), 0.0), fres = min(0.024 + 0.976 * pow(1.0 - nv, mix(4.2, 5.0, uGreyness)), 0.76);
          vec3 r = reflect(-v, n); r.y = abs(r.y) * 0.93 + 0.045 + 0.07 * sh * clearK; r = normalize(r);
          vec3 refl = skyCol(r) * mix(1.0, 0.66 + 0.34 * smoothstep(0.04, 0.34, r.y), sh * clearK);      // out at sea other waves stand in front of the bright horizon
          if (uMir.x > 0.001) { vec4 m = mirrored(p, s, v, dist) * uMir.x * (1.0 - smoothstep(0.15, 1.2, uAmp * sh)); refl = refl * (1.0 - min(m.a, 1.0)) + m.rgb; }
          // without the picture at least the quay wall lies in the still water in front of it
          if (uMir.x < 0.999 && r.z < -0.05 && p.y < 30.0 && ${inQuay}) { float hy = r.y / -r.z * p.y; refl = mix(refl, vec3(0.20, 0.19, 0.165) * uLit, 0.85 * (1.0 - uMir.x) * (1.0 - smoothstep(1.6, 3.6, hy))); }
          float sun = uShade.x > 0.5 ? sunAt(vec3(p.x + s.x * 2.4, vW.y, p.y + s.y * 2.4)) : 1.0;
          vec3 deep = mix(${f3([.017, .056, .072])}, ${f3([.034, .072, .088])}, uGreyness), mid = mix(${f3([.036, .094, .108])}, ${f3([.075, .150, .160])}, uGreyness);
          vec3 body = mix(vec3(0.50, 0.42, 0.27), vec3(0.08, 0.36, 0.36), 1.0 - exp(-depth * 1.1));
          body = mix(body, mid, smoothstep(1.2, 6.5, depth)); body = mix(body, deep, smoothstep(5.0, 12.0, depth) * mix(0.35, 1.0, sh));
          body = mix(body, mix(vec3(0.052, 0.140, 0.140), vec3(0.070, 0.230, 0.235), uGreyness), 0.34 * exp(-edge * 0.16) * smoothstep(0.5, 3.0, depth));          // the lighter foot of the quay and the breakwater
          body *= (1.0 + mix(1.0, 1.5, uGreyness) * clamp(dot(s, uGlintDir.xz), -0.35, 0.45)) * (0.90 + 0.18 * puff);
          body *= 0.86 + 0.28 * nz + 0.22 * clamp(vH, -1.0, 1.4) * sh;
          body += vec3(0.02, 0.13, 0.12) * max(vH, 0.0) * sh * max(dot(-v, uGlintDir), 0.0) * 0.6;
          sun *= cloudAt(p); vec3 lit = uLit * mix(uShade.z, 1.0, sun), c = mix(body * lit * 1.15, refl, fres);
          // sun or moon on the water: a broad path plus sparks
          vec3 rs = reflect(-v, normalize(vec3(-s.x * 1.25, 1.0, -s.y * 1.25))); float sp = max(dot(rs, uGlintDir), 0.0);
          c += uGlint * sun * (pow(sp, 420.0) * 4.0 + pow(sp, 64.0) * 0.11 * (0.4 + 0.6 * nf));
          // foam: along every edge, and on breaking crests
          float fn = texture2D(uNoise, p / 15.0 + uFlow.xy * 0.6).g, fn2 = texture2D(uNoise, p / 5.3 - uFlow.zw * 0.3).g;
          float swell = 0.5 + 0.5 * sin(uTime * 0.8 + fn * 5.0 + p.x * 0.05), reach = mix(1.1, 2.6 + 1.6 * uAmp * swell, sh);
          float foam = smoothstep(reach, reach * 0.15, edge + (fn - 0.5) * 2.4) * (0.35 + 0.65 * smoothstep(0.35, 0.6, fn2));
          float band = abs(fract(edge * 0.13 + uTime * 0.07 + fn * 0.35) - 0.5); foam += sh * smoothstep(0.10, 0.02, band) * smoothstep(11.0, 3.0, edge) * smoothstep(0.38, 0.62, fn2) * 0.7;
          float cap = smoothstep(0.70, 0.97, vH / uAmp * 0.42 + fn * 0.55 + fn2 * 0.25 + (uAmp - 1.2) * 0.16) * smoothstep(0.75, 1.5, uAmp) * smoothstep(0.35, 0.9, sh) * (0.35 + 0.65 * nf);
          foam = clamp(foam * mix(0.45, 1.0, sh) + cap, 0.0, 1.0);
          c = mix(c, vec3(0.86, 0.90, 0.92) * lit * 0.95, foam * 0.85);
          c = mix(c, skyCol(normalize(vec3(-v.x, 0.0, -v.z))), smoothstep(uFog.x, uFog.y, vFogD));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh);
  }
  setQuality(q, mirror = q > 0) { this.on = mirror; const t = q + 1; if (this.mat.defines.TAPS !== t) { this.mat.defines.TAPS = t; this.mat.needsUpdate = true; } }
  compile(renderer, camera) { this.mirror.compile(renderer, this.scene, camera); }
  update(dt, env, sun, target, grey) {
    const u = this.u; u.uAmp.value = env.amp; u.uC.value.set(Math.round(target.x / STEP) * STEP, Math.round(target.z / STEP) * STEP);
    u.uGlintDir.value.copy(env.sunDir); const G = u.uGlint.value.copy(sun.color); G.multiply(G).multiplyScalar(sun.intensity * .38); u.uGreyness.value = grey;
    const F = u.uFlow.value, s = dt * (.7 + env.amp * .6); F.x = (F.x - env.windX * s * .030) % 50; F.y = (F.y - env.windZ * s * .030) % 50; F.z = (F.z + s * .041) % 50; F.w = (F.w + s * .023) % 50;
  }
  // Once a frame, after the sky has placed the light and the camera stands still.
  reflect(dt, renderer, camera, env, sun) {
    const u = this.u, map = sun.castShadow && sun.shadow.map; u.uShade.value.set(map ? 1 : 0, 1 / sun.shadow.mapSize.x, env.shade); u.uShadow.value = map ? map.texture : null; u.uShadowAt.value = sun.shadow.matrix;
    // From high above the water shows its own colour, and a rough sea shows no picture, so none is drawn.
    camera.updateMatrixWorld(); const e = camera.projectionMatrix.elements, look = camera.matrixWorld.elements[9], high = camera.position.y, want = this.on && this.mirror.ready ? (1 - smooth(.74, .84, look)) * (1 - smooth(180, 260, high)) * (1 - smooth(1.2, 1.6, env.amp * shelter(camera.position.x, camera.position.z))) : 0;
    const m = u.uMir.value; m.set(want < m.x ? Math.max(want, m.x - dt * 2) : Math.min(want, m.x + dt * 2), e[5] * EDGE / 2, e[0] * EDGE / 2);
    if (m.x > 0) this.mirror.draw(renderer, this.scene, camera);
  }
}
