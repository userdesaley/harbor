// The sea surface as plain maths. The water shader, the boats and the buoys all use exactly this. No three.js, no DOM.
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// [kx, kz, angular speed, height] for wavelengths of about 78, 52, 31 and 17 m; heights are metres at amp = 1.
export const WAVES = [[0.012, 0.0797, 0.88, 0.50], [0.078, 0.0921, 1.09, 0.30], [-0.128, 0.1571, 1.41, 0.17], [0.231, 0.2885, 1.90, 0.07]];
// 0.1 inside the breakwater, 1 on the open sea.
export function shelter(x, z) {
  const open = Math.max(smooth(180, 245, z), smooth(0, 70, -350 - x), smooth(0, 70, x - 410));
  return 0.1 + 0.9 * open;
}
// Runs many times a frame; pass the shelter when it is already known for a spot close by.
export function waveHeight(x, z, t, amp, sh = shelter(x, z)) {
  let y = 0;
  for (let i = 0; i < WAVES.length; i++) { const W = WAVES[i]; y += Math.sin(x * W[0] + z * W[1] + t * W[2]) * W[3]; }
  return y * sh * amp;
}
const f = n => n.toFixed(5);
// float shelter(vec2 p) and float waveH(vec2 p, float t, float amp); p = world x, z.
export const WAVE_GLSL = `
float shelter(vec2 p){
  float o = max(smoothstep(180.0, 245.0, p.y), max(smoothstep(0.0, 70.0, -350.0 - p.x), smoothstep(0.0, 70.0, p.x - 410.0)));
  return 0.1 + 0.9 * o;
}
float waveH(vec2 p, float t, float amp){
  return amp * shelter(p) * (${WAVES.map(([kx, kz, w, a]) => `sin(p.x*${f(kx)}+p.y*${f(kz)}+t*${f(w)})*${f(a)}`).join('+')});
}`;
