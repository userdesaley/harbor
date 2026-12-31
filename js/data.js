// All balance numbers. Money in dollars, time in game minutes unless a name says otherwise.
export const START = { money: 6000, minute: 7 * 60 + 30, rep: 20 };
export const MIN_PER_DAY = 1440, DAYLIGHT = 0.6;   // how fast the clock runs between 06:00 and 20:00, compared with the night
export const SPEEDS = [0, 1, 2, 4];
// goals = how many goals of the list a stage needs. One of the list can always be left out, so the first stage asks for 3 on Hard too.
export const DIFFICULTY = {
  relaxed:  { label: 'Relaxed',  pay: 1.15, rival: 1,   goals: 3 },
  standard: { label: 'Standard', pay: 1,    rival: 1.5, goals: 3 },
  hard:     { label: 'Hard',     pay: 0.9,  rival: 2,   goals: 4 },
};

// repair = $ per condition point, wage = factor on skipper wages, turn = minutes alongside between trips, eq = size in small-boat units.
// tank = litres: the longest trip takes about two thirds of it, and with the thirstiest skipper never more than 80% (checked in tools/bots.mjs).
export const BOATS = {
  motorboat: { label: 'Motorboat',    size: 'S', tier: 1, price: 4500,   upkeep: 40,   repair: 12,  tank: 120, wage: 1, turn: 30, routes: ['bay', 'isle'],
               blurb: 'Cheap and quick. Takes visitors around the bay.' },
  fishing:   { label: 'Fishing boat', size: 'S', tier: 1, price: 8000,   upkeep: 60,   repair: 16,  tank: 230, wage: 1, turn: 30, routes: ['shoal', 'deep'],
               blurb: 'Works day and night. The catch varies with luck and price.' },
  tug:       { label: 'Service tug',  size: 'M', tier: 3, price: 26000,  upkeep: 180,  repair: 30,  tank: 300, wage: 2, turn: 30, routes: ['salvage'],
               blurb: 'Salvage, free help for your boats, and she counts for two when you stand guard.' },
  yacht:     { label: 'Yacht',        size: 'M', tier: 3, price: 42000,  upkeep: 240,  repair: 45,  tank: 400, wage: 2, turn: 60, routes: ['cove'],
               blurb: 'Private charters for guests who pay well.' },
  ferry:     { label: 'Ferry',        size: 'L', tier: 3, price: 75000,  upkeep: 800,  repair: 90,  tank: 1000, wage: 3, turn: 90, routes: ['gull'], needs: 'terminal',
               blurb: 'Carries passengers to Gull Island. Needs a passenger terminal.' },
  cargo:     { label: 'Cargo ship',   size: 'L', tier: 4, price: 115000, upkeep: 1200, repair: 150, tank: 4400, wage: 3, turn: 90, routes: ['coast', 'ocean'],
               blurb: 'Slow, expensive and very profitable freight.' },
};
export const NAMES = {
  motorboat: ['Skipjack', 'Dragonfly', 'Tern', 'Minnow', 'Swift', 'Kittiwake', 'Zephyr', 'Plover', 'Dabchick', 'Sprat', 'Whimbrel', 'Dunlin'],
  fishing: ['Marigold', 'Old Bess', 'Petrel', 'Northern Star', 'Halcyon', 'Pilchard', 'Grey Gull', 'Constance', 'Two Brothers', 'Morning Tide', 'Provider', 'Harvest Home'],
  tug: ['Bulldog', 'Samson', 'Steadfast', 'Anvil'], yacht: ['Aurelia', 'Blue Hour', 'Serenade', 'Calypso', 'Meridian', 'Windward', 'Isolde', 'Lady Ash'],
  ferry: ['Gull Island Queen', 'Channel Rose', 'Saint Brandan', 'Lady of the Bay', 'Sea Bridge', 'Island Belle'],
  cargo: ['Ironwood', 'Cape Verran', 'Baltic Trader', 'Kestrel Bay', 'Port Amity', 'Long Reach'],
};

// work = minutes at the destination. pay is per trip; lots = catch, sold at the market price. fuel in litres.
// grow = good trips that come back every morning. far = open water, where rough sea changes what a trip brings.
export const BIG_TANK = { more: 1.5, price: 0.1 };   // the bigger tank: how much more it holds, and its cost as a share of the price of the boat
export const tankOf = b => BOATS[b.type].tank * (b.big ? BIG_TANK.more : 1);
export const FUEL_PRICE = 1;       // $ per litre
export const ROUTES = {
  bay:   { label: 'Bay tour',         dest: 'bay',   tier: 1, work: 30,   pay: 700,   fuel: 45,   wear: 4,  grow: 3, pax: true },
  isle:  { label: 'Lighthouse sights', dest: 'isle', tier: 1, work: 40,   pay: 1000,  fuel: 80,   wear: 7,  grow: 3, pax: true, far: true },
  shoal: { label: 'Inshore fishing',  dest: 'shoal', tier: 1, work: 90,   lots: [6, 12],  fuel: 70,   wear: 5,  grow: 3 },
  deep:  { label: 'Deep-sea fishing', dest: 'deep',  tier: 1, work: 240,  lots: [10, 20], fuel: 150,  wear: 12, grow: 3, far: true },
  cove:  { label: 'Private charter',  dest: 'cove',  tier: 3, work: 180,  pay: 3800,  fuel: 220,  wear: 6,  grow: 2, pax: true, far: true, big: true },
  gull:  { label: 'Island crossing',  dest: 'gull',  tier: 3, work: 70,   pay: 7500,  fuel: 650,  wear: 6,  grow: 2, pax: true, far: true, big: true },
  coast: { label: 'Coastal freight',  dest: 'coast', tier: 4, work: 480,  pay: 17500, fuel: 1900, wear: 8,  grow: 2, big: true },
  salvage: { label: 'Salvage patrol', dest: 'deep',  tier: 3, work: 120,  pay: 3800,  fuel: 160,  wear: 6,  grow: 2, far: true },
  ocean: { label: 'Ocean freight',    dest: 'ocean', tier: 4, work: 1560, pay: 39000, fuel: 2900, wear: 16, grow: 1, far: true, big: true },
};
export const PAX_HOURS = [6, 20];                       // passenger trips may leave between these hours
// Somebody asks you to steer yourself: every so many days, open for so many hours; the extra pay as a share of a small gift of this stage, by hearts, and the reputation.
export const CALL = { tier: 2, every: 4, open: 34, pay: [0.4, 0.8, 1.3, 2], rep: [0, 0.5, 1, 1.5] };
export const SEA = { max: 2, thin: 0.5, back: 0.8, more: 0.1, gift: 2, use: 0.85 };   // a place holds at most max x grow; pay when no good trip is left; the share of grow that comes back to an empty place, and how much more for every good trip that is left; what one guest adds; share of the good trips a harbor really uses
export const BUSY = { pay: 1.5, days: 2, rest: 2, tier: 2 };           // a busy place: pay of every trip there, how many days it lasts, the days of rest after it, from which stage on. It is named the morning before
export const ROUGH = { pax: 0.3, fish: 2.6, freight: 0.6 };            // pay on far routes in rough sea
// From which stage on the sea gets rough and storms come. Before that it is calm, with a cloud or some fog.
export const SKY = { rough: 3, storm: 4 };
export const STORM = { pay: 0.25, wear: 40,             // a boat caught at sea by a storm
  // Fishing boats work through it. Few others go out, so fish pays more, but one boat in three is damaged: condition she loses, and the share of a catch on board that goes over the side.
  fish: 1.3, hurt: 1 / 3, hull: [15, 30], loss: [0.2, 0.5] };
// The Great Storm. From which stage on, days until the first one and between two, the hour it comes, how long it stays and when it is worst (hours).
// The harm is a share of what the harbor earns in a day: boats 20%, guests 14%, building 10%. Together never more than half a day.
export const GALE = { tier: 4, first: 3, every: 8, hour: 18, long: 12, hit: 5, rest: 2, base: 15000,
  teams: 2, most: 3, hire: 0.08, least: 3000,          // teams you have, the most there are, and the price of one more
  boats: 0.2, wear: 25, out: [12, 36],                 // boats: condition they lose, hours out of work
  guests: 0.14, rep: { guest: 1, most: 4, lamp: 3 }, house: 0.1, part: 0.3, lamp: 0.12,
  fish: 2, hurt: 0.5 };                                // fishing in it: pay, and the share of boats that is damaged
export const FISH = { base: 90, min: 0.7, max: 1.3, drift: 0.12 };

export const DOCKS = {                                  // ids match layout.js
  s1: { label: 'Small dock 1',  tier: 1, cost: 0, hours: 0, upkeep: 60 },  s2: { label: 'Small dock 2', tier: 2, cost: 8000, hours: 4, upkeep: 60 },
  s3: { label: 'Small dock 3',  tier: 2, cost: 16000, hours: 5, upkeep: 60 },  m1: { label: 'Large dock 1', tier: 3, cost: 36000, hours: 8, upkeep: 250 },
  m2: { label: 'Large dock 2',  tier: 3, cost: 70000, hours: 9, upkeep: 250 }, q1: { label: 'Deep quay 1',  tier: 3, cost: 60000, hours: 10, upkeep: 800 },
  q2: { label: 'Deep quay 2',   tier: 4, cost: 140000, hours: 14, upkeep: 800 }, q3: { label: 'Deep quay 3',  tier: 5, cost: 280000, hours: 18, upkeep: 800 },
};

export const BUILDINGS = {
  fuel:       { label: 'Fuel station',       tier: 1, cost: [2500, 3000, 12000], hours: [2, 4, 7], staff: 40,  discount: [0.15, 0.35, 0.5], sales: [40, 70, 110] },
  workshop:   { label: 'Repair workshop',    tier: 1, cost: [5000, 5000, 12000], hours: [3, 5, 8], staff: 70,  discount: [0.15, 0.5, 0.75],  bays: [1, 2, 3] },
  office:     { label: 'Management office',  tier: 2, cost: [14000, 22000, 38000], hours: [5, 8, 12], staff: 80,  clients: [3, 3, 4], forecast: [24, 36, 48] },
  restaurant: { label: 'Restaurant',         tier: 2, cost: [14000, 20000, 50000], hours: [6, 9, 14], staff: 100, spend: [80, 140, 200], coveQ: [1, 1, 2] },
  warehouse:  { label: 'Warehouse',          tier: 3, cost: [28000, 25000, 55000], hours: [8, 11, 16], staff: 120, lots: [80, 200, 400], coastQ: [1, 1, 2], oceanQ: [0, 0, 1] },
  terminal:   { label: 'Passenger terminal', tier: 3, cost: [35000, 90000, 100000], hours: [10, 16, 22], staff: 200, gullQ: [0, 1, 2] },
  lighttower: { label: 'Harbor light',       tier: 3, cost: [80000], hours: [16], staff: 100, special: true, incidents: 0.8, rough: 0.5 },       // storms catch nobody, and rough sea takes only this share of what it takes elsewhere
  boatyard:   { label: 'Boatyard',           tier: 3, cost: [45000], hours: [14], staff: 200, special: true, buy: 0.6, resale: 0.6, refit: 0.4 },
  beachclub:  { label: 'Beach club',         tier: 3, cost: [75000], hours: [16], staff: 150, special: true, guests: 1.9 },
};
// Which plots lie right in front of a dock, and what a building there does for its berths.
export const FRONT = { m2: [0], m1: [1, 2], s3: [3], s1: [4], s2: [5], q1: [6], q2: [7], q3: [7] };
// By level: what trips from the docks in front pay (restaurant: day trips and charters, terminal: crossings, warehouse: fish and freight, office: any trip a contract asks for), and the condition boats gain there every morning.
export const HELP = { restaurant: [1.5, 1.75, 2], terminal: [2, 2.3, 2.6], warehouse: [1.5, 1.75, 2], office: [1.5, 1.75, 2], workshop: [40, 60, 80] };
export const LEVEL_TIER = [0, 2, 4];                    // extra tier needed for level 1, 2, 3
// How long the work takes is in `hours`, by level. The first fuel station belongs to the guide and is quick, and a move takes `move` minutes.
// Every trip that comes home with pay brings material for the work that is nearest its end: so many minutes less. The harbor is never closed for it: an older level goes on working.
export const BUILDING = { first: 45, move: 120, trip: 15 };
export const MOVE_COST = 0.1;

// Guests who ask for a berth in the morning. fee = $ a night, give or take `vary`, eq = size in small-boat units for what they spend on shore.
export const GUESTS = {
  fee: { S: 800, M: 2300, L: 6500 }, eq: { S: 1, M: 2.5, L: 8 }, vary: 0.25, happy: 1.5, nights: [2, 4], share: { S: 3, M: 2, L: 1 },
  asks: 1, fame: 25, picks: [0, 0, 1, 1, 2, 2],           // boats that ask every morning, and one more for every `fame` points of reputation; boats you may welcome, by tier
  wishes: ['restaurant', 'office', 'fuel', 'workshop', 'alone', null], known: 3,   // a wish the harbor can fulfil comes this much more often than another
  gifts: { S: ['bay', 'isle', 'shoal', 'price', 'mend', 'rep'], M: ['cove', 'charter', 'deep', 'price', 'learn', 'rep'], L: ['gull', 'pax', 'learn', 'rep'] },
  pay: 0.3, mend: 30, learn: 0.5, rep: 2,                // what one present is worth: extra pay, condition, experience, reputation
  name: [0.75, 0.005],                                   // guests pay more in a harbor with a good name: this, plus this for every point of reputation
};
export const JOBS = { offers: 2, slots: 3, pay: 0.45, late: 0.15, rep: 4 };   // contracts on offer in the morning, contracts at once, reward as a share of what the trips bring anyway, what being late costs: a share of the reward, and reputation
// From stage 2 clients ask every morning (two, more with an office) and only one can be chosen. Each has a character of its own.
// pay: reward as a share of what the trips bring; days: time to do it; share: how much of the good trips of those days it asks for, able: and at most how much of what your boats can sail; late and lose: what being late costs, as a share of the reward and in reputation;
// rounds: a regular comes back by himself, and this is how his reward grows; guest: one more guest asks the next morning, and one more may be welcomed.
export const PAIR = { tier: 2, clients: 2 };
export const ASKS = {
  rush:   { pay: 1.1, days: [2, 2], share: [0.5, 0.65], able: 0.5, rep: 3, late: 0.5, lose: 6 },
  steady: { pay: 0.3, days: [3, 4], share: [0.3, 0.42], able: 0.4, rep: 1, late: 0, lose: 0, rounds: [1, 1.5, 2] },
  friend: { pay: 0.1, days: [3, 5], share: [0.25, 0.36], able: 0.4, rep: 5, late: 0.15, lose: 4, guest: 1 },
};
// A client of the morning can be promised speed: the job then pays `pay` times as much, but the time is only what your boats need for it (Sim.jobTime) times something within `slack`, in whole hours, at least `least` of them and at most the part `time` of the days.
// Late costs `late` times what the safe job would have paid, and `lose` reputation; done, it brings `rep` times the reputation, and a friend `guests` guests. Offered after `after` finished jobs.
export const BOLD = { pay: 2, slack: [1.2, 1.9], least: 6, time: 0.7, late: 1, lose: 8, rep: 1.5, guests: 2, after: 3 };
// From stage 3 three people of the town have a wish each week, and one can be chosen. Done in time, their thanks helps for a week; there is no penalty.
// more: how much more than in your last 7 days they ask for (happy: guests more); least: the smallest wish; rest: days without a trip to one place; known: days that must be counted first. The thanks: extra pay, extra good trips, part of a day's income in cash, extra guests.
export const TOWN = { tier: 3, days: 7, list: 3, known: 4, more: { fish: 1.1, tours: 1.1, salvage: 1.1, happy: 1 }, least: { fish: 60, tours: 6, salvage: 3, happy: 2 }, rest: 5, thanks: { mia: 1.3, vales: 1.15, tomas: 1, rosa: 0.5, bruno: 1 } };
export const REP = { easy: 50, fade: 0.05 };             // above `easy` gains shrink towards 0 at 100, and this share of the excess is lost every day
// What a friend does for the harbor once their story is told: condition every morning for boats in port, and what guests spend on shore.
export const FRIENDS = { mia: 5, bruno: 1.25 };
// boats = how many she brings, by tier. every = days between flags, first = days after tier 2, days = how long she stays, matters and odds = half the time she wants a place worth at least 0.4 of your best one and her own guest pays 0.35 to 0.65 of what guarding would leave you, half the time a smaller place (down to 0.08 of the best one) and her guest pays 1.5 to 2.1 times as much, waits = mornings her guest asks for a berth, proud = what trips there pay more for good after she turned back, morning = share of a day's income a guard misses, turned and stayed = change of her strength,
// weak = below this she brings a boat less and comes a day later, strong = above this a day earlier, rich = with more than this many nights' fee her guest comes in a larger boat, fuel and wear = what a guard uses, as a share of the tank and in condition, tug = boats a tug counts for on guard.
export const RIVAL = { boats: [0, 0, 2, 3, 4, 4], every: 4, first: 2, days: 3, matters: [0.4, 0.08], odds: [[0.35, 0.65], [1.5, 2.1]], proud: 0.03, rich: 12, waits: 3, morning: 0.4, turned: 10, stayed: 5, strength: 50, weak: 35, strong: 65, fuel: 0.15, wear: 2, tug: 2, more: 1, draws: 1, deal: { days: 8, strength: 10, price: 0.15, step: 0.15, goal: 0.5 },
  fish: 0.75, half: 0.5, thanks: 0.25, name: 2, least: 0.06, much: 1, muchTier: 3 };
// What she may want: a place (its good trips), the fish market (fish pays only `fish` of its price as long as she stays), a guest (leaves, and you pay back the nights that are left) or a job (pays `half`). From stage muchTier on she brings `much` more boats when most is at stake. Turned back, a job pays `thanks` more and a guest speaks well of you, `name` reputation. least = not worth her while below this share of your best place.
// A deal costs this share of what is at stake, and `step` more for every deal before it; each time you turn her back one of them is forgotten. It counts as `goal` of a time she was kept away.   // more = extra boats of a strong Vivian, draws = guests she takes from you every morning

// To reach a tier you need some of its goals, see DIFFICULTY. With guests and Vivian you are fastest. Without one of them the others take a little longer, so that fishing, freight and contracts are a way up too. big = charters, crossings and freight runs, turned = Vivian turned back, built = what the harbor owns, at the price of new.
export const TIERS = [null,
  { name: 'Small Dock' },
  { name: 'Maritime Business', grant: 2500,   goals: { earned: 25000, boats: 3, jobs: 3, lots: 120 } },
  { name: 'Marina',            grant: 15000,  goals: { earned: 150000, built: 110000, lots: 850, happy: 2, jobs: 12, turned: 1 } },
  { name: 'Commercial Port',   grant: 60000,  goals: { earned: 650000, lots: 2300, happy: 7, jobs: 23, big: 30, turned: 2 } },
  { name: 'Maritime Empire',   grant: 200000, goals: { earned: 2700000, lots: 4800, happy: 16, jobs: 38, big: 140, turned: 4 } },
];
// The test of the town, by the stage it opens: when only one goal is missing, two jobs at once can take its place. Cut to what your boats can do: `work` hours of trips one after the other (at night a second look at `night` hours), and the time for it is what they need times `slack`, at least `least` hours.
// After every failed try the jobs shrink by `ease`, and the next try is possible after `wait` hours. With the share `best` of the time to spare the town gives `gift` on top.
export const EXAM = { 3: { work: 12, night: 24, slack: 1.35, least: 8, ease: 0.8, wait: 12, best: 0.25, gift: 10000, rep: 3 } };
// What boats hit out there: the chance for every trip by the level of the skipper, more on far trips and in bad weather; how much of the catch or the pay is lost, the wear, and the reputation it costs with passengers on board.
export const HIT = { chance: [0, 0.12, 0.08, 0.05, 0.03, 0.01], far: 1.25, rough: 1.5, loss: [0.15, 0.35], wear: 6, rep: 0.3,
  leak: [0.1, 0.2], hull: 14, slow: 0.65, net: 1.5, wheel: { leak: 0.12, slow: 0.8 } };
// What gets hurt depends on what she hits. rock: the tank (a share of a full one leaks out) or the hull (so much more wear). log: the propeller (home at this pace) or a fishing net (work takes so much longer). crate: the load or the fares.
// A full tank is always enough, even after a leak. wheel: the same for a boat you steer, for every hit.
// Boats you steer yourself: what the hearts that are left (0 to 3) do to the pay, and what a storm leaves of it.
export const HELM = { hearts: [-0.3, -0.2, -0.1, 0.1], storm: 0.5 };
// Towing: a share of the price of the boat, at least so much, and how much dearer it is with an empty tank.
export const TOW = { share: 0.04, least: 250, dry: 1.5 };
// Service contracts: the crew refuels or repairs your boats by itself for some days, then the contract runs out. You still pay for fuel and repairs. share = of what the harbor earns in as many days, fleet = at least so much of the price of your boats, time = how long the work takes compared with doing it yourself, needs = the building that does the work.
// The cleaning contract is a company with boats of its own: it needs no building and costs so much for each of your boats, at least cleanLeast.
export const SERVICE = { tier: 2, days: 7, share: 0.035, fleet: 0.08, least: 1500, time: 0.5, fill: 0.9, needs: { fuel: 'fuel', repair: 'workshop', sea: null }, clean: 250, cleanLeast: 800 };
export const LOAN = { offer: [0, 5000, 15000, 60000, 200000, 400000], cost: 1.2, parts: 10 };   // one at a time: get the offer, pay it back x cost in equal parts, one every morning
export const SKILL = { pay: 0.03, pace: 0.02, risk: 0.9 };                 // what every skipper level above the first adds to the pay of a trip and to her speed, and the breakdowns that are left
// The Night of Lights (js/lights.js), the opening of the Grand Harbor: hours ahead the news comes at least, the hour the fog comes, after how many hours it moves and how long it stays.
// need = lights of a group and more = what the fog adds at midnight, as shares of your boats and one; alone = Vivian without a company. A finished story brings one light more.
// The cruise ships pay a share of a day, the fishing families show you how to catch more, Vivian grows weaker and keeps away for some days. broken = reputation for leaving a group at midnight.
export const LIGHTS = { ahead: 10, hour: 20, turn: 4, long: 6, need: { cruise: 0.45, fish: 0.36, vivian: 0.27 }, alone: 0.12, more: 0.5, cash: 0.6, fish: 0.05, weaker: 25, away: 7, rep: 3, broken: 3 };
export const FINALE = { label: 'The Grand Harbor', stage: 300000, stages: 4, contracts: 5, minutes: 720 };
