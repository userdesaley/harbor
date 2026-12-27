// The country behind the quay: lanes, houses, gardens, fields with hedges, woods, and the painted picture of the ground they leave.
import * as THREE from 'three';
import { clamp, seeded, smooth } from './sky.js';

const PI = Math.PI, TAU = PI * 2;
export const LAND = { x0: -820, z0: -560, w: 1640, d: 494 };                       // the piece of ground that is painted, in metres
const CHURCH = { x: -36, z: -128, yaw: .12, r: 15 };
const LANES = [                                                                   // [x, z] points, 4 m wide; the last two climb to the farms
  [[-14, -70], [-18, -88], [-34, -99], [-80, -101], [-135, -96], [-190, -101], [-240, -97], [-276, -84], [-282, -70]],
  [[-150, -70], [-146, -97], [-152, -122], [-120, -134], [-78, -130], [-58, -116], [-52, -100]],
  [[-152, -122], [-196, -132], [-240, -127], [-262, -112], [-262, -93]],
  [[84, -70], [90, -92], [128, -101], [176, -96], [222, -101], [256, -92], [262, -70]],
  [[176, -96], [180, -122], [150, -134], [118, -124], [112, -98]],
  [[-196, -132], [-212, -168], [-262, -205], [-292, -268], [-270, -330], [-310, -400]],
  [[180, -122], [204, -160], [262, -196], [300, -262], [276, -340]],
];
const seg = (x, z, a, b) => { const ex = b[0] - a[0], ez = b[1] - a[1], k = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez)); return Math.hypot(x - a[0] - ex * k, z - a[1] - ez * k); };
const laneDist = (x, z) => { let m = 1e9; for (const L of LANES) for (let i = 1; i < L.length; i++) m = Math.min(m, seg(x, z, L[i - 1], L[i])); return m; };
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const village = (x, z) => z > -158 && (x > -312 && x < 6 || x > 70 && x < 288);

const WALLS = ['#ebe3d2', '#e4d2b0', '#dcc19a', '#efe9da', '#d3a587', '#d8d5ca', '#c9d2cf', '#e9dcc3', '#cdb79a'], ROOFS = ['#8c6250', '#7d5a4b', '#97705a', '#a27d66', '#75574a', '#6f6a61'], SHUTTERS = ['#4f7f86', '#55704a', '#7a4a35', '#6a7d8c', '#8b8f87'];
const FIELDS = { wheat: '#b39a55', plough: '#7a6148', green: '#6f8a3e', hay: '#a2a05c', vines: '#99875d', orchard: '#7f8a4a', pasture: '#71803f' };
const BANDS = [-84, -176, -238, -306, -384, -470, -560], bend = (k, x) => BANDS[k] + (k ? 18 * Math.sin(x * .0037 + k * 1.3) + 8 * Math.sin(x * .0091 + k * 2.1) : 0);

// height(x, z), rough(x, z): the ground and its slow noise, from terrain.js.
export function layCountry(height, rough) {
  const rnd = seeded(42), pick = a => a[rnd() * a.length | 0], houses = [], parcels = [], hedges = [], gardens = [], plants = [];
  const add = (kind, x, z, s, o) => plants.push({ kind, x, y: height(x, z) - .1, z, s, r: rnd(), ...o });

  // Houses stand along the lanes of the village and face them.
  const free = (x, z, r) => Math.hypot(x - CHURCH.x, z - CHURCH.z + 3) > r + 13 && !houses.some(h => Math.hypot(h.x - x, h.z - z) < h.r + r) && laneDist(x, z) > r * .72 + 2;
  LANES.slice(0, 5).forEach(L => {
    for (let i = 1; i < L.length; i++) {
      const [ax, az] = L[i - 1], [bx, bz] = L[i], len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
      for (const s of [1, -1]) for (let t = 5 + rnd() * 5; t < len - 2; t += 5) {
        const w = 7.5 + rnd() * 4.5, d = 6.4 + rnd() * 1.8, back = 2.6 + rnd() * 3.4 + d / 2, x = ax + ux * t - uz * s * back, z = az + uz * t + ux * s * back, r = Math.hypot(w, d) / 2 + .6; if (z > -80 || rnd() < .28 || !free(x, z, r)) continue;
        houses.push({ x, z, r, w, d, yaw: Math.atan2(uz * s, -ux * s) + (rnd() - .5) * .16, floors: rnd() < .55 ? 2 : 1, shape: rnd() < .42 ? 'long' : rnd() < .5 ? 'gable' : rnd() < .55 ? 'wing' : 'hip', wall: pick(WALLS), roof: pick(ROOFS), shutter: rnd() < .62 ? pick(SHUTTERS) : null, stone: rnd() < .14, yard: back - d / 2 }); t += w + 3 + rnd() * 6;
      }
    }
  });
  for (const h of houses) {                                                       // a garden behind each, a tree or two, bushes at the walls
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw), at = (a, b) => [h.x + a * c + b * s, h.z - a * s + b * c]; gardens.push({ h, kind: rnd() < .4 ? 'beds' : rnd() < .5 ? 'yard' : 'lawn', d: 7 + rnd() * 5 });
    for (let i = 0; i < 2; i++) { const [x, z] = at((rnd() - .5) * (h.w + 5), -h.d / 2 - 3.5 - rnd() * 5); if (rnd() < .62 && laneDist(x, z) > 3.4 && z < -76 && !houses.some(q => q !== h && Math.hypot(q.x - x, q.z - z) < q.r + 1)) add('tree', x, z, .42 + rnd() * .34); }
    for (const a of [-1, 1]) if (rnd() < .5) { const [x, z] = at(a * (h.w / 2 + .9), (rnd() - .3) * h.d * .5); add('shrub', x, z, .7 + rnd() * .5); }
  }
  for (const [x, z] of [[-46, -112], [-26, -114], [-49, -121], [-24, -140], [-50, -142], [-40, -148]]) add('tree', x, z, .62 + rnd() * .1, { w: .42, l: .42, h: 1.65, color: '#33482f' });      // cypresses round the church

  // Everything further up is cut into parcels: woods where the ground is wild, crops where it is not too steep.
  for (let k = 0; k < BANDS.length - 1; k++) for (let x = -LAND.w / 2 + rnd() * 40, lean = 0; x < LAND.w / 2 - 40;) {
    const w = 74 + rnd() * 74, b = Math.min(x + w, LAND.w / 2), next = (rnd() - .5) * 34, low = [], up = []; for (let i = 0; i <= 4; i++) { const q = x + (b - x) * i / 4; low.push([q, bend(k, q)]); const u = x + lean + (b + next - x - lean) * i / 4; up.unshift([u, bend(k + 1, u)]); }
    const p = [...low, ...up], cx = (x + b + (lean + next) / 2) / 2, cz = (bend(k, cx) + bend(k + 1, cx)) / 2, y = height(cx, cz), hs = [low[0], low[4], up[0], up[4]].map(q => height(q[0], q[1])), steep = Math.max(...hs) - Math.min(...hs), wild = rough(cx, cz); x = b; lean = next;
    if (k === 0 && (village(cx, cz) || village(cx - 40, cz) || village(cx + 40, cz)) && !(cx > 8 && cx < 70)) continue;
    const r = rnd(), kind = wild > .515 ? 'wood' : y > 44 || steep > 30 || Math.abs(cx) > 760 ? 'rough' : r < .24 ? 'wheat' : r < .38 ? 'plough' : r < .54 ? 'green' : r < .68 ? 'hay' : r < .82 ? 'vines' : r < .92 && k < 4 ? 'orchard' : 'pasture';
    parcels.push({ p, k, cx, cz, y, kind, low, side: [low[0], up[4]], along: Math.atan2(low[4][1] - low[0][1], low[4][0] - low[0][0]), tone: rnd() });
  }
  const field = q => q.kind !== 'wood' && q.kind !== 'rough', tooNear = (x, z) => laneDist(x, z) < 4 || z > -80 && Math.abs(x) < 420 || village(x, z) && houses.some(h => Math.hypot(h.x - x, h.z - z) < h.r + 2.5);
  for (const q of parcels) if (field(q)) {                                         // hedges on the lower and left edge, with a gate and thin places
    for (const line of [q.low, q.side]) {
      if (rnd() < .12) continue; const gate = rnd(), pts = []; let L = 0; for (let i = 1; i < line.length; i++) L += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      let run = 0; for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], len = Math.hypot(bx - ax, bz - az), yaw = -Math.atan2(bz - az, bx - ax); for (let t = 0; t < len; t += 5.4) {
        const x = ax + (bx - ax) * t / len, z = az + (bz - az) * t / len, u = (run + t) / L; if (Math.abs(u - gate) * L < 5 || rnd() < .10 || tooNear(x, z)) { pts.push(null); continue; }
        pts.push([x, z]); if (z > -330 && Math.abs(x) < 560) add('shrub', x, z, 1.25 + rnd() * .5, { w: 2, l: .85, h: .95 + rnd() * .5, yaw: yaw + (rnd() - .5) * .25 }); if (rnd() < .10) add(z > -165 ? 'tree' : 'far', x, z, .75 + rnd() * .45);
      } run += len; } hedges.push(pts);
    }
  }
  // Woods: trees that keep a little distance from each other, the nearest parcels first.
  const grow = (q, gap, most, kind) => { const xs = q.p.map(e => e[0]), zs = q.p.map(e => e[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), own = []; for (let i = 0; i < most * 5 && own.length < most; i++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (!inside(q.p, x, z) || tooNear(x, z) || own.some(o => Math.hypot(o[0] - x, o[1] - z) < gap)) continue; own.push([x, z]); kind(x, z); } };
  for (const q of parcels) {
    const dense = q.kind === 'wood', hill = smooth(16, 44, q.y);
    if (dense) grow(q, 5.2, q.k < 3 ? 52 : 28, (x, z) => rnd() < hill * .8 ? add('pine', x, z, 1 + rnd() * .6) : add(z > -175 && Math.abs(x) < 380 ? 'tree' : 'far', x, z, 1.05 + rnd() * .7));
    else if (q.kind === 'orchard') { const c = Math.cos(q.along), s = Math.sin(q.along); for (let i = -7; i <= 7; i++) for (let j = -5; j <= 5; j++) { const x = q.cx + i * 9.5 * c - j * 9.5 * s, z = q.cz + i * 9.5 * s + j * 9.5 * c; if (inside(q.p, x + 4, z) && inside(q.p, x - 4, z) && !tooNear(x, z)) add('far', x, z, .40 + rnd() * .08, { color: '#7d8a5c' }); } }
    else if (q.kind === 'rough') { grow(q, 9, 3 + rnd() * 7, (x, z) => rnd() < .6 ? add('pine', x, z, .8 + rnd() * .6) : add('far', x, z, .7 + rnd() * .5)); if (q.k < 4) grow(q, 5, 5, (x, z) => add('shrub', x, z, 1 + rnd())); }
    else if (q.kind === 'pasture') grow(q, 16, 3, (x, z) => add(z > -165 ? 'tree' : 'far', x, z, .9 + rnd() * .4));
  }
  for (let x = -292; x < 346; x += 15) if (rnd() < .8 && laneDist(x, -76) > 5 && !houses.some(h => Math.hypot(h.x - x, h.z + 76) < h.r + 2)) add('tree', x + rnd() * 4, -76 - rnd() * 2, .58 + rnd() * .22);      // along the road
  return { houses, parcels, hedges, gardens, plants, church: CHURCH };
}

/* Paints that country from above. paint(color, x, z) gives the bare ground. The shade under trees, hedges and houses is in the picture too,
   because only things near the quay throw a real shadow. */
export function paintCountry(C, paint) {
  const W = 2048, H = 768, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), rnd = seeded(12), c = new THREE.Color(), s = {};
  const n = [256, 96], small = document.createElement('canvas'); small.width = n[0]; small.height = n[1]; const sg = small.getContext('2d'), im = sg.createImageData(n[0], n[1]);
  for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) { paint(c, LAND.x0 + (i + .5) / n[0] * LAND.w, LAND.z0 + (j + .5) / n[1] * LAND.d); c.getRGB(s, THREE.SRGBColorSpace); const k = (j * n[0] + i) * 4; im.data[k] = s.r * 255; im.data[k + 1] = s.g * 255; im.data[k + 2] = s.b * 255; im.data[k + 3] = 255; }
  sg.putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, W, H);
  const mx = W / LAND.w, mz = H / LAND.d; g.setTransform(mx, 0, 0, mz, -LAND.x0 * mx, -LAND.z0 * mz); g.lineCap = g.lineJoin = 'round';
  const trace = (pts, close) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); };
  const soft = (() => { const e = document.createElement('canvas'); e.width = e.height = 64; const q = e.getContext('2d'), f = q.createRadialGradient(32, 32, 2, 32, 32, 32); f.addColorStop(0, 'rgba(14,20,10,.9)'); f.addColorStop(.55, 'rgba(14,20,10,.55)'); f.addColorStop(1, 'rgba(14,20,10,0)'); q.fillStyle = f; q.fillRect(0, 0, 64, 64); return e; })();
  const spot = (x, z, rx, rz, a, yaw = 0) => { g.save(); g.globalAlpha = a; g.translate(x, z); g.rotate(-yaw); g.drawImage(soft, -rx, -rz, rx * 2, rz * 2); g.restore(); };
  // Rows across a parcel, `gap` metres apart.
  const rows = (q, gap, w, color, a, turn = 0) => { g.save(); g.strokeStyle = color; g.globalAlpha = a; g.lineWidth = w; const t = q.along + turn, dx = Math.cos(t), dz = Math.sin(t); for (let o = -90; o < 90; o += gap) { g.beginPath(); g.moveTo(q.cx - dz * o - dx * 100, q.cz + dx * o - dz * 100); g.lineTo(q.cx - dz * o + dx * 100, q.cz + dx * o + dz * 100); g.stroke(); } g.restore(); };
  for (const q of C.parcels) {
    if (q.kind === 'rough') continue; g.save(); trace(q.p, true);
    if (q.kind === 'wood') { for (const [w, a] of [[16, .25], [8, .35], [0, .6]]) { g.globalAlpha = a; g.fillStyle = g.strokeStyle = '#39482a'; g.lineWidth = w; if (w) g.stroke(); else g.fill(); } g.restore(); continue; }
    g.globalAlpha = .5 + .3 * q.tone; g.fillStyle = FIELDS[q.kind]; g.fill(); g.globalAlpha = 1; g.clip();
    if (q.kind === 'plough') rows(q, 2.6, 1.1, '#54402e', .45); else if (q.kind === 'green') rows(q, 3, 1.3, '#4d6a2c', .4, q.tone < .5 ? 0 : PI / 2);
    else if (q.kind === 'vines') { rows(q, 3.6, 1.7, '#47602d', .85, PI / 2); } else if (q.kind === 'wheat') { rows(q, 15, .9, '#8f7a42', .6, q.tone < .4 ? 0 : PI / 2); rows(q, 2.2, .8, '#8f7a42', .16, q.tone < .4 ? 0 : PI / 2); }
    else if (q.kind === 'hay') { rows(q, 6, 2.4, '#88893f', .35); g.fillStyle = '#cdb972'; for (let i = 0; i < 9; i++) { const x = q.cx + (rnd() - .5) * 80, z = q.cz + (rnd() - .5) * 44; spot(x + .6, z, 1.9, 1.9, .5); g.fillRect(x - .9, z - .8, 1.8, 1.6); } }
    else for (let i = 0; i < 7; i++) { g.globalAlpha = .22; g.fillStyle = i % 2 ? '#8b8f4c' : '#55692f'; g.beginPath(); g.ellipse(q.cx + (rnd() - .5) * 90, q.cz + (rnd() - .5) * 50, 8 + rnd() * 14, 5 + rnd() * 7, rnd() * 3, 0, TAU); g.fill(); }
    g.restore();
  }
  // Lanes: a pale bed with two worn tracks and a strip of grass between them on the climb.
  LANES.forEach((L, i) => { const farm = i > 4; for (const [w, col, a] of [[farm ? 5.4 : 7, '#6c6a42', .35], [farm ? 3.6 : 4.8, '#a99a7c', .9], [farm ? 1 : 0, '#7c7f4c', .55]]) if (w) { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); L.forEach((p, k) => { if (!k) g.moveTo(p[0], p[1]); else if (k === L.length - 1) g.lineTo(p[0], p[1]); else g.quadraticCurveTo(p[0], p[1], (p[0] + L[k + 1][0]) / 2, (p[1] + L[k + 1][1]) / 2); }); g.stroke(); } });
  for (const { h, kind, d } of C.gardens) {
    g.save(); g.translate(h.x, h.z); g.rotate(-h.yaw); g.globalAlpha = .8; const w = h.w + 5; g.fillStyle = { beds: '#6f7d3c', yard: '#b3a483', lawn: '#7d9148' }[kind]; g.fillRect(-w / 2, -h.d / 2 - d, w, d + h.d + 3);
    if (kind === 'beds') for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#5b4a35' : '#4f6b30'; g.fillRect(-w / 2 + 1.2, -h.d / 2 - d + 1 + i * 1.7, w * .7, 1.1); }
    g.fillStyle = '#b3a483'; g.fillRect(-1, h.d / 2, 2, 5); g.restore(); g.globalAlpha = 1; spot(h.x, h.z, h.w * .72, h.d * .78, .85, h.yaw);
  }
  g.globalAlpha = 1; { g.save(); g.translate(C.church.x, C.church.z); g.rotate(-C.church.yaw); g.globalAlpha = .85; g.fillStyle = '#b3a483'; g.fillRect(-10, 7, 20, 14); g.restore(); spot(C.church.x, C.church.z - 3, 9, 15, .8, C.church.yaw); }
  for (const line of C.hedges) { let last = null; for (const p of line) { if (p && last) { for (const [w, a] of [[4.6, .22], [2.4, .5]]) { g.globalAlpha = a; g.strokeStyle = '#34432a'; g.lineWidth = w; trace([last, p]); g.stroke(); } } last = p; } }
  for (const p of C.plants) if (p.kind !== 'shrub') { const k = p.kind === 'pine' ? 3.4 : 4.6; spot(p.x, p.z, k * p.s * (p.w || 1), k * p.s * (p.l || 1), .8); }
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { tex: t, at: new THREE.Vector4(LAND.x0, LAND.z0, 1 / LAND.w, 1 / LAND.d) };
}
