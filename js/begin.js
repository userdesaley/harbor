// "From nothing": the first days, before anybody works for you. Scenes, steps, pay and the small rules around them.
// State: s.hands = { step, scene, line, picks, trips, earned, due, late } while it lasts, then null. s.past = the answers, kept for later.
import { HULLS, BERTH } from './layout.js';

const DAY = 1440, HOUR = 60;
export const START_HANDS = { money: 60, debt: 8000, rep: 10, days: 6.5, jar: 5000, boat: 35, parts: 20 };
const NELL = 'Nell Quayle';
// Fuel (litres) and wear of the trips you sail yourself, what is in the tank on the first day, and how cheap and quick Tomas repairs.
export const CARE = { tank: 45, fuel: { mia: 35, tour: 25, fish: 25, isle: 40 }, wear: { mia: 3, tour: 3, fish: 4, isle: 6 }, price: 0.15, minutes: 45, least: 40, lamp: 150 };   // least: with too little money Tomas still fills her up to here; lamp: the first repair always leaves this much, so the lamp can be repaired the same evening

/* who: a name from the cast, 'k:' and a skipper's name, 'bank', 'radio', or null for the narrator. key: the answer is remembered.
   A save may stand in the middle of a scene, so a scene never gets shorter. */
const BANK = 'The man from the bank';
export const SCENES = {
  start: [
    { letter: true, text: 'Your aunt Marta has left you her harbor. She has also left you her debt: $8,000. We are sorry for both.' },
    { text: 'One pier, half of it missing. One boat, half of it under water. One lamp, dark. A letter has fallen off the sign above the door.' },
    { who: 'k:Hugo Sands', text: 'That is the new owner?' },
    { who: 'k:Walt Gannet', text: 'I give it a week.' },
    { who: 'tomas', text: 'Your aunt fed half this town once. They forgot. I did not. The boat is called Sandpiper. She floats, on good days.' },
    { who: 'vivian', key: 'vivian', text: 'Vivian Black. I own everything you can see that is not broken. I will give you $500 for the dock. That is $499 for the view and one for the boat.',
      options: [['No.', 'How sweet. I will ask again when you are hungry.'], ['Ask me again in a year.', 'In a year I will be asking the bank.']] },
  ],
  pump: [{ who: 'tomas', text: 'She floats! I owe Walt a beer. Now the dock. A plank is $40, and you have sixty.' }],
  plank: [
    { who: 'tomas', text: 'One down. Forty to go. Your aunt started with fewer.' },
    { text: 'Nobody comes all morning. Then a girl arrives with a jar of coins.' },
    { who: 'mia', key: 'mia', text: 'I have four dollars and a button. Is that enough to see the lighthouse?',
      options: [['It is exactly enough.', 'I am going to tell my whole school!'], ['Keep it. You are crew today.', 'Crew! Then I will come every day. You cannot stop me.']] },
  ],
  mia: [
    { who: 'mia', text: 'That was the best thing that ever happened. We nearly hit nothing!' },
    { who: 'tomas', text: 'You brought her back dry. That is the whole job. People will come now, a few. And off Fisher Bank there is a spot where the fish are stupid. Try it.' },
    { who: 'tomas', text: 'But look at the gauge first. She is almost empty, and an empty boat goes nowhere. Press Refuel. The first tank is on me, after that you pay.' },
  ],
  earn: [
    { text: 'Evening. Far out, small lights pass the harbor. None of them turns in.' },
    { who: 'tomas', text: 'They pass every night. Would you stop at a dark dock? Your aunt lit that lamp every single night, for forty-one years. I once asked her why. She said: “Somebody has to.”' },
    { who: 'tomas', text: 'And hear that hull creak? Every trip wears her down, and a worn boat breaks at sea. Press Repair. I do the work, you pay for the wood.' },
  ],
  lamp: [
    { text: 'The lamp flickers, goes out, and then stays on. It is the only light on the quay.' },
    { who: 'radio', name: 'A voice on the radio', text: 'Hello? We saw a light. We thought this harbor was dead.', options: [['Not anymore.', 'Then keep it on. We are coming in.']] },
    { who: 'k:Walt Gannet', text: 'Hugo. Look. The letter is back on the sign.' },
    { text: 'Everybody looks at the lamp. Only Tomas looks at the water.' },
  ],
  dock: [
    { who: 'k:Hugo Sands', text: 'Careful, Walt. It is probably rotten.' },
    { who: 'k:Walt Gannet', text: 'It holds. Hugo, it holds! ...Is there room for my boat?' },
    { who: 'bank', name: BANK, text: 'Nice dock. The first $1,000 is due soon. I will be honest, I did not expect to need my pen.' },
  ],
  late: [
    { who: 'bank', name: BANK, text: 'The money was due today. I can give you three more days. Do not tell anyone I am kind.' },
    { who: 'vivian', text: 'I hear the bank came by. My $500 is still on the table, darling. Well. $400.' },
  ],
  bank: [
    { who: 'bank', name: BANK, text: 'One thousand. In full. ...I need a moment. The rest comes in twenty small parts, one every morning.' },
    { who: 'bank', name: BANK, text: 'Did she ever tell you what the money was for? ...No. That is just like her. Forget that I asked.' },
    { who: 'tomas', text: 'They stopped laughing. Did you notice?' },
    { text: 'It is late when you come home. Two guests waited on the dock all day, and left.' },
    { who: 'tomas', text: 'You cannot be on the water and on the dock. Your aunt tried. Ask her back.' },
    { who: 'k:' + NELL, key: 'nell', text: 'I am Nell. Vivian fired me for being too slow. I am not slow. I am careful.',
      options: [['You start tomorrow.', 'What time? ...Early? I am already here.'], ['I cannot pay much.', 'Pay me on Friday. If there is a Friday.']] },
  ],
  hire: [
    { text: 'Next morning you stand on the dock. For the first time, Sandpiper can leave without you.' },
    { who: 'tomas', text: 'Strange feeling, is it not? That is what a harbor is.' },
    { who: 'k:Hugo Sands', text: 'We, um. The town put a jar on the bar. There is $5,000 in it. For the harbor. Do not thank us, it is embarrassing.' },
  ],
};

/* The steps, in order. do: a job done on the spot for `cost`. trip: a trip that finishes the step. earn: what your own trips must bring in. */
export const STEPS = [
  { id: 'pump',  goal: 'Pump the water out of Sandpiper.', do: 'Pump her dry', cost: 0 },
  { id: 'plank', goal: 'Repair the first plank of the dock.', do: 'Nail down a plank', cost: 40 },
  { id: 'mia',   goal: 'Take Mia out to see the lighthouse. You steer.', trip: 'mia' },
  { id: 'earn',  goal: 'Earn $300 with your own trips.', earn: 300 },
  { id: 'lamp',  goal: 'Repair the lamp, so boats can find you.', do: 'Repair the lamp', cost: CARE.lamp },
  { id: 'dock',  goal: 'Finish the dock.', do: 'Lay the last planks', cost: 350 },
  { id: 'bank',  goal: 'Pay the bank the first $1,000.', do: 'Pay the bank', cost: 1000 },
  { id: 'hire',  goal: 'Hire Nell as the skipper of Sandpiper.', do: 'Hire Nell', cost: 300 },
];

/* Trips you sail yourself. pts: [x, z, seconds to lie still]. from: the first step on which it is offered. */
export const JOBS = {
  mia:  { label: 'Take Mia out', text: 'Follow the yellow rings', pts: [[40, 205], [120, 325], [40, 205]], from: 2, only: 2 },
  tour: { label: 'Bay tour', text: 'A round through the bay', pts: [[40, 205], [-55, 290], [60, 310], [40, 205]], from: 3 },
  fish: { label: 'Fishing', text: 'Stop in the ring until the net is full', pts: [[40, 205], [165, 285, 4], [40, 205]], from: 3 },
  isle: { label: 'Lighthouse trip', text: 'Longer, and it pays more', pts: [[40, 205], [135, 345], [118, 425], [40, 205]], from: 4 },
  deep: { label: 'Deep-sea fishing', text: 'Far out, but it pays', pts: [[40, 205], [-70, 410], [-150, 495, 6], [40, 205]], from: 99 },
};
// Later on you steer the ordinary trips of a small boat that has no skipper.
export const ROUTE_JOB = { bay: 'tour', isle: 'isle', shoal: 'fish', deep: 'deep' };
const SEATS = [0, 0, 1, 2, 3, 4, 6, 8];
export const guests = H => Math.min(8, SEATS[H.step] + (H.picks.mia === 0 && H.step > 2 && H.step < 6 ? 1 : 0));
export const jobPay = (H, job) => job === 'mia' ? H.picks.mia === 1 ? 0 : 4 : job === 'fish' ? 75 + 25 * H.step : guests(H) * (job === 'isle' ? 75 : 60);

export const NOTES = {
  free: 'She is yours. W or the up arrow to go, A and D to turn. S is the brake.',
  levers: 'She is yours. The right lever is the engine and stays where you leave it. The left one turns her. Pull the engine back to brake.',
  bump: ['Tomas: "That was there before you."', 'Tomas: "She has survived worse. Your aunt, for example."', 'Tomas: "Paint is cheap. Go slower."', 'Tomas: "Again? Now it is personal."'],
  hit: { rock: 'You scraped a rock.', log: 'You hit a floating log.', crate: 'You hit a lost crate.' },
  wreck: 'That was one hit too many. A tug is coming to bring her home.',
  hurt: { rock: ' The tank leaks: some of your fuel is gone.', log: ' The propeller is bent: she is slower until she is home.', crate: '' },
  dry: 'The tank is empty. Only a tug can bring you home now.',
};

export function begin(sim) {
  const s = sim.s, b = s.boats[0], S = START_HANDS;
  s.hands = { step: 0, scene: 'start', line: 0, picks: {}, trips: 0, earned: 0, due: s.now + S.days * DAY, late: false, fueled: false, mended: false };
  s.money = S.money; s.rep = S.rep; b.condition = S.boat; b.fuel = CARE.tank; b.mine = true; b.skipper.name = 'You'; b.skipper.trait = b.skipper.flaw = null;
  s.contracts.offers.length = 0; s.weather[0].look = s.weather[0].guess === 'calm' ? 'cloudy' : s.weather[0].look;
}
export const sceneLine = sim => { const H = sim.s.hands; return H && H.scene ? SCENES[H.scene][H.line] : null; };
function play(sim, id) { const H = sim.s.hands; H.scene = id; H.line = 0; sim.emit('scene', { id }); }

// Goes to the next line. Returns the reply to an answer, or ''.
export function next(sim, option) {
  const H = sim.s.hands, L = sceneLine(sim); let reply = '';
  if (L.options) { reply = L.options[option][1]; if (L.key) H.picks[L.key] = option; }
  if (++H.line >= SCENES[H.scene].length) {
    const id = H.scene; H.scene = null; H.line = 0; sim.emit('sceneEnd', { id });
    if (id === 'hire') finish(sim);
  }
  return reply;
}
// What the player learns before the next trip: 'fuel' after Mia's trip, 'repair' after the first money, or ''.
export function lesson(sim) {
  const H = sim.s.hands, b = sim.s.boats[0]; if (!H) return ''; if (H.step >= 3 && !H.fueled && b.fuel < 50) return 'fuel';
  return H.step >= 4 && !H.mended && b.condition < 90 ? 'repair' : '';
}
// The story goes one way: at every moment one kind of thing can be done, and nothing else. 'fuel', 'repair', 'do' (the job of this step), 'sleep', 'trip', or '' while there is only waiting.
// That one is blue on the screen, and the reasons below refuse the rest. What cannot be paid yet gives way to trips, so there is always a way on.
export function open(sim) {
  const H = sim.s.hands, b = sim.s.boats[0]; if (!H || H.scene || sim.helm) return ''; const L = lesson(sim), T = STEPS[H.step], trips = Object.keys(JOBS).filter(k => offered(H, k)), dark = night(sim);
  if (L && b.busy) return ''; if (L === 'fuel' && !sim._noFuel(b)) return 'fuel'; if (L === 'repair' && !sim._noMend(b)) return 'repair'; if (T.do && !sim._needMoney(T.cost)) return 'do';
  if (!b.busy && trips.some(k => b.fuel < CARE.fuel[k]) && !sim._noFuel(b)) return 'fuel'; if (!b.busy && b.condition < 60 && H.step > 3 && !sim._noMend(b)) return 'repair';
  return dark ? 'sleep' : trips.some(k => !noTrip(sim, k)) ? 'trip' : '';
}
const offered = (H, k) => H.step >= JOBS[k].from && (JOBS[k].only === undefined || JOBS[k].only === H.step);
const FIRST = { pump: 'Pump Sandpiper dry first.', plank: 'Repair the plank first.', lamp: 'Repair the lamp first.', dock: 'Finish the dock first.', bank: 'Pay the bank first.', hire: 'Hire Nell first.' };
// Why the story does not allow this now: something else comes first.
export function notYet(sim, what) {
  const now = open(sim); if (now === what) return '';
  return now === 'fuel' ? 'Refuel her first.' : now === 'repair' ? 'Repair her first. Tomas insists.' : now === 'do' ? FIRST[STEPS[sim.s.hands.step].id] : now === 'sleep' ? 'It is too dark now. Sleep until morning.' : now === 'trip' ? what === 'sleep' ? 'It is still day.' : 'She is ready for the next trip. Take her out.' : 'She is not ready yet.';
}
// Why you cannot look after her now.
export function whyNotCare(sim) { const H = sim.s.hands; return H.scene ? 'Listen first.' : sim.helm ? 'Come back to the dock first.' : H.step < 3 ? 'Not yet.' : sim.s.boats[0].busy ? 'She is not ready yet.' : ''; }
export function whyNotStep(sim) {
  const H = sim.s.hands; if (!H) return 'That is behind you.'; const T = STEPS[H.step]; if (H.scene) return 'Listen first.'; if (sim.helm) return 'Come back to the dock first.';
  return T.do ? sim._needMoney(T.cost) || notYet(sim, 'do') : 'You do this at sea.';
}
export function doStep(sim) { const T = STEPS[sim.s.hands.step]; if (T.cost) sim.spend(T.id === 'hire' ? 'wages' : T.id === 'bank' ? 'interest' : 'purchases', T.cost, T.do); done(sim); }
function done(sim) {
  const s = sim.s, H = s.hands, id = STEPS[H.step].id, b = s.boats[0];
  sim.addRep(1); sim._log(STEPS[H.step].goal.replace(/\.$/, '') + ': done.', 'good');
  b.condition = Math.max(b.condition, { pump: 50, lamp: 65, dock: 75, hire: 85 }[id] || 0);
  if (id === 'lamp') { const v = sim.addVisitor('s1.3', 'sailboat', 2); v.name = 'Second Wind'; v.fee = 180; sim.earn('visitors', 180, 'Berth fee', { visitor: v.id }); }
  if (id !== 'hire') H.step++;
  sim.emit('step', { id }); play(sim, id);
  if (id === 'earn') until(sim, 19 * HOUR + 40); else if (id === 'bank') until(sim, 18 * HOUR + 50); else if (id === 'hire') until(sim, 6 * HOUR + 30, true);
}
// The clock moves on to the time of day the scene speaks of. Nothing else happens meanwhile, because somebody is talking.
function until(sim, minute, next = false) { const now = sim.s.now % DAY, left = minute - now + (next && now >= minute ? DAY : 0); if (left > 0) sim.advance(left); }
export const whyNotSail = (sim, job) => noTrip(sim, job) || notYet(sim, 'trip');
function noTrip(sim, job) {
  const H = sim.s.hands, J = Object.hasOwn(JOBS, job) ? JOBS[job] : null; if (!H) return 'Your skippers do the sailing now.'; if (!J) return 'There is no such trip.';
  if (H.scene) return 'Listen first.'; if (sim.helm) return 'You are already at sea.'; if (!offered(H, job)) return 'Not yet.';
  const b = sim.s.boats[0]; if (b.busy) return 'She is not ready yet.'; if (sim.wx().state === 'storm') return 'Not in a storm. She is too small.';
  const h = sim.s.now / HOUR % 24; if (h < 6 || h >= 20) return 'It is too dark to sail. Sleep until morning.';
  if (b.fuel < CARE.fuel[job]) return 'Not enough fuel. Refuel her first.'; if (b.condition < 15) return 'She is too worn to sail. Repair her first.'; return '';
}
// result: { hearts: 0..3, towed }. Pays for the trip and moves the story on. While somebody learns to steer a hit costs nothing: the hearts only choose the words at the dock.
export function land(sim, { hearts = 0, towed = false }) {
  const s = sim.s, H = s.hands, job = sim.helm.job, b = s.boats[0]; sim.helm = null; hearts = Math.max(0, Math.min(3, Math.floor(hearts) || 0));
  const base = jobPay(H, job) * (job === 'fish' ? 0.9 + sim.rand() * 0.2 : 1), tip = job === 'mia' || towed ? 0 : base * (0.2 + (H.picks.mia === 1 && job !== 'fish' ? 0.1 : 0));
  const pay = sim.earn(job === 'fish' ? 'fish' : 'trips', (towed ? base * 0.5 : base) + tip, JOBS[job].label, { boat: b.id });
  b.fuel = Math.max(0, b.fuel - CARE.fuel[job]); sim.wearBoat(b, CARE.wear[job]);
  H.trips++; H.earned += pay; b.earned += pay; b.trips++; sim.addRep(towed ? 0 : 0.5);
  b.busy = { kind: 'turn', left: 20, total: 20, waiting: false };
  sim._log(`You sailed ${b.name} yourself: ${JOBS[job].label.toLowerCase()}${pay ? `, $${pay}` : ''}.`, 'good'); sim.emit('landed', { job, pay, tip: Math.round(tip), hearts, towed });
  const T = STEPS[H.step]; if (T.trip === job || (T.earn && H.earned >= T.earn)) done(sim);
}
export const night = sim => { const h = sim.s.now / HOUR % 24; return h >= 20 || h < 6; };
export function hourly(sim, now) {
  const H = sim.s.hands; if (H.step > 6 || now < H.due || H.scene || sim.helm) return;
  H.due = now + 3 * DAY; if (!H.late) { H.late = true; play(sim, 'late'); } else sim.say('The bank gives you three more days.', 'bad');
}
function finish(sim) {
  const s = sim.s, H = s.hands, b = s.boats[0];
  s.past = { vivian: H.picks.vivian ?? 0, mia: H.picks.mia ?? 0, nell: H.picks.nell ?? 0 }; s.hands = null; s.guide.fuel = s.guide.repair = true;
  b.fuel = Math.max(b.fuel, 100);                                              // Nell has filled her up: the first thing to do now is to send her
  b.mine = false; b.skipper = sim.newSkipper(1, b.type); b.skipper.name = NELL; b.skipper.trait = 'steady'; b.skipper.flaw = 'slow'; s.crew = s.crew.filter(k => k.name !== NELL);
  s.loan = START_HANDS.debt - 1000; s.due = s.loan / START_HANDS.parts; sim.earn('other', START_HANDS.jar, 'A jar from the town', {}, false);
  s.people.tomas = { picks: [0], next: s.now + DAY }; s.people.mia = { picks: [0], next: s.now + 1.5 * DAY }; s.lastTale = s.now; s.lastSight = 0;
  sim._easyOffers(); sim._renewOffers(); sim._log('Nell Quayle sails Sandpiper now. You run the harbor.', 'good'); sim.emit('handsDone', {});
}
// The ordinary start, for players who know the beginning.
export function skip(sim, money) {
  const s = sim.s, b = s.boats[0]; sim.helm = null; s.hands = null; s.past = null; s.money = Math.max(s.money, money); s.rep = Math.max(s.rep, 20); b.mine = false; b.condition = Math.max(80, b.condition); b.fuel = 120; b.busy = null; b.skipper = sim.newSkipper(1, b.type);
  if (!s.contracts.offers.length) { sim._easyOffers(); sim._renewOffers(); } sim.emit('handsDone', { skipped: true });
}

/* ---------- the boat in your hands: plain physics, no drawing ---------- */
// Everything has its drawn size. The boat is a row of circles along her keel, as wide as her hull, so she touches only what you see her touch.
const SOFT = 1.8, DOCKING = 3.4, PIERS = finger => [{ x: 0, hw: 2, len: 51, finger: finger ? { half: 7.5, z: 28 } : null }];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Helm {
  // home: { x, z, h } of the berth. ground(x, z): height of the land there. finger: the short piers between the berths are built.
  // o: { type, piers: [{ x, hw, len, finger: { half, z } }], fuel, use }: litres in the tank, and what the trip takes. Without `use` she never runs dry.
  constructor(job, berth, home, ground, finger = true, o = {}) {
    const H = HULLS[this.type = o.type || 'motorboat'], half = H.len / 2 - (this.R = H.beam / 2 - 0.05); this.hull = H; this.keel = [0.3 - half, 0, half - 0.1]; this.piers = o.piers || PIERS(finger); this.dx = BERTH[berth].x; this.used = 0; this.fuel = o.fuel ?? Infinity; this.leak = o.leak || 0; this.bend = o.bend || 1; this.drag = 1;
    const way = [[home.x, home.z], [BERTH[berth].alley, 60], ...JOBS[job].pts, [BERTH[berth].alley, 60], [home.x, home.z]]; this.way = way.reduce((n, p, i) => i ? n + Math.hypot(p[0] - way[i - 1][0], p[1] - way[i - 1][1]) : 0, 0); this.rate = (o.use || 0) * 0.8 / this.way;
    this.job = job; this.home = home; this.alley = BERTH[berth].alley; this.ground = ground; this.x = home.x; this.z = home.z; this.h = home.h; this.v = 0; this.w = 0; this.t = 0;
    this.phase = 'launch'; this.i = 0; this.hold = 0; this.bumps = 0; this.cool = 0; this.calm = 0; this.pts = JOBS[job].pts;
  }
  get hearts() { return Math.max(0, 3 - this.bumps); }
  get homeward() { return this.i >= this.pts.length; }
  get reached() { return this.i >= this.pts.length - 1; }                          // only the way home is left
  get top() { return Math.max(16, this.hull.vs) * this.drag; }                      // metres a second with the lever all the way up, in the harbor as well as outside
  get left() { return Math.max(0, this.fuel - this.used); }
  // Litres for the straight way home from here.
  get need() { return this.rate * (this.z < 200 ? Math.hypot(this.home.x - this.x, this.home.z - this.z) : Math.hypot(40 - this.x, 200 - this.z) + Math.hypot(this.home.x - 40, this.home.z - 200)); }
  target() { const p = this.pts[this.i]; return p ? { x: p[0], z: p[1], r: 17, hold: p[2] || 0 } : { x: this.home.x, z: this.home.z, r: 7, hold: 0, berth: true }; }
  // Where the arrow points: straight to the target, but through the entrance and around the head of the pier.
  waypoint() {
    const T = this.target(); if (!T.berth) return this.z < 60 && Math.abs(this.x - T.x) > 25 ? { x: this.dx + (this.x - this.dx) * 0.8, z: 75 } : T; const X = this.x - this.dx, A = this.alley - this.dx;
    if (this.z > 180) return { x: 40, z: 170 }; if (this.z > 64) return { x: this.dx + A * 0.8, z: 52 }; if (X * A < 0) return { x: this.x, z: 80 }; return Math.abs(this.z - this.home.z) > 9 ? { x: this.dx + A * 0.75, z: this.home.z } : T;
  }
  // keys: { go: -1..1, turn: -1 (left)..1 (right) }. others: [{ x, z, h, len, beam }]. Returns what happened: 'ring', 'bump', 'full', 'moored', 'done', 'free'.
  step(dt, keys, others = []) {
    this.t += dt; this.cool -= dt; const H = this.hull;
    if (this.phase === 'launch') {                                               // she backs out by herself and turns her bow to the sea
      const k = Math.min(1, this.t / 4.5), e = k * k * (3 - 2 * k), q = clamp((k - 0.45) / 0.55, 0, 1); this.x = this.home.x + (this.alley - this.home.x) * e; this.h = this.home.h + wrap(0 - this.home.h) * q * q * (3 - 2 * q); this.v = -3 * 4 * k * (1 - k);
      if (k < 1) return ''; this.phase = 'sail'; this.v = 0; return 'free';
    }
    if (this.phase === 'moor') {
      const k = 1 - Math.exp(-dt * 2.6); this.x += (this.home.x - this.x) * k; this.z += (this.home.z - this.z) * k; this.h += wrap(this.home.h - this.h) * k; this.v *= 1 - k; this.calm += dt;
      if (this.calm < 1.6) return ''; this.x = this.home.x; this.z = this.home.z; this.h = this.home.h; this.v = 0; this.phase = 'done'; return 'done';
    }
    if (this.phase === 'done') return ''; if (this.phase === 'dry') { this.v *= Math.exp(-dt * 0.8); this.x += Math.sin(this.h) * this.v * dt; this.z += Math.cos(this.h) * this.v * dt; this.collide(others); return ''; }
    const T = this.target(), near = Math.hypot(this.home.x - this.x, this.home.z - this.z), dist = Math.hypot(T.x - this.x, T.z - this.z);
    // The lever alone decides how fast she goes. Without the engine only the water slows her: much when she is fast, little when she is slow. Back is the brake.
    const top = this.top, go = clamp(keys.go, -1, 1), turn = clamp(keys.turn, -1, 1), want = go > 0 ? top * go : go < 0 ? -4 : 0;
    const water = 1.2 + 0.012 * this.v * this.v, a = go === 0 ? (T.hold && dist < T.r ? 9 : water) : this.v * go < 0 ? 9 : this.v > want && go > 0 ? water : H.a; this.v += clamp(want - this.v, -a * dt, a * dt);
    const fast = Math.abs(this.v), grip = Math.min(1, 0.32 + fast / 9), rate = -turn * Math.min(grip * 1.05, 15 / Math.max(fast, 1)) * (this.v < -0.3 ? -1 : 1); this.w += (rate - this.w) * (1 - Math.exp(-dt * 6)); this.h = wrap(this.h + this.w * dt);
    this.x += Math.sin(this.h) * this.v * dt; this.z += Math.cos(this.h) * this.v * dt;
    this.used += Math.abs(this.v) * dt * this.rate; if (this.used >= this.fuel) { this.phase = 'dry'; return 'dry'; }
    this.x = clamp(this.x, -330, 390); this.z = clamp(this.z, 1.5, 520);
    // Only the speed against the thing counts: sliding along costs no heart, and neither does a gentle touch of the dock at your own berth.
    const vx = Math.sin(this.h) * this.v, vz = Math.cos(this.h) * this.v, hit = this.collide(others); let out = '';
    if (hit) { const into = -(vx * hit.nx + vz * hit.nz), hard = into > (T.berth && near < 16 ? DOCKING : SOFT); if (into > 0) this.v *= into > SOFT ? -0.25 : 0.6; if (hard && this.cool <= 0) { this.bumps++; this.cool = 1.5; this.struck = hit.o?.kind || ''; if (this.struck === 'rock') this.used += this.leak; if (this.struck === 'log') this.drag = Math.max(0.5, this.drag * this.bend); out = 'bump'; } }
    if (T.berth) {
      if (dist < T.r && Math.abs(this.v) < 3.4) { this.phase = 'moor'; this.calm = 0; return 'moored'; }
    } else if (dist < T.r) {
      if (!T.hold) { this.i++; return 'ring'; }
      if (Math.abs(this.v) < 3) { this.hold += dt; if (this.hold >= T.hold) { this.i++; this.hold = 0; return 'full'; } }
    }
    return out;
  }
  // Pushes the boat out of whatever it touches. Returns the direction away from it, or null.
  collide(others) {
    const R = this.R, KEEL = this.keel; let nx = 0, nz = 0, d = 0, hit = null; const s = Math.sin(this.h), c = Math.cos(this.h), take = (ex, ez, l, r, fx, fz, o = null) => { if (l < r && r - l > d) { d = r - l; hit = o; nx = l > 0.001 ? ex / l : fx; nz = l > 0.001 ? ez / l : fz; } };
    for (const k of KEEL) {
      const x = this.x + s * k, z = this.z + c * k;
      const box = (mid, x0, x1, z0, z1) => { const ex = x - clamp(x, x0, x1), ez = z - clamp(z, z0, z1), side = Math.sign(this.x - mid) || 1; if (ex || ez) take(ex, ez, Math.hypot(ex, ez), R, side, 0); else if (R > d) { d = R + (side > 0 ? x1 - x : x - x0); nx = side; nz = 0; hit = null; } };
      for (const p of this.piers) { box(p.x, p.x - p.hw, p.x + p.hw, 0, p.len); if (p.finger) box(p.x, p.x - p.finger.half, p.x + p.finger.half, p.finger.z - 0.55, p.finger.z + 0.55); }
      for (const o of others) {                                                     // another hull: the nearest point of her keel
        const a = Math.sin(o.h || 0), b = Math.cos(o.h || 0), half = Math.max(0, (o.len - o.beam) / 2), t = clamp((x - o.x) * a + (z - o.z) * b, -half, half), ex = x - o.x - a * t, ez = z - o.z - b * t; take(ex, ez, Math.hypot(ex, ez), R + o.beam / 2, 1, 0, o);
      }
    }
    if (!d) {                                                                       // land: feel around bow, middle and stern
      let gx = 0, gz = 0; for (const k of KEEL) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, e = Math.sin(a), f = Math.cos(a); if (this.ground(this.x + s * k + e * R, this.z + c * k + f * R) > 0) { gx -= e + s * k * 0.3; gz -= f + c * k * 0.3; } }
      const l = Math.hypot(gx, gz); if (l > 0.01) { d = 0.5; nx = gx / l; nz = gz / l; }
    }
    if (!d) return null; this.x += nx * d; this.z += nz * d; return { nx, nz, o: hit };
  }
}
