// The people of the harbor, their stories, rare events, sights at sea and the collection. Texts and small rules only; the sim calls them.
import { BOATS, FRIENDS } from './data.js';

const DAY = 1440, HOUR = 60;
const usd = n => '$' + Math.round(n).toLocaleString('en-US');
const O = (label, note, say, act = null, cost = 0) => ({ label, note, say, act, cost: Math.round(cost) });
const own = sim => sim.s.boats;
const fisher = sim => own(sim).find(b => b.type === 'fishing' && !b.lentUntil);
const best = sim => own(sim).filter(b => !b.lentUntil && !b.mine).reduce((a, b) => !a || b.skipper.level > a.skipper.level ? b : a, null);
const rep = v => sim => sim.addRep(v);
const both = (...f) => sim => { for (const g of f) g(sim); };
const keep = k => sim => sim.find(k);
// What a small gift is worth at this size of harbor.
export const purse = sim => [0, 250, 900, 2500, 6000, 12000][sim.s.tier];
const cash = (f, why) => sim => sim.earn('other', purse(sim) * f, why, {}, false);
// What friends leave behind when their story is told. The rules are in sim.js, under friend().
const LOGBOOK = '1 more good inshore trip every day. A keepsake', INSPECTS = `Boats in port gain ${FRIENDS.mia}% condition every morning`, WORD = 'One more boat asks for a berth every morning. A keepsake', SOUP = `Guests spend ${Math.round(FRIENDS.bruno * 100 - 100)}% more. A keepsake`, COMPASS = 'She brings one boat less from now on';
const repNote = (sim, v) => `Reputation +${+sim.repGain(v).toFixed(1)}`;

/* ---------- the cast ----------
   look: how the portrait is drawn, see faces.js.   when(sim): may this person turn up yet?
   tale: chapters. after = days since the last one, when(sim, p) = extra condition, p.picks = the answers so far.
   text and options may be functions of (sim, p). say is the reply. */
export const CAST = {
  tomas: {
    name: 'Tomas Reed', role: 'Retired fisherman', about: 'Fifty years at sea. Now he sits on your quay and has opinions.',
    look: { skin: 2, hair: 'bald', tint: 5, beard: 'full', hat: 'beanie', wear: '#2f4a63', back: '#b9d3d6', old: 1 },
    when: () => true,
    tale: [
      { title: 'The old man on the quay', text: '"Fifty years I fished this bay. Now I count gulls. Mind if I sit on your dock and tell you what you are doing wrong?"',
        options: sim => [O('Pull up a chair', repNote(sim, 1), 'Best seat in the harbor. You will hear from me.', rep(1)), O('Only if you bring coffee', repNote(sim, 1), 'Black as the deep. You have good sense.', rep(1))] },
      { after: 1.5, title: 'The one that got away', text: '"A swordfish. The Duchess, I called her. She pulled me in circles for nine hours, then looked at me and left. You believe me?"',
        options: [O('Every word', 'He will like that', 'Good. My own brother never did.'), O('Nine hours?', 'He will not', 'Eight and a half. You sound like my brother.')] },
      { after: 2, when: sim => !!fisher(sim), title: 'A place on no chart', text: '"There is a spot off Fisher Bank that no chart shows. I will tell your skippers. But promise me: never fish it empty."',
        options: sim => [O('Promise him', 'Inshore fishing brings 8% more, for good', 'Then it is yours. Keep the two pines in line with the church.', s => s.addMod('perk', 'shoal', 1.08)),
          O('One big haul, right now', `${usd(purse(sim) * 2)} at once. He will be disappointed`, 'Hm. That is what the last harbor said, too.', cash(2, 'A big haul'))] },
      { after: 3, when: sim => !!fisher(sim), title: 'Once more', text: (sim, p) => `${p.picks[2] ? '"I was angry about that haul. I am too old to stay angry.' : '"The spot is doing well. I check.'} My hands are bad now, but I would like to be out there one more time."`,
        options: sim => [O(`Take him out on ${fisher(sim)?.name || 'a boat'}`, `${repNote(sim, 2)}. ${LOGBOOK}`, 'I saw her. The Duchess. She waved. Here, take my logbook, I know the ending now.', both(rep(2), keep('logbook'))),
          O('Pour him a coffee instead', LOGBOOK, 'Warm feet, good company. That will do. Take my logbook, all my spots are in it.', keep('logbook'))] },
    ],
    gives: '1 more good inshore trip every day',
    end: 'He still sits on the quay. Your crews use his logbook: 1 more good inshore trip every day.',
  },
  mia: {
    name: 'Mia Santos', role: 'Future captain, age 10', about: 'Comes after school. Knows more about boats than some skippers.',
    look: { skin: 3, hair: 'bunches', tint: 1, wear: '#d9a63a', back: '#f3d9b8', young: 1, freckles: 1 },
    when: sim => sim.day() >= 3,
    tale: [
      { title: 'A very small visitor', text: '"I am Mia. I am ten. I am going to be a captain. Do you have anything that needs polishing?"',
        options: sim => [O('The brass bell does', repNote(sim, 1), 'It has a dent. I like it. I will come every day.', rep(1)), O('Come back when you are taller', 'She does not give up easily', 'I will be taller by Thursday.')] },
      { after: 2, title: 'Eleven questions', text: '"Why is a boat a she? Why is the sea salty? Do fish get thirsty? And can I hold the wheel? Only while we are in port."',
        options: sim => [O('Let her hold the wheel', repNote(sim, 1), 'I did not crash! We were tied up, but still.', rep(1)), O('Answer all eleven', 'It takes a while', 'You did not know about the fish either. That is fine.')] },
      { after: 3, title: 'Front page', text: '"We had to draw the most important place in town. The others drew the ice cream shop. I drew this."',
        options: [O('Hang it in your office', 'A keepsake', 'Next to the window, so the boats can see it!', keep('drawing')), O('Show it to every skipper', 'A keepsake', 'They all found their own boat in it. One of them cried a bit.', keep('drawing'))] },
      { after: 5, title: 'The sailing course', text: '"There is a real sailing course for juniors. With a real test. My mum says it is too expensive this year."',
        options: sim => [O('Pay for the course', `${repNote(sim, 3)}. ${INSPECTS}`, 'I passed! Captain Mia Santos. You may call me Captain.', rep(3), purse(sim) * 0.4),
          O('Give her your old captain\u2019s cap', `${repNote(sim, 1)}. ${INSPECTS}`, 'It falls over my eyes. It is perfect.', rep(1))] },
    ],
    gives: `boats in port gain ${FRIENDS.mia}% condition every morning`,
    end: `Captain Mia inspects the fleet, and nobody argues with her. Boats in port gain ${FRIENDS.mia}% condition every morning.`,
  },
  ingrid: {
    name: 'Ingrid Solberg', role: 'Whale researcher', about: 'Listens to the sea with a microphone and forgets to eat.',
    look: { skin: 0, hair: 'bob', tint: 4, glasses: 1, wear: '#4d8a62', back: '#cfe0d0' },
    when: sim => sim.day() >= 4,
    tale: [
      { title: 'A microphone in the water', text: '"I study whales. They pass this bay and nobody here has noticed! May I hang my microphone from your pier?"',
        options: sim => [O('Of course', 'She calls you when whales are near', 'You will not be sorry. Listen... no, that was your fridge.', null), O('Help her set it up', `${repNote(sim, 1)}. She calls you when whales are near`, 'Perfect. I can hear a crab walking.', rep(1), 150)] },
      { after: 2, when: sim => sim.s.album.whale || sim.s.album.dolphins, title: 'You saw them too', text: '"So now you know. Engines hurt their ears, you see. Would your tour boats go slowly out there?"',
        options: sim => [O('Tell every skipper', repNote(sim, 2), 'Thank you. They will not say it, so I do.', rep(2)), O('We have a timetable', `A hotel pays ${usd(purse(sim) * 0.5)} for fast tours`, 'I understand. The whales have one too.', cash(0.5, 'Fast tours'))] },
      { after: 3, title: 'A whale in a net', text: '"A young one, caught in an old net near Palm Cay. I need a crew with knives and patience. Today."',
        options: sim => [O('Pay for a crew', repNote(sim, 3), 'She is free! She stayed next to us for a minute. I think she was counting us.', both(rep(3), s => s.show('whale')), purse(sim) * 0.5),
          O('Call the coast guard', repNote(sim, 1), 'They got there in time. Just.', both(rep(1), s => s.show('whale')))] },
      { after: 4, title: 'She came back', text: '"The young whale is back, and she brought her mother. People will come to the lighthouse just to see them. I recorded their song for you."',
        options: [O('Play it on the quay', 'Lighthouse trips earn 8% more, for good. A keepsake', 'Listen. That low note? That is you. That is your harbor.', both(s => s.addMod('perk', 'isle', 1.08), keep('song'), s => s.show('whale'))),
          O('Keep it for quiet evenings', 'Lighthouse trips earn 8% more, for good. A keepsake', 'That is how I use it, too.', both(s => s.addMod('perk', 'isle', 1.08), keep('song'), s => s.show('whale')))] },
    ],
    gives: 'lighthouse trips pay 8% more',
    end: 'She named a whale after your harbor. People come to see her: lighthouse trips pay 8% more.',
  },
  vales: {
    name: 'Henry and Odette Vale', short: 'the Vales', role: 'Your most loyal guests', about: 'Forty years married, lost at sea for most of them.',
    look: { skin: 1, hair: 'bun', tint: 5, hat: 'sun', glasses: 1, wear: '#8b5a86', back: '#ecd6cf', old: 1 },
    when: sim => sim.s.stats.visitors >= 3,
    tale: [
      { title: 'The couple from the Second Wind', text: '"We were looking for Port Verran," says Odette. "Henry held the map. It was a tablecloth. May we always have this same berth?"',
        options: sim => [O('It is yours', repNote(sim, 1), 'Henry, write down where this is. No, on paper.', rep(1)), O('First come, first served', 'They will come early, then', 'Then we shall arrive on Tuesday for Friday.')] },
      { after: 2.5, title: 'Whose fault was it?', text: '"We hit the sandbank," says Odette. "He steered." "She navigated," says Henry. They both look at you.',
        options: [O('Odette is right', 'Brave', 'Forty years I waited for a witness!'), O('Henry is right', 'Also brave', 'Ha! Odette, we are never leaving this harbor.'), O('It was the sandbank', 'Wise', 'You should be a judge. Or a diplomat.')] },
      { after: 3.5, title: 'Forty-one years', text: 'Henry whispers. "It is our anniversary and I forgot. Again. Could there be fireworks tonight? And could it look as if I planned it?"',
        options: sim => [O('Fireworks for Odette', `${repNote(sim, 2)}. Fireworks tonight`, 'She knows it was you. She kissed me anyway.', both(rep(2), s => s.showTonight()), purse(sim) * 0.4),
          O('A cake with 41 candles', repNote(sim, 1), 'The fire brigade came too. A lovely evening.', rep(1), 60)] },
      { after: 4, title: 'A postcard', text: '"Dear harbor, we tried another port. The coffee was thin and nobody was rude to Henry. We told everyone on board about you. Love, O. and H."',
        options: [O('Pin it above your desk', WORD, 'P.S. We are lost again. Leave a light on.', keep('postcard')),
          O('Write back at once', WORD, 'Your letter reached us at the wrong port. So did we.', keep('postcard'))] },
    ],
    gives: 'one more boat asks for a berth every morning',
    end: 'They tell everybody about you. One more boat asks for a berth every morning.',
  },
  bruno: {
    name: 'Bruno Salt', role: 'Soup cook', about: 'Large heart, larger pot. His soup cart has one bad wheel.',
    look: { skin: 2, hair: 'short', tint: 0, beard: 'moustache', hat: 'chef', wear: '#e6ded0', back: '#e9c9a4', wide: 1 },
    when: sim => sim.s.tier >= 2,
    tale: [
      { title: 'Something smells good', text: '"My cart lost a wheel right here on your quay. The soup is hot. It is a sign! May I stay?"',
        options: sim => [O('Stay, and save me a bowl', repNote(sim, 1), 'For you, always the bottom of the pot. That is where the good part is.', rep(1)), O('Stay, and pay rent', `${usd(purse(sim) * 0.5)} now`, 'Rent! For soup! Fine. No bread for you.', cash(0.5, 'Rent for the soup cart'))] },
      { after: 2, title: 'The great soup contest', text: '"Verran holds a soup contest. Eleven cooks, one golden ladle. I need fish. What can you give me?"',
        options: sim => [O('The best fish in the harbor', repNote(sim, 2), 'FIRST PLACE! I cried into the soup. It needed salt anyway.', rep(2), purse(sim) * 0.3), O('Yesterday\u2019s fish', 'Free', 'Third place. The judge called it a brave soup.')] },
      { after: 3, title: 'The stolen recipe', text: '"My recipe is gone! And today, at Blackwater, they sell \u2018Captain\u2019s Secret Soup\u2019. Secret! It is MY secret!"',
        options: [O('Invent a better one', 'You will have to taste it', 'Twelve tries. Number nine turned the spoon green. Number twelve is poetry.'), O('Send them the green one', 'A small revenge', 'They put it on the menu. They have closed until Monday.', s => { if (s.s.rival && !s.s.rival.gone) s.s.rival.strength = Math.max(0, s.s.rival.strength - 4); })] },
      { after: 3, title: 'The long table', text: '"One table, the whole length of the quay. Everybody eats, nobody pays. You bring the lights, I bring the pot."',
        options: sim => [O('Lights, music, fireworks', `${repNote(sim, 3)}. Fireworks tonight. ${SOUP}`, 'Three hundred bowls! Take the golden ladle. I only need the wooden one.', both(rep(3), s => s.showTonight(), keep('ladle')), purse(sim) * 0.6),
          O('Just the crews, just the pot', `Every skipper learns a little. ${SOUP}`, 'They told stories until two. Take the golden ladle, you earned it.', both(s => { for (const b of own(s)) s.learn(b, 0.6); }, keep('ladle')))] },
    ],
    gives: `guests spend ${Math.round(FRIENDS.bruno * 100 - 100)}% more on shore`,
    end: `His cart stands on your quay, with one bad wheel. Guests spend ${Math.round(FRIENDS.bruno * 100 - 100)}% more on shore.`,
  },
  vivian: {
    name: 'Vivian Black', role: 'Owner of Blackwater Marine', about: 'Your rival. Always on the radio, never off duty.',
    look: { skin: 1, hair: 'sleek', tint: 0, wear: '#20262e', back: '#c9b3b0', lips: 1, sharp: 1 },
    when: sim => !!sim.s.rival,
    tale: [
      { when: sim => !sim.s.rival.gone, title: 'A voice on the radio', text: sim => sim.s.past ? `"Vivian Black, Blackwater Marine. You remember me. ${sim.s.past.vivian ? 'You told me to ask again in a year. I am early. I am always early.' : 'You said no to five hundred dollars. I still tell that story at dinner. Less often now.'} Are the boats for sale, or do they just float?"` : '"Vivian Black, Blackwater Marine. I hear you run that charming little pond next door. Are the boats for sale, or do they just float?"',
        options: [O('Nothing here is for sale', 'Stand tall', 'Everything is for sale, darling. I am patient.'), O('Come and visit. Bring money', 'Two can do this', 'Ha! Oh, this will be fun. Blackwater out.')] },
      { after: 3, when: sim => !sim.s.rival.gone && !!best(sim), title: 'A bet', text: sim => `"My best skipper against yours. Out to the lighthouse and back, tonight. The loser says something nice on the open channel." You would send ${best(sim).skipper.name}, level ${best(sim).skipper.level}.`,
        options: sim => [O('Take the bet', `About ${Math.round(race(sim) * 100)}% to win. Win: ${repNote(sim, 3).toLowerCase()}. Lose: reputation -1`,
          s => { if (!best(s)) return 'No boat? Then I win by standing still. How sad.'; const k = best(s).skipper, won = s.rand() < race(s); s.addRep(won ? 3 : -1); if (won) s.learn(best(s), 1); return won ? `${k.name} is... quick. There. I said something nice. It hurt.` : 'By four boat lengths! Now, the open channel. I am listening. Say it slowly.'; }),
        O('Not tonight', 'Nothing happens', 'Sensible. Boring, but sensible.')] },
      { after: 4, title: 'After midnight', text: sim => `"Do not read anything into this. My father started with one rowing boat. At your pier, in fact.${sim.s.past ? ' He built it, with your aunt. They were friends once. Nobody told you?' : ''} Is the old bollard still there? With a V cut into it?"`,
        options: sim => [O('Send her a photo', 'It costs nothing', 'It is still there. ...This channel is terrible. Something in my eye. Out.'), O('Send her the bollard', repNote(sim, 1), 'You dug it OUT? You are mad. It is standing in my office. Thank you.', rep(1), 200)] },
      { after: 5, when: sim => sim.s.tier >= 3, title: 'A fair fight', text: sim => sim.s.rival.gone ? '"So you bought it. My chair, my view, my terrible coffee machine. Look after my people. They are better than I ever told them."' : '"You could have finished me in that bad week. You did not. I hate owing people."',
        options: sim => [O('Then we are even', `${sim.s.rival.gone ? repNote(sim, 2) : `Blackwater grows weaker. ${COMPASS}`}. A keepsake`, 'Even. Take my father\u2019s compass. It always points at the competition.', both(s => { if (s.s.rival.gone) s.addRep(2); else s.s.rival.strength = Math.max(0, s.s.rival.strength - 12); }, keep('compass'))),
          O('Join us for dinner', `${repNote(sim, 2)}. ${sim.s.rival.gone ? '' : `${COMPASS}. `}A keepsake`, 'Soup? On a quay? ...I will bring my father\u2019s compass. You should have it.', both(rep(2), keep('compass')))] },
    ],
    gives: 'she brings one boat less when she comes for your trips',
    end: 'She still calls on the radio. She says it is a wrong number. When she comes for your trips, she brings one boat less.',
  },
  rosa: {
    name: 'Rosa Quill', role: 'Diver and treasure hunter', about: 'Has a map, a bad knee and no fear of anything.',
    look: { skin: 4, hair: 'curls', tint: 0, wear: '#c8503c', back: '#b5cfe0', scar: 1, bandana: 1 },
    when: sim => sim.s.tier >= 3,
    tale: [
      { title: 'A diver with a map', text: '"The Marigold sank here in 1888 with a hold full of silver. Everybody laughs. Then I show them the map. Then they stop laughing."',
        options: sim => [O('Pay for new gear', repNote(sim, 1), 'New hoses! I can stay down twice as long. You will not regret it.', rep(1), purse(sim) * 0.4), O('Lend her a corner of the quay', 'Free', 'A dry corner and a kettle. I have started with less.')] },
      { after: 2, title: 'Where to dive?', text: '"I found her anchor! So she is close. The reef, the trench, or where the gulls keep circling? You choose. I am out of coins to flip."',
        options: [O('The reef', 'Shallow and sharp', 'Only a bathtub. A nice one, though.'), O('The trench', 'Deep and dark', 'I saw something square down there. Square is good. Nature hates square.'), O('Follow the gulls', 'Why not?', 'They were circling a sandwich. But under the sandwich...')] },
      { after: 3, title: 'The Marigold', text: '"There she lies, upright, as if she had just gone to sleep. Silver plates in the hold. And her bell, still hanging. What do we do?"',
        options: sim => [O('Raise the silver', `${usd(purse(sim) * 3)} for the harbor. A keepsake`, 'It took all night. The bell is for you. Ring it gently.', both(cash(3, 'Silver from the Marigold'), keep('bell'))),
          O('Let her sleep, tell the museum', `${repNote(sim, 4)}. A keepsake`, 'I hoped you would say that. They gave us the bell. It still rings.', both(rep(4), keep('bell')))] },
      { after: 3, title: 'Fair winds', text: '"Next is the Orchid, off Verran. But I drew your skippers a map of the currents out by the Deep Grounds. Nobody knows them better now."',
        options: [O('Fair winds, Rosa', 'Deep-sea fishing brings 8% more, for good', 'I never say goodbye. It is bad luck. See you, harbor.', s => s.addMod('perk', 'deep', 1.08)),
          O('There is always a berth for you', 'Deep-sea fishing brings 8% more, for good', 'Then I will be back. Keep the kettle warm.', s => s.addMod('perk', 'deep', 1.08))] },
    ],
    gives: 'deep-sea fishing brings 8% more',
    end: 'She sends a coin from every wreck. Her map of the currents stays with you: deep-sea fishing brings 8% more.',
  },
};
function race(sim) { const b = best(sim); return b ? Math.min(0.85, 0.3 + 0.11 * b.skipper.level) : 0; }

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
  cat: ['keep', 'The harbor cat', 'Title: Head of Security. Sleeps eighteen hours a day.'],
};
export const SETS = {
  net: { label: 'Found in the nets', how: 'Your fishing boats bring these up now and then. Every find brings 1 reputation.', pay: 3, rep: 2, prize: 'The museum gives you a gold medal.' },
  sight: { label: 'Seen from the harbor', how: 'Rare sights last only a while. Press Look when you hear of one: some bring one more good trip.', pay: 3, rep: 3, prize: 'A magazine prints your whole list.' },
  keep: { label: 'Gifts from friends', how: 'Finish the stories of the locals. Each friend also helps the harbor.', pay: 4, rep: 4, prize: 'The locals throw you a party.' },
};

/* ---------- cards ---------- */
// The definition behind an open card. An unknown name gives null.
export const scene = c => c.key === 'tale' ? CAST[c.ctx.who]?.tale[c.ctx.step] : c.key === 'moment' ? MOMENTS[c.ctx.what] : c.key === 'rare' ? RARE[c.ctx.what] : null;
const val = (v, ...a) => typeof v === 'function' ? v(...a) : v;
const plain = list => list.map(o => ({ label: o.label, note: o.note, cost: o.cost }));
const tell = (sim, c, o, face) => {
  const say = typeof o.say === 'function' ? o.say(sim) : o.say, boat = c.ctx.boat && sim.boat(c.ctx.boat); o.act?.(sim, boat);
  sim.emit('word', { face, text: say, name: face ? sim.faceName(face) : '' });
};
export const STORY_CARDS = {
  tale: {
    list: (sim, c) => val(CAST[c.ctx.who].tale[c.ctx.step].options, sim, sim.s.people[c.ctx.who]),
    make(sim, ctx) { const t = CAST[ctx.who].tale[ctx.step], p = sim.s.people[ctx.who]; return { title: t.title, text: val(t.text, sim, p), minutes: DAY, ctx, options: plain(this.list(sim, { ctx })) }; },
    live(sim, c) { return plain(this.list(sim, c)); },
    apply(sim, c, i, auto) {
      const p = sim.s.people[c.ctx.who], T = CAST[c.ctx.who];
      if (auto) { p.next = sim.s.now + 1.5 * DAY; return; }                      // nobody is lost: they come back with the same chapter
      const o = this.list(sim, c)[i]; p.picks.push(i); p.next = sim.s.now + (T.tale[p.picks.length]?.after || 0) * DAY;
      sim._log(`${T.name}: ${c.title}.`); tell(sim, c, o, c.ctx.who);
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
