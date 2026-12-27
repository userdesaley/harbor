// Everything on and around the water that belongs to vessels: wakes, particles, lamp glows, selection ring and route preview.
// Five draw calls in total, all buffers allocated once.
import * as THREE from 'three';
import { WAVE_GLSL } from './waves.js';
import { MIRRORED } from './gfx.js';

const CONTACTS = 52;                                                            // vessels and docks that darken the water around them
const MAX_BOATS = 40, RIGID = 4, TRAIL = 22, PAIRS = RIGID + 1 + TRAIL;       // ribbon: 4 pairs along the hull, 1 at the stern, then the past
const LIFE = 11, POOL = 400, GLOWS = 200, PATH = 900;
const FOG_V = 'varying float vFog;', FOG_F = `varying float vFog;
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      uniform float fogDensity;
    #else
      uniform float fogNear, fogFar;
    #endif
  #endif
  float clearAir(){
    #ifdef USE_FOG
      #ifdef FOG_EXP2
        return exp(-fogDensity * fogDensity * vFog * vFog);
      #else
        return 1.0 - smoothstep(fogNear, fogFar, vFog);
      #endif
    #else
      return 1.0;
    #endif
  }`;
const END = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;
const NOISE = `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
// Puts a point on the waves and pulls its depth a little toward the eye, so the coarse far water never covers it.
const ON_WATER = `
  vec4 onWater(vec2 p, float lift){
    vec4 v = viewMatrix * vec4(p.x, waveH(p, uTime, uAmp) + lift, p.y, 1.0); vFog = -v.z;
    vec4 c = projectionMatrix * v, n = projectionMatrix * vec4(v.xyz * (1.0 - 0.012 - 0.00002 * vFog), 1.0);
    c.z = n.z / n.w * c.w; return c;
  }`;
const fogUniforms = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);

export class Effects {
  constructor(scene) {
    this.scene = scene; this.quality = 2; this.reduced = false;
    this.u = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uTime: { value: 0 }, uAmp: { value: 0.6 }, uLight: { value: 1 }, uFlat: { value: 0 }, uScale: { value: 500 }, uMin: { value: 3 } };
    this.initContact(); this.initWake(); this.initParticles(); this.initRing(); this.initPreview();
  }
  mesh(geo, mat, order) { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.matrixAutoUpdate = false; this.scene.add(m); return m; }

  /* ---------- hulls in the water ---------- */
  // One thin patch per hull or dock: the water right at the side is dark, and a moving hull has a broken line of foam. Reflections and shadows come from the water itself;
  // only where the scene has no shadow map (Low) the patch also lays a soft shade on the side away from the sun.
  initContact() {
    const plane = new THREE.PlaneGeometry(2, 2, 6, 12), g = new THREE.InstancedBufferGeometry(), at = n => new THREE.InstancedBufferAttribute(new Float32Array(CONTACTS * n), n).setUsage(THREE.DynamicDrawUsage);
    g.setIndex(plane.index); g.setAttribute('position', plane.attributes.position); g.setAttribute('a', this.ca = at(4)); g.setAttribute('b', this.cb = at(4)); g.setAttribute('c', this.cc = at(2)); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, uniforms: { ...fogUniforms(), ...pick(this.u, 'uTime', 'uAmp', 'uLight', 'uSun', 'uFlat') },
      vertexShader: `uniform float uTime, uAmp, uFlat; uniform vec3 uSun; attribute vec4 a, b; attribute vec2 c; varying vec4 vB; varying vec2 vC, vDir, vQ, vP; ${FOG_V} ${WAVE_GLSL}
        void main(){
          vB = b; vC = c; vec2 fwd = a.zw, side = vec2(fwd.y, -fwd.x), s = -normalize(uSun.xz + 1e-4); float shade = uFlat * min(b.z * 1.4, b.z * 0.6 * length(uSun.xz) / max(0.2, uSun.y));
          vDir = vec2(dot(s, side), dot(s, fwd)) * shade; vec2 q = position.xy * (b.yx * 0.5 + 2.0 + shade); vQ = q; vP = a.xy + side * q.x + fwd * q.y;
          vec4 v = viewMatrix * vec4(vP.x, waveH(vP, uTime, uAmp) + 0.08, vP.y, 1.0); vFog = -v.z;
          vec4 k = projectionMatrix * v, n = projectionMatrix * vec4(v.xyz * (1.0 - 0.005 - 0.00002 * vFog), 1.0); k.z = n.z / n.w * k.w; gl_Position = k;
        }`,
      fragmentShader: `uniform float uTime, uLight, uFlat; varying vec4 vB; varying vec2 vC, vDir, vQ, vP; ${FOG_F} ${NOISE}
        float hull(vec2 q){                                                       // distance to the waterline; c.y = 1: a square dock
          float w = vB.y * 0.5, l = vB.x * 0.5; w *= mix(1.0 - 0.72 * smoothstep(0.35, 1.0, q.y / l), 1.0, vC.y);
          vec2 d = abs(q) - vec2(w, l * 0.97); return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
        }
        void main(){
          float n = vn(vP * 0.9 + uTime * 0.25), n2 = vn(vP * 3.4 - uTime * 0.35), d = hull(vQ);
          float a = exp(-max(d, 0.0) / (0.24 + vB.y * 0.05)) * mix(0.62, 0.34, vC.y);
          if (uFlat > 0.5) { float u = clamp(dot(vQ, vDir) / max(0.01, dot(vDir, vDir)), 0.0, 1.0); a = 1.0 - (1.0 - a) * (1.0 - (1.0 - smoothstep(0.0, 1.2 + 2.0 * u, hull(vQ - vDir * u))) * (1.0 - u * 0.5) * 0.40 * smoothstep(0.25, 0.8, uLight)); }
          float foam = vC.x * smoothstep(0.20, 0.04, abs(d - 0.12 - (n - 0.5) * 0.30)) * smoothstep(0.42, 0.72, n2 * 0.65 + n * 0.35) * 0.34 * (1.0 - smoothstep(140.0, 340.0, vFog));
          vec3 col = mix(vec3(0.010, 0.030, 0.036), vec3(0.80, 0.86, 0.88), foam / max(0.01, a + foam)) * uLight;
          gl_FragColor = vec4(col, min(0.9, a + foam) * vB.w * mix(smoothstep(-1.6, -0.4, d), 1.0, vC.y) * clearAir()); if (gl_FragColor.a < 0.004) discard; ${END}
        }` });
    this.contact = this.mesh(g, m, 1); this.contacts = 0;
  }
  // (x, z) centre, (sx, sz) unit vector the bow points to, k visibility, rush 0..1 how fast she moves; rush < 0: a dock.
  addContact(x, z, sx, sz, len, beam, top, k, rush) {
    if (this.contacts >= CONTACTS) return; const n = this.contacts++, i = n * 4, a = this.ca.array, b = this.cb.array, c = this.cc.array;
    a[i] = x; a[i + 1] = z; a[i + 2] = sx; a[i + 3] = sz; b[i] = len; b[i + 1] = beam; b[i + 2] = top; b[i + 3] = k; c[n * 2] = Math.max(0, rush); c[n * 2 + 1] = rush < 0 ? 1 : 0;
  }

  /* ---------- wakes ---------- */
  initWake() {
    const n = MAX_BOATS * PAIRS * 2, g = new THREE.BufferGeometry(), ix = new Uint16Array(MAX_BOATS * (PAIRS - 1) * 6);
    this.wa = new Float32Array(n * 4); this.wb = new Float32Array(n * 3);
    let k = 0;
    for (let b = 0; b < MAX_BOATS; b++) for (let i = 0; i < PAIRS - 1; i++) { const a = (b * PAIRS + i) * 2; ix[k++] = a; ix[k++] = a + 2; ix[k++] = a + 1; ix[k++] = a + 1; ix[k++] = a + 2; ix[k++] = a + 3; }
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    this.wakeA = new THREE.BufferAttribute(this.wa, 4).setUsage(THREE.DynamicDrawUsage); this.wakeB = new THREE.BufferAttribute(this.wb, 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.wakeA); g.setAttribute('a', this.wakeA); g.setAttribute('b', this.wakeB); g.setDrawRange(0, 0);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, uniforms: { ...fogUniforms(), ...pick(this.u, 'uTime', 'uAmp', 'uLight') },
      vertexShader: `uniform float uTime, uAmp; attribute vec3 b; attribute vec4 a; varying vec4 vW; varying vec3 vB; ${FOG_V} ${WAVE_GLSL} ${ON_WATER}
        void main(){ vW = a; vB = b; gl_Position = onWater(vW.xy, 0.1); }`,
      fragmentShader: `uniform float uTime, uLight; varying vec4 vW; varying vec3 vB; ${FOG_F} ${NOISE}
        void main(){
          float side = abs(vW.z), off = side * vW.w, far = smoothstep(60.0, 420.0, vFog);
          float n = mix(vn(vW.xy * 1.3 + uTime * 0.12) * 0.55 + vn(vW.xy * 3.4 - uTime * 0.2) * 0.45, 0.58, far), thin = min(0.3, max(0.0, vB.x) * 0.006);
          float behind = smoothstep(-0.5, 1.5, vB.x);
          float wash = behind * (1.0 - smoothstep(vB.z * 0.22, vB.z * 0.62 + vB.x * 0.03, off)) * exp(-vB.x / (vB.z * 9.0));
          float arm = smoothstep(vW.w * 0.62, vW.w * 0.9, off) * (1.0 - smoothstep(0.93, 1.0, side));
          float body = behind * 0.14 * (1.0 - side);
          float a = vB.y * (wash * smoothstep(0.2 + thin, 0.6 + thin, n + 0.12) + arm * smoothstep(0.34, 0.72, n + 0.06) * mix(1.0, 0.75, behind) + body);
          gl_FragColor = vec4(vec3(1.2, 1.28, 1.3) * uLight * uLight, clamp(a, 0.0, 0.92) * clearAir()); if (gl_FragColor.a < 0.004) discard; ${END}
        }` });
    this.wake = this.mesh(g, m, 2); this.wakes = 0;
  }
  // The past of one vessel: x, z, sideways x, sideways z, strength, age per point, newest first.
  newTrail() { return { d: new Float32Array(TRAIL * 6), n: 0, dir: 0 }; }
  /* Adds one vessel to this frame. (x, z) centre, (sx, sz) unit vector the bow points to, v signed speed, k strength 0..1, dt simulated seconds. */
  addWake(t, H, x, z, sx, sz, v, k, dt) {
    const d = t.d, dir = v < 0 ? -1 : 1, half = H.len * 0.47, ex = x - sx * half * dir, ez = z - sz * half * dir, nx = sz, nz = -sx, step = 3 + H.len * 0.07;
    for (let i = 0; i < t.n; i++) d[i * 6 + 5] += dt;
    while (t.n && (d[t.n * 6 - 1] > LIFE)) t.n--;
    const gone = t.n ? Math.sqrt((ex - d[0]) * (ex - d[0]) + (ez - d[1]) * (ez - d[1])) : 1e9;
    if (t.n && (t.dir !== dir || gone > step * 5)) { d[4] = 0; this.push(t, ex, ez, nx, nz, 0); }
    else if (gone > step && (k > 0.01 || t.n)) this.push(t, ex, ez, nx, nz, k);
    t.dir = dir;
    if ((k < 0.01 && !t.n) || this.wakes >= MAX_BOATS) return;
    const hb = H.beam / 2, f = dir * H.len, L = H.len, end = (this.wakes + 1) * PAIRS * 2;
    this.q = this.wakes * PAIRS * 2; this.beam = H.beam;
    this.pair(x + sx * f * 0.49, z + sz * f * 0.49, nx, nz, hb * 0.18, -L, k * 0.7); this.pair(x + sx * f * 0.34, z + sz * f * 0.34, nx, nz, hb * 0.98, -L * 0.8, k);
    this.pair(x + sx * f * 0.1, z + sz * f * 0.1, nx, nz, hb * 1.3 + 0.3, -L * 0.5, k * 0.85); this.pair(x - sx * f * 0.2, z - sz * f * 0.2, nx, nz, hb * 1.5 + 0.5, -L * 0.2, k * 0.75);
    this.pair(ex, ez, nx, nz, hb * 1.7 + 0.7, 0, k * 0.8);
    let dist = 0, lx = ex, lz = ez; const count = Math.min(t.n, this.quality ? TRAIL : 12);
    for (let i = 0; i < count; i++) {
      const o = i * 6; const qx = d[o] - lx, qz = d[o + 1] - lz; dist += Math.sqrt(qx * qx + qz * qz); lx = d[o]; lz = d[o + 1];
      const old = Math.min(1 - d[o + 5] / LIFE, 1 - i / (count - 0.99));
      this.pair(lx, lz, d[o + 2], d[o + 3], hb * 1.7 + 0.7 + dist * 0.13, dist, d[o + 4] * Math.max(0, old) * 0.9);
    }
    while (this.q < end) this.pair(lx, lz, 0, 0, 0, dist, 0);                    // unused pairs collapse to a point
    this.wakes++;
  }
  pair(x, z, mx, mz, w, dist, s) {
    const a = this.wa, b = this.wb;
    for (let side = -1; side < 2; side += 2) { const i = this.q * 4, j = this.q * 3; a[i] = x + mx * w * side; a[i + 1] = z + mz * w * side; a[i + 2] = side; a[i + 3] = w; b[j] = dist; b[j + 1] = s; b[j + 2] = this.beam; this.q++; }
  }
  push(t, x, z, nx, nz, k) {
    t.d.copyWithin(6, 0, (TRAIL - 1) * 6); const d = t.d; d[0] = x; d[1] = z; d[2] = nx; d[3] = nz; d[4] = k; d[5] = 0; if (t.n < TRAIL) t.n++;
  }

  /* ---------- particles and lamp glows ---------- */
  initParticles() {
    const n = POOL + GLOWS, g = new THREE.BufferGeometry();
    this.pp = new Float32Array(n * 3); this.pc = new Float32Array(n * 4); this.ps = new Float32Array(n * 2);
    g.setAttribute('position', this.bp = new THREE.BufferAttribute(this.pp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('c', this.bc = new THREE.BufferAttribute(this.pc, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('s', this.bs = new THREE.BufferAttribute(this.ps, 2).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
    // One premultiplied blend covers both smoke (s.y = 0) and light (s.y = 1).
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...fogUniforms(), ...pick(this.u, 'uLight', 'uScale', 'uMin') },
      vertexShader: `uniform float uScale, uMin; attribute vec4 c; attribute vec2 s; varying vec4 vC; varying float vAdd; ${FOG_V}
        void main(){ vC = c; vAdd = s.y; vec4 v = modelViewMatrix * vec4(position, 1.0); vFog = -v.z; if (s.y > 0.5) v.xyz *= 1.0 - min(0.5, 0.6 / max(1.0, vFog));
          gl_Position = projectionMatrix * v; float px = s.x * uScale / max(0.5, vFog); gl_PointSize = s.y > 0.5 ? max(px, uMin) : px; if (vFog < 1.0) gl_PointSize = 0.0; }`,
      fragmentShader: `uniform float uLight; varying vec4 vC; varying float vAdd; ${FOG_F}
        void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard;
          float a = vC.a * clearAir() * (vAdd > 0.5 ? (1.0 - r) * (1.0 - r) + 0.8 * exp(-r * 26.0) : (1.0 - r) * (1.0 - 0.35 * r));
          gl_FragColor = vec4(vC.rgb * (vAdd > 0.5 ? 1.0 : uLight), 1.0); ${END}
          gl_FragColor = vec4(gl_FragColor.rgb * a, vAdd > 0.5 ? 0.0 : a); }` });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 4; this.points.matrixAutoUpdate = false; this.points.layers.enable(MIRRORED); this.scene.add(this.points);
    const size = new THREE.Vector2();
    this.points.onBeforeRender = (r, sc, cam) => { const t = r.getRenderTarget(); if (t) size.set(t.width, t.height); else r.getDrawingBufferSize(size); this.u.uScale.value = cam.projectionMatrix.elements[5] * size.y / 2; this.u.uMin.value = Math.max(2.5, size.y / 260); };
    this.n = 0; this.live = 0; this.glows = 0;
    // x y z vx vy vz age life size grow r g b alpha light drag/gravity
    this.p = new Float32Array(POOL * 16);
  }
  emit(x, y, z, vx, vy, vz, life, size, grow, r, g, b, alpha, light, pull) {
    if (this.live >= POOL * [0.35, 0.7, 1][this.quality] * (this.reduced ? 0.5 : 1)) return;
    const p = this.p, o = this.live++ * 16;
    p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = vx; p[o + 4] = vy; p[o + 5] = vz; p[o + 6] = 0; p[o + 7] = life; p[o + 8] = size; p[o + 9] = grow; p[o + 10] = r; p[o + 11] = g; p[o + 12] = b; p[o + 13] = alpha; p[o + 14] = light; p[o + 15] = pull;
  }
  smoke(x, y, z, size, dark, wx, wz) {
    const c = dark ? 0.045 + Math.random() * 0.03 : 0.42 + Math.random() * 0.1, j = size * 0.4;
    this.emit(x + (Math.random() - 0.5) * j, y, z + (Math.random() - 0.5) * j, wx + (Math.random() - 0.5) * 0.5, 1.4 + Math.random() * 0.8 + size * 0.5, wz + (Math.random() - 0.5) * 0.5, dark ? 3.6 : 2.4, size, size * (dark ? 1.3 : 1.1), c, c, c, dark ? 0.62 : 0.2, 0, -0.12);
  }
  spray(x, y, z, vx, vy, vz, size) { this.emit(x, y, z, vx, vy, vz, 0.55 + Math.random() * 0.45, size, size * 1.6, 0.85, 0.92, 0.95, 0.5, 0, 9.8); }
  spark(x, y, z) { this.emit(x, y, z, (Math.random() - 0.5) * 5, 1.5 + Math.random() * 3.5, (Math.random() - 0.5) * 5, 0.3 + Math.random() * 0.45, 0.16, 0, 1, 0.62, 0.2, 1, 1, 9.8); }
  glow(x, y, z, size, r, g, b, a) {
    if (this.glows >= GLOWS) return;
    const i = POOL + this.glows++;                                                // parked at the end, moved behind the particles in end()
    this.pp[i * 3] = x; this.pp[i * 3 + 1] = y; this.pp[i * 3 + 2] = z; this.pc[i * 4] = r; this.pc[i * 4 + 1] = g; this.pc[i * 4 + 2] = b; this.pc[i * 4 + 3] = a; this.ps[i * 2] = size; this.ps[i * 2 + 1] = 1;
  }

  /* ---------- frame ---------- */
  begin(env, dt) {
    this.wakes = this.glows = this.contacts = 0; const u = this.u; u.uTime.value = env.time; u.uAmp.value = env.amp; u.uLight.value = env.light; u.uSun.value.copy(env.sunDir);
    const p = this.p, wx = env.windX || 0, wz = env.windZ || 0;
    for (let i = 0; i < this.live;) {
      const o = i * 16; p[o + 6] += dt;
      if (p[o + 6] >= p[o + 7]) { this.live--; if (i < this.live) p.copyWithin(o, this.live * 16, this.live * 16 + 16); continue; }
      if (p[o + 15] < 1) { const k = Math.min(1, dt * 0.9); p[o + 3] += (wx * 3 - p[o + 3]) * k; p[o + 5] += (wz * 3 - p[o + 5]) * k; p[o + 4] *= 1 - k * 0.5; } else p[o + 4] -= p[o + 15] * dt;
      p[o] += p[o + 3] * dt; p[o + 1] += p[o + 4] * dt; p[o + 2] += p[o + 5] * dt; p[o + 8] += p[o + 9] * dt; i++;
    }
  }
  end() {
    const k = this.contacts; this.contact.geometry.instanceCount = k; this.contact.visible = k > 0; if (k) { upload(this.ca, k * 4); upload(this.cb, k * 4); upload(this.cc, k * 2); }
    const g = this.wake.geometry; g.setDrawRange(0, this.wakes * (PAIRS - 1) * 6); this.wake.visible = this.wakes > 0;
    if (this.wakes) { upload(this.wakeA, this.wakes * PAIRS * 8); upload(this.wakeB, this.wakes * PAIRS * 6); }
    const p = this.p, { pp, pc, ps } = this; let n = 0;
    for (; n < this.live; n++) {
      const o = n * 16, k = p[o + 6] / p[o + 7]; pp[n * 3] = p[o]; pp[n * 3 + 1] = p[o + 1]; pp[n * 3 + 2] = p[o + 2];
      pc[n * 4] = p[o + 10]; pc[n * 4 + 1] = p[o + 11]; pc[n * 4 + 2] = p[o + 12]; pc[n * 4 + 3] = p[o + 13] * Math.min(1, k * 8) * (1 - k); ps[n * 2] = p[o + 8]; ps[n * 2 + 1] = p[o + 14];
    }
    if (this.glows) { pp.copyWithin(n * 3, POOL * 3, (POOL + this.glows) * 3); pc.copyWithin(n * 4, POOL * 4, (POOL + this.glows) * 4); ps.copyWithin(n * 2, POOL * 2, (POOL + this.glows) * 2); n += this.glows; }
    this.points.geometry.setDrawRange(0, n); this.points.visible = n > 0;
    if (n) { upload(this.bp, n * 3); upload(this.bc, n * 4); upload(this.bs, n * 2); }
  }

  /* ---------- selection ring ---------- */
  initRing() {
    const N = 72, p = [], ix = [];
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; p.push(Math.cos(a), i / N, Math.sin(a), 0, 0, 0); if (i < N) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const g = new THREE.BufferGeometry(), side = new Float32Array((N + 1) * 2).map((_, i) => i % 2), pos = new Float32Array((N + 1) * 6);
    for (let i = 0; i <= N; i++) for (let k = 0; k < 2; k++) pos.set([p[i * 6], p[i * 6 + 1], p[i * 6 + 2]], (i * 2 + k) * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('side', new THREE.BufferAttribute(side, 1)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { ...pick(this.u, 'uTime', 'uAmp'), uAt: { value: new THREE.Vector4() }, uSize: { value: new THREE.Vector2() }, uPulse: { value: 0 }, uStill: { value: 0 } },
      vertexShader: `uniform float uTime, uAmp, uPulse; uniform vec4 uAt; uniform vec2 uSize; attribute float side; varying float vS, vT, vFog; ${WAVE_GLSL} ${ON_WATER}
        void main(){ vS = side; vT = position.y; float d = distance(cameraPosition.xz, uAt.xy) + cameraPosition.y, w = max(0.32, d * 0.0042);
          vec2 q = position.xz * (uSize + uPulse * 0.5 + side * w); gl_Position = onWater(uAt.xy + vec2(q.x * uAt.w + q.y * uAt.z, -q.x * uAt.z + q.y * uAt.w), 0.25); }`,
      fragmentShader: `uniform float uTime, uStill; varying float vS, vT, vFog; void main(){ float dash = smoothstep(0.0, 0.08, abs(fract(vT * 12.0 - uTime * 0.12 * (1.0 - uStill)) - 0.5) - 0.07);
          gl_FragColor = vec4(1.0, 0.64, 0.07, 0.95 * dash); if (gl_FragColor.a < 0.02) discard;
          #include <colorspace_fragment>
        }` });
    this.ring = this.mesh(g, m, 3); this.ring.visible = false;
  }
  select(on, H, x, z, sx, sz, time) {
    this.ring.visible = on; if (!on) return;
    const u = this.ring.material.uniforms; u.uAt.value.set(x, z, sx, sz); u.uSize.value.set(H.beam / 2 + 1.6 + H.len * 0.05, H.len / 2 + 2 + H.len * 0.03); u.uPulse.value = this.reduced ? 0 : Math.sin(time * 3) * 0.5 + 0.5; u.uStill.value = this.reduced ? 1 : 0;
  }

  /* ---------- route preview ---------- */
  initPreview() {
    const g = new THREE.BufferGeometry(), ix = new Uint16Array((PATH - 1) * 6);
    for (let i = 0, k = 0; i < PATH - 1; i++) { const a = i * 2; ix[k++] = a; ix[k++] = a + 2; ix[k++] = a + 1; ix[k++] = a + 1; ix[k++] = a + 2; ix[k++] = a + 3; }
    g.setIndex(new THREE.BufferAttribute(ix, 1)); this.linePos = new THREE.BufferAttribute(new Float32Array(PATH * 6), 3); this.lineDir = new THREE.BufferAttribute(new Float32Array(PATH * 6), 3);
    g.setAttribute('position', this.linePos); g.setAttribute('dir', this.lineDir);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { ...pick(this.u, 'uTime', 'uAmp'), uStill: { value: 0 }, uEnd: { value: 1 } },
      vertexShader: `uniform float uTime, uAmp; attribute vec3 dir; varying float vD, vS, vFog; ${WAVE_GLSL} ${ON_WATER}
        void main(){ vD = position.z; vS = dir.z; float w = max(0.45, distance(cameraPosition, vec3(position.x, 0.0, position.y)) * 0.0030); gl_Position = onWater(position.xy + dir.xy * dir.z * w, 0.3); }`,
      fragmentShader: `uniform float uTime, uStill, uEnd; varying float vD, vS, vFog;
        void main(){ float f = fract((vD - uTime * 9.0 * (1.0 - uStill)) / 14.0), dash = smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.55, 0.6, f)), edge = 1.0 - smoothstep(0.55, 0.75, abs(vS));
          gl_FragColor = vec4(mix(vec3(0.01, 0.04, 0.07), vec3(1.0, 0.64, 0.07), edge), dash * mix(0.55, 0.95, edge) * smoothstep(0.0, 12.0, vD) * smoothstep(0.0, 6.0, uEnd - vD + 6.0)); if (gl_FragColor.a < 0.02) discard;
          #include <colorspace_fragment>
        }` });
    this.line = this.mesh(g, m, 3); this.line.visible = false; this.path = null;
  }
  preview(P) {
    if (P === this.path) return; this.path = P; this.line.visible = !!P; if (!P) return;
    const N = P.x.length, step = Math.max(1, Math.ceil(N / PATH)), pos = this.linePos.array, dir = this.lineDir.array; let n = 0, D = 0, lx = P.x[0], lz = P.z[0], ux = 0, uz = 1;
    for (let i = 0; i < N && n < PATH; i += step) {
      const x = P.x[i], z = P.z[i], l = Math.hypot(x - lx, z - lz); if (n && l < 0.6 && i + step < N) continue;                  // skip the pivot on the spot
      if (l > 0.01) { ux = (x - lx) / l; uz = (z - lz) / l; } D += l; lx = x; lz = z;
      const sw = n && dir[(n - 1) * 6] * uz - dir[(n - 1) * 6 + 1] * ux < 0 ? -1 : 1, o = n * 6;                  // keep both edges on their own side when the boat reverses its course
      for (let k = 0; k < 2; k++) { pos[o + k * 3] = x; pos[o + k * 3 + 1] = z; pos[o + k * 3 + 2] = D; dir[o + k * 3] = uz * sw; dir[o + k * 3 + 1] = -ux * sw; dir[o + k * 3 + 2] = k ? 1 : -1; }
      n++;
    }
    this.linePos.needsUpdate = this.lineDir.needsUpdate = true; this.line.geometry.setDrawRange(0, Math.max(0, n - 1) * 6); this.line.material.uniforms.uEnd.value = D;
  }
  setQuality(q) { this.quality = q; this.u.uFlat.value = q ? 0 : 1; }
  setReducedMotion(on) { this.reduced = on; this.line.material.uniforms.uStill.value = on ? 1 : 0; }
}
function pick(o, ...keys) { const r = {}; for (const k of keys) r[k] = o[k]; return r; }
function upload(a, count) { a.clearUpdateRanges(); a.addUpdateRange(0, count); a.needsUpdate = true; }
