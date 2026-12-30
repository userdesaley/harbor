// Where everything is. x = east, z = seaward, y = up, metres. The quay front is z = 0.
// Pure data: no DOM, no three.js. Angles are yaw h, with forward = (sin h, cos h); models have the bow at +z.
export const QUAY = { x0: -300, x1: 350, z0: -70, z1: 0, y: 2.3 };   // flat concrete, top at y
export const PIER_Y = 1.6;                                            // top of docks and jetties
export const SEA_FLOOR = -12;

// Eight building plots, each 40 wide (x) by 30 deep (z), front edge at z = -20, facing the sea.
export const PLOT_SIZE = { w: 40, d: 30 };
export const PLOTS = [-225, -170, -115, -60, 0, 60, 135, 215].map((x, i) => ({ id: i, x, z: -35 }));

// Docks. size S and M: boats lie at right angles to the pier, bow to the pier. size L: ships lie along the jetty, bow to land.
export const DOCKS = [
  { id: 's1', size: 'S', x: 0,    w: 4,  len: 51, slots: [18, 38], alley: { '-1': -28, '1': 28 } },
  { id: 's2', size: 'S', x: 56,   w: 4,  len: 51, slots: [18, 38], alley: { '-1': 28, '1': 84 } },
  { id: 's3', size: 'S', x: -56,  w: 4,  len: 51, slots: [18, 38], alley: { '-1': -92, '1': -28 } },
  { id: 'm1', size: 'M', x: -140, w: 5,  len: 64, slots: [20, 48], alley: { '-1': -182, '1': -92 } },
  { id: 'm2', size: 'M', x: -225, w: 5,  len: 64, slots: [20, 48], alley: { '-1': -270, '1': -182 } },
  { id: 'q1', size: 'L', x: 150,  w: 12, len: 84, slots: [0] },
  { id: 'q2', size: 'L', x: 235,  w: 12, len: 84, slots: [0] },
  { id: 'q3', size: 'L', x: 320,  w: 12, len: 84, slots: [0] },
];
// Berth ids are `${dock.id}.${i}`: S and M docks have i = 0..3 (0,1 at slots[0]; 2,3 at slots[1]; even = west side), L has 0 (west), 1 (east).
export const BERTHS = DOCKS.flatMap(d => d.slots.flatMap((z, k) => [-1, 1].map((side, j) =>
  ({ id: `${d.id}.${k * 2 + j}`, dock: d.id, size: d.size, side, x: d.x, z, w: d.w, alley: d.alley ? d.alley[side] : null }))));
export const BERTH = Object.fromEntries(BERTHS.map(b => [b.id, b]));

// Breakwater: two rubble walls, 14 m wide at the waterline, 3.2 m high, leaving an entrance 100 m wide at x = -10..90.
export const BREAKWATER = [
  [[-345, 5], [-340, 140], [-300, 190], [-10, 190]],
  [[90, 190], [365, 190], [400, 145], [405, 5]],
];
export const GATE = { z: 190, outSmall: 10, outLarge: 28, inLarge: 54, inSmall: 72, green: [-10, 190], red: [90, 190] };

// Islands are round for navigation: no lane enters radius r.
export const ISLANDS = [
  { id: 'lighthouse', label: 'Lighthouse Isle', x: 210, z: 430, r: 62, top: 21 },
  { id: 'palm',       label: 'Palm Cay',        x: -455, z: 400, r: 66, top: 12 },
  { id: 'gull',       label: 'Gull Island',     x: 480, z: 705, r: 95, top: 30 },
  { id: 'quarry',     label: 'Quarry Rock',     x: -120, z: 850, r: 60, top: 36 },
];
export const VERRAN = { x: 250, z: 1550, w: 900 };   // hazy silhouette of the mainland port, drawing only

// Destinations. Every on-map one is a comb: a row of slots, entered heading +z from a lane on the shore side and left heading +z
// into a lane on the sea side, so nobody crosses a working boat. r > 0: circles the slot at radius r, starting at (x + r, z).
// r = 0: lies still, bow to +z. tug: where a tug lies next to a slot. off: outside the map, vessel is not drawn while working.
const row = (x0, dx, n, z) => Array.from({ length: n }, (_, i) => [x0 + dx * i, z]);
export const DESTS = {
  bay:   { label: 'Harbor Bay',      r: 17, tug: [0, 0],   slots: row(-60, -55, 5, 300),
           out: x => [[x, 252]],                                        back: x => [[x, 346], [64, 346], [72, 300]] },
  isle:  { label: 'Lighthouse Isle', r: 0,  tug: [16, 0],  slots: row(130, 35, 4, 566),
           out: x => [[24, 290], [150, 335], [262, 345], [302, 430], [285, 526], [x, 526]], back: x => [[x, 604], [80, 604], [72, 420], [72, 300]] },
  shoal: { label: 'Fisher Bank',     r: 13, tug: [0, 0],   slots: row(130, 48, 6, 285),
           out: x => [[14, 243], [x, 243]],                             back: x => [[x, 326], [90, 326], [72, 290]] },
  deep:  { label: 'Deep Grounds',    r: 18, tug: [0, 0],   slots: row(-250, -55, 6, 680),
           out: x => [[0, 420], [-90, 634], [x, 634]],                  back: x => [[x, 728], [30, 728], [70, 480], [72, 300]] },
  cove:  { label: 'Palm Cay',        r: 0,  tug: [18, 0],  slots: row(-235, -45, 4, 430),
           out: x => [[-10, 388], [x, 388]],                            back: x => [[x, 476], [40, 476], [70, 390], [72, 300]] },
  gull:  { label: 'Gull Island',     r: 0,  tug: [-16, 0], slots: row(354, -40, 3, 705),
           out: x => [[36, 330], [90, 640], [x, 640]],                  back: x => [[x, 772], [150, 772], [66, 560], [60, 330]] },
  coast: { label: 'Coastal ports',   r: 0,  off: true, slots: row(700, 40, 6, 1010),
           out: () => [[34, 330], [70, 690], [230, 880]],               back: () => [[270, 840], [110, 670], [58, 400]] },
  ocean: { label: 'Ocean ports',     r: 0,  off: true, slots: row(-420, -40, 4, 1060),
           out: () => [[22, 420], [15, 840], [-130, 985]],              back: () => [[-110, 1010], [60, 850], [58, 420]] },
  edge:  { label: 'Open sea',        r: 0,  off: true, slots: row(520, 34, 8, 1050),
           out: () => [[40, 340], [76, 710], [220, 900]],               back: () => [[255, 860], [116, 690], [62, 400]] },
};
// Drawn by the world module at Gull Island: a floating landing stage 7 wide, 44 long beside each ferry slot.
export const LANDINGS = DESTS.gull.slots.map(([x, z]) => ({ x: x + 10, z, w: 7, len: 44 }));

// Hull sizes and speeds. vh and vs are metres per real second at 1x, inside and outside the breakwater; a = acceleration.
// quick: a whole trip, the way there, the time at the place and the way home, goes so many times as fast. A boat that is damaged or towed loses it.
export const HULLS = {
  motorboat: { size: 'S', len: 8,  beam: 2.9, vh: 14, vs: 24, a: 5,   pivot: 1.4, quick: 2 },
  sailboat:  { size: 'S', len: 11, beam: 3.4, vh: 10, vs: 13, a: 3,   pivot: 2 },
  fishing:   { size: 'S', len: 13, beam: 4.4, vh: 11, vs: 17, a: 3.5, pivot: 2 },
  tug:       { size: 'M', len: 16, beam: 6,   vh: 12, vs: 18, a: 3,   pivot: 2.4 },
  yacht:     { size: 'M', len: 24, beam: 6,   vh: 12, vs: 21, a: 2.5, pivot: 3 },
  ferry:     { size: 'L', len: 42, beam: 11,  vh: 10, vs: 18, a: 1.6, pivot: 5 },
  liner:     { size: 'L', len: 58, beam: 12,  vh: 9,  vs: 16, a: 1.3, pivot: 6 },
  cargo:     { size: 'L', len: 68, beam: 13,  vh: 9,  vs: 16, a: 1.2, pivot: 7 },
};
