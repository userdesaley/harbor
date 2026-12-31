// The people of the harbor and their stories. Seven friends, five chapters each, and one more when all of them are told.
// Underneath runs one story: the night the lamp went out, forty-one years ago. Everybody holds a piece of it.
//   Tomas had a brother, Emil, and a blue boat, the Duchess.          (tomas 2, 3, 4, 5)
//   It was Arthur Black's watch. Marta said that it was hers.          (vivian 3, 5, mia 3)
//   Emil went out once more to bring the Vales in.                     (vales 1, 3, 4, 5)
//   Marta borrowed $8,000 to pay for a diver who would look for him.   (rosa 4, begin.js)
//   He lies where Tomas fishes. His lantern knocks when the sea comes from the north. (ingrid 5, rosa 5)
//   Texts and small rules only; the sim calls them. How a chapter is told: see STORY_CARDS in people.js.
import { FRIENDS } from './data.js';

export const usd = n => '$' + Math.round(n).toLocaleString('en-US');
export const O = (label, note, say, act = null, cost = 0) => ({ label, note, say, act, cost: Math.round(cost) });
const told = text => ({ who: null, text }), by = who => (text, name) => ({ who, text, name });
const tomas = by('tomas'), mia = by('mia'), ingrid = by('ingrid'), bruno = by('bruno'), vivian = by('vivian'), rosa = by('rosa'), bank = by('bank'), odette = t => by('vales')(t, 'Odette Vale'), henry = t => by('vales')(t, 'Henry Vale');
const letter = (text, name, face = null) => ({ who: null, text, name, face, letter: true });

const DAY = 1440, own = sim => sim.s.boats;
const fisher = sim => own(sim).find(b => b.type === 'fishing' && !b.lentUntil);
const best = sim => own(sim).filter(b => !b.lentUntil && !b.mine).reduce((a, b) => !a || b.skipper.level > a.skipper.level ? b : a, null);
export const rep = v => sim => sim.addRep(v);
export const both = (...f) => sim => { for (const g of f) g(sim); };
export const keep = k => sim => sim.find(k);
const weaken = v => s => { if (s.s.rival && !s.s.rival.gone) s.s.rival.strength = Math.max(0, s.s.rival.strength - v); };
// What a small gift is worth at this size of harbor.
export const purse = sim => [0, 250, 900, 2500, 6000, 12000][sim.s.tier];
export const cash = (f, why) => sim => sim.earn('other', purse(sim) * f, why, {}, false);
export const repNote = (sim, v) => `Reputation +${+sim.repGain(v).toFixed(1)}`;
const chapter = (sim, who) => sim.s.people[who]?.picks.length || 0, answer = (sim, who, step) => sim.s.people[who]?.picks[step];
// What friends leave behind when their fourth chapter is told. The rules are in sim.js, under friend().
const LOGBOOK = '1 more good inshore trip every day. A keepsake', INSPECTS = `Boats in port gain ${FRIENDS.mia}% condition every morning`, WORD = 'One more boat asks for a berth every morning. A keepsake', SOUP = `Guests spend ${Math.round(FRIENDS.bruno * 100 - 100)}% more. A keepsake`, COMPASS = 'She brings one boat less from now on';
function race(sim) { const b = best(sim); return b ? Math.min(0.85, 0.3 + 0.11 * b.skipper.level) : 0; }

const seen = sim => sim.s.album.whale || sim.s.album.dolphins, surface = sim => { if (!seen(sim)) sim.show('whale'); };

/* when(sim): may this person turn up yet?
   tale: chapters. after = days since the last one, when(sim, p) = extra condition, p.picks = the answers so far.
   leaves: what stays when it is told: the thing of the collection (FINDS in people.js), and the line that says so.
   comes: who stands there, when not both of a couple come.
   far: they do not come to the quay: a call on the radio, a letter, something at sea. Then the card itself opens the story.
   hook: what the card says. lines: who says what, one after the other; then the options. say: the reply, one text or several lines. */
export const CAST = {
  tomas: {
    name: 'Tomas Reed', role: 'Retired fisherman', about: 'Fifty years at sea. Now he sits on your quay and has opinions.',
    when: () => true,
    tale: [
      { title: 'The old man on the quay', hook: 'An old man has been sitting on your quay since six. He has already sighed twice.',
        lines: [tomas('Fifty years I fished this bay. Now I count gulls. Forty-four so far. One of them I have counted twice.'), tomas('Mind if I sit here and tell you what you are doing wrong?')],
        options: sim => [O('Pull up a chair', repNote(sim, 1), 'Best seat in the harbor. You will hear from me. Often.', rep(1)), O('Only if you bring coffee', repNote(sim, 1), 'Black as the deep. You have good sense. That was the kind word for this week.', rep(1))] },
      { after: 1.5, leaves: ['singing', 'Before he goes, he puts something down next to you: the brass plate of that old buoy.'], title: 'The one that got away', hook: 'Tomas has a fish story. He has been saving it for somebody new.',
        lines: sim => [tomas('The Duchess. The biggest swordfish in this bay. One autumn she pulled me in circles for nine hours, out past Fisher Bank.'),
          tomas('At dawn she came up, looked at me with one big eye, and left. I went home without a fish and without a voice.'),
          chapter(sim, 'mia') > 0 && mia('On Monday you said she had two eyes.'), chapter(sim, 'mia') > 0 && tomas('On Monday I was tired.'),
          tomas('So. Do you believe me?')],
        options: [O('Every word', 'He will like that', [tomas('Good. My brother never did.'), told('He looks at the lamp for a moment. Then he goes back to his gulls.')]),
          O('Nine hours?', 'He will not like that', [tomas('Eight and a half. You sound like my brother.'), told('He looks at the lamp for a moment. Then he goes back to his gulls.')])] },
      { after: 2, when: sim => !!fisher(sim), title: 'A place on no chart', hook: 'Tomas looks over his shoulder before he speaks. The gulls might be listening.',
        lines: [tomas('There is a spot off Fisher Bank. No chart shows it. Flat sand for miles, and then, in one place, fish. Thousands of them. Do not ask me why.'),
          tomas('I found it the winter after... the winter I began to fish alone. It has fed me for forty years.'),
          tomas('I will tell your skippers how to get there. But promise me one thing: never fish it empty.')],
        options: sim => [O('Promise him', 'Inshore fishing brings 8% more, for good', 'Then it is yours. Keep the two pines in line with the church, and behave.', s => s.addMod('perk', 'shoal', 1.08)),
          O('One big haul, right now', `${usd(purse(sim) * 2)} at once. He will be disappointed`, 'Hm. The last harbor said that, too. There is no last harbor any more.', cash(2, 'A big haul'))] },
      { after: 3, when: sim => !!fisher(sim), title: 'Once more', hook: 'Tomas has put on his good cap. It looks exactly like the other one.',
        lines: (sim, p) => [tomas(p.picks[2] ? 'I was angry about that haul. But I am too old to stay angry. It takes up too much room.' : 'The spot is doing well. I check.'),
          tomas('My hands are no good any more. Yesterday I lost against a teacup. But I would like to be out there once more, while I still know the way.')],
        options: sim => [O(`Take him out on ${fisher(sim)?.name || 'a boat'}`, `${repNote(sim, 2)}. ${LOGBOOK}`, [told('He steers the whole way. In front of the two pines he switches off the engine, takes off his cap, and says nothing for a long time.'),
            tomas('Good. Here, take my logbook. Fifty years are in it. Every fish, and every lie.'), told('One page holds only two words: “Lamp dark.”')], both(rep(2), keep('logbook'))),
          O('Pour him a coffee instead', LOGBOOK, [tomas('Warm feet, good company. That will do. Take my logbook, all my spots are in it. I know them by heart anyway.'), told('One page holds only two words: “Lamp dark.”')], keep('logbook'))] },
      { after: 1, when: sim => chapter(sim, 'rosa') > 4, title: 'The Duchess', hook: 'The lantern from the wreck stands on the quay. Today Tomas has not counted a single gull.',
        lines: [tomas('She was never a fish. You knew that, did you not? Everybody knew. Nobody said it. Decent people, all of them.'),
          tomas('The Duchess was a boat. Six meters, blue. Mine and my brother’s. Emil. He was twenty-two, and he sang all day. Dreadfully.'),
          tomas('Forty-one years ago, in the autumn, I broke my arm, so he went out without me. That night there was a storm, and the lamp was dark.'),
          tomas('For nine hours I looked for him. With one arm, in circles. That part was true.'),
          tomas('And all these years I have been fishing right above him. Eating from his table. He would have laughed until he fell off the boat.')],
        options: sim => [O('Sit down next to him', repNote(sim, 2), [told('You sit there until it gets dark. Then the lamp goes on, and for the first time he looks straight at it.'), tomas('It is a good light. I should have told her that.')], rep(2)),
          O('Hang the lantern next to the lamp', repNote(sim, 2), [tomas('Next to it. Yes. Then he finds his way.'), told('He ties the knot himself. Today his hands do as they are told.')], rep(2))] },
    ],
    gives: '1 more good inshore trip every day',
    end: 'He still sits on the quay and counts gulls. On Tuesdays he lights the lamp. Your crews use his logbook: 1 more good inshore trip every day.',
  },
  mia: {
    name: 'Mia Santos', role: 'Future captain, age 10', about: 'Comes after school. Knows more about boats than some skippers.',
    when: sim => sim.day() >= 3,
    tale: [
      { leaves: ['flashes', 'When she has gone, her lunch box is still there. With half a sandwich in it.'], title: 'A very small visitor', hook: 'Somebody is knocking. Rather low on the door.',
        lines: [mia('I am Mia. I am ten. I am going to be a captain, so I should start soon.'), mia('Do you have anything that needs polishing? I have brought my own cloth.')],
        options: sim => [O('The brass bell does', repNote(sim, 1), 'It has a dent. I like it. I will come every day.', rep(1)), O('Come back when you are taller', 'She does not give up easily', 'I will be taller by Thursday.')] },
      { after: 2, leaves: ['letters', 'One of her paper boats stays on your desk.'], title: 'Eleven questions', hook: 'Mia has brought a list. It is numbered.',
        lines: [mia('One: why is the sea salty? Two: do fish get thirsty? Three: who invented gulls, and why?'),
          mia('Seven: why does Tomas never look at the lamp? He looks at everything. He looks at my shoelaces. But when the lamp goes on, he looks at the water.'),
          mia('Eleven: may I hold the wheel? Only in port. I would not even turn it. I would only hold it.')],
        options: sim => [O('Let her hold the wheel', repNote(sim, 1), 'I did not crash! All right, we were tied up. But still.', rep(1)), O('Answer all eleven', 'It takes a while', 'You did not know about the fish either. And number seven you simply skipped. I noticed.')] },
      { after: 3, title: 'The most important place in town', hook: 'Mia is hiding something behind her back. It is bigger than she is.',
        lines: [mia('We had to draw the most important place in town. Everybody drew the ice cream shop. I drew this.'),
          told('Every boat has a face. On the pier stands a woman, holding up a lamp. A little behind her stands a man without a face.'),
          mia('That is your aunt. When it got dark, she let me switch on the lamp. I asked her who the man was. She said: “A friend who fell asleep once.”')],
        options: [O('Hang it in your office', 'A keepsake', 'Next to the window, so that the boats can see it!', keep('drawing')), O('Show it to every skipper', 'A keepsake', 'They all found their own boat in it. One of them cried a bit. I am not allowed to say who.', keep('drawing'))] },
      { after: 5, title: 'The sailing course', hook: 'Mia is not polishing anything today. Something is wrong.',
        lines: [mia('There is a real sailing course for juniors. With a real test. And with a whistle.'), mia('My mum says not this year. She said it in her quiet voice, so I did not ask again.')],
        options: sim => [O('Pay for the course', `${repNote(sim, 3)}. ${INSPECTS}`, 'I passed! Captain Mia Santos. You may call me Captain. My mum may call me Mia.', rep(3), purse(sim) * 0.4),
          O('Give her your old captain’s cap', `${repNote(sim, 1)}. ${INSPECTS}`, 'It falls over my eyes. It is perfect.', rep(1))] },
      { after: 2, when: sim => chapter(sim, 'tomas') > 4, leaves: ['light', 'Under the lamp stands a jar, with a note in it. In her best handwriting.'], title: 'Who lights the lamp?', hook: 'It is getting dark. Mia stands next to the switch, with one hand closed.',
        lines: [mia('Now I know why your aunt lit it every night. She told me, but I did not understand it. I was only nine.'),
          mia('She said: “It is not for the boats. It is for the people on land. So that they know somebody is waiting.”'),
          told('She opens her hand. In it lies a button.'),
          mia('It is from her coat. She said a harbor starts with one button, and you sew the rest on to it. Now it should be yours. But then I do the lamp. Every evening. That is a fair trade.')],
        options: sim => [O('Deal, Captain', repNote(sim, 3), 'Every evening at sunset. Not on Tuesdays, I have choir. On Tuesdays Tomas does it. I have already asked him. He said yes.', rep(3)),
          O('Keep the button. The lamp is yours', repNote(sim, 3), 'Both? ...I am not crying. There is salt in my eye. We live by the sea.', rep(3))] },
    ],
    gives: `boats in port gain ${FRIENDS.mia}% condition every morning`,
    end: `Captain Mia lights the lamp and inspects the fleet, and nobody argues with her. Boats in port gain ${FRIENDS.mia}% condition every morning.`,
  },
  ingrid: {
    name: 'Ingrid Solberg', role: 'Whale researcher', about: 'Listens to the sea with a microphone and forgets to eat.',
    when: sim => sim.day() >= 4,
    tale: [
      { title: 'A microphone in the water', hook: 'A woman is lying flat on your pier, with one ear to the planks.',
        lines: [ingrid('Shh. ...Sorry. Ingrid Solberg. I study whales. Twice a year they pass this bay, and nobody here has ever noticed!'), ingrid('May I hang my microphone from your pier? It is very quiet. It is the sea that is loud.')],
        options: sim => [O('Of course', 'She calls you when whales are near', 'You will not be sorry. Listen! ...No. That was your fridge.', null), O('Help her set it up', `${repNote(sim, 1)}. She calls you when whales are near`, 'Perfect. I can hear a crab walking. He is in a hurry.', rep(1), 150)] },
      { after: 2, when: sim => seen(sim) || sim.s.now > sim.s.people.ingrid.next + 5 * DAY, leaves: ['seals', 'In the evening a seal lies on the pier. Next to it lies her other shoe.'], title: 'You saw them too', hook: 'Ingrid comes running. She has forgotten one shoe.',
        lines: sim => [ingrid(seen(sim) ? 'You saw them! So now you know. And one cannot stop knowing.' : 'A whole week, and you have not looked once? Come. Quick. There! ...So now you know. And one cannot stop knowing.'), ingrid('Engines hurt them, you see. They sing to each other over a hundred miles, and then a tour boat comes and shouts. Could yours go slowly out there?')],
        options: sim => [O('Tell every skipper', repNote(sim, 2), 'Thank you. They cannot say it themselves, so I do.', both(rep(2), surface)), O('We have a timetable', `A hotel pays ${usd(purse(sim) * 0.5)} for fast tours`, 'I understand. The whales have one, too.', both(cash(0.5, 'Fast tours'), surface))] },
      { after: 3, title: 'A whale in a net', hook: 'Ingrid is already wearing her wetsuit. It is on backwards.',
        lines: [ingrid('A young one, near Palm Cay, caught in an old net. She can still breathe. Not for long.'), ingrid('I need a crew with knives and with patience. Now. Please.')],
        options: sim => [O('Pay for a crew', repNote(sim, 3), 'She is free! She did not swim away. She stayed next to us for a whole minute. I think she was counting us.', both(rep(3), s => s.show('whale')), purse(sim) * 0.5),
          O('Call the coast guard', repNote(sim, 1), 'They got there in time. Just. I have never been so rude to people in uniform.', both(rep(1), s => s.show('whale')))] },
      { after: 4, title: 'She came back', hook: 'Without a word, Ingrid puts her headphones on your ears.',
        lines: [told('First nothing. Then a note so low that you feel it in the floor. And then a second one, higher, that answers.'),
          ingrid('That is her. And that is her mother. She has brought her here to show her something. People will sail out to the lighthouse just to hear this.'), ingrid('I have made you a copy.')],
        options: [O('Play it on the quay', 'Lighthouse trips earn 8% more, for good. A keepsake', 'Do you hear that long, low note? She sings it only here. That is you. That is your harbor.', both(s => s.addMod('perk', 'isle', 1.08), keep('song'), s => s.show('whale'))),
          O('Keep it for quiet evenings', 'Lighthouse trips earn 8% more, for good. A keepsake', 'That is how I listen to it, too.', both(s => s.addMod('perk', 'isle', 1.08), keep('song'), s => s.show('whale')))] },
      { after: 2, when: sim => chapter(sim, 'tomas') > 2 && chapter(sim, 'rosa') > 2, title: 'Not a whale', hook: 'Ingrid has not slept. She says the sea is knocking.',
        lines: [ingrid('It comes only when the waves are from the north. Listen. Tock. ...Tock, tock. Iron on iron.'),
          ingrid('Whales own no iron. I have checked rocks, chains, buoys and my own teeth. It comes from the flat sand off Fisher Bank. From a place where two pines stand in line with the church.'),
          told('Tock. ...Tock, tock. Like somebody at a door who has plenty of time.')],
        options: sim => [O('Give the recording to Rosa', repNote(sim, 1), 'A diver! Yes. Somebody should open.', rep(1)),
          O('Ask Tomas about the place', 'He knows it better than anybody', [ingrid('I did. He went pale and said that it was the wind.'), ingrid('There is no wind under water. I am sending the recording to Rosa.')])] },
    ],
    gives: 'lighthouse trips pay 8% more',
    end: 'She named a whale after your harbor. People come to see her: lighthouse trips pay 8% more.',
  },
  vales: {
    name: 'Henry and Odette Vale', short: 'the Vales', role: 'Your most loyal guests', about: 'Forty-one years married, lost at sea for most of them.',
    when: sim => sim.s.stats.visitors >= 3,
    tale: [
      { title: 'The couple from the Second Wind', hook: 'Two people are arguing on your pier. They seem to enjoy it.',
        lines: [odette('We were looking for Port Verran. Henry held the map. It was a tablecloth.'), henry('A very detailed tablecloth.'), odette('But it is lovely here. We once knew a harbor that looked like this. May we always have the same berth?')],
        options: sim => [O('It is yours', repNote(sim, 1), [odette('Henry, write down where this is. No, dear. On paper.')], rep(1)), O('First come, first served', 'They will come early, then', [odette('Then we shall arrive on Tuesday for Friday.')])] },
      { after: 2.5, far: true, leaves: ['mail', 'Your crew pulls them off the sandbank. Henry pays for the tow with a stamp from Gull Island.'], title: 'Whose fault was it?', hook: 'The Second Wind is lying on a sandbank, quite comfortably. Both Vales are waving.',
        lines: [odette('He steered.'), henry('She navigated.'), told('They both look at you. The water goes on falling.')],
        options: [O('Odette is right', 'Brave', [odette('Forty-one years I have been waiting for a witness!')]), O('Henry is right', 'Also brave', [henry('Ha! Odette, we are never leaving this harbor.')]), O('It was the sandbank', 'Wise', [odette('You should be a judge. Or married.')])] },
      { after: 3.5, comes: ['henry'], title: 'Forty-one years', hook: 'Henry is hiding behind a lamp post. The lamp post is thinner than Henry.',
        lines: [henry('Our anniversary. Today. I forgot. Again. Forty-one years, and I have remembered it twice.'), henry('We spent our wedding night out there, you know. In a storm. She was not afraid for one second. I was afraid for both of us.'), henry('Could there be fireworks tonight? And could it look as if I had planned it?')],
        options: sim => [O('Fireworks for Odette', `${repNote(sim, 2)}. Fireworks tonight`, [henry('She knows that it was you. She kissed me anyway.')], both(rep(2), s => s.showTonight()), purse(sim) * 0.4),
          O('A cake with 41 candles', repNote(sim, 1), [henry('The fire brigade came, too. A lovely evening.')], rep(1), 60)] },
      { after: 4, far: true, title: 'A postcard', hook: 'A postcard with stamps from four countries. None of them is the right one.',
        lines: [letter('Dear harbor, we have tried another port. The coffee was thin, and nobody was rude to Henry. We have told everybody on board about you.', 'A postcard', 'vales'),
          letter('P.S. For forty-one years we have been looking for one particular harbor. We are beginning to think that we have found it. Love, O. and H.', 'A postcard', 'vales')],
        options: [O('Pin it above your desk', WORD, [told('On the back Henry has drawn the way home. It is wrong, but it is beautiful.')], keep('postcard')),
          O('Write back at once', WORD, [odette('Your letter reached us at the wrong port. So did we.')], keep('postcard'))] },
      { after: 1, when: sim => chapter(sim, 'tomas') > 4, title: 'The man with the lantern', hook: 'Odette has stopped in the middle of a sentence. That has never happened before.',
        lines: [odette('Henry. Look at that lantern.'),
          henry('Our wedding night. The mast had broken. Everything was black, there was no light on the shore at all. And then one small light came out to us.'),
          odette('A young man in a blue boat. He threw us a rope and shouted: “Follow me, and do not look back!” And he sang the whole way in. Dreadfully.'),
          henry('When we were tied up, he was gone. He had seen another light out there and went back to make sure. We never even learned his name. So we drew the coast on the tablecloth, to come back one day and thank him.'),
          told('Tomas is standing behind you. He has taken off his cap.'), tomas('Emil. His name was Emil.')],
        options: sim => [O('Leave the three of them alone', repNote(sim, 3), [told('They talk until the lamp goes on. You hear Tomas laugh. It sounds a little rusty.')], rep(3)),
          O('Ask what he sang', repNote(sim, 3), [told('Henry hums it. After the second line Tomas joins in. Dreadfully.')], rep(3))] },
    ],
    gives: 'one more boat asks for a berth every morning',
    end: 'They have found their harbor, and they still arrive on the wrong day. They tell everybody about you: one more boat asks for a berth every morning.',
  },
  bruno: {
    name: 'Bruno Salt', role: 'Soup cook', about: 'Large heart, larger pot. His soup cart has one bad wheel.',
    when: sim => sim.s.tier >= 2,
    tale: [
      { leaves: ['dog', 'Under the cart lies a big dog called Captain. He gives you his old collar. So says Bruno.'], title: 'Something smells good', hook: 'A wheel rolls along your quay. A cook runs after it. Somewhere a pot is waiting.',
        lines: [bruno('My cart has lost a wheel! Here! On your quay! And the soup is still hot! Do you understand what that is?'), bruno('It is a sign! May I stay?')],
        options: sim => [O('Stay, and save me a bowl', repNote(sim, 1), 'For you, always from the bottom of the pot. That is where the good part hides.', rep(1)), O('Stay, and pay rent', `${usd(purse(sim) * 0.5)} now`, 'Rent! For soup! Fine. No bread for you.', cash(0.5, 'Rent for the soup cart'))] },
      { after: 2, title: 'The great soup contest', hook: 'Bruno has ironed his apron. This is serious.',
        lines: [bruno('The soup contest of Verran! Eleven cooks, one golden ladle! Nine times I have lost. Once against a salad!'), bruno('I need fish. What can you give me?')],
        options: sim => [O('The best fish in the harbor', repNote(sim, 2), 'FIRST PLACE! I cried into the soup. It needed salt anyway.', rep(2), purse(sim) * 0.3), O('Yesterday’s fish', 'Free', 'Third place! The judge called it a brave soup.')] },
      { after: 3, leaves: ['garden', 'A few seeds are left over, in a page from a palace cookbook.'], title: 'The stolen recipe', hook: 'Somewhere the lid of a pot falls to the floor. Then another one.',
        lines: [bruno('At Blackwater they sell a “Captain’s Secret Soup”. I tasted it. It is MY soup! The fennel! The orange peel! Everything!'), bruno('Nobody knows this recipe. Nobody! Your aunt gave it to me, and I had to swear on a spoon.')],
        options: [O('Invent a better one', 'You will have to taste it', 'Twelve tries. Number nine turned the spoon green. Number twelve is poetry.'), O('Send them an “improved” recipe', 'A small revenge', 'It turns every spoon green. They put it on the menu. They are closed until Monday.', weaken(4))] },
      { after: 3, title: 'The long table', hook: 'Bruno is measuring your quay. In bowls.',
        lines: [bruno('One table! From one end of the quay to the other! Everybody eats, nobody pays!'), bruno('Your aunt did it every winter. I was nine and hungry, and I came in to steal bread. She gave me a spoon. So: you bring the lights, I bring the pot.')],
        options: sim => [O('Lights, music, fireworks', `${repNote(sim, 3)}. Fireworks tonight. ${SOUP}`, 'Three hundred bowls! Here, take the golden ladle. I only need the wooden one.', both(rep(3), s => s.showTonight(), keep('ladle')), purse(sim) * 0.6),
          O('Just the crews, just the pot', `Every skipper learns a little. ${SOUP}`, 'They told stories until two. Half of them were true. Take the golden ladle, you have earned it.', both(s => { for (const b of own(s)) s.learn(b, 0.6); }, keep('ladle')))] },
      { after: 2, when: sim => chapter(sim, 'vivian') > 2, title: 'The other side of the recipe', hook: 'Bruno is speaking quietly. You did not know that he could.',
        lines: [bruno('I looked at the recipe again. At the paper from your aunt. All my life I have cooked from it, and not once did I turn it over.'),
          told('On the back, in another hand: “For M. More fennel, less pride. A.B.”'),
          bruno('A.B.! Arthur Black! She did not steal it from me. It is her FATHER’s soup! I called her a thief. Out loud. With people listening!'),
          bruno('And look at the year! By then he was long gone from here. They never said another word to each other, the whole town knows that. But every winter your aunt had a new recipe.')],
        options: sim => [O('Take Vivian a bowl', repNote(sim, 2), 'I went. I said nothing, I only put it down. She ate all of it, standing up. Then she said there was too much fennel. Her eyes were red. It must have been the pepper.', rep(2)),
          O('Put his name on the menu', repNote(sim, 2), '“Arthur’s Soup”! ...She came. In sunglasses. At night. She ordered two bowls, and one of them she left full.', rep(2))] },
    ],
    gives: `guests spend ${Math.round(FRIENDS.bruno * 100 - 100)}% more on shore`,
    end: `His cart stands on your quay, with one bad wheel and a new line on the menu. Guests spend ${Math.round(FRIENDS.bruno * 100 - 100)}% more on shore.`,
  },
  vivian: {
    name: 'Vivian Black', role: 'Owner of Blackwater Marine', about: 'Your rival. Always on the radio, never off duty.',
    when: sim => !!sim.s.rival,
    tale: [
      { when: sim => !sim.s.rival.gone, far: true, title: 'A voice on the radio', hook: 'The radio crackles. Somebody is smiling into it.',
        lines: sim => [vivian(sim.s.past ? 'Vivian Black, Blackwater Marine. You remember me.' : 'Vivian Black, Blackwater Marine. I hear you run that charming little pond next door.'),
          sim.s.past && vivian(sim.s.past.vivian ? 'You told me to ask again in a year. I am early. I am always early.' : 'You said no to five hundred dollars. I still tell that story at dinner. Less often now.'),
          vivian('Are the boats for sale, or do they just float?')],
        options: [O('Nothing here is for sale', 'Stand tall', 'Everything is for sale, darling. I am patient.'), O('Come and visit. Bring money', 'Two can do this', 'Ha! Oh, this will be fun. Blackwater out.')] },
      { after: 3, when: sim => !sim.s.rival.gone && !!best(sim), far: true, title: 'A bet', hook: 'It is Vivian. She sounds bored. That is never a good sign.',
        lines: sim => [vivian('My best skipper against yours. Out to the lighthouse and back, tonight.'), vivian('The loser says something nice about the winner. On the open channel. Slowly.'), best(sim) && told(`You would send ${best(sim).skipper.name}, level ${best(sim).skipper.level}.`)],
        options: sim => [O('Take the bet', `About ${Math.round(race(sim) * 100)}% to win. Win: ${repNote(sim, 3).toLowerCase()}. Lose: reputation -1`,
          s => { if (!best(s)) return 'No boat? Then I win by standing still. How sad.'; const k = best(s).skipper, won = s.rand() < race(s); s.addRep(won ? 3 : -1); if (won) s.learn(best(s), 1); return won ? `${k.name} is... quick. There. I said something nice. It hurt.` : 'By four boat lengths! And now, the open channel. I am listening. Slowly, please.'; }),
        O('Not tonight', 'Nothing happens', 'Sensible. Boring, but sensible.')] },
      { after: 4, far: true, title: 'After midnight', hook: 'Ten past two at night. The radio is on, and at first nobody speaks.',
        lines: [vivian('Do not read anything into this. I could not sleep. ...My father started with one rowing boat. At your pier. He and your aunt built it together, plank by plank.'),
          vivian('Then one day she threw him out. I was a baby. He never said a bad word about her. Not one. That made me furious.'),
          vivian('There used to be an old bollard with a V cut into it. Is it still there?')],
        options: sim => [O('Send her a photo', 'It costs nothing', 'It is still there. ...This channel is terrible. There is something in my eye. Out.'), O('Send her the bollard', repNote(sim, 1), 'You dug it OUT? You are mad. ...It is standing in my office. Nobody may put coffee on it.', rep(1), 200)] },
      { after: 5, when: sim => sim.s.tier >= 3, far: true, title: 'A fair fight', hook: 'A small parcel from Blackwater. It is ticking. No, that is your clock.',
        lines: sim => [vivian(sim.s.rival.gone ? 'So you bought it. My chair, my view, my terrible coffee machine. Look after my people. They are better than I ever told them.' : 'You could have finished me in that bad week. You did not. I hate owing people.'),
          vivian('This is my father’s compass. He said it always points to the place you should have gone back to. I thought it was broken. It points at you.')],
        options: sim => [O('Then we are even', `${sim.s.rival.gone ? repNote(sim, 2) : `Blackwater grows weaker. ${COMPASS}`}. A keepsake`, 'Even. ...And do not tell anybody that I am nice. I have a reputation, too.', both(s => { if (s.s.rival.gone) s.addRep(2); else s.s.rival.strength = Math.max(0, s.s.rival.strength - 12); }, keep('compass'))),
          O('Join us for dinner', `${repNote(sim, 2)}. ${sim.s.rival.gone ? '' : `${COMPASS}. `}A keepsake`, 'Soup? On a quay? ...What does one wear for soup?', both(rep(2), keep('compass')))] },
      { after: 1, when: sim => chapter(sim, 'vales') > 4, leaves: ['umbrellas', 'She borrows your yellow umbrella for the way home. The next morning it hangs on your door.'], title: 'Whose watch it was', hook: 'Vivian does not call. She is standing at your door, in the rain, without an umbrella.',
        lines: sim => [vivian(answer(sim, 'vivian', 2) ? 'I finally cleaned your bollard. Behind the V there was a tin.' : 'I came at night to look at the bollard. Behind the V there was a tin.'),
          vivian('With a letter in it. From my father to your aunt. He never sent it. You read it. I cannot do it out loud.'),
          letter('Marta, it was my watch. The little one had a fever, and I sat down for a minute. When I woke up it was light, and the lamp was cold. You told the whole town that the watch had been yours. And I said nothing.', 'A letter from Arthur Black'),
          vivian('The little one. That was me. All my life I thought that she had thrown him out. She took the blame, so that nobody would look at my pram.'),
          vivian('And then she lit that lamp every night, for forty-one years. For one minute of his.')],
        options: sim => [O('Tell the town', repNote(sim, 3), 'I did. On the open channel. Slowly. ...I believe that was something nice.', rep(3)),
          O('It stays between us', repNote(sim, 3), [vivian('No. She kept quiet for forty-one years. That is enough for two families.'), told('That evening she tells everybody, on the open channel. Slowly.')], rep(3))] },
    ],
    gives: 'she brings one boat less when she comes for your trips',
    end: 'She still calls on the radio at night. She says it is a wrong number. When she comes for your trips, she brings one boat less.',
  },
  rosa: {
    name: 'Rosa Quill', role: 'Diver and treasure hunter', about: 'Has a map, a bad knee and no fear of anything.',
    when: sim => sim.s.tier >= 3,
    tale: [
      { title: 'A diver with a map', hook: 'Somebody has spread a map over a barrel on your quay and put a coffee cup on Verran.',
        lines: [rosa('The Marigold sank here in 1888 with a hold full of silver. Everybody laughs. Then I show them the map. Then they stop laughing.'), rosa('I have a map, a bad knee and no fear of anything. What I do not have is hoses.')],
        options: sim => [O('Pay for new gear', repNote(sim, 1), 'New hoses! I can stay down twice as long. You will not regret it. Well. Probably not.', rep(1), purse(sim) * 0.4), O('Lend her a corner of the quay', 'Free', 'A dry corner and a kettle. I have started with less.')] },
      { after: 2, leaves: ['piano', 'She puts a piano key on the table. It was lying next to the anchor, she says. Then she dives again.'], title: 'Where to dive?', hook: 'Rosa is wet, frozen and in an excellent mood.',
        lines: [rosa('I found her anchor! So she is close. Now comes the silly part: the reef, the trench, or the place where the gulls keep circling?'), rosa('You choose. I always toss a coin, and I am out of coins.')],
        options: [O('The reef', 'Shallow and sharp', 'Only a bathtub. A nice one, though. With feet.'), O('The trench', 'Deep and dark', 'I saw something square down there. Square is good. Nature hates square.'), O('Follow the gulls', 'Why not?', 'They were circling a sandwich. But under the sandwich...')] },
      { after: 3, title: 'The Marigold', hook: 'Rosa says nothing at all. She only grins from ear to ear.',
        lines: [rosa('There she lies. Upright, as if she had only just gone to sleep. Silver plates in the hold, and her bell is still hanging.'), rosa('When I find something, I always ask what it wants. The silver wants to go up. The ship wants to be left in peace. What do we do?')],
        options: sim => [O('Raise the silver', `${usd(purse(sim) * 3)} for the harbor. A keepsake`, 'It took all night. The bell is for you. Ring it gently, she is an old lady.', both(cash(3, 'Silver from the Marigold'), keep('bell'))),
          O('Let her sleep, tell the museum', `${repNote(sim, 4)}. A keepsake`, 'I hoped you would say that. The museum gave us the bell. It still rings.', both(rep(4), keep('bell')))] },
      { after: 3, leaves: ['chair', 'The next morning a folding chair stands at the end of your quay. There is a note on it: “Sit down sometimes.”'], title: 'Fair winds', hook: 'Rosa has packed. Then unpacked. Twice.',
        lines: [rosa('Next is the Orchid, off Verran. But I am leaving your skippers a map of the currents out by the Deep Grounds. Nobody knows them better now.'),
          rosa('And there is something I should have told you on the first day. Years ago an old lady paid me to look for a boat. Not for the Marigold. For a small one, blue.'),
          rosa('I searched for three summers and found nothing, and she paid me to the last cent.'),
          rosa('Eight thousand dollars. Borrowed from the bank. It was your aunt.')],
        options: [O('Fair winds, Rosa', 'Deep-sea fishing brings 8% more, for good', 'I never say goodbye. It is bad luck. ...And I do not like unfinished things either. See you, harbor.', s => s.addMod('perk', 'deep', 1.08)),
          O('There is always a berth for you', 'Deep-sea fishing brings 8% more, for good', 'Then I will be back. Keep the kettle warm. I still owe somebody a boat.', s => s.addMod('perk', 'deep', 1.08))] },
      { after: 2, when: sim => chapter(sim, 'ingrid') > 4, title: 'Under the two pines', hook: 'Rosa is back. She carries something in a blanket, the way one carries a baby.',
        lines: [rosa('Your whale lady called me. Something is knocking, she said. So I went down and knocked back.'),
          rosa('Fish. So many that it grew dark. Fish love a wreck, that is why they are there. For forty years the old man has been wondering about it.'),
          rosa('And in the middle a small blue boat, upright. On her stern it says “Duchess”. This was hanging in the cabin, and with every wave from the north it knocked against the wall.'),
          told('She opens the blanket. A lantern. The glass is whole.')],
        options: sim => [O('Take it to Tomas', `${repNote(sim, 2)}. A keepsake`, [told('He takes it with both hands.'), tomas('I told him to buy a better one. A hundred times I told him.')], both(rep(2), keep('lantern'))),
          O('Put it on the quay and wait', `${repNote(sim, 2)}. A keepsake`, [told('Towards evening Tomas comes by. He stops. Then he sits down next to it, the way one sits down next to somebody.')], both(rep(2), keep('lantern')))] },
    ],
    gives: 'deep-sea fishing brings 8% more',
    end: 'She sends a coin from every wreck, so that you never run out of coins to toss. Her map of the currents stays with you: deep-sea fishing brings 8% more.',
  },
  // The last page. She comes when the seven others are told.
  marta: {
    name: 'Aunt Marta', role: 'She left you the harbor', about: 'She lit the lamp every night for forty-one years.', last: true,
    when: sim => Object.keys(CAST).every(k => k === 'marta' || chapter(sim, k) > 4),
    tale: [
      { title: 'Paid in full', hook: 'The man from the bank is waiting on the quay. He is holding his hat, and an envelope.',
        lines: [bank('I have something for you. I was to hand it over when the last cent was paid. That was a while ago. I kept putting it off. I do not like to cry at work.', 'The man from the bank'),
          told('The handwriting leans forward, like somebody who walks against the wind.'),
          letter('So you have stayed. Good. I would have sold it.', 'Aunt Marta', 'marta'),
          letter('By now somebody will have told you about the lamp. People will say that I was brave. I was not. Arthur had a little girl, and I had broad shoulders. That is all.', 'Aunt Marta', 'marta'),
          letter('The debt was for Tomas. Do not tell him what it cost. He would only want to pay it back, in fish.', 'Aunt Marta', 'marta'),
          letter('A harbor is nothing but a place where somebody leaves a light on. The rest is planks. Leave it on. Your Marta. P.S. Never play cards with a Black. They cheat.', 'Aunt Marta', 'marta'),
          told('In the evening they are all there. Nobody has arranged it. Mia counts to three.'), mia('One. Two...'),
          told('The lamp goes on, and next to it a small old lantern. Out at sea a ship that you have never seen before turns, and comes in.')],
        options: sim => [['Leave it on', [tomas('Forty-four gulls. And two lights. Good night, harbor.')]], ['Good night, Marta', [told('For a while nobody says anything. Then Bruno asks who is hungry.')]]]
          .map(([label, say]) => O(label, `${repNote(sim, 5)}. Bay tours bring 8% more, for good`, say, both(rep(5), s => s.addMod('perk', 'bay', 1.08), s => s.showTonight()))) },
    ],
    gives: 'bay tours bring 8% more',
    end: 'Her letter hangs next to the switch. People come to see the lamp and the little lantern: bay tours bring 8% more.',
  },
};
