// Time of day, weather look, light and the surface material that the whole world shares.
import * as THREE from 'three';
import { MIRRORED, film, shared } from './gfx.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, k) => a + (b - a) * k;
export function seeded(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

// Tiling noise used by clouds, water, ground and walls. R: broad, G: fine, B: grain.
function noiseTexture() {
  const N = 256, rnd = seeded(4711), data = new Uint8Array(N * N * 4).fill(255);
  const field = octaves => {
    const out = new Float32Array(N * N);
    for (const [per, amp] of octaves) {
      const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = rnd();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * per, v = y / N * per, i = u | 0, j = v | 0, fu = u - i, fv = v - j, a = fu * fu * (3 - 2 * fu), b = fv * fv * (3 - 2 * fv);
        const i1 = (i + 1) % per, j1 = (j + 1) % per, p = g[j * per + i], q = g[j * per + i1], r = g[j1 * per + i], s = g[j1 * per + i1];
        out[y * N + x] += amp * (p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b);
      }
    }
    let lo = 1e9, hi = -1e9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
    return out;
  };
  [field([[4, .5], [8, .28], [16, .15], [32, .08], [64, .04]]), field([[16, .4], [32, .28], [64, .2], [128, .14]]), field([[128, .6], [256, .4]])]
    .forEach((f, c) => { for (let i = 0; i < f.length; i++) data[i * 4 + c] = f[i] * 255; });
  const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// Uniforms shared by the dome, the water and every surface.
export const skyU = {
  uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
  uBank: { value: 0 }, uBankCol: { value: new THREE.Color() }, uFog: { value: new THREE.Vector2(600, 2200) }, uTime: { value: 0 },
  uLit: { value: new THREE.Color() }, uCloud: { value: new THREE.Vector3() }, uNoise: { value: null }, uFlash: { value: 0 }, uWindV: { value: new THREE.Vector3(1, 0, .3) },
};
// vec3 skyCol(vec3 dir): the sky without clouds. Fog, reflections and the dome all use it, so the horizon has no seam.
export const SKY_GLSL = `
uniform vec3 uTop, uLow, uSunDir, uSunCol, uBankCol; uniform float uBank, uFlash; uniform vec2 uFog;
vec3 skyCol(vec3 d){
  float h = max(d.y, 0.0), s = max(dot(d, uSunDir), 0.0);
  vec3 c = mix(uLow, uTop, 1.0 - exp(-h * 5.2));
  float s4 = s * s * s * s;
  c += uSunCol * (s4 * s4 * 0.16 * (1.0 - 0.7 * h) + pow(s, 90.0) * 0.35);
  float b = uBank * smoothstep(0.42, 0.02, h) * smoothstep(-0.35, 0.45, d.z);
  c = mix(c, uBankCol, b);
  return c + vec3(0.55, 0.62, 0.8) * uFlash * 0.5;
}`;

// float cloudAt(vec2 p): 1 in the sun, less where a cloud passes over the spot. uCloud: drift, depth of the shade.
export const CLOUD_GLSL = 'uniform vec3 uCloud; float cloudAt(vec2 p){ return 1.0 - uCloud.z * smoothstep(0.46, 0.64, texture2D(uNoise, p / 1500.0 + uCloud.xy).r); }';

// Surface kinds for the `paint` option of baked parts that use landMaterial.
export const S = { none: 0, slab: .05, plank: .1, metal: .15, brick: .2, tile: .25, glass: .3, grass: .35, asphalt: .4, paver: .45, plaster: .5, rock: .55, sand: .6, terrain: .65, leaf: .7, thatch: .75, stone: .8 };

const PATTERN = `
float ln(float x, float w){ float f = fwidth(x), a = abs(fract(x - 0.5) - 0.5); return (1.0 - smoothstep(w, w + f * 1.5 + 0.001, a)) * clamp(1.5 - f * 3.0, 0.0, 1.0); }
float h21(vec2 p){ p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float damp = 0.0;                                                                 // set where the sea keeps a surface wet; it shines there
vec3 surfaceTint(vec3 c, int code, vec3 wp, vec3 wn){
  vec3 an = abs(wn); bool up = an.y > 0.72;
  vec2 q = up ? wp.xz : (an.x > an.z ? wp.zy : wp.xy);
  vec3 n1 = texture2D(uNoise, q * 0.021).rgb, n2 = texture2D(uNoise, q * 0.17).rgb;
  float k = 0.94 + 0.12 * n2.g;
  if (code == 1) { vec2 g = q / 2.0; k = (0.84 + 0.20 * n1.g + 0.12 * n2.g) * (0.94 + 0.12 * h21(floor(g))) * (1.0 - 0.24 * max(ln(g.x, 0.006), ln(g.y, 0.006))); }
  else if (code == 2) { float r = q.y / 0.20, id = floor(r); float a = clamp(1.4 - fwidth(r) * 1.6, 0.0, 1.0); k = mix(0.86, 0.72 + 0.34 * h21(vec2(id, 3.0)), a) * (1.0 - 0.5 * ln(r, 0.06)) * mix(1.0, 0.74 + 0.5 * texture2D(uNoise, vec2(q.x * 0.06, id * 0.37)).g, a); }
  else if (code == 3) { float r = q.x / 0.42; k = 0.92 + 0.13 * sin(r * 6.2832) * clamp(1.3 - fwidth(r) * 2.2, 0.0, 1.0); k *= 0.86 + 0.24 * n1.g; c = mix(c, vec3(0.19, 0.09, 0.05), 0.30 * smoothstep(0.60, 0.86, texture2D(uNoise, vec2(q.x * 0.11, q.y * 0.02)).g)); }
  else if (code == 4) { float r = q.y / 0.16; vec2 g = vec2(q.x / 0.42 + 0.5 * mod(floor(r), 2.0), r); float a = clamp(1.4 - fwidth(r) * 1.4, 0.0, 1.0); k = mix(0.93, 0.80 + 0.32 * h21(floor(g)), a) * (1.0 - 0.3 * max(ln(g.x, 0.03), ln(g.y, 0.05))); }
  else if (code == 5) { float u = (an.x > an.z ? wp.z : wp.x) / 0.36, v = wp.y / 0.26; float a = clamp(1.3 - fwidth(v) * 1.6, 0.0, 1.0); k = mix(0.88, (0.66 + 0.42 * fract(v)) * (0.86 + 0.24 * h21(vec2(floor(u), floor(v)))), a) * (0.72 + 0.5 * n1.g) * (0.95 + 0.07 * sin(u * 6.2832) * clamp(1.3 - fwidth(u) * 2.0, 0.0, 1.0)); c = mix(c, vec3(0.16, 0.13, 0.09), 0.40 * smoothstep(0.50, 0.85, n2.g * 0.6 + n1.r * 0.4)); }
  else if (code == 7) { k = 0.66 + 0.42 * n1.g + 0.34 * n2.g; c = mix(c, c * vec3(1.35, 1.12, 0.7), smoothstep(0.45, 0.8, n1.r)); }
  else if (code == 8) { k = 0.82 + 0.2 * n2.b + 0.2 * n1.g; }
  else if (code == 9) { vec2 g = vec2(q.x / 0.42 + 0.5 * mod(floor(q.y / 0.21), 2.0), q.y / 0.21); float a = clamp(1.4 - fwidth(g.y) * 1.6, 0.0, 1.0); k = mix(0.93, 0.87 + 0.14 * h21(floor(g)), a) * (1.0 - 0.20 * max(ln(g.x, 0.02), ln(g.y, 0.035))) * (0.88 + 0.2 * n1.g); }
  else if (code == 10) { k = 0.80 + 0.20 * n1.g + 0.12 * n2.g; }
  else if (code == 11) { float f = texture2D(uNoise, (up ? wp.xz : vec2(wp.x + wp.z, wp.y)) * 0.41).g; k = 0.46 + 0.34 * n1.g + 0.36 * n2.g + 0.34 * f; c = mix(c, vec3(0.085, 0.092, 0.045), 0.5 * smoothstep(0.55, 0.75, n2.r) * smoothstep(0.2, 0.9, wn.y)); }
  else if (code == 13) {                                                          // broken stones: the nearest and the second nearest of the scattered points
    vec2 g = q * 0.62 + (n2.rg - 0.5) * 0.25, at = floor(g), id, to; float a = 9.0, b = 9.0;
    for (int i = 0; i < 9; i++) { vec2 o = at + vec2(i % 3 - 1, i / 3 - 1), r = o + 0.1 + 0.8 * vec2(h21(o + 7.0), h21(o.yx + 31.0)) - g; float d = dot(r, r); if (d < a) { b = a; a = d; id = o; to = r; } else b = min(b, d); }
    k = (0.62 + 0.5 * h21(id + 3.0)) * (0.8 + 0.4 * n2.g) * mix(0.16, 1.0, smoothstep(0.02, 0.16 + fwidth(g.x), sqrt(b) - sqrt(a))) * (1.0 + 0.45 * dot(to, vec2(0.5, 0.8)));
  }
  else if (code == 12) { k = 0.84 + 0.14 * n2.b + 0.14 * n1.g; }
  else if (code == 15) { k = 0.75 + 0.4 * texture2D(uNoise, vec2(q.x * 0.6, q.y * 0.07)).g; }
  else if (code == 16) { float r = q.y / 0.58; vec2 g = vec2(q.x / 1.25 + 0.5 * mod(floor(r), 2.0), r); k = (0.72 + 0.34 * h21(floor(g))) * (1.0 - 0.45 * max(ln(g.x, 0.015), ln(g.y, 0.03))) * (0.8 + 0.4 * n2.g); }
  if (code == 6) return c * (0.55 + 0.9 * h21(floor(q / vec2(1.6, 2.9))));                         // no two panes alike
  if (code == 0) return c * k;
  if (up) c *= (0.80 + 0.22 * n1.g + 0.14 * n2.g) * (1.0 - 0.16 * smoothstep(0.52, 0.80, n1.r)) * (1.0 - 0.12 * smoothstep(0.56, 0.68, texture2D(uNoise, q * 0.06).b * 0.7 + n2.r * 0.3));                                     // trodden dirt and old puddles
  else if (an.y < 0.4) c *= mix(vec3(1.0), vec3(0.70, 0.66, 0.58), (code == 10 ? 0.35 : 0.7) * smoothstep(0.52, 0.80, texture2D(uNoise, vec2(q.x * 0.11, q.y * 0.018)).g));      // streaks left by the rain
  if (wp.y < 1.5) {                                                               // the tide: weed and slime, a dark rim, a line of salt
    float y = wp.y + (texture2D(uNoise, vec2((wp.x + wp.z) * 0.09, wp.y * 0.06)).g - 0.5) * 0.5;
    c = mix(c, c * 1.25 + 0.03, 0.6 * smoothstep(0.62, 0.78, y) * (1.0 - smoothstep(0.88, 1.10, y)));
    c = mix(c, vec3(0.050, 0.056, 0.030) * (0.6 + 0.9 * n2.g), 0.92 * (1.0 - smoothstep(0.26, 0.70, y))); damp = 1.0 - smoothstep(0.15, 0.50, y);
  }
  return c * k;
}`;
// The open ground: uLand is the painted picture of the country behind the quay, uLandAt its place.
const GROUND = `
uniform sampler2D uLand; uniform vec4 uLandAt;
vec3 groundTint(vec3 c, vec3 wp, vec3 wn){
  vec2 u = (wp.xz - uLandAt.xy) * uLandAt.zw, e = min(u, 1.0 - u); c = mix(c, texture2D(uLand, u).rgb, smoothstep(0.0, 0.02, min(e.x, e.y)));
  vec3 w = texture2D(uNoise, wp.xz * 0.0063).rgb; float steep = 1.0 - smoothstep(0.70, 0.88, wn.y); vec2 q = wp.xz + wn.xz * wp.y * 1.3 * steep; vec3 n1 = texture2D(uNoise, q * 0.021).rgb, n2 = texture2D(uNoise, q * 0.17).rgb;      // a cliff is rolled out flat
  c = mix(c, vec3(0.25, 0.225, 0.185) * (0.40 + 1.1 * texture2D(uNoise, vec2((wp.x + wp.z) * 0.010, wp.y * 0.075), 1.5).g) * (0.55 + 0.45 * n2.g + 0.45 * n1.g), steep * step(1.5, wp.y));
  if (wp.y < 2.0) {                                                               // the beach: wet sand and a broken line of seaweed where the last wave left it
    float y = wp.y + (n1.g - 0.5) * 0.7; c = mix(c, vec3(0.045, 0.040, 0.020), 0.55 * smoothstep(0.46, 0.66, n2.g) * (1.0 - smoothstep(0.05, 0.16, abs(y - 0.72))));
    damp = 1.0 - smoothstep(0.05, 0.40, y); c *= 1.0 - 0.42 * damp;
  }
  return c * (0.56 + 0.30 * w.g + 0.34 * n1.g + 0.30 * n2.g);
}`;

/* Lambert surface with procedural detail, sky reflection in glass, wet sheen and fog that matches the sky.
   Options: ao (darker towards local y = 0), rise (own uniform uRise: nothing is drawn above that height, except parts with rust 1),
   ground (the open land: uLand, uLandAt), leaf (cards cut out by uLeaf), sway (leaves move), flap (gull wings), wave (flags), tint (instance colour only on parts with paint 1), spin (parts with rust > 0.5 turn by uSpin). userData.u holds the own uniforms. */
export function landMaterial(o = {}, extra = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, ...extra });
  const own = { uRise: { value: 1e6 }, uSpin: { value: 0 } }; m.userData.u = own;
  const defs = Object.keys(o).filter(k => o[k]).map(k => `#define K_${k.toUpperCase()}\n`).join('');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, skyU, own, { uNight: shared.night, uWet: shared.wet });
    s.vertexShader = defs + s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aMask; uniform float uTime, uSpin; uniform vec3 uWindV; varying vec3 vMask, vWPos, vWNor; varying float vFogD, vLy;
      #ifdef K_LEAF
      varying vec2 vLeaf;
      #endif`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      #ifdef K_SPIN
      float sa = aMask.z > 0.5 ? uSpin : 0.0; mat2 sm = mat2(cos(sa), -sin(sa), sin(sa), cos(sa)); objectNormal.xz = sm * objectNormal.xz;
      #endif`)
      .replace('#include <color_vertex>', `#include <color_vertex>
      #if defined(K_TINT) || defined(K_LEAF)
      if (aMask.x < 0.5) vColor.rgb = color;
      #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vMask = aMask; vLy = position.y;
      #ifdef K_LEAF
      vLeaf = uv;
      #endif
      #ifdef USE_INSTANCING
      float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.21;
      #else
      float ph = 0.0;
      #endif
      #ifdef K_SPIN
      transformed.xz = sm * transformed.xz;
      #endif
      #ifdef K_SWAY
      float sw = max(position.y - 1.5, 0.0); transformed.xz += uWindV.xz * uWindV.y * sw * 0.035 * (0.6 + sin(uTime * 1.7 + ph + position.y * 0.4));
      #endif
      #ifdef K_WAVE
      transformed.z += sin(position.x * 5.5 - uTime * (4.0 + 5.0 * uWindV.y) + ph * 9.0) * 0.13 * position.x; transformed.y -= position.x * position.x * max(0.0, 0.62 - uWindV.y) * 0.8; transformed.xz = vec2(transformed.x * uWindV.x - transformed.z * uWindV.z, transformed.x * uWindV.z + transformed.z * uWindV.x);
      #endif
      #ifdef K_FLAP
      float fl = sin(uTime * 8.5 + aSeed * 9.0) * smoothstep(-0.2, 0.5, sin(uTime * 0.6 + aSeed * 20.0)) + 0.25; transformed.y += abs(position.x) * fl * 0.7 * step(0.12, abs(position.x));
      #endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vFogD = -mvPosition.z; vec4 wp4 = vec4(transformed, 1.0); vec3 wn3 = objectNormal;
      #ifdef USE_INSTANCING
      wp4 = instanceMatrix * wp4; wn3 = mat3(instanceMatrix) * wn3;
      #endif
      vWPos = (modelMatrix * wp4).xyz; vWNor = mat3(modelMatrix) * wn3;`);
    if (o.flap) s.vertexShader = s.vertexShader.replace('attribute vec3 aMask;', 'attribute vec3 aMask; attribute float aSeed;');
    s.fragmentShader = defs + s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uNight, uWet, uRise; uniform sampler2D uNoise; varying vec3 vMask, vWPos, vWNor; varying float vFogD, vLy;
      ${SKY_GLSL}${CLOUD_GLSL}${PATTERN}${o.ground ? GROUND : ''}
      #ifdef K_LEAF
      uniform sampler2D uLeaf; varying vec2 vLeaf;
      #endif`)
      .replace('#include <color_fragment>', `
      #ifdef K_RISE
      if (vLy > uRise && vMask.z < 0.5) discard;
      #endif
      #include <color_fragment>
      int code = int(vMask.x * 20.0 + 0.5); vec3 wnor = normalize(vWNor);
      #if defined(K_LEAF)
      if (code == 14) {                                                           // far away the picture shrinks and gets thin, so what is left of it counts for more
        vec4 lf = texture2D(uLeaf, vLeaf); vec2 dz = fwidth(vLeaf) * 512.0; float a = lf.a * (1.0 + 0.26 * max(0.0, log2(max(dz.x, dz.y)))); a = (a - 0.5) / max(fwidth(a), 0.001) + 0.5; if (a < 0.05) discard;
        diffuseColor.a = min(a, 1.0); diffuseColor.rgb *= 0.30 + 1.05 * pow(lf.r / max(lf.a, 0.2), 1.5);
      }
      diffuseColor.rgb *= cloudAt(vWPos.xz);
      #elif defined(K_GROUND)
      diffuseColor.rgb = groundTint(diffuseColor.rgb, vWPos, wnor) * cloudAt(vWPos.xz);
      #else
      diffuseColor.rgb = surfaceTint(diffuseColor.rgb, code, vWPos, wnor) * cloudAt(vWPos.xz);
      #endif
      #ifdef K_AO
      diffuseColor.rgb *= mix(1.0, 0.62 + 0.38 * smoothstep(-0.1, 1.8, vLy), 1.0 - abs(wnor.y));
      #endif
      diffuseColor.rgb *= 1.0 - 0.38 * uWet * smoothstep(-0.2, 0.6, wnor.y);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      #ifdef K_LEAF
      normal = normalize(vNormal);
      #if NUM_DIR_LIGHTS > 0
      if (code == 14) normal = normalize(normal + 0.55 * directionalLights[0].direction);      // leaves let light through
      #endif
      #endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float lit = code == 6 ? 0.85 : 1.4;
      totalEmissiveRadiance += vec3(1.0, 0.62, 0.27) * vMask.y * uNight * lit;`)
      .replace('#include <opaque_fragment>', `
      vec3 vdir = normalize(vWPos - cameraPosition);
      if (code == 6) { vec3 r = reflect(vdir, wnor); float f = 0.14 + 0.75 * pow(1.0 - max(dot(-vdir, wnor), 0.0), 3.0); outgoingLight = mix(outgoingLight, skyCol(normalize(vec3(r.x, abs(r.y) * 0.35, r.z))) * mix(0.22, 0.75, smoothstep(-0.25, 0.10, r.y)), f * (1.0 - 0.6 * uNight)); }      // seen from above glass mirrors the ground, from below the sky
      else if (code == 14) outgoingLight += diffuseColor.rgb * (uLow * 0.18 + uSunCol * 0.35 * pow(max(dot(vdir, uSunDir), 0.0), 4.0));                      // sun through the leaves
      else if (max(uWet, damp) > 0.01 && (damp > 0.01 || wnor.y > 0.8 && code != 13 && code != 7 && code != 12)) { vec3 r = reflect(vdir, wnor); outgoingLight = mix(outgoingLight, skyCol(vec3(r.x, abs(r.y), r.z)), max(uWet, damp * 0.12) * (0.05 + 0.6 * pow(1.0 - max(dot(-vdir, wnor), 0.0), 4.0)) * (0.5 + texture2D(uNoise, vWPos.xz * 0.05).g)); }
      float ff = smoothstep(uFog.x, uFog.y, vFogD); if (ff > 0.002) outgoingLight = mix(outgoingLight, skyCol(normalize(vec3(vdir.x, max(vdir.y, 0.0), vdir.z))), ff);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'land-' + defs;
  return m;
}

// ---- weather looks ----
//            amp  fog0  fog1  sun  cover grey rain wind dark
const LOOKS = {
  clear:  [0.6, 450, 2000, 1.00, 0.50, 0.00, 0.0, 0.30, 0.00],
  cloudy: [0.9, 400, 1600, 0.45, 0.72, 0.62, 0.0, 0.50, 0.08],
  rain:   [1.1, 250, 1000, 0.30, 0.92, 0.88, 0.7, 0.65, 0.26],
  storm:  [1.9, 150, 700,  0.15, 1.00, 1.00, 1.0, 1.00, 0.52],
  fog:    [0.4, 40,  320,  0.35, 0.95, 0.90, 0.0, 0.10, 0.06],
};
const AMP = 0, F0 = 1, F1 = 2, SUN = 3, COVER = 4, GREY = 5, RAIN = 6, WIND = 7, DARK = 8;
const BLEND_SECONDS = 20, TURN = [Math.cos(.7), Math.sin(.7)];                 // the sun's path is turned by 40 degrees

const col = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const C = {
  topDay: col('#2468b4', 1.0), topDusk: col('#41568c', .85), topNight: col('#0c1a38', .9), topGrey: col('#8495a2', .95),
  lowDay: col('#b4d6ec', 1.35), lowDusk: col('#f2a06a', 1.15), lowNight: col('#294468', .8), lowGrey: col('#b4c0c6', 1.05),
  sunDay: col('#fff1dc'), sunDusk: col('#ff9148'), moon: col('#8db2ec'),
  hemiDay: col('#cfe4f5'), hemiDusk: col('#c9b0b8'), hemiNight: col('#5f82bd'), groundDay: col('#8d8468'), groundNight: col('#22303c'),
  cloudLitDay: col('#ffffff', 1.55), cloudDarkDay: col('#9fb2c2', 1.0), cloudLitDusk: col('#ffb98c', 1.35), cloudDarkDusk: col('#76607a', .7), cloudLitNight: col('#30425f', .7), cloudDarkNight: col('#101b2d', .8),
  cloudGreyLit: col('#c3ccd2', 1.05), cloudGreyDark: col('#6f7d88', .8),
  bank: { storm: col('#35424f', .8), rain: col('#71808b', .9), fog: col('#c5ced2', 1.1), cloudy: col('#9aa8b1', 1), clear: col('#b9d9ea', 1.2) },
};

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    skyU.uNoise.value = noiseTexture();
    this.cur = LOOKS.clear.slice(); this.from = LOOKS.clear.slice(); this.k = 1; this.look = null; this.reduced = false; this.q = 2;
    this.env = { time: 0, amp: .6, windX: .92, windZ: .39, wind: .3, night: 0, light: 1, sunDir: new THREE.Vector3(.3, .8, .5), fogColor: new THREE.Color(), shade: .3, look: 'clear', rain: 0, lightning: 0 };
    this.sunPos = new THREE.Vector3(); this.moonPos = new THREE.Vector3(-.5, .52, .69).normalize();
    this.flash = 0; this.nextFlash = 4; this.flashDir = new THREE.Vector3(0, .2, 1); this.wet = 0; this.bank = 0;
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.p = new THREE.Vector3(); this.t = new THREE.Color(); this.low = new THREE.Color(); this.up = new THREE.Vector3(0, 1, 0);

    scene.fog = new THREE.Fog(0xffffff, 600, 2200); scene.fog.color = this.env.fogColor;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.camera.near = 40; this.sun.shadow.camera.far = 1000;
    this.hemi.layers.enable(MIRRORED); this.sun.layers.enable(MIRRORED); scene.add(this.hemi, this.sun, this.sun.target); this.half = 0;
    this.dome(); this.makeRain();
  }

  dome() {
    this.U = { ...skyU, uCover: { value: .3 }, uLitCol: { value: new THREE.Color() }, uDarkCol: { value: new THREE.Color() }, uNight: shared.night, uMoon: { value: this.moonPos }, uDisc: { value: 1 }, uStars: { value: 0 }, uFlashDir: { value: this.flashDir }, uDrift: { value: new THREE.Vector2() } };
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.U,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; gl_Position.z = p.w * 0.99999; }',
      fragmentShader: `uniform sampler2D uNoise; uniform float uCover, uDisc, uStars; uniform vec3 uLitCol, uDarkCol, uMoon, uFlashDir; uniform vec2 uDrift; varying vec3 vD;
        ${SKY_GLSL}
        float h31(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vD); vec3 c = skyCol(d);
          float up = max(d.y, 0.0), s = max(dot(d, uSunDir), 0.0);
          c += uSunCol * uDisc * (smoothstep(0.99965, 0.99985, s) * 14.0 + pow(s, 900.0) * 1.2);
          if (uStars > 0.01 && up > 0.0) {
            vec3 g = d * 210.0, id = floor(g); float r = h31(id); vec3 o = fract(g) - 0.5;
            c += vec3(0.8, 0.9, 1.0) * step(0.972, r) * smoothstep(0.34, 0.0, length(o)) * (0.4 + 1.8 * fract(r * 331.0)) * uStars * smoothstep(0.03, 0.35, up);
            float mo = dot(d, uMoon); vec3 mc = vec3(0.92, 0.95, 1.0) * (0.75 + 0.25 * texture2D(uNoise, d.xy * 7.0).g);
            c = mix(c, mc * 1.5, smoothstep(0.99955, 0.99968, mo) * uStars); c += vec3(0.35, 0.45, 0.65) * pow(max(mo, 0.0), 220.0) * 0.35 * uStars;
          }
          if (up > 0.004) {
            vec2 uv = d.xz / (up + 0.13) * 0.17 + uDrift;
            float a = texture2D(uNoise, uv).r, b = texture2D(uNoise, uv * 3.1 + 0.37).g, e = texture2D(uNoise, uv * 9.7).g;
            float n = a * 0.62 + b * 0.28 + e * 0.10, lo = 0.86 - uCover * 0.72;
            float den = smoothstep(lo, lo + 0.17, n) * smoothstep(0.0, 0.12, up);
            float a2 = texture2D(uNoise, uv + uSunDir.xz * 0.035).r, lit = clamp(0.62 + (a - a2) * 2.2 - (n - lo) * 0.9 + (b - 0.5) * 0.5, 0.0, 1.0);
            vec3 cc = mix(uDarkCol, uLitCol, lit) + uSunCol * pow(s, 7.0) * 0.30 * (1.0 - den * 0.6);
            cc += vec3(0.7, 0.78, 1.0) * uFlash * pow(max(dot(d, uFlashDir), 0.0), 6.0) * 2.2 * b;
            c = mix(c, cc, den * mix(0.93, 0.55, uBank * smoothstep(0.35, 0.0, up)));
          }
          gl_FragColor = vec4(c + (h31(vec3(gl_FragCoord.xy, 1.0)) - 0.5) * 0.004, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 24), m); s.frustumCulled = false; s.renderOrder = 5; this.scene.add(s);
  }

  makeRain() {
    const n = 1500, rnd = seeded(99), pos = new Float32Array(n * 6), end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const a = rnd(), b = rnd(), c = rnd(); pos.set([a, b, c, a, b, c], i * 6); end[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.rainU = { uOff: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() }, uA: { value: 0 }, uCol: { value: new THREE.Color() } };
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, uniforms: this.rainU,
      vertexShader: `attribute float aEnd; uniform vec3 uOff, uVel, uCam; varying float vA; const vec3 B = vec3(80.0, 46.0, 80.0);
        void main(){ vec3 p = uCam + mod(position * B + uOff - uCam, B) - B * 0.5; float d = length(p - cameraPosition);
          vA = smoothstep(2.0, 9.0, d) * smoothstep(48.0, 20.0, d) * (0.35 + 0.65 * aEnd); gl_Position = projectionMatrix * viewMatrix * vec4(p + uVel * aEnd * 0.034, 1.0); }`,
      fragmentShader: 'uniform float uA; uniform vec3 uCol; varying float vA; void main(){ gl_FragColor = vec4(uCol, vA * uA); \n#include <colorspace_fragment>\n }',
    }));
    this.rain.frustumCulled = false; this.rain.visible = false; this.rain.renderOrder = 20; this.scene.add(this.rain);
  }

  setQuality(q) {
    this.q = q; const size = q > 1 ? 1536 : 1024, sh = this.sun.shadow; this.sun.castShadow = q > 0;
    if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); if (sh.map) { sh.map.dispose(); sh.map = null; } }
    this.half = 0; this.renderer.shadowMap.autoUpdate = false; this.rain.geometry.setDrawRange(0, [900, 2000, 3000][q]);
  }
  setReducedMotion(on) { this.reduced = on; }

  // look: weather now; next: look of the following block; near 0..1: how close it is; jump: no blending
  update(dt, now, look, next, near, jump, camera, target) {
    const E = this.env, c = this.cur;
    if (!LOOKS[look]) look = 'clear';
    if (this.look !== look) { this.look = look; for (let i = 0; i < c.length; i++) this.from[i] = c[i]; this.k = 0; }
    if (jump) this.k = 1; else this.k = Math.min(1, this.k + dt / BLEND_SECONDS);
    const L = LOOKS[look], k = this.k * this.k * (3 - 2 * this.k);
    for (let i = 0; i < c.length; i++) c[i] = lerp(this.from[i], L[i], k);
    E.time += dt; E.look = look; E.amp = c[AMP]; E.rain = c[RAIN]; E.wind = c[WIND];
    const wa = .4 + Math.sin(E.time * .011) * .35; E.windX = Math.cos(wa); E.windZ = Math.sin(wa);

    // The sun is up from 5:30 to 19:30.
    const h = ((now % 1440) + 1440) % 1440 / 60, dayPart = (h - 5.5) / 14;
    const ang = dayPart >= 0 && dayPart <= 1 ? dayPart * Math.PI : Math.PI + ((h < 5.5 ? h + 24 : h) - 19.5) / 10 * Math.PI, up = Math.sin(ang);
    const day = smooth(-.14, .3, up), gold = smooth(-.26, .0, up) * (1 - smooth(.08, .42, up)), g = c[GREY], dark = 1 - c[DARK], goldG = gold * (1 - .75 * g), open = 1 - g;            // open: 1 under a clear sky
    E.night = Math.max(1 - smooth(-.12, .16, up), c[DARK] * .7);
    E.light = .25 + .75 * day * (1 - .45 * c[DARK]);
    // She rises over the sea on the right, stands 50 degrees high at noon and sets behind the hills on the left, so the light comes from the side.
    const sx = Math.cos(ang), sz = up * .645; this.sunPos.set(sx * TURN[0] - sz * TURN[1], up * .764, sx * TURN[1] + sz * TURN[0]).normalize();
    const isSun = up > 0, sunI = smooth(0, .2, up) * c[SUN], moonI = smooth(0, .22, -up) * (.35 + .65 * c[SUN]);
    this.p.copy(isSun ? this.sunPos : this.moonPos); if (this.p.y < .2) { this.p.y = .2; this.p.normalize(); }
    E.sunDir.copy(this.p);

    // sky colours
    const U = skyU, T = this.t, mix3 = (out, d, du, n, gr) => { out.copy(n).lerp(d, day).lerp(du, goldG * .85); T.copy(gr).multiplyScalar(.07 + .93 * day); out.lerp(T, g * (.35 + .65 * day)); return out.multiplyScalar(dark); };
    mix3(U.uTop.value, C.topDay, C.topDusk, C.topNight, C.topGrey);
    mix3(this.low, C.lowDay, C.lowDusk, C.lowNight, C.lowGrey); U.uLow.value.copy(this.low);
    U.uSunDir.value.copy(isSun ? this.sunPos : this.moonPos);
    U.uSunCol.value.copy(C.sunDay).lerp(C.sunDusk, gold * .9).multiplyScalar(smooth(-.16, .1, up) * c[SUN] * (1 + gold * .8)); if (!isSun) U.uSunDir.value.copy(this.sunPos);
    const V = this.U; V.uCover.value = c[COVER]; V.uDisc.value = smooth(.3, .8, c[SUN]) ; V.uStars.value = smooth(.05, .3, -up) * (1 - smooth(.4, .8, g)); V.uFlashDir.value = this.flashDir;
    V.uDrift.value.x += E.windX * dt * (.0006 + .0022 * E.wind); V.uDrift.value.y += E.windZ * dt * (.0006 + .0022 * E.wind);
    U.uCloud.value.set(-V.uDrift.value.x * 1.6, -V.uDrift.value.y * 1.6, .34 * open * day);
    V.uLitCol.value.copy(C.cloudLitNight).lerp(C.cloudLitDay, day).lerp(C.cloudLitDusk, goldG * .9); T.copy(C.cloudGreyLit).multiplyScalar(.06 + .94 * day); V.uLitCol.value.lerp(T, g * .9).multiplyScalar(dark);
    V.uDarkCol.value.copy(C.cloudDarkNight).lerp(C.cloudDarkDay, day).lerp(C.cloudDarkDusk, goldG * .85); T.copy(C.cloudGreyDark).multiplyScalar(.06 + .94 * day); V.uDarkCol.value.lerp(T, g * .9).multiplyScalar(dark);

    // The next weather stands on the horizon before it arrives.
    const bank = next && next !== look && LOOKS[next] ? near * (next === 'clear' ? .4 : .9) : 0;
    if (jump) this.bank = bank; else this.bank += (bank - this.bank) * Math.min(1, dt * .25);
    U.uBank.value = this.bank; if (bank > 0) U.uBankCol.value.copy(C.bank[next]).multiplyScalar(.05 + .95 * day);

    // lightning
    let flash = 0;
    if (c[DARK] > .4 && !this.reduced) {
      this.nextFlash -= dt;
      if (this.nextFlash <= 0) { this.nextFlash = 5 + Math.random() * 12; this.flash = 1; const a = Math.random() * 6.28; this.flashDir.set(Math.cos(a), .25, Math.sin(a) + .4).normalize(); }
    }
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 1.6); const f = this.flash; flash = (f > .82 ? 1 : f > .7 ? .25 : f / .7) * .8 * f; }
    E.lightning = flash; U.uFlash.value = flash * .35;

    // light
    const li = this.sun, hemi = this.hemi;                                         // clear weather: a strong sun and little light from the sky, so shapes and shadows stand out
    li.color.copy(isSun ? C.sunDay : C.moon); if (isSun) li.color.lerp(C.sunDusk, Math.max(gold * .75, .2 * (1 - smooth(.25, .85, up))));
    li.intensity = isSun ? (3.4 + .8 * open) * sunI : 1.35 * moonI;
    hemi.color.copy(C.hemiNight).lerp(C.hemiDay, day).lerp(C.hemiDusk, goldG * .6); hemi.groundColor.copy(C.groundNight).lerp(C.groundDay, day);
    hemi.intensity = (lerp(1.3, 1.5, day) + .75 * g * day) * (1 - .45 * c[DARK]) * (1 - .32 * day * open) + flash * 2.2;
    const lit = U.uLit.value; lit.copy(li.color).multiplyScalar(li.intensity * .2 * Math.max(.25, this.p.y)); T.copy(hemi.color).multiplyScalar(hemi.intensity * .32); lit.add(T); E.shade = T.g / lit.g;   // what is left of the light where the sun is hidden

    // fog: pushed away a little when the camera is far from what it looks at, so the harbor can always be seen
    const dist = camera.position.distanceTo(target), push = Math.max(0, dist - 90) * .85;
    U.uFog.value.set(c[F0] + push, c[F1] + push * 1.5); this.scene.fog.near = U.uFog.value.x; this.scene.fog.far = U.uFog.value.y;
    T.copy(this.low); T.r += U.uFlash.value * .27; T.g += U.uFlash.value * .31; T.b += U.uFlash.value * .4; film(T, E.fogColor, this.renderer.toneMappingExposure);
    U.uTime.value = E.time; U.uWindV.value.set(E.windX, .3 + E.wind, E.windZ);
    shared.night.value = E.night;
    const wet = clamp(E.rain * 1.4); this.wet = jump ? wet : this.wet + clamp(wet - this.wet, -dt / 60, dt / 12); shared.wet.value = this.wet;

    this.shadow(dist, target);
    const R = this.rain; R.visible = E.rain > .02;
    if (R.visible) {
      const u = this.rainU, v = u.uVel.value.set(E.windX * 13 * E.wind, -34, E.windZ * 13 * E.wind), o = u.uOff.value;
      o.addScaledVector(v, dt); o.x %= 80; o.y %= 46; o.z %= 80;
      camera.getWorldDirection(this.a); u.uCam.value.copy(camera.position).addScaledVector(this.a, 24);
      u.uA.value = E.rain * .42; u.uCol.value.copy(E.fogColor).multiplyScalar(.9).addScalar(.12 * E.light + .05);
    }
  }

  // Drawn every second frame on High and every third on Medium. The map and its matrix stay together, so the frames between show it unchanged.
  // The shadow map follows the camera target in whole texels, so edges do not crawl while the camera moves.
  shadow(dist, target) {
    const li = this.sun, d = this.p; if (!li.castShadow) { li.target.position.set(0, 0, 0); li.position.copy(d).multiplyScalar(500); return; }
    const half = dist < 80 ? 90 : dist < 140 ? 130 : dist < 230 ? 190 : 260, sc = li.shadow.camera;
    this.turn = (this.turn | 0) + 1; if (half !== this.half || this.turn % (this.q > 1 ? 2 : 3) === 0) this.renderer.shadowMap.needsUpdate = true;
    if (half !== this.half) { this.half = half; sc.left = sc.bottom = -half; sc.right = sc.top = half; sc.updateProjectionMatrix(); li.shadow.normalBias = half / 420; li.shadow.bias = half * -2.6e-6; }
    const a = this.a.crossVectors(this.up, d).normalize(), b = this.b.crossVectors(d, a), tx = 2 * half / li.shadow.mapSize.x;
    const u = Math.round(a.dot(target) / tx) * tx, v = Math.round(b.dot(target) / tx) * tx, w = d.dot(target);
    li.target.position.set(0, 0, 0).addScaledVector(a, u).addScaledVector(b, v).addScaledVector(d, w); li.position.copy(li.target.position).addScaledVector(d, 500);
  }
}
