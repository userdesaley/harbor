// Words and small rule tables: guide, tips, traits, weather, contracts and every card the player can be dealt.
// No DOM, no three.js. Card logic receives the Sim, so all chance still comes from its seed.
import { ROUTES, BOATS, BOLD, GUESTS, SEA, HELP, SKILL, STORM, ROUGH, BUSY as CROWD, CALL, LOAN, SERVICE, TOWN as WEEK } from './data.js';
import { STORY_CARDS, purse } from './people.js';
export * from './people.js';

const money = n => (n < 0 ? '-$' : '$') + String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/* ---------- rule tables ---------- */
// share = how often a block of this weather comes, risk = incident chance per trip.
export const WEATHER = {
  calm:  { label: 'Calm',  share: 0.47, wear: 1, risk: 0.01 },
  rough: { label: 'Rough', share: 0.32, wear: 2, risk: 0.08 },
  storm: { label: 'Storm', share: 0.15, wear: 3, risk: 0.12 },
  fog:   { label: 'Fog',   share: 0.06, wear: 1, risk: 0.05 },
};
export const TRAITS = {
  steady:    { label: 'Steady',      text: 'Half the chance of a breakdown.' },
  thrifty:   { label: 'Thrifty',     text: 'Uses 20% less fuel.' },
  charming:  { label: 'Charming',    text: 'Passengers pay 12% more.' },
  fishnose:  { label: 'Nose for fish', text: 'Catches 18% more.' },
  mechanic:  { label: 'Mechanic',    text: 'The boat wears 25% less.' },
  stormhand: { label: 'Storm hand',  text: 'Storms do not catch the boat.' },
};
// Every skipper has one strong side (above) and one weak side.
export const FLAWS = {
  slow:      { label: 'Slow',        text: 'Trips take 8% longer.' },
  thirsty:   { label: 'Full throttle', text: 'Uses 15% more fuel.' },
  gruff:     { label: 'Gruff',       text: 'Passengers pay 8% less.' },
  impatient: { label: 'Impatient',   text: 'Catches 10% less.' },
  roughhand: { label: 'Rough hands', text: 'The boat wears 20% more.' },
  careless:  { label: 'Careless',    text: '40% more breakdowns.' },
  dear:      { label: 'Expensive',   text: 'Wants 20% more pay.' },
};
export const CLASH = { steady: ['careless', 'roughhand'], thrifty: ['thirsty'], charming: ['gruff'], fishnose: ['impatient'], mechanic: ['roughhand', 'careless'], stormhand: ['careless'] };   // nobody is good and bad at the same thing
export const SERVICES = {
  fuel:   { label: 'Fuel contract',   text: 'Every boat with a skipper is refuelled when she lies at the dock, in half the time. You pay for the fuel as usual.', over: 'Refuel your boats yourself again.' },
  repair: { label: 'Repair contract', text: 'Every worn boat with a skipper is repaired when she lies at the dock, in half the time. You pay for the repairs as usual.', over: 'Repair your boats yourself again.' },
  sea:    { label: 'Sea cleaning contract', text: 'A company sends its cleaning boats. They clear away all rocks, logs and lost crates, so nobody hits anything at sea, neither your skippers nor you.', over: 'The cleaning boats have left, and the rocks, logs and crates are back.' },
};
export const REFITS = {
  engine:  { label: 'Engine',  text: 'Trips take 15% less time.' },
  hull:    { label: 'Hull',    text: '40% less wear and 40% fewer breakdowns. Storms do not catch her.' },
  comfort: { label: 'Comfort', text: 'Trips earn 20% more.' },
  tank:    { label: 'Bigger tank', text: 'Holds 50% more fuel, so she refuels less often. It stays when you change the other refit.' },
};

export const SKIPPER_NAMES = ['Ada Finch', 'Tom Harrow', 'Mira Vane', 'Jonas Pike', 'Edda Holm', 'Sam Okoro', 'Lena Marsh', 'Rufus Bell', 'Ines Calder', 'Otto Brandt',
  'Nell Quayle', 'Hugo Sands', 'Priya Rao', 'Walt Gannet', 'Greta Lund', 'Amos Teal', 'Yara Haddad', 'Finn Corrie', 'Dora Kemp', 'Luca Moretti',
  'Wren Abbott', 'Isak Dahl', 'Maeve Doyle', 'Silas Rook', 'Tilda Frost', 'Ravi Menon', 'Bess Tolliver', 'Kai Nakoa', 'Olive Strand', 'Gil Fairway'];
export const VISITOR_NAMES = {
  motorboat: ['Quicksilver', 'Peppermint', 'Salty Dog', 'Little Auk', 'Sunday Best', 'Hop Along', 'Bright Penny', 'Kingfisher', 'Two Sugars', 'Tin Drum', 'Marmalade', 'Buttercup'],
  sailboat: ['Moonraker', 'Albatross', 'Wanderer', 'Sea Thrift', 'Juniper', 'Windflower', 'Second Wind', 'Avocet', 'Lazy Days', 'Mistral'],
  yacht: ['Golden Hour', 'Belle Rive', 'Odalisque', 'Silver Fir', 'Monte Alba', 'Evening Star', 'Contessa', 'Rosa dei Venti', 'Serafina', 'Long Weekend', 'Casa Mare', 'North Light'],
  liner: ['Star of Verran', 'Queen Adelheid', 'Aurora Borealis', 'Princess Maren', 'Northern Crown', 'Grand Meridian', 'Isabella Regina', 'Pride of the Coast'],
};
const CLIENTS = ['Harbor Hotel', 'Seaside School', 'Marlow and Sons', 'The Town Council', 'Coastal Weekly', 'Verran Trading', 'Old Mill Bakery', 'Island Museum',
  'Bird Society', 'Pier Street Market', 'Captain Orla', 'Northshore Rail', 'The Fish Kitchen', 'Lantern Theatre'];

const PLURAL = { bay: 'bay tours', isle: 'lighthouse trips', shoal: 'inshore fishing trips', deep: 'deep-sea fishing trips', cove: 'private charters',
  gull: 'island crossings', coast: 'coastal freight runs', ocean: 'ocean freight runs', salvage: 'salvage patrols' };
const SINGLE = Object.fromEntries(Object.entries(PLURAL).map(([r, t]) => [r, t.slice(0, -1)]));
export const tripNames = r => PLURAL[r][0].toUpperCase() + PLURAL[r].slice(1);
export const tripName = r => (/^[aeiou]/.test(SINGLE[r]) ? 'an ' : 'a ') + SINGLE[r];
export const SEND_LABEL = { bay: 'Send on bay tour', isle: 'Send to the lighthouse', shoal: 'Send inshore fishing', deep: 'Send deep-sea fishing', cove: 'Send on charter',
  gull: 'Send to Gull Island', coast: 'Send on coastal freight', ocean: 'Send on ocean freight', salvage: 'Send on salvage patrol' };
export const WORK_TEXT = { bay: 'Touring', isle: 'Touring', shoal: 'Fishing', deep: 'Fishing', cove: 'On charter', gull: 'Unloading', coast: 'Off the map', ocean: 'Off the map', salvage: 'On salvage' };

// The characters of the clients: a name on the card.
export const ASK_NAMES = { rush: 'In a hurry', steady: 'A regular', friend: 'A friend', money: 'Pays more', guest: 'Brings a guest', exam: 'Test of the town' };
export const contractClient = sim => sim.pickOne(CLIENTS);
export const contractTitle = (kind, route, need) => kind === 'trips' ? `Sail ${need} ${PLURAL[route]}` : `Land ${need} lots of fish`;

/* ---------- guests, and what stands in front of a dock ---------- */
export const WISHES = { restaurant: 'In front of the restaurant', office: 'In front of the office', fuel: 'In front of the fuel station', workshop: 'In front of the workshop', alone: 'A dock without other guests' };
const more = `${Math.round(GUESTS.pay * 100)}% more`;
export const GIFTS = {
  price: `Your fish sells for ${more}`, charter: `Private charters pay ${more}`, pax: `Passenger trips pay ${more}`, learn: 'Her crew teaches your skippers every day',
  mend: `Her mechanic gives your most worn boat ${GUESTS.mend}% condition every morning`, rep: `A good word about your harbor: reputation +${GUESTS.rep}`,
};
export const giftText = gift => GIFTS[gift] || `${SEA.gift} more ${PLURAL[gift]} every day`;
const half = v => Math.round(v * 100 - 100), more3 = t => `${half(HELP[t][0])}% more, ${half(HELP[t][1])}% at level 2, ${half(HELP[t][2])}% at level 3`;
export const FRONT_TEXT = {
  restaurant: `Day trips and charters from here pay ${more3('restaurant')}`, terminal: `Island crossings from here pay ${more3('terminal')}`,
  warehouse: `Fish and freight from here pay ${more3('warehouse')}`, workshop: `Boats here gain ${HELP.workshop[0]}% condition every morning, more at higher levels`,
  fuel: 'Boats here never pay for fuel', office: `Trips for a contract from here pay ${more3('office')}`,
};
// The same for a building that stands: only the number of its level.
export const frontText = (type, level = 1) => type === 'workshop' ? `Boats here gain ${HELP.workshop[level - 1]}% condition every morning` : HELP[type] ? FRONT_TEXT[type].replace(/pay .*/, `pay ${half(HELP[type][level - 1])}% more`) : FRONT_TEXT[type] || '';

// Goals: what is counted, and how to get it.
export const GOALS = {
  earned: ['Earned in total', 'Everything your harbor has earned so far.'], boats: ['Boats owned', 'Buy them in the Build menu.'], jobs: ['Contracts done', 'Take them under Contracts.'],
  built: ['Built and bought', 'Every boat, dock, building and refit counts, at the price of new.'], lots: ['Lots of fish landed', 'Fishing boats bring them in.'], happy: ['Happy guests', 'Give guests the berth they wish for.'], big: ['Charters, crossings and freight', 'Trips by yachts, ferries and cargo ships.'],
  turned: ['Vivian kept away', 'Turn her back with enough boats. A deal with her counts half.'],
};

/* ---------- guided start ---------- */
export const GUIDE = [
  { id: 'send',     text: 'Click Sandpiper, then send her on a bay tour. Each yellow dot there is one trip at full pay.' },
  { id: 'fuel',     text: 'While she is out, build a fuel station from the Build menu.' },
  { id: 'income',   text: 'A trip pays when the boat is back at the dock.' },
  { id: 'care',     text: 'Boats need care. Open Sandpiper, then refuel and repair her.' },
  { id: 'guest',    text: 'A sailboat asks for a berth. Give your answer on her card.' },
  { id: 'contract', text: 'Open Contracts and take one job. Two trips finish it, and it pays well.' },
  { id: 'again',    text: 'One press gets a boat ready and sends her again.' },
  { id: 'second',   text: 'Buy a fishing boat. She sails at night too, while your passengers sleep.' },
  { id: 'trouble',  text: 'Let your boats work. When one needs help, a red card asks what to do.' },
];
export const GUIDE_BONUS = 3000;                          // paid by the harbor authority when the contract step is done. With it, the jar of the town and WELCOME the fishing boat is about two trips away
export const WELCOME = { bay: 1200, isle: 1500 };         // what the two easy jobs of the guide pay. When the guide is over the clients ask for what the harbor can do, as always
export const GUIDE_DONE = 'Your harbor is running. Next: Maritime Business. You can read everything again under Settings, Help.';
/* While the first boats are out there is nothing to press. Then the box shows one of these, at most two for each trip: something to look at for a few seconds. Each comes once.
   go: the button that leads there. n: how many goals the next stage needs. */
export const LOOKS = {
  follow:  { text: name => `Do you want to see ${name} from close by?`, go: name => `Follow ${name}` },
  pace:    { text: 'You set the pace. The buttons at the top stop the clock, or let it run faster.' },
  map:     { text: 'The map shows how many good trips are left in every place.', go: 'Open the map' },
  view:    { text: 'You can look around. Drag turns the view, the right button moves it, and the wheel comes closer.', touch: 'You can look around. One finger moves the view, two come closer and turn it.' },
  weather: { text: 'The weather at the top shows what the day brings, and when a storm comes.', go: 'See the weather' },
  goals:   { text: (name, n) => `Reach ${n} of the goals, and the harbor grows. You choose which.`, go: 'See the goals' },
};

// Each is shown once, at most 25 words.
export const TIPS = {
  town: 'Every week three people of the town have a wish. Choose one under Contracts, Town. If you do it in time, their thanks helps your harbor for a week.',
  skippers: `Skippers learn with every trip. Each level earns ${Math.round(SKILL.pay * 100)}% more, sails faster and breaks down less. New candidates come every morning.`,
  rescue: 'Tired of deciding every breakdown? In Fleet you can leave it to the crew: always call a tug, or always limp home.',
  warehouse: 'Fish now goes into the warehouse. It sells by itself when the price reaches the limit you set under Money.',
  investments: 'Gull Island is looking for a partner. You can choose one of two investments, and only once.',
  verran: 'Port Verran offers a partnership too. Freight or cruise ships: choose what suits your harbor.',
  buyout: 'Every time Vivian turns back, Blackwater Marine grows weaker. At a strength of 20 you can buy it. Then nobody comes for your trips.',
  finale: 'The old yard in the east can become the Grand Harbor. It is built in four stages.',
};

// One spoken line when something new turns up. who: a name from the cast. Each is said once, in at most two sentences.
// Requests for you in person, one for each trip of a small boat. Said by somebody of the cast.
export const CALLS = {
  bay: { who: 'mia', title: 'A tour with you at the wheel', text: 'My whole class wants to see the bay. I told them that the boss steers. So now you have to.' },
  isle: { who: 'vales', title: 'To the lighthouse, with you', text: 'We would like to see the lighthouse once more. Not with a skipper, dear. With you.' },
  shoal: { who: 'tomas', title: 'Fishing with Tomas', text: 'The fish are at Fisher Bank. I bring the coffee, and you steer. Like in the old days.' },
  deep: { who: 'rosa', title: 'Out to the deep with Rosa', text: 'I want to look at something out at Deep Grounds. I trust nobody at the wheel but you.' },
};
export const INTROS = {
  sea:    { who: 'tomas', text: 'The yellow dots are good trips, and every trip uses one up. The more you leave in a place, the more come back in the morning.' },
  storm:  { who: 'tomas', text: sim => `A storm comes at ${sim.at(sim.stormAhead().from)}. Everybody goes home, only the fishing boats may stay. They are paid well for it, and one in three comes back damaged.` },
  guests: { who: 'tomas', text: 'Boats have started to ask for a berth, and we may take one a day. They lie outside the breakwater. Look under Contracts, Guests, and choose a berth for one.' },
  name:   { who: 'tomas', text: `People speak well of us. Every ${GUESTS.fame} points of reputation bring one more boat that asks for a berth.` },
  stars:  { who: 'tomas', text: 'A contract done in time gives us a better name, those are the stars. One that is late costs stars, and with fewer stars fewer guests come and they pay less.' },
  front:  { who: 'tomas', text: 'A building helps the dock right in front of it. Think about who lies there before you build.' },
  flag:   { who: 'vivian', text: sim => `Do you see my black yacht out there, darling? Tomorrow at noon I take ${sim.flag().place}. Send ${sim.flag().n === 1 ? 'a boat' : `${sim.flag().n} boats`} to meet me, or call me about a deal. Or do nothing at all. I like that best.` },
  jobs:   { who: 'tomas', text: 'Clients ask us every morning now, and we can take only one of them. One is in a hurry and pays best, but do not be late. A regular comes back and pays more each time. A friend pays little, but brings a guest and a good name.' },
  bold:   { who: 'tomas', text: 'The clients trust us now. Promise one of them more speed, and he pays twice as much. But if we are late, we pay him, and people talk.' },
  goals:  { who: 'tomas', text: sim => { const n = ['', 'one', 'two', 'three', 'four', 'five'][sim.goal()?.need ?? 3]; return `The bar at the top shows how far the next stage is. Press it, and you see what the town needs before it lets us grow. It wants ${n} things from that list, not all of them. Take the ${n} that suit us.`; } },
  crew:   { who: 'tomas', text: sim => `${sim.alone()?.name || 'She'} has no skipper yet. Each of them has a strong side and a weak one, so take one who suits her trips. Or steer her yourself.` },
  money:  { who: 'tomas', text: 'Six in the morning. Wages, upkeep and the bank take their share now. Under Money you see what comes in and what goes out.' },
  people: { who: 'tomas', text: 'It is good that you listen to people. After four talks they are friends, and a friend helps the harbor for good. You find them under Locals.' },
  rough:  { who: 'tomas', text: sim => `The sea gets rough at ${sim.at(sim.roughAhead().from)}. Passengers pay little for a long way out then, but fish from the deep brings more than twice as much.` },
  fish:   { who: 'tomas', text: 'Fish does not sleep, so a fishing boat may go out at night too. The price changes every morning, and you see it under Money.' },
  dock:   { who: 'tomas', text: 'Every berth is taken. A second dock has room for four more, for our own boats and for guests.' },
  turn:   { who: 'tomas', text: 'A boat that waits for you stands at the bottom. One press gets her ready and sends her, and a press on her name offers another trip.' },
  menu:   { who: 'tomas', text: 'Today, Money and Locals are in the menu at the top, beside the settings. A dot there tells you that something is new.' },
  office: { who: 'tomas', text: 'You send every boat by hand. With a management office a boat can repeat her trips by herself.' },
  repeat: { who: 'tomas', text: 'The office is ready. Open a boat and press Repeat at one of her trips, then she goes out again and again.' },
  service: { who: 'tomas', text: 'No time for hoses and hammers? A company can refuel or repair our boats for a week. Look under Contracts, Services.' },
  clean:  { who: 'tomas', text: 'Rocks and logs again. A company can keep the sea clean for a week. You find it under Contracts, Services.' },
  refit:  { who: 'tomas', text: sim => `${sim.worker()?.name || 'She'} works hard for us. A better engine, a stronger hull or more comfort: she can have one of the three.` },
};

/* Everything there is to know, in a few words each, to read again under Settings, Help. [what it is about, the topics].
   A topic: id (where "Show me" leads, see SHOW in ui.js), title, text, and the stage from which on it matters. */
const pc = v => `${Math.round(v * 100)}%`;
export const HELP_PAGES = [
  ['Trips', [
    ['send',    'Send a boat', 'Press a boat, choose a trip and press Send. The trip pays when she is back at the dock.'],
    ['map',     'Good trips', 'Each yellow dot is one trip at full pay. When none is left, a trip pays half. New ones come every morning, and more of them where you left some.'],
    ['night',   'Day and night', 'Passengers sail between 06:00 and 20:00. Fishing boats also go out at night. When all boats are in port in the evening, you can skip to the morning.'],
    ['wheel',   'At the wheel', 'You can steer a small boat without a skipper yourself. Every hit costs a heart, and every heart is a part of the pay. You choose the speed, in the harbor too. The faster she is, the wider she turns and the longer she needs to stop.'],
    ['trouble', 'When she breaks down', 'With a tug she keeps her full pay. If she limps home, she gets half. Under Fleet you can decide it once for all boats.'],
    ['rocks',   'Rocks, logs and crates', 'They lie out at sea, new ones every day. A good skipper hits them less, and a cleaning company takes them away for a week.'],
  ]],
  ['Boats', [
    ['care',    'Fuel and repairs', 'Every trip uses fuel and wears the boat. Below 60% she breaks down more often, and with an empty tank only a tug brings her home.'],
    ['turn',    'One boat after the other', 'The boat that waits stands in the line at the bottom. The button repairs her below 60%, fills her tank when the trip needs it, and sends her out. A press on her name offers another trip, and the arrow the next boat.'],
    ['skipper', 'Skippers', 'Each has a strong side and a weak one, and learns with every trip. New ones look for work every morning.'],
    ['refit',   'Refits', 'A boat can have a better engine, a stronger hull or more comfort, one of the three. A bigger tank comes on top.'],
    ['repeat',  'Repeat', 'With a management office a boat repeats her trips by herself, as long as good trips are left.', 2],
    ['service', 'Service contracts', `A company refuels or repairs your boats, or cleans the sea, for ${SERVICE.days} days.`, SERVICE.tier],
  ]],
  ['The harbor', [
    ['front',   'Buildings', 'A building helps the whole harbor a little, and the dock right in front of it a lot.'],
    ['dock',    'Docks', 'Your boats and your guests share the berths. A new dock has room for more of both, and a boat changes her berth for free.'],
    ['goals',   'How the harbor grows', 'Reach some of the goals, not all of them, and the harbor moves up a stage. New boats, docks and buildings come with it.'],
    ['special', 'Special buildings', 'The harbor light, the boatyard and the beach club. There is room for one of them, and any plot will do.', 3],
    ['project', 'Projects', 'Partners on the islands, and in the end the Grand Harbor. You find them under Build.', 3],
  ]],
  ['Guests and jobs', [
    ['guests',  'Guests', `Every morning boats wait outside the breakwater. Under Contracts, Guests, you choose a berth for them; a press on the boat does it too. If she gets the place she wishes for, she pays ${pc(GUESTS.happy - 1)} more.`, 2],
    ['jobs',    'Contracts', 'A client pays on top of the trips when the job is done in time. A job that is late costs money and stars.'],
    ['bold',    'Bold contracts', `After ${BOLD.after} finished contracts most jobs come in two ways. Safe: more time. Bold: ${BOLD.pay === 2 ? 'twice' : `${BOLD.pay} times`} the pay for little time, and being late costs as much as the safe one pays. Read how long your boats need before you choose.`, 2],
    ['aboard',  'What is on board', 'While a boat works, the sum beside her name grows. A boat you call home early brings what is on board.'],
    ['busy',    'A busy place', `Now and then one place pays ${pc(CROWD.pay - 1)} more for ${CROWD.days} days. You hear of it the morning before.`, CROWD.tier],
    ['call',    'Only you', 'Sometimes somebody asks for you at the wheel. It pays well, and it costs nothing to say no.', CALL.tier],
    ['stars',   'Stars', 'Good work brings stars, late jobs cost them. With more stars more guests come, and they pay more.'],
  ]],
  ['Weather', [
    ['weather', 'The forecast', 'Press the weather at the top. What it says until the next morning is certain.'],
    ['rough',   'Rough sea and fog', `In rough sea boats wear twice as fast. On long trips passengers pay only ${pc(ROUGH.pax)}, but fish from the deep brings ${pc(ROUGH.fish)}. It is more dangerous too: more breakdowns and more damage. In fog everything takes longer.`],
    ['storm',   'Storms', `Passenger boats stay in port. Fishing boats may work: fish pays ${pc(STORM.fish)}, but one boat in three comes home damaged. Any other boat that is caught at sea brings home only ${pc(STORM.pay)} of her pay.`],
  ]],
  ['The town', [
    ['people',  'Friends', 'People have stories. Hear them now or put them off. After four chapters somebody is a friend, and a friend helps the harbor for good.'],
    ['lead',    'What your skippers hear', 'When a boat comes home, her skipper sometimes has news of somebody. Some hours later, or the next morning, that person comes to your quay and tells you the rest. Some come with the boat.'],
    ['finds',   'The collection', 'Rare sights, things from the nets and what people leave behind go into your collection. A complete set brings a prize.'],
    ['touch',   'The harbor answers', 'Press the water, the people or the church. It brings nothing. It is only nice.'],
    ['flag',    'Vivian', 'She comes for a place, a guest, a client or the price of fish. Send boats to meet her, make a deal, or let her have it.', 2],
    ['town',    'Wishes of the town', 'Every week you may choose one wish. The thanks helps the harbor for a week.', WEEK.tier],
  ]],
  ['Money and time', [
    ['money',   'What you pay', 'Wages, upkeep and staff are paid at 06:00. The price of fish changes every morning too.'],
    ['loan',    'The bank', `When money is short the bank lends you some, and you pay it back in ${LOAN.parts} parts. You can never lose the harbor.`],
    ['pace',    'The clock', 'The buttons at the top stop the clock, or let it run faster. While a page is open that needs your answer, it waits.'],
    ['menu',    'Where the pages are', 'Today, Money and Locals are in the menu at the top. A press on the money, the weather or the stars opens their page too.'],
    ['diary',   'The diary', 'Your game keeps a diary on this device. Share it from Settings, Save, and whoever builds the game sees where it is slow or unclear. Nothing is sent by itself.'],
    ['save',    'Saving', 'The harbor saves itself. Under Save you can make a copy for another device.'],
  ]],
];

// Why a place is busy. Said by Tomas, with the days behind it.
// The weekly wishes of the town. ask: what they want, how: what counts, unit: what is counted, thanks: what a week of their thanks brings.
export const TOWN = {
  fish:    { who: 'bruno', ask: n => `Land ${n} lots of fish`, how: 'All fish that your boats bring home counts.', say: 'The whole town wants soup on Sunday. I have the pot. I have no fish.', thanks: () => '1 more guest asks every morning, and you may welcome 1 more' },
  tours:   { who: 'mia', ask: n => `Sail ${n} passenger trips`, how: 'Bay tours, Lighthouse sights, private charters and Island crossings count.', say: 'My class wants to go on a boat. All of them. And their parents, too.', thanks: () => `Fishing boats catch ${Math.round((WEEK.thanks.mia - 1) * 100)}% more` },
  rest:    { who: 'tomas', ask: (n, trips) => `Sail no ${trips} for ${n} days`, how: 'A day counts when no boat of yours leaves on such a trip. Boats on Repeat sail their other trip by themselves. The good trips wait for you.', say: 'You are fishing her empty. Give one place a rest. She will remember.', thanks: () => '1 more good trip comes back every morning at every place, except for freight and salvage' },
  happy:   { who: 'vales', ask: n => `Make ${n} guests happy`, how: 'Give guests the berth they would like. It counts when they tie up.', say: 'Our friends are sailing this week, dear. Do find them a berth they like.', thanks: () => `Passenger trips pay ${Math.round((WEEK.thanks.vales - 1) * 100)}% more` },
  salvage: { who: 'rosa', ask: n => `Sail ${n} salvage patrols`, how: 'Service tugs sail salvage patrols.', say: 'Something big lies out at Deep Grounds. Take your tug and look with me.', thanks: cash => `${money(cash)} at once, your share of what she finds`, once: true },
};
export const BUSY = {
  bay: 'A brass band plays on a raft in the bay', isle: 'The lighthouse opens its lamp room to visitors', shoal: 'The big herring are in, close to the shore', deep: 'The tuna are running out at Deep Grounds',
  cove: 'A film star has been seen at Palm Cay', gull: 'Gull Island holds its summer fair', coast: 'Port Verran has run out of nearly everything', salvage: 'The insurers want every old wreck checked', ocean: 'A big ship is out of service, and her freight is waiting',
};

export const RIVAL_NAME = 'Blackwater Marine';
export const RIVAL_LEVELS = { weak: 'She is weak: she comes less often and brings one boat less.', normal: 'She is as strong as usual.', strong: 'She is strong: she comes more often, brings one boat more, and takes one of your guests every morning.' };

/* ---------- cards ----------
   live(sim, card): the options as they are now, for cards whose price or count changes while they are open.
   when(sim): may this event be dealt now?   make(sim): the fields of the new card, last option = harmless default.
   why(sim, card, option): '' or the reason it cannot be chosen (cost is checked by the sim).   apply(sim, card, option, auto). */
const DAY = 1440;
const own = sim => sim.s.boats;
const opt = (label, note = '', cost = 0) => ({ label, note, cost: Math.round(cost) });
const working = (sim, b) => b && b.trip && !b.trip.helps && !b.trip.recalled && !b.trip.trouble && b.nav.st === 'work' && b.trip.workEnd > sim.s.now;
const inPort = b => b.nav.st === 'berth' && !b.trip && !b.busy;
const boatOf = (sim, card) => sim.boat(card.ctx.boat);
const gone = 'It is too late for that.', noBoat = 'None of these boats is in port now.';
const listed = (sim, c) => c.ctx.boats.map(id => sim.boat(id)).filter(b => b && b.nav.st === 'berth' && !b.busy);
const boats = n => `${n} ${n === 1 ? 'boat' : 'boats'}`, repUp = (sim, v) => `Reputation +${+sim.repGain(v).toFixed(1)}`;
const worst = sim => own(sim).reduce((a, x) => !a || x.condition < a.condition ? x : a, null);
const cash = (sim, f) => Math.round(purse(sim) * f / 10) * 10, sails = (sim, r) => own(sim).some(b => BOATS[b.type].routes.includes(r));
const good = (n, r) => `${n} more good ${n === 1 ? SINGLE[r] : PLURAL[r]} right now`;

// Both answers are worth something, each in its own coin. The last one costs nothing and is taken when nobody answers.
export const EVENTS = {
  shoal: {
    find: sim => own(sim).filter(b => b.type === 'fishing' && working(sim, b) && b.trip.workEnd - sim.s.now >= 40),
    when(sim) { return this.find(sim).length > 0; },
    make(sim) {
      const b = sim.pickOne(this.find(sim));
      return { title: 'A big shoal', text: `${b.name} sees a big shoal further out. Follow it now, or mark the place for later?`, at: { boat: b.id }, ctx: { boat: b.id }, until: b.trip.workEnd,
        options: [opt('Follow it', 'Catch +40%, one hour longer, more wear'), opt('Mark the place', good(1, b.trip.route))] };
    },
    why: (sim, c, o) => o === 0 && !working(sim, boatOf(sim, c)) ? gone : '',
    apply(sim, c, o) { const b = boatOf(sim, c); if (!b || !b.trip) return; if (o) return sim.addSea(b.trip.route, 1); b.trip.lots *= 1.4; b.trip.workEnd += 60; sim.wearBoat(b, 5); },
  },
  celebrity: {
    when: sim => sim.s.tier >= 2 && sails(sim, 'bay'),
    make: sim => ({ title: 'A famous guest', text: 'A film star wants a quiet week at your harbor. The newspaper would love to know.',
      options: [opt('A quiet week', repUp(sim, 4), cash(sim, 1)), opt('Tell the newspaper', good(2, 'bay'))] }),
    apply(sim, c, o) { if (o) sim.addSea('bay', 2); else sim.addRep(4); },
  },
  festival: {
    when: sim => sim.s.tier >= 2 && sails(sim, 'bay') && sim.forecast().every(b => b.state !== 'storm'),
    make: sim => ({ title: 'Sea festival', text: 'The town plans a sea festival and asks for your quay.',
      options: [opt('Host it', `${good(3, 'bay')}, and 2 to the lighthouse. ${repUp(sim, 2)}. Fireworks`, cash(sim, 1.5)), opt('Sell food there', `${money(cash(sim, 0.5))} now`)] }),
    apply(sim, c, o) { if (o) return sim.earn('other', cash(sim, 0.5), 'Sea festival', {}, false); sim.addSea('bay', 3); sim.addSea('isle', 2); sim.addRep(2); sim.showTonight(); },
  },
  wreck: {
    find: sim => own(sim).find(b => b.type === 'tug' && !sim.whyNotSend(b.id, 'salvage')),
    when(sim) { return !!this.find(sim); },
    make(sim) {
      const b = this.find(sim);
      return { title: 'A barge adrift', text: 'A barge is adrift near the Deep Grounds.', at: { boat: b.id }, ctx: { boat: b.id }, options: [opt(`Send ${b.name}`, 'One salvage trip at double pay'), opt('Guide the coast guard', repUp(sim, 2))] };
    },
    why: (sim, c, o) => o === 0 ? sim.whyNotSend(c.ctx.boat, 'salvage') : '',
    apply(sim, c, o) { if (o) return sim.addRep(2); sim.addMod('pay', 'salvage', 2, null, 1); sim.startTrip(boatOf(sim, c), 'salvage'); },
  },
  volunteers: {
    when: sim => own(sim).some(b => b.condition < 80),
    make(sim) {
      const b = worst(sim);
      return { title: 'Helping hands', text: 'Volunteers from the town bring brushes and paint. What shall they paint?', at: { boat: b.id }, options: [opt('Your most worn boat', 'She gains 30% condition'), opt('The quay', repUp(sim, 2))] };
    },
    apply(sim, c, o) { const b = worst(sim); if (o || !b) sim.addRep(2); else b.condition = Math.min(100, b.condition + 30); },
  },
  bulkfuel: {
    when: sim => sim.fuelPerDay() >= 150 && !sim.s.mods.some(m => m.key === 'fuelprice'),
    // The price is about half of what the fleet will save.
    make: sim => ({ title: 'A tanker in a hurry', text: `A tanker wants to be rid of her last fuel, or at least of the night. You use about ${money(sim.fuelPerDay())} of fuel a day.`,
      options: [opt('Buy the fuel', 'Fuel costs 30% less for 3 days', Math.round(sim.fuelPerDay() * 0.3 * 3 * 0.5 / 10) * 10), opt('Let her lie here tonight', `${money(cash(sim, 0.4))} now`)] }),
    apply(sim, c, o) { if (o) sim.earn('other', cash(sim, 0.4), 'A night for the tanker', {}, false); else sim.addMod('fuelprice', null, 0.7, 3 * DAY); },
  },
  school: {
    when: sim => sails(sim, 'bay') && !sim.s.mods.some(m => m.key === 'pay' && m.route === 'bay'),
    make: sim => ({ title: 'A school trip', text: 'Thirty children want to see the sea. Their school has no money.',
      options: [opt('Take them out', `${repUp(sim, 3)}. The next bay tour within 2 days pays nothing`), opt('An open day on the quay', `Their parents come too: ${good(1, 'bay')}`)] }),
    apply(sim, c, o) { if (o) return sim.addSea('bay', 1); sim.addRep(3); sim.addMod('pay', 'bay', 0, 2 * DAY, 1); },
  },
  buyer: {
    when: sim => sim.s.fish.stock >= 40,
    make: sim => ({ title: 'A hungry chef', text: 'A chef buys all your fish at 120%, or cooks a little of it for the town.', options: EVENTS.buyer.live(sim) }),
    live: sim => [opt('Sell all', `${Math.floor(sim.s.fish.stock)} lots at ${money(sim.fishPrice() * 1.2)}`), opt('Cook for the town', repUp(sim, 2))],
    why: (sim, c, o) => o === 0 && sim.s.fish.stock < 1 ? 'There is no fish left to sell.' : '',
    apply(sim, c, o) { if (o) sim.addRep(2); else sim.sellStock(1.2); },
  },
  rescue: {
    find: sim => own(sim).filter(b => working(sim, b) && b.trip.workEnd - sim.s.now >= 25),
    when(sim) { return (sim.wx().state === 'rough' || sim.wx().state === 'storm') && this.find(sim).length > 0; },
    make(sim) {
      const b = sim.pickOne(this.find(sim));
      return { title: 'A call for help', text: `A rowing boat is in trouble near ${b.name}.`, at: { boat: b.id }, ctx: { boat: b.id }, until: b.trip.workEnd,
        options: [opt('Take them aboard', `${repUp(sim, 4)}, the trip takes 90 minutes longer`), opt('Guide the coast guard', `${repUp(sim, 1)}, no time lost`)] };
    },
    why: (sim, c, o) => o === 0 && !working(sim, boatOf(sim, c)) ? gone : '',
    apply(sim, c, o) { if (o) return sim.addRep(1); boatOf(sim, c).trip.workEnd += 90; sim.addRep(4); },
  },
  mechanic: {
    find: sim => own(sim).filter(b => inPort(b) && b.condition < 99),
    when(sim) { return this.find(sim).some(b => b.condition < 70); },
    make(sim) {
      const ctx = { boats: this.find(sim).map(b => b.id) };
      return { title: 'A travelling mechanic', text: 'A travelling mechanic can work on your boats, or show your crews how it is done.', ctx, options: this.live(sim, { ctx }) };
    },
    live(sim, c) { const list = listed(sim, c).filter(b => b.condition < 99); return [opt('Work on the boats', `${boats(list.length)} in port at 60% of the repair price`, 0.6 * list.reduce((n, b) => n + sim.repairCost(b.id), 0)), opt('Teach the crews', 'Every skipper learns a little')]; },
    why: (sim, c, o) => o === 0 && !listed(sim, c).some(b => b.condition < 99) ? noBoat : '',
    costKind: 'repair',
    apply(sim, c, o) { if (o) for (const b of own(sim)) sim.learn(b, 0.6); else for (const b of listed(sim, c)) b.condition = 100; },
  },
  press: {
    when: sim => sim.s.tier >= 2 && !sim.s.mods.some(m => m.key === 'guest'),
    make: sim => ({ title: 'In the news', text: 'A journalist is writing about your harbor.', options: [opt('Show them everything', 'Tomorrow one more boat asks for a berth, and you may welcome one more', cash(sim, 1)), opt('Talk about your crews', repUp(sim, 2))] }),
    apply(sim, c, o) { if (o) sim.addRep(2); else sim.addMod('guest', null, 1, null, 1); },
  },
  charterfest: {
    when: sim => sails(sim, 'cove') && !sim.s.mods.some(m => m.key === 'pay' && m.route === 'cove'),
    make: () => ({ title: 'A company outing', text: 'A company wants your yachts for its party. They can pay more, or bring their friends.', options: [opt('Pay more', 'The next 2 charters pay half as much again'), opt('Bring your friends', good(1, 'cove'))] }),
    apply(sim, c, o) { if (o) sim.addSea('cove', 1); else sim.addMod('pay', 'cove', 1.5, null, 2); },
  },
  stray: {
    when: sim => sim.s.tier >= 2 && !!sim.freeBerth('S'),
    make: sim => ({ title: 'A boat with a leak', text: 'A sailboat has a leak and no money. Her owner is good with engines.', options: [opt('Two nights in a small berth', `${GIFTS.mend}`), opt('Tow her to Port Verran', `The insurance pays ${money(cash(sim, 0.4))}`)] }),
    why: (sim, c, o) => o === 0 && !sim.freeBerth('S') ? 'No free berth. She needs an empty small berth.' : '',
    apply(sim, c, o) { if (o) sim.earn('other', cash(sim, 0.4), 'A tow to Port Verran', {}, false); else sim.addVisitor(sim.freeBerth('S'), 'sailboat', 2).gift = 'mend'; },
  },
};

// Cards that the rules deal themselves.
export const CARDS = {
  ...EVENTS, ...STORY_CARDS,
  guest: {
    make: () => ({ title: 'A guest for the night', text: 'A sailboat asks for a berth for the night.', options: [opt('Accept', 'Pays $180 and sails in'), opt('Not tonight')], minutes: 720 }),
    why: (sim, c, o) => o === 0 && !sim.freeBerth('S') ? 'No free berth. A sailboat needs an empty small berth.' : '',
    apply(sim, c, o) {
      if (o) return;
      const v = sim.addVisitor(sim.freeBerth('S'), 'sailboat', 1); v.fee = 180;
      sim.earn('visitors', 180, 'Berth fee', { visitor: v.id });
    },
  },
  breakdown: {
    // ctx: { boat, scripted, dry }. dry: the tank is empty, so she cannot limp home and only a tug helps.
    make(sim, { boat: id, scripted, dry }) {
      const b = sim.boat(id), cost = scripted ? 100 : sim.towCost(b, dry);
      if (dry) return { kind: 'urgent', title: `${b.name} is out of fuel`, text: `${b.trip?.leak ? 'A rock has torn her tank, and it' : 'Her tank'} is empty ${sim.placeName(b)}. Only a tug can bring her home. Without money it goes on your loan.`, at: { boat: id }, ctx: { boat: id, scripted: false, dry: true }, options: [opt('Send your tug', 'Free, full pay'), opt('Hire a tug', 'She leaves in an hour, full pay', cost)] };
      return { kind: 'urgent', title: `${b.name} has broken down`, text: `Her engine has stopped ${sim.placeName(b)}. What should she do?`, at: { boat: id }, ctx: { boat: id, scripted: !!scripted },
        options: [opt('Send your tug', 'Free, full pay'), opt('Hire a tug', 'She leaves in an hour, full pay', cost), opt('Limp home', scripted ? 'Slow, half pay' : 'Slow, half pay, reputation -2')] };
    },
    tug: sim => own(sim).find(b => b.type === 'tug' && !b.mine && !sim.tows(b) && b.fuel > 0 && inPort(b) && b.condition >= 15),
    why(sim, c, o) {
      if (o !== 0 || this.tug(sim)) return '';
      if (c.ctx.dry) return own(sim).some(b => b.type === 'tug') ? 'Your tug is busy. Hire one.' : 'You have no tug yet. Hire one.';
      return own(sim).some(b => b.type === 'tug') ? 'Your tug is busy. Hire one or limp home.' : 'You have no tug yet. Hire one or limp home.';
    },
    apply(sim, c, o) {
      const b = boatOf(sim, c); if (!b || !b.trip || !b.trip.trouble) return;
      if (o === 0) sim.sendRescue(this.tug(sim), b);
      else if (o === 1 || c.ctx.dry) { b.trip.trouble = { state: 'hired', until: sim.s.now + 60, tug: null, ...(c.ctx.dry && { dry: true }) }; if (c.ctx.dry) sim._spill(); }
      else {
        b.trip.trouble = { state: 'limping', until: null, tug: null }; b.trip.workEnd = sim.s.now;
        if (b.trip.pay !== null) b.trip.pay *= 0.5; if (b.trip.lots !== null) b.trip.lots *= 0.5;
        if (!c.ctx.scripted) sim.addRep(-2);
      }
      if (c.ctx.scripted) sim.guideStepDone('trouble');
    },
  },
};

/* ---------- investments and the buyout ---------- */
export const INVEST = {
  gull: { label: 'Gull Island', tier: 3, cost: 20000, choices: {
    resort:  { label: 'Island resort', text: '1 more good private charter every day' },
    fishery: { label: 'Fishing co-op', text: '2 more good deep-sea fishing trips every day' } } },
  verran: { label: 'Port Verran', tier: 4, cost: 180000, choices: {
    freight: { label: 'Freight hub',     text: '1 more good coastal freight run every day' },
    cruise:  { label: 'Cruise partner',  text: 'Liners pay 40% more, 1 more good island crossing every day' } } },
};
export const BUYOUT = 400000;                             // price of Blackwater Marine at tier 5
