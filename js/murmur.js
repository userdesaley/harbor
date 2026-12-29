// What people in the harbor say to each other while nothing else happens: one short line over a boat or on the quay, for a few seconds.
// Nobody has to press it, nothing depends on it, and it always fits what can be seen: the weather, the hour, what the boat is doing. Texts and the choice between them only; ui.js shows them.
import { BOATS, ROUTES } from './data.js';

const from = (a, b) => x => x.h >= a && x.h < b, all = (...f) => x => f.every(g => g(x)), any = (...f) => x => f.some(g => g(x));
const pax = x => !!x.t && ROUTES[x.t.route].pax && !x.t.recalled, fish = x => !!x.t && !!ROUTES[x.t.route].lots, out = x => x.st === 'out', work = x => x.st === 'work', back = x => x.st === 'back', sea = x => x.st !== 'berth';
const calm = x => x.sky === 'calm' && x.look !== 'fog', rough = x => x.sky === 'rough', fog = x => x.look === 'fog', rain = x => x.look === 'rain' || x.look === 'storm', day = from(7, 19), busy = k => x => x.st === 'berth' && x.busy === k;
const friend = who => x => (x.sim.s.people[who]?.picks.length || 0) > 0, tier = n => x => x.sim.s.tier >= n;

// Crews, at sea and at the dock. A line is [when, text].
const CREW = [
  [all(sea, pax), 'A boy wants to know if the boat sleeps at night.'],
  [all(sea, pax, day), 'Forty photos so far. Thirty of them are the same gull.'],
  [all(sea, pax), 'Everybody is looking left. There is nothing on the left.'],
  [all(out, pax), 'Somebody asked where the brakes are.'],
  [all(sea, pax, calm), 'They are singing. Not well, but all of them.'],
  [all(out, pax), 'The sandwiches are gone, and we have only just left.'],
  [all(back, pax), 'They want to go round once more. They always do.'],
  [x => work(x) && x.t?.route === 'isle', 'Up here by the lamp everybody goes quiet.'],
  [all(work, fish), 'Quiet, please. The fish are listening.'],
  [all(work, fish), 'Nothing, nothing, nothing. And now all at once.'],
  [all(work, fish), 'The net is heavy. That is how we like it.'],
  [all(work, fish), 'One crab came up. It looks very offended.'],
  [all(back, fish, day), 'The gulls have found us. All of them.'],
  [all(back, fish), 'Full boxes, cold hands. Put the kettle on.'],
  [x => work(x) && x.t?.route === 'salvage', 'There is something big down there. Slowly, slowly.'],
  [back, 'There is the breakwater. Nearly home.'],
  [all(back, from(18, 21)), 'The lights are on in the harbor. That is always a good moment.'],
  [all(sea, rough), 'The coffee has left the cup.'],
  [all(sea, rough), 'Up, down, up, down. The sea is in a mood.'],
  [all(sea, fog), 'You can see the bow. That is about all.'],
  [all(sea, fog), 'We go by the bell now, and by the smell of the bakery.'],
  [all(sea, rain), 'It rains on the sea. The sea does not mind.'],
  [all(sea, calm), 'Flat as a plate out here.'],
  [all(sea, calm), 'The engine hums. That is a good sign.'],
  [all(out, day), 'From out here the harbor looks like a toy.'],
  [all(sea, from(5, 7)), 'First light on the water. Nobody else gets this.'],
  [all(sea, any(from(21, 24), from(0, 5)), x => !rain(x) && !fog(x)), 'Only us and the stars out here.'],
  [all(sea, any(from(20, 24), from(0, 5))), 'The lamp goes round, and we count along.'],
  [busy('fuel'), 'She was thirsty.'],
  [busy('fuel'), 'Fill her up. And a coffee for the crew.'],
  [busy('repair'), 'Who left a fork in the engine?'],
  [busy('repair'), 'Ten more bolts. Eleven, if the last one turns up.'],
  [busy('turn'), 'Somebody left one shoe on board. One.'],
  [busy('turn'), 'The deck is clean. Give it five minutes.'],
  [busy('refit'), 'She will not know herself.'],
];
// Guests who lie at the dock.
const GUEST = [
  [day, 'What a lovely harbor. Is it always this quiet?'],
  [() => true, 'We wanted to stay one night. That was yesterday.'],
  [x => tier(3)(x), 'Look, darling. They have a crane.'],
  [day, 'The children have a name for every gull now.'],
  [x => x.happy, 'The best berth on the whole coast.'],
  [from(18, 22), 'Listen. You can hear the ropes.'],
  [rain, 'It is raining in. It is also rather cosy.'],
  [from(7, 10), 'Somebody here bakes. We are not leaving.'],
];
// People on the quay. who: somebody from the cast; without it a passer-by. rod, child: only for somebody who fishes, or is one.
const TOWN = [
  [() => true, 'Forty-four gulls. One of them is new.', 'tomas'],
  [from(6, 9), 'Good morning. The sea was here all night. I checked.', 'tomas'],
  [from(12, 14), 'Lunch. The best hour at sea is on land.', 'tomas'],
  [from(18, 21), 'Another day, and nobody fell in. Well. One.', 'tomas'],
  [x => !!x.sim.s.album.cat, 'The cat is asleep on my hat. I am waiting.', 'tomas'],
  [x => x.sim.s.rep > 50, 'They talk about this harbor on the bus now. Good things, too.', 'tomas'],
  [x => !!x.sim.stormAhead?.() && x.sky !== 'storm', 'My knee says wind. My knee is never wrong.', 'tomas'],
  [x => !!x.sim.s.flag, 'That black yacht again. Somebody polishes her too much.', 'tomas'],
  [all(friend('mia'), from(14, 19)), 'I can tie four knots now. Five, if one may come undone.', 'mia'],
  [all(friend('mia'), from(14, 19)), 'When I am big, that one is mine. The one with the bell.', 'mia'],
  [all(friend('bruno'), from(11, 15)), 'The soup is ready. It has been ready since yesterday. That is the secret.', 'bruno'],
  [all(friend('ingrid'), day), 'I heard a whale this morning. Or a ferry. I hope it was a whale.', 'ingrid'],
  [friend('rosa'), 'There is an anchor down there that is older than my grandmother.', 'rosa'],
  [day, 'Is that the one we are taking?'],
  [day, 'I said left at the crane.'],
  [from(12, 19), 'One ice cream, and then we go home. One.'],
  [() => true, 'My grandfather worked here when it was only mud.'],
  [x => x.sim.s.tier < 3, 'They say this place is waking up again.'],
  [tier(3), 'Do you remember when there was only one dock?'],
  [rain, 'We live by the sea, and we own one umbrella.'],
  [from(20, 23), 'Look, the lamp. Make a wish.'],
  [from(6, 9), 'Smell that. Salt, diesel and fresh bread.'],
  [x => x.rod, 'Nothing yet. That is not the point.'],
  [x => x.rod, 'It was this big. No. This big.'],
  [x => x.child, 'That boat waved at me!'],
  [x => x.child, 'Why does the sea not fall out?'],
];

// Chooses somebody who can be seen and something that fits. places: { boat } or { visitor } or { person: { rod, child, sits } }, each with near = 0..1. said: the lines of the last time, newest last.
// Returns { place, face, who, text } or null.
export function murmur(sim, places, said = [], rnd = Math.random) {
  const s = sim.s, w = sim.wx(), base = { sim, h: s.now / 60 % 24, sky: w.state, look: w.look || '' }, list = [];
  for (const p of places) {
    const add = (L, x, face, who) => { for (const [when, text, name] of L) if (!said.includes(text) && when(x)) list.push({ place: p, face: name || face, who: name ? '' : who, text, k: (p.near ?? 1) * (name ? 1.5 : 1) }); };
    if (p.boat) { const b = p.boat; if (!b.mine && b.skipper && !b.trip?.trouble && !b.trip?.caught) add(CREW, { ...base, b, t: b.trip && !b.trip.helps && !b.trip.guard ? b.trip : null, st: b.nav.st, busy: b.busy?.waiting ? '' : b.busy?.kind }, `k:${b.skipper.name}`, b.skipper.name); }
    else if (p.visitor) { if (p.visitor.nav.st === 'berth') add(GUEST, { ...base, happy: p.visitor.happy }, null, p.visitor.name); }
    else if (p.person) add(TOWN.filter(l => (!l[2] || !p.person.child && !p.person.rod) && !!p.person.child === /waved at me|fall out/.test(l[1])), { ...base, rod: p.person.rod, child: p.person.child }, null, '');
  }
  if (!list.length) return null;
  // First who speaks, then what: a boat with many lines does not speak more often than a guest with two.
  const who = [...new Set(list.map(l => l.place))], sum = who.reduce((n, p) => n + (p.near ?? 1), 0); let r = rnd() * sum, place = who[0]; for (const p of who) { r -= p.near ?? 1; if (r <= 0) { place = p; break; } }
  const L = list.filter(l => l.place === place); return L[Math.floor(rnd() * L.length)];
}
export const MURMURS = [...CREW, ...GUEST, ...TOWN].map(l => l[1]);
