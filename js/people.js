// What people say and what happens around them: lines on the radio, moments with your skippers, rare events, sights at sea and the collection.
// Texts and small rules only; the sim calls them. The friends and their stories are in tales.js.
import { BOATS } from './data.js';
import { CAST, O, both, cash, keep, purse, rep, repNote, usd } from './tales.js';
export { CAST, purse } from './tales.js';
export { LEADS, leadOf } from './leads.js';

const DAY = 1440, HOUR = 60;
const own = sim => sim.s.boats;

// Lines Vivian sends over the radio when something happens between the two harbors. Only after her first chapter.
export const TAUNTS = {
  move: ['Good morning, neighbour. Look at your chart. I have drawn on it.', 'Nothing personal. Well. A little personal.', 'I would say may the best harbor win, but we both know which one that is.'],
  won: ['Enjoy it. I am already planning Thursday.', 'That was luck. Do it again and I will call it talent.', 'Fine. Fine! My coffee is cold and it is your fault.'],
  took: ['Lovely spot. I may stay for lunch. And for Thursday.', 'My guest says your harbor is charming. She has terrible taste.', 'Three days, darling. Then you may have it back, slightly used.'],
  failed: ['I heard about your contract. Such a shame. I have taken the client to lunch.', 'Late again? Buy a clock, darling.'],
  tier: ['Bigger sign, same puddle. ...Congratulations.', 'Growing, are we? Good. I was getting bored.'],
};

/* ---------- moments with your own skippers ----------
   Every skipper can have them. b = the boat, k = the skipper. */
export const MOMENTS = {
  birthday: { title: 'A birthday', text: (k, b) => `${k.name} of ${b.name} has a birthday today and told nobody. The crew told you.`,
    options: (sim, k) => [O('A cake and the evening off', `${k.name} learns faster in good company`, 'You remembered! Who told you? Everybody? Right.', (s, b) => s.learn(b, 1.2), 60), O('A firm handshake', 'It is the thought', 'Thank you, boss. Very firm.')] },
  song: { title: 'A song on the radio', text: (k, b) => `${k.name} sings on the open channel while steering ${b.name}. The whole bay can hear it. The passengers are recording it.`,
    options: sim => [O('Let them sing', repNote(sim, 1), 'Any requests? I know two songs.', rep(1)), O('Ask for quieter songs', 'Peace on the channel', 'I will hum, then.')] },
  homesick: { title: 'Far from home', text: (k, b) => `${k.name} has not been home for a year. "It is nothing," they say. "${b.name} is good company."`,
    options: (sim, k) => [O('Pay for a video call and a parcel', `${k.name} learns faster with a light heart`, 'My sister sent socks. Eleven pairs. Thank you.', (s, b) => s.learn(b, 1.5), 90), O('Listen for a while', 'Good ears cost nothing', 'That helped. Really. Back to work.', (s, b) => s.learn(b, 0.4))] },
  doubt: { title: 'Cold feet', when: k => k.level <= 2, text: (k, b) => `"I scratched the paint on ${b.name}," says ${k.name}. "Maybe I am not made for this."`,
    options: (sim, k) => [O('Tell about your own first dock', `${k.name} learns from it`, 'You sank a WHAT? ...I feel much better.', (s, b) => s.learn(b, 1)), O('Paint can be fixed', 'It can', 'Right. Paint can be fixed. I will write that down.', (s, b) => { b.condition = Math.min(100, b.condition + 5); })] },
  veteran: { title: 'A teacher', when: k => k.level >= 4, text: k => `${k.name} wants to teach the younger skippers on Sunday mornings. "They tie knots like shoelaces."`,
    options: () => [O('Pay for coffee and rope', 'Every skipper learns a little', 'Nobody leaves until the bowline is right. Nobody.', s => { for (const b of own(s)) s.learn(b, 0.5); }, 120), O('Sundays are for sleeping', 'Everyone is rested', 'Then I will teach the seagulls.')] },
  luck: { title: 'A lucky charm', text: (k, b) => `${k.name} nailed an old horseshoe to the cabin of ${b.name}. "She runs better already," they say.`,
    options: () => [O('Let it stay', 'The boat gains 6% condition', 'See? Even the engine smiles.', (s, b) => { b.condition = Math.min(100, b.condition + 6); }), O('Add a second one', 'The boat gains 10% condition', 'Two! Now nothing can happen. Knock on wood.', (s, b) => { b.condition = Math.min(100, b.condition + 10); }, 40)] },
};

/* ---------- rare events: each comes at most once in a long while ---------- */
export const RARE = {
  chest: { when: sim => own(sim).some(b => b.type === 'fishing' && b.trips > 4), title: 'A chest in the net', text: 'A small iron chest came up with the fish. It is locked, heavy, and something inside slides around.',
    options: sim => [O('Break it open', 'Who knows?', s => { const n = s.rand(); if (n < 0.2) { s.earn('other', purse(s) * 4, 'Gold coins', {}, false); return 'Gold coins! Real ones! The crew is dancing on the quay.'; } if (n < 0.7) { s.earn('other', purse(s) * 1.2, 'Old silver', {}, false); return 'Silver spoons and a love letter. The spoons sold well.'; } return 'Forty kilos of old door keys. Somebody, somewhere, is locked out.'; }),
      O('Give it to the museum unopened', repNote(sim, 2), 'The museum is delighted and will name a shelf after you.', rep(2)), O('Sell it unopened', usd(purse(sim)), 'A collector paid at once and left very quickly.', cash(1, 'A locked chest'))] },
  bottle: { when: sim => sim.day() >= 3, title: 'A message in a bottle', text: '"To whoever finds this: I am eight years old and I threw this from a ferry. Please write back. Leo." It is dated thirty years ago.',
    options: sim => [O('Find Leo', repNote(sim, 2), 'He is thirty-eight and drives a tram. He came the same day, and he brought his daughter.', rep(2), 80), O('Answer it, and throw it back in', 'For somebody else to find', 'The tide took it out in ten minutes. Safe travels.')] },
  cat: { when: sim => sim.day() >= 4 && !sim.s.album.cat, title: 'A stowaway', text: sim => `The crew of ${sim.pickOne(own(sim))?.name || 'a boat'} found a grey cat asleep on the ropes. It has inspected the harbor and decided to stay.`,
    options: sim => [O('Hire the cat', `${repNote(sim, 1)}. A keepsake`, 'The cat has taken your chair. This is not up for discussion.', both(rep(1), keep('cat')), 30), O('Find it a good home', repNote(sim, 1), 'The baker took it. The bakery has no mice and one boss.', rep(1))] },
  film: { when: sim => sim.s.tier >= 2, title: 'Lights, camera, pirates', text: 'A film crew wants to shoot a pirate battle on your quay. There will be smoke, shouting, and one parrot.',
    options: sim => [O('Action!', `${usd(purse(sim) * 1.5)} and a lot of noise`, 'The parrot bit the director. They kept it in the film.', cash(1.5, 'Film crew')), O('Only if the town may watch', `${repNote(sim, 2)}, ${usd(purse(sim) * 0.5)}`, 'Half the town played a pirate. The mayor fell in, twice, on purpose.', both(cash(0.5, 'Film crew'), rep(2))), O('No pirates, please', 'Quiet is nice, too', 'They went to Blackwater. The parrot bit Vivian.')] },
  proposal: { when: sim => own(sim).some(b => BOATS[b.type].routes.some(r => ['bay', 'isle', 'cove'].includes(r))), title: 'The question', text: 'A nervous young man books an evening tour. "I want to ask her out there. I have the ring. I have a speech. I feel sick. Is that the sea?"',
    options: sim => [O('Champagne and a violin', repNote(sim, 2), 'She said yes before he got to the speech. He read it to the gulls.', both(rep(2), s => s.showTonight()), 180), O('A quiet boat and a warm blanket', repNote(sim, 1), 'She said yes. They nearly forgot to come back.', rep(1))] },
  seal: { when: sim => sim.wx().state !== 'storm', title: 'A guest who does not pay', text: 'A fat grey seal is asleep across your pier. It snores. Two passengers have already offered it a sandwich.',
    options: sim => [O('Put up a small fence and a sign', repNote(sim, 2), 'A queue has formed. The seal has not moved.', rep(2), 70), O('Wait until it leaves', 'It has all the time in the world', 'It left at four, stole a hat, and was not sorry.')] },
  ring: { when: sim => sim.s.stats.visitors > 5, title: 'A ring in a fish', text: 'The cook cut open a cod and found a wedding ring. Inside it says: "Forever, your Max."',
    options: sim => [O('Put it in the paper', repNote(sim, 2), 'Max is alive and well. He told his wife he had it at the jeweller. Since May.', rep(2), 50), O('Sell it', usd(purse(sim) * 0.6), 'The jeweller asked no questions. That is a bit worrying.', cash(0.6, 'A gold ring'))] },
  gulls: { when: sim => sim.level('restaurant') > 0 || sim.s.tier >= 2, title: 'The gull gang', text: 'Five gulls work as a team now. One screams, two dance, two take the chips. The guests are losing.',
    options: sim => [O('Hire a man in a hawk costume', repNote(sim, 1), 'The gulls respect him. The children adore him. He asked to stay.', rep(1), 150), O('Sell gull insurance for chips', usd(purse(sim) * 0.4), 'A real business! You have paid out six hundred chips.', cash(0.4, 'Chips insurance'))] },
};

/* ---------- sights: seen in the world for a while ----------
   trip: people who hear of it want to sail there.   x, z, y, dist, pitch: where to look.   hours: between which hours.   minutes: how long it stays. */
export const SIGHTS = {
  whale: { title: 'A whale', text: 'A whale is in the bay!', trip: 'isle', x: -190, z: 555, y: 4, dist: 66, pitch: 0.17, hours: [6, 17], minutes: 300, ok: w => w.state !== 'storm' },
  dolphins: { title: 'Dolphins', text: 'Dolphins are playing off the harbor!', trip: 'bay', x: 120, z: 395, y: 2, dist: 60, pitch: 0.2, hours: [6, 17], minutes: 300, ok: w => w.state !== 'storm' },
  balloon: { title: 'The striped balloon', text: 'A hot-air balloon is drifting over the bay!', trip: 'bay', x: -40, z: 150, y: 52, dist: 105, pitch: 0.08, hours: [7, 15], minutes: 330, ok: w => w.state === 'calm' && w.look !== 'fog' },
  stars: { title: 'Shooting stars', text: 'Shooting stars! Look up.', x: 0, z: 230, y: 60, dist: 150, pitch: 0.02, hours: [22, 26], minutes: 240, ok: w => w.look === 'clear', yaw: Math.PI },
  ghost: { title: 'The ship that is not there', text: 'An old sailing ship is out there. She is on no list, and she shows no lights.', x: -290, z: 800, y: 14, dist: 130, pitch: 0.09, hours: [21, 26], minutes: 240, ok: w => w.state !== 'storm', from: 4 },
  fireworks: { title: 'Fireworks', text: 'Fireworks over the harbor!', x: 0, z: 90, y: 40, dist: 185, pitch: 0.09, yaw: 0.35, hours: [21, 22], minutes: 200, ok: () => true, asked: true },
};

/* ---------- the collection ---------- */
export const FINDS = {
  buoy: ['net', 'Green glass float', 'Blown by hand, a hundred years old, not a scratch.'],
  boot: ['net', 'One left boot', 'Size 47. The right one is still out there.'],
  spoon: ['net', 'Spoon from a liner', 'Somebody on the Queen Adelheid ate soup with a fork.'],
  pearl: ['net', 'Crooked pearl', 'Shaped like a potato. Still a pearl.'],
  sextant: ['net', 'Brass sextant', 'It still knows where north is.'],
  duck: ['net', 'Rubber duck', 'It fell off a freighter with 28,000 friends.'],
  tooth: ['net', 'Shark tooth', 'As big as your hand, and four million years old.'],
  phone: ['net', 'A phone that still rings', 'It is always the same number. Nobody dares to answer.'],
  figure: ['net', 'Ship\u2019s figurehead', 'A wooden lady with a very stern look.'],
  whale: ['sight', 'Whale', 'She looked at the harbor, and the harbor looked back.'],
  dolphins: ['sight', 'Dolphins', 'Three of them, showing off.'],
  balloon: ['sight', 'Striped balloon', 'The pilot waved, and dropped a sandwich.'],
  stars: ['sight', 'Shooting stars', 'You counted seventeen and wished for a crane.'],
  ghost: ['sight', 'The ship that is not there', 'Nobody else saw her. The cat did.'],
  fireworks: ['sight', 'Fireworks', 'The whole bay said "ooh" at the same time.'],
  logbook: ['keep', 'Tomas\u2019s logbook', 'Fifty years of weather, fish and lies about fish.'],
  drawing: ['keep', 'Mia\u2019s drawing', 'The boats have faces. They look happy.'],
  song: ['keep', 'Song of a whale', 'Eleven minutes long. Best heard at night.'],
  postcard: ['keep', 'Postcard from the Vales', 'Stamped in four wrong countries.'],
  ladle: ['keep', 'The golden ladle', 'First prize, or a gift from someone who should have had it.'],
  compass: ['keep', 'Vivian\u2019s compass', 'Her father cut a V into the lid.'],
  bell: ['keep', 'Bell of the Marigold', 'It rang once by itself. Probably the wind.'],
  lantern: ['keep', 'Emil’s lantern', 'It hangs next to the lamp. The glass is whole.'],
  light: ['trail', 'The note in the jar', '"For whoever is late." Mia has put it under the lamp.'],
  dog: ['trail', 'Captain\u2019s old collar', 'Bruno\u2019s dog has a new one. He kept the rank.'],
  piano: ['trail', 'A piano key', 'The high C, from the bottom of the sea. The fish will miss it.'],
  umbrellas: ['trail', 'A yellow umbrella', 'Vivian never has one with her. This one she brought back, dry.'],
  letters: ['trail', 'A paper boat', '"Dear sea." The rest is private.'],
  singing: ['trail', 'Plate of the old buoy', 'Number 7, built in 1931. Tomas says that he has heard worse singers.'],
  flashes: ['trail', 'A shiny lunch box', 'Three short, one long: do you want half of my sandwich?'],
  seals: ['trail', 'Ingrid\u2019s other shoe', 'A seal has brought it back, slightly used.'],
  garden: ['trail', 'Seeds from Palm Cay', 'Tomatoes for the next soup, in a page from a palace cookbook.'],
  mail: ['trail', 'A stamp from Gull Island', 'Henry paid for the tow with it. The gull on it looks surprised.'],
  chair: ['trail', 'A folding chair', 'Rosa left it here. The best seat on the whole sea.'],
  cat: ['keep', 'The harbor cat', 'Title: Head of Security. Sleeps eighteen hours a day.'],
};
export const SETS = {
  net: { label: 'Found in the nets', how: 'Your fishing boats bring these up now and then. Every find brings 1 reputation.', pay: 3, rep: 2, prize: 'The museum gives you a gold medal.' },
  sight: { label: 'Seen from the harbor', how: 'Rare sights last only a while. Press Look when you hear of one: some bring one more good trip.', pay: 3, rep: 3, prize: 'A magazine prints your whole list.' },
  trail: { label: 'Left behind on the quay', how: 'Whoever tells you a story sometimes leaves something behind.', pay: 3, rep: 3, prize: 'Mia opens a museum with it. A ticket costs one question.' },
  keep: { label: 'Gifts from friends', how: 'Finish the stories of the locals. Each friend also helps the harbor.', pay: 4, rep: 4, prize: 'The locals throw you a party.' },
};

/* ---------- cards ---------- */
// The definition behind an open card. An unknown name gives null.
export const scene = c => c.key === 'tale' ? CAST[c.ctx.who]?.tale[c.ctx.step] : c.key === 'moment' ? MOMENTS[c.ctx.what] : c.key === 'rare' ? RARE[c.ctx.what] : null;
const val = (v, ...a) => typeof v === 'function' ? v(...a) : v;
const plain = list => list.map(o => ({ label: o.label, note: o.note, cost: o.cost }));
// The lines of a chapter, in order: { who, text, name, letter, face }. who is a name from the cast, 'k:' and a skipper, or null for the narrator; face is the picture beside a letter.
export const linesOf = (sim, c) => c.key === 'tale' ? val(scene(c).lines, sim, sim.s.people[c.ctx.who]).filter(Boolean) : [];
// What an answer brings is not said beforehand: only its price, and what kind of answer it is. Afterwards the rest is told.
const GAIN = /\d|reputation|keepsake|learn|weaker|calls you|condition|fireworks|berth/i, parts = note => (note || '').split(/(?<=\.) /).filter(Boolean), odds = t => /% to win/.test(t);
export const hint = o => parts(o.note).filter(t => odds(t) || !GAIN.test(t)).join(' ').replace(/\.$/, '');
export const gained = o => (o.note || '').includes('% to win') ? '' : parts(o.note).filter(t => GAIN.test(t)).join(' ').replace(/\.$/, '');
const tell = (sim, c, o, face, left = null) => {
  const say = typeof o.say === 'function' ? o.say(sim) : o.say, boat = c.ctx.boat && sim.boat(c.ctx.boat), lines = (Array.isArray(say) ? say : [say]).map(l => typeof l === 'string' ? { who: face, text: l } : l); const gain = gained(o); if (gain) lines[lines.length - 1] = { ...lines.at(-1), gain }; o.act?.(sim, boat);
  if (left && sim.s.album[left[0]] === undefined) { lines.push({ who: null, text: left[1], gain: `New: ${FINDS[left[0]][1]}` }); sim.find(left[0]); }      // what stays when the story is told
  sim.emit('word', { face: lines[0].who, text: lines[0].text, gain, name: lines[0].name || (lines[0].who ? sim.faceName(lines[0].who) : ''), lines, story: c.key === 'tale' });
};
export const STORY_CARDS = {
  tale: {
    list: (sim, c) => val(CAST[c.ctx.who].tale[c.ctx.step].options, sim, sim.s.people[c.ctx.who]),
    make(sim, ctx) { const t = CAST[ctx.who].tale[ctx.step], p = sim.s.people[ctx.who]; return { title: t.title, text: val(t.hook, sim, p), minutes: DAY, ctx, options: plain(this.list(sim, { ctx })) }; },
    live(sim, c) { return plain(this.list(sim, c)); },
    apply(sim, c, i, auto) {
      const p = sim.s.people[c.ctx.who], T = CAST[c.ctx.who];
      p.later = false; if (auto) { p.next = sim.s.now + 1.5 * DAY; return; }                      // nobody is lost: they come back with the same chapter
      const o = this.list(sim, c)[i]; p.picks.push(i); p.heard = false; p.next = sim.s.now + (T.tale[p.picks.length]?.after || 0) * DAY;
      sim._log(`${T.name}: ${c.title}.`); tell(sim, c, o, c.ctx.who, T.tale[c.ctx.step].leaves);
    },
  },
  moment: {
    list: (sim, c) => MOMENTS[c.ctx.what].options(sim, sim.boat(c.ctx.boat)?.skipper || { name: 'The skipper', level: 1 }),
    make(sim, ctx) { const b = sim.boat(ctx.boat), m = MOMENTS[ctx.what]; return { title: m.title, text: m.text(b.skipper, b), at: { boat: b.id }, ctx, minutes: 14 * HOUR, options: plain(this.list(sim, { ctx })) }; },
    why: (sim, c) => sim.boat(c.ctx.boat)?.skipper.id === c.ctx.skipper ? '' : 'This skipper has left.',
    apply(sim, c, i, auto) { if (auto || this.why(sim, c)) return; tell(sim, c, this.list(sim, c)[i], 'k:' + sim.boat(c.ctx.boat).skipper.name); },
  },
  rare: {
    list: (sim, c) => val(RARE[c.ctx.what].options, sim),
    make(sim, ctx) { const r = RARE[ctx.what]; return { title: r.title, text: val(r.text, sim), ctx, minutes: 14 * HOUR, options: plain(this.list(sim, { ctx })) }; },
    apply(sim, c, i, auto) { if (auto) return; sim._log(`${c.title}: ${c.options[i].label}.`); tell(sim, c, this.list(sim, c)[i], null); },
  },
};
