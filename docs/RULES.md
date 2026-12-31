# Harbor: complete rules, for review

Harbor is a 3D harbor management game that runs in the browser (Three.js). It is for one player, in English and Hebrew. This document describes the version of 27 December 2026. The numbers are taken from the game's code and are for the Standard difficulty unless stated otherwise.

## 1. The idea

You inherit a broken harbor, one bad boat and a debt. You sail the first trips yourself, hire a skipper, and then manage: you send boats, build, welcome guests, take contracts and deal with a rival. There are five stages, then a final project called the Grand Harbor.

**Design goals**
- A strategy game that makes you think, but stays light and fun.
- Every feature must have a clear purpose.
- Starting from nothing and growing is the emotional core.
- Characters, stories and surprises matter.
- You steer a boat only in the beginning.

**The basic loop**
1. At 06:00 a new day begins and the clock runs on. Guests who ask for a berth lie outside the breakwater; choose their berths under Contracts, Guests, or press one. The "Today" page only sums up: what yesterday brought and what this day has.
2. You make a few choices and start the day.
3. Boats sail, earn money, use fuel and wear out.
4. You spend the money on boats, docks and buildings.
5. You reach any 3 goals (4 on Hard) and move up a stage.

## 2. Time

- At 1x speed, one real second is 1.8 game minutes between 06:00 and 20:00 and 3 at night. A day takes about 11 real minutes, nearly 8 of them in daylight. The first days on Sandpiper keep the faster pace. Speeds: pause, 1x, 2x, 4x. Nights can be set to pass faster.
- **Skip to morning**: from 20:00 on, when all your boats are in port, the clock can run to 06:00 in a few seconds, whether the boats have orders or not. Boats on Repeat go on with their orders meanwhile. It stops for an urgent card or one that runs out before the morning, and you first have to answer Vivian if she comes before then.
- The clock stops while a dialog is open or an urgent card waits for an answer.
- Passenger trips may leave only from 06:00 to 20:00. Fishing, freight and salvage also go at night.

## 3. The beginning, "From nothing"

You start with $60, an $8,000 debt, reputation 10 and the boat Sandpiper at 35% condition. You steer her yourself.

| Step | Cost |
|---|---|
| Pump out the water | free |
| Repair the first plank | $40 |
| Take the girl Mia to see the lighthouse | you steer |
| Earn $300 with your own trips | you steer |
| Repair the lamp | $150 |
| Finish the dock | $350 |
| Pay the bank | $1,000 |
| Hire Nell as skipper | $300 |

- Trips are a bay tour, fishing (stop in a ring until the net is full) and, later, a longer lighthouse trip. There are no hearts yet: Tomas only comments on a hit, and the pay stays the same. Being towed home halves the pay.
- After Mia's trip the tank is almost empty: you refuel (the first tank is free). After the first $300 you repair. From then on you pay for what you fill in, as far as your money goes, and repairs cost 15% of the usual price. The panel shows what the boat waits for and when she can leave.
- The story goes one way. At every moment only one kind of thing works: refuel, repair, the job of the step, a trip, or sleep. The job of a step comes as soon as it can be paid, and then no trip and no sleep is possible before it is done. A boat below 60% is repaired, and one with too little fuel is refuelled, before she sails again. After the first $300 the repair always leaves $150, so the lamp burns the same evening. You can sleep from 20:00.
- Only a hard hit costs a heart. Sliding along something or touching your own dock gently does not.
- If you miss the bank's date, you get three more days.
- After Nell is hired, the town gives you $5,000, the remaining $7,000 of debt becomes a loan of $350 a day for 20 days, and steering ends for good. Nell has filled the tank.
- The beginning can be skipped. You then start with $6,000, reputation 20 and no debt.
- Nine short guided steps then teach the management game: send a boat, build the fuel station, get paid, look after her, welcome a guest, take a job, get her ready and send her again with one press, buy a fishing boat, help a boat that broke down. After the sixth the harbor authority pays $3,000.

### What is taught, and when

Nothing in the guide holds anybody up. A step asks for one press at a time, and the thing itself is marked, not a button that leads to it: the screen goes dark, only that and the words of the step stay bright, and an arrow says what to press. If a boat cannot be seen from here, "Show" brings the view to her and marks her. Every mark of the guide looks like this, also those for things to look at. A press beside it takes the dark away for six seconds, and for good when it was only something to look at. The days of the ruined harbor have no marks at all: what makes sense now is blue. Nobody walks on the old dock before it is finished. While the boats are out there is nothing to press, so the box shows something to look at, at most two for each trip. Then a button runs the clock until a boat is back, and at night until the morning. While the guide runs, nothing goes wrong by chance: no hits and no breakdowns except the one it teaches. From the first morning until the guide is over (or skipped, or stage 2 is reached) the weather stays calm, stories, events, sights and finds wait, and no message comes that has nothing to do with the step. Real weather returns within about 12 to 18 hours after that, the first story after 16 hours at the earliest. The second boat is a fishing boat ($8,000), because she sails at night too; no other boat can be bought before her. The two jobs on offer in the guide need two trips each and pay $1,200 and $1,500, so the money for her and a skipper is there when the first job is done. When the guide is over the clients ask for what the harbor can do at its stage. If money is still missing at 06:00, the harbor authority adds it, up to $3,000.

| When | What |
|---|---|
| The beginning, 8 steps | Steering, hits, docking, fuel, repair, debt, hiring a skipper |
| The guide, 9 steps | Trips and good trips, pay, buildings and plots, fuel and repair, guests, contracts, "Refuel and send", a second boat, breakdowns |
| While the first boats are out | Following a boat, the speed of the clock, the map, looking around, the weather and the Today page, the goals |
| After the guide, one line from Tomas | How good trips grow back, storms, rough sea, what is paid at 06:00, stars, choosing a skipper, fish, friends |
| Stage 2, one line each | Guests outside, clients, Vivian, a second dock, the office, Repeat, buildings in front of a dock, reputation, service contracts, the clean sea, refits |
| Stage 3 and later, one line each | Wishes of the town, investments, the warehouse, Port Verran, the Grand Harbor, buying out Vivian |
| Any time, under Settings, Help | All of it again: 32 subjects in a few words each. Most have a button that opens the page and marks the thing itself |

The lines come when their subject first matters, at most one every four hours of the game and never beside an open card. Only what cannot wait is said at once.

### One thing at a time

News do not all arrive at once, although much happens at 06:00. What cannot wait is shown at once: a boat in trouble, a storm warning, and every answer to something you have pressed. Everything else waits for a quiet moment, first the result of yesterday, then what matters most, 12 to 22 seconds apart. Of several news about the same thing only the latest is told. Stories and events come the same way, one after the other, and their time is long enough for it. On a phone a card that nobody answers folds into one line after 25 seconds.

When nothing has happened for 40 seconds, the harbor does something small by itself: somebody in sight says a line, a fish jumps, or two boats greet each other. None of it waits for an answer. The lines can be switched off under Settings, Play. All the time some gulls go along with a fishing boat that brings her catch home, people on the quay wave at boats with passengers, and the church strikes at eight, at noon and at six.

## 4. Stages and goals

You need **any 3** goals from the list to reach a stage. On Hard you need **any 4** from stage 3 on. Totals count from the start of the game.

| Stage | Earned | Other goals | Grant |
|---|---|---|---|
| 1 Small Dock | start | | |
| 2 Maritime Business | $25,000 | 3 boats, 3 contracts, 120 lots of fish | $2,500 |
| 3 Marina | $150,000 | $110,000 built and bought, 850 lots, 2 happy guests, 12 contracts, Vivian kept away once | $15,000 |
| 4 Commercial Port | $650,000 | 2,300 lots, 7 happy guests, 23 contracts, 30 big trips, Vivian kept away twice | $60,000 |
| 5 Maritime Empire | $2,700,000 | 4,800 lots, 16 happy guests, 38 contracts, 140 big trips, Vivian kept away 4 times | $200,000 |

**Built and bought** counts what stands and lies in your harbor at the price of new: docks, buildings with their levels, boats and refits. What you sell or pull down counts no more.

**The test of the town** (for the Marina): when only one goal is missing, the town offers two jobs at once, one for the motorboats and one for the fishing boats, cut to what your boats can do in about 12 hours. The time is a third more than they need. Done in time, the harbor moves up at once and the missing goal is not needed. With a quarter of the time to spare there are $10,000 more. A failed test costs nothing, the next one is a fifth smaller and possible 12 hours later. No test starts before a storm.

Big trips are private charters, island crossings and freight runs.

**The end:** at stage 5 you build the Grand Harbor in 4 parts. Each costs $300,000 and takes 12 hours. The last part also needs 5 contracts finished during stage 5. Then comes the opening.

**The Night of Lights** (numbers in `LIGHTS`, rules in `js/lights.js`) happens once, at 20:00, at least 10 hours after the last part is ready. Fog lies on the coast until 02:00, and three groups of ships need lights to find the way in. Harbors that were finished before this night existed get it too.
- Your lights: one for each boat with a skipper, and one for each person whose story has reached the fourth chapter. All crewed boats are lights from 20:00 to 02:00 and do no other work.
- What a group needs is a share of your boats plus one: cruise ships 45%, fishing families 36%, Vivian 27%. If you have bought her company, she comes alone and needs 12%. So there is enough for about two groups. A group gets all its lights or none.
- You choose until 20:00. At midnight the fog moves over one group you lead, and it needs 50% more (of your boats plus one, like the shares above). If enough lights are free, they go there by themselves. If not, that group has lost its lights, and you choose again until 02:00.
- Leaving a group that you led at 20:00 costs 3 points of reputation. If you choose nothing, Tomas chooses. At 02:00 he also uses the lights that are left.
- **Cruise ships** pay 60% of a day's income. **Fishing families:** fish trips bring 5% more, for good. **Vivian** leaves at once, keeps away for 7 days and loses 25 strength; without a company she brings 3 points of reputation instead. Groups without lights wait outside and come in the morning. Nothing is lost.
- Then the story ends with 10 points of reputation, but you can play on. The Great Storm and Vivian wait while the night is on its way.

The ships you lead sail in from 00:45 on. When the night is over there are fireworks. Until they end, the night does not run fast by itself.

## 5. Boats

| Boat | Berth | Stage | Price | Upkeep a day | Repair per 1% | Trips |
|---|---|---|---|---|---|---|
| Motorboat | small | 1 | $4,500 | $40 | $12 | bay tour, lighthouse |
| Fishing boat | small | 1 | $8,000 | $60 | $16 | inshore, deep-sea |
| Service tug | large | 3 | $26,000 | $180 | $30 | salvage |
| Yacht | large | 3 | $42,000 | $240 | $45 | private charter |
| Ferry | deep | 3 | $75,000 | $800 | $90 | island crossing (needs a terminal) |
| Cargo ship | deep | 4 | $115,000 | $1,200 | $150 | coastal, ocean |

- A boat is sent once by hand. With a **management office** she can also be set on **Repeat**, and then sails by herself. Fuel and repairs stay your job: without fuel, or below 60% condition (you can change that limit), she waits for you. A boat that stands guard still fills up by herself.
- **Service contracts** (from stage 2, bought under Contracts) do that job for 7 days and then run out: the fuel contract needs a fuel station, the repair contract a workshop. Each costs 3.5% of what the harbor earns in a week, but at least 8% of the price of your boats and $1,500. While they run, every boat with a skipper that lies at the dock is refuelled below 90% and repaired below her limit (60% unless you change it), with or without the management office and Repeat, in half the time. Boats on Repeat refuel when the next trip needs it or while they wait. Fuel and repairs are paid as usual. You are told a day before the end.
- The **sea cleaning contract** (from stage 2, 7 days, no building needed) costs $250 for each of your boats, at least $800. While it runs, the company's cleaning boats are out at sea and all rocks, logs and crates are gone: skippers hit nothing, and neither do you at the wheel. When it ends they are back at once; only a trip that you are steering at that moment ends in clean water.
- Busy place, from stage 2: one place pays 50% more for two days, for every trip that leaves there. You are told the morning before. A place still holds only its limited number of good trips, so the page says how many are worth leaving for the next day. After a busy place come two mornings without extra pay; the next place is named on the second. Never the same place twice in a row, never where Vivian is or will be.
- "Either trip" lets a boat with two trips take the first while there are good trips to spare, otherwise the second.
- A tug also rescues your broken-down boats for free and counts as two boats when guarding.
- Selling a boat brings at most 60% of her price, less if she is worn.
- One improvement per boat, at 25% of her price: **engine** (trips 15% shorter), **hull** (40% less wear and fewer breakdowns, safe from storms) or **comfort** (20% more pay).

## 6. Trips

"Time" is a typical round trip in calm weather with a level 1 skipper. It changes with the berth.

| Trip | Stage | Pay | Fuel | Wear | New good trips a day | Time | Far out |
|---|---|---|---|---|---|---|---|
| Bay tour | 1 | $700 | $45 | 4% | 3 | 4 h | no |
| Lighthouse sights | 1 | $1,000 | $80 | 7% | 3 | 5.5 h | yes |
| Inshore fishing | 1 | 6 to 12 lots | $70 | 5% | 3 | 6.5 h | no |
| Deep-sea fishing | 1 | 10 to 20 lots | $150 | 12% | 3 | 12 h | yes |
| Private charter | 3 | $3,800 | $220 | 6% | 2 | 10 h | yes |
| Island crossing | 3 | $7,500 | $650 | 6% | 2 | 10.5 h | yes |
| Salvage patrol | 3 | $3,800 | $160 | 6% | 2 | 11 h | yes |
| Coastal freight | 4 | $17,500 | $1,900 | 8% | 2 | 21 h | no |
| Ocean freight | 4 | $39,000 | $2,900 | 16% | 1 | 39 h | yes |

**Good trips (the central resource)**
- Each place holds a number of good trips, shown as yellow dots and as yellow buoys at sea. Each trip uses one.
- When none is left, a trip pays **half**.
- Every morning new ones come, up to twice the daily number. An emptied place gets 80% of the daily number back, and 10% more for every good trip that was left (rounded).
- Boats on Repeat take every good trip. When the good trips of a place are used up, the first boat there asks once a day what to do: another trip at full pay, go on for half pay, or wait for 06:00. The answer holds for that place until the morning. In Fleet you can set one answer for good.
- Trips that a contract asks for always pay in full.

**Fish:** a lot sells for about $90. The price moves daily between $63 and $117. Without a warehouse, fish is sold at once.

## 7. Weather

| Weather | Share of periods | Effect |
|---|---|---|
| Calm | 47% | none |
| Rough | 32% | double wear, more breakdowns, and different pay far out |
| Storm | 15% | triple wear, most breakdowns, passenger boats stay in port, fishing boats work at a risk, others at sea are caught |
| Fog | 6% | trips take about 30% longer, more breakdowns |

- **Rough sea, far trips only:** passenger trips pay 30%, salvage and ocean freight 60%, deep-sea fishing **260%**.
- **By stage:** rough sea comes from stage 3 on, storms from stage 4 on (`SKY`). Before that these days are calm, so the shares above hold from stage 4.
- **Storm, fishing boats:** they work on and fish pays **130%**, near and far. One boat in three is damaged: 15 to 30% condition, and 20 to 50% of a catch on board is lost.
- **Storm, all other boats:** a boat caught at sea keeps 25% of her pay and loses 40% condition.
- **The Great Storm** (numbers in `GALE`, rules in `js/gale.js`) comes to the harbor itself, from stage 4 on: the first at 18:00 about four days after stage 4 begins, then about every nine days. It lasts until 06:00 and takes the place of the ordinary storms around it. It waits a day when Vivian is on her way, a story or a test of the town is open, or another storm is near, and none of these begins while it is on its way. The night does not run fast by itself between 22:00 and midnight, so that nobody misses the worst hours.
  - Tomas warns you exactly one day before. Three or four things are in danger: a dock with your boats, a dock with guests, one building, and the old lamp. You have **two teams**, and each protects one thing. A third one costs 8% of a day's income, at least $3,000; with the harbor light it is free. There are never more than three. You may change everything until 18:00. A free team goes to the dearest thing that is left.
  - At 23:00 what nobody protects is hit. **Boats:** condition -25% and 12 to 36 hours out of work, together at most 20% of a day's income. Boats with a stronger hull or a skipper who is a storm hand are safe, and so is a boat that is not there. **Guests:** they leave at 06:00 and get back the nights they do not stay, at most 14% of a day, and reputation falls by 1 for each, at most 4. **Building:** it does nothing until you repair it, for at most 10% of a day; office and terminal are never hit. **Lamp:** without a team nothing is lost. With one a lost boat comes in and brings 12% of a day and 3 points of reputation.
  - Fishing boats may be sent out: fish pays 200%, and one boat in two is damaged. The harbor light does not keep boats at sea safe in this storm.
- Boats on Repeat stay in port if a certain storm would catch them. Boats at sea can be recalled: a boat brings home what she has earned until then, at least 30% of her pay.
- The forecast is certain until the next 06:00, or for 12 hours if that is longer. Beyond that a management office shows forecasts marked "maybe", which are right about 80% of the time.

## 8. Condition, breakdowns and skippers

- Breakdown risk per trip is 1% in calm weather, 5% in fog, 8% in rough sea and 12% in a storm. Each point of condition below 60% adds 1 percentage point. There are none in the first two days, and none by chance while the guide runs.
- After a breakdown you choose: your own tug (free, full pay), a hired tug (4% of the boat's price, at least $250, full pay) or limping home (half pay, reputation -2). You can set a standing answer.
- The tug that helps can be seen, a hired one too: she comes to the boat, takes her on a rope and leads her in at 65% of the usual speed. Your own tug is free again when that boat is home. At the wheel the tug fetches you as well; you may skip the way to the dock.
- A trip carries a warning only when the boat cannot sail: she needs fuel (empty tank) or a repair (condition below 15%). Before that, fuel and condition are only marked as low.
- Skippers have levels 1 to 5 and learn by sailing. Each level above the first gives 3% more pay, 2% less time and 10% fewer breakdowns.
- Wages are $100 a day at level 1 and $260 at level 5. They are doubled for tugs and yachts and tripled for ferries and cargo ships.
- Every skipper has one strong side: half the breakdowns, 20% less fuel, 12% more from passengers, 18% more fish, 25% less wear, or safe from storms.
- And one weak side: trips 8% longer, 15% more fuel, passengers pay 8% less, 10% less fish, 20% more wear, 40% more breakdowns, or 20% more wages. The two never contradict each other: a steady or careful skipper is never careless or rough, a thrifty one never wastes fuel.
- **A boat you buy has no skipper.** You steer a small one yourself (Take the wheel), and every heart you lose costs part of the pay; three hearts bring 10% more. When the third heart is gone a tug brings her home by itself. You pay for it, or your own tug does it, and you are paid for the trip only if you had already been at your place. Tugs, yachts, ferries and cargo ships stay in port until you hire somebody. The rest of the harbor goes on while you steer.
- **One boat after the other**: after the guide, the boat that waits for you stands in the line at the bottom (at the top on a wide screen), with what she has just brought home, the trip she would make next, and one button. It repairs her when she is below her limit, fills the tank when the trip needs it, and sends her there. You press it for every trip, and it costs what the single steps cost. A press on her name offers another trip, the arrow the next boat.
  - Only boats that can leave now for full pay stand there: not at night with passengers, not when no good trip is left, and not when a storm would surely catch them. The trip offered is one that a contract still needs, otherwise the one she made last, or the best paid one that is open.
  - The view then moves on to the next boat that waits, and back to where it was when nobody waits any more. A touch of the harbor stops that, and Settings, Play switches it off.
  - The same button stands at the top of the panel of a boat.
- **Sail along**: while everybody is out and nothing waits for you, a button takes the view out to sea with one of the boats. The skipper says something now and then. The view comes back when she lies at the dock, or when you press Back to the harbor.
- **Motorboats are quick**: a whole trip takes them half the time it would take otherwise, about 2 hours for the bay tour and 2 hours 45 minutes to the lighthouse. Pay, fuel and wear of a trip stay the same. When one is damaged or towed, she loses her speed.
- **Tanks**: motorboat 120 L, fishing boat 230, service tug 300, yacht 400, ferry 1,000, cargo ship 4,400. The longest trip takes about two thirds of a full tank, and at most 80% with the thirstiest skipper. Every trip shows what it takes. Fuel is marked as low when it is not enough for the trip she is on, for the trips she repeats, or for even her shortest trip.
- **Bigger tank**: a refit for 10% of the price of the boat (cheaper with a boatyard). It takes 6 hours, holds 50% more fuel for good, and does not take the place of the engine, hull or comfort refit.
- The gauges of a boat move all the time: fuel and condition fall on the way out, at work and on the way home, and rise while she refuels or is in repair.
- **Low fuel**: a boat may leave without enough for the whole trip; the fuel is only marked as low. Then she runs dry out there, says that she is out of fuel, and only a tug can bring her home, for 1.5 times the usual price. Without money it goes on the loan. Boats on Repeat never leave like that.
- **Rocks, floating logs and lost crates** lie out at sea, new ones every day. You can steer around them. A skipper hits something on 12% of the trips at level 1, and 8, 5, 3 and 1% at the levels above; more on far trips and in rough weather. Every hit costs 6% condition and, with passengers, a little reputation. What else is hurt depends on the obstacle:
  - Rock: a leak (10 to 20% of a full tank is gone) or a damaged hull (14% more condition). If the rest of the fuel is too little for the way home, she runs dry and needs a tug. A full tank is always enough. A trip with less than that reserve is marked "no reserve".
  - Log: a bent propeller (she comes home at 65% speed) or, on a fishing boat, a torn net (fishing takes half as long again).
  - Crate: 15 to 35% of the catch, the freight or the fares.
  - At the wheel a motorboat reaches 47 knots, a fishing boat 33 and a sailing boat 31, in the harbor as well as outside.
  - At the wheel: a rock costs 12% of a full tank, a log 20% of your top speed until you are home, and every hit a heart.
- Three new skippers look for work every morning. Hiring one costs five days of their wages.

## 9. Docks

| Dock | Berths | Stage | Price | Upkeep a day | Building plots in front |
|---|---|---|---|---|---|
| Small dock 1 | 4 small | 1 | owned | $60 | plot 5 |
| Small dock 2 | 4 small | 2 | $8,000 | $60 | plot 6 |
| Small dock 3 | 4 small | 2 | $16,000 | $60 | plot 4 |
| Large dock 1 | 4 large | 3 | $36,000 | $250 | plots 2 and 3 |
| Large dock 2 | 4 large | 3 | $70,000 | $250 | plot 1 |
| Deep quay 1 | 2 deep | 3 | $60,000 | $800 | plot 7 |
| Deep quay 2 | 2 deep | 4 | $140,000 | $800 | plot 8 |
| Deep quay 3 | 2 deep | 5 | $280,000 | $800 | plot 8 |

Your boats and your guests share the same 26 berths. Moving a boat to another berth is free.

## 10. Buildings

There are 8 plots and one of each building. A building helps the whole harbor a little and **the dock in front of it** a lot. Level 2 needs stage 2 and level 3 needs stage 4.

| Building | Stage | Price, levels 1 / 2 / 3 | Whole harbor | Dock in front |
|---|---|---|---|---|
| Fuel station | 1 | $2,500 / 3,000 / 12,000 | fuel 15 / 35 / 50% cheaper, guests spend $40 / 70 / 110 a day | free fuel |
| Repair workshop | 1 | $5,000 / 5,000 / 12,000 | repairs 15 / 50 / 75% cheaper and twice as fast, 1 / 2 / 3 at once | +40 / 60 / 80% condition every morning |
| Management office | 2 | $14,000 / 22,000 / 38,000 | 3 / 3 / 4 clients to choose from every morning (2 without), forecast 24 / 36 / 48 h | contract trips pay +50 / 75 / 100% |
| Restaurant | 2 | $14,000 / 20,000 / 50,000 | guests spend $80 / 140 / 200 a day, 1 / 1 / 2 more charters a day | day trips and charters +50 / 75 / 100% |
| Warehouse | 3 | $28,000 / 25,000 / 55,000 | stores 80 / 200 / 400 lots, 1 / 1 / 2 more coastal runs, 1 more ocean run at level 3 | fish and freight +50 / 75 / 100% |
| Passenger terminal | 3 | $35,000 / 90,000 / 100,000 | allows ferries and cruise ships, 0 / 1 / 2 more crossings | island crossings +100 / 130 / 160% |

**Special buildings:** from stage 3, only one of these at a time. They work on any plot.

| Special building | Price | Effect |
|---|---|---|
| Harbor light | $80,000 | no storm catches your boats, 20% fewer breakdowns, passenger trips and freight lose only half as much in rough sea |
| Boatyard | $45,000 | new boats 40% cheaper, improvements 60% cheaper |
| Beach club | $75,000 | guests pay and spend 90% more |

- **How long building takes**, in hours of the game, by level: fuel station 2 / 4 / 7 (the first one, in the guide, 45 minutes), workshop 3 / 5 / 8, office 5 / 8 / 12, restaurant 6 / 9 / 14, warehouse 8 / 11 / 16, terminal 10 / 16 / 22, boatyard 14, harbor light and beach club 16. A move takes 2 hours. Docks: small 4 and 5, large 8 and 9, deep quays 10, 14 and 18.
- **Trips bring material:** every paid trip that comes home takes 15 minutes off the work that is nearest its end.
- While a building is raised to the next level, the old level goes on working. Several things can be built at once.
- Every building costs staff money each day, and more at higher levels.
- Moving a building costs 10% of what you spent on it. Demolishing returns half.

**Investments:**
- Gull Island (stage 3, $20,000): 1 more charter a day **or** 2 more deep-sea trips a day.
- Port Verran (stage 4, $180,000): 1 more coastal run a day **or** cruise ships pay 40% more and 1 more crossing a day.

## 11. Guests

- From stage 2, boats ask for a berth each morning: one, plus one for every 25 reputation. You may welcome 1 a day, and 2 from stage 4.
- They stay 2 to 4 nights and pay everything on arrival. Per night this is about $800 (small), $2,300 (large) or $6,500 (cruise ship). It varies by 25% and rises with reputation.
- While a guest stays, your own boats cannot use that berth.
- Most guests have a wish: a dock in front of a certain building, or a dock without other guests. A guest who gets the wish pays **50% more** and counts as a happy guest.
- Each guest brings a present. Most last while the guest stays: 2 more good trips a day at one place, 30% more for fish, charters or passenger trips, 30% condition a day for your worst boat, or lessons for skippers. Another present is 2 reputation, once.
- "Let Tomas choose" does it automatically, but ignores wishes.

## 12. Vivian Black, the rival

She appears at stage 2. About every 4 days she names in the morning what she wants, and comes for it at **noon the next day**. The first time it is always a place.

| She wants | If nobody stops her | If your guard turns her back |
|---|---|---|
| A place | It has no good trips for 3 days, so trips there pay half | Trips there pay 3% more for good |
| The fish market | Your fish brings 25% less for 3 days | Trips to that fishing place pay 3% more for good |
| One of your guests | The guest leaves, and you pay back the nights that are left | 2 more reputation |
| The client of a job you have | The job pays half | The job pays 25% more |

If you finish the job before she comes, she stays at home, and that counts as kept away.

**Stand guard** with 2 boats at stage 2, 3 at stage 3 and 4 at stages 4 and 5, one more from stage 3 on when most is at stake (a tug counts for 2):
- The guards earn nothing that morning.
- If there are enough of them, she turns back. You gain 1 reputation, it counts as a goal, and she loses 10 strength.
- If there are too few, she gets what she wants anyway.

**Let her come** (also what happens if you do nothing):
- She gets what she wants and 5 strength.
- The next day one of her guests asks you for a berth, on 3 mornings. The guest does not use up your daily choice and brings 2 reputation.
- The fee is set to be either clearly lower (35 to 65%) or clearly higher (150 to 210%) than the net gain from guarding. The page shows both sides in dollars.

**Make a deal:**
- You keep everything without guards, she keeps away for 8 days, and it counts **half** for the "Vivian kept away" goal.
- It costs 15% of what is at stake, and 15% more for every deal before it. Each time you turn her back, one earlier deal is forgotten.
- She gains 10 strength, and keeps growing while she is away.
- When she is strong, she makes no deal. You have to turn her back first.
- You can change your answer until she arrives.

**Strength** starts at 50 and grows by 1.5 a day on Standard. What it does:

| Strength | What changes |
|---|---|
| Below 35, weak | She comes a day later, with one boat less |
| 35 to 65, normal | Nothing |
| Above 65, strong | She comes a day sooner, usually with one boat more, and one guest less asks you for a berth every morning |

At stage 5, when her strength is 20 or less, you can buy her company for $400,000. She is then gone, and every place gets 1 more good trip a day.

## 13. Contracts

- A contract asks for a number of certain trips, or lots of fish, within 2 to 5 days. The reward is paid **on top of** the trips. You can run 3 contracts at once.
- Stage 1: up to 2 offers are open. The reward is 45% of what the trips normally earn, and 2 to 4 reputation. You may take both.
- From stage 2: two clients ask every morning, and you can take **only one**. The other goes to another harbor. All offers end the next morning.
  - **In a hurry:** 2 days, 110% of what its trips normally earn, 3 reputation. Being late costs half the reward and 6 reputation.
  - **A regular:** comes three times and pays 30, 45 and 60%, 1 reputation each time. He counts as one finished contract, at the end. Being late costs nothing, but he does not come back. He keeps one of your 3 places as long as he comes.
  - **A friend:** 10%, 5 reputation, and on the morning after you finish, one more boat asks for a berth and you may welcome one more guest. That is worth nothing without a free berth.
  - The clients of one morning have different characters as far as possible. With an office 3 clients ask (4 at level 3), and you still take one.
- Otherwise being late or dropping one costs 15% of the reward and 4 reputation. This is free until you have finished 3 contracts.
- **Safe or bold** (`BOLD`): after 3 finished contracts the jobs of the morning come in two versions.
  - Bold pays twice as much and brings 1.5 times the reputation; a friend brings 2 guests.
  - The time is what your boats need for the job when they do nothing else (`Sim.jobTime`), times something between 1.2 and 1.9, in whole hours: at least 6 hours, at most 70% of the days of the safe version. If your boats need longer than that, there is no bold version.
  - Being late or dropping it costs as much as the safe version would have paid, and 8 reputation, also with a regular. A regular who was promised speed gets a new time for each of his visits.
  - The card says how long your boats need. When half of the time is over and your boats are behind, you are told once.
  - Computer players who always take the bold version finish 4 of 5 (in stage 2 two of three) and do not grow faster than those who choose with care.
- The number of contracts in a row that were in time is counted, and the longest one is kept with the dearest trip and the best day (`records`).
- When a boat that can do the job lies at the dock, the view goes to her, with that trip ready in the line at the bottom. For 10 seconds after taking a job, "Undo" gives it back for free, and all clients of the morning are there again.
- "Send boats on this job" sets suitable boats on Repeat for it.

### The wishes of the town (from stage 3)

Every 7 days, at 06:00, three people of the town have a wish. You choose one under Contracts and have the rest of that week to do it. You cannot change it. There is no penalty if you do not manage it. The thanks comes as soon as it is done. A person you chose does not come again the week after.

| Who | Wish | Thanks |
|---|---|---|
| Bruno | 10% more fish than in your last 7 days | For a week: one more guest asks every morning, and you may welcome one more |
| Mia | 10% more passenger trips than in your last 7 days | For a week: fishing boats catch 30% more |
| Henry and Odette Vale | One more happy guest than in your last 7 days | For a week: passenger trips pay 15% more |
| Tomas | Do not sail one named kind of trip for 5 days | For a week: one more good trip every morning at every place, except for freight and salvage |
| Rosa | 10% more salvage patrols than in your last 7 days | About half a day's income at once |

- Only wishes your boats can do are offered. Your number of the last week stands beside the wish. The smallest wishes are 60 lots, 6 passenger trips, 3 patrols and 2 guests.
- Boats on Repeat do not sail the trip that Tomas named, and no new client asks for it. If you send a boat on it yourself, that day does not count.
- In an older save the wishes start after the game has counted 4 days.

## 14. Money and reputation

- Wages, upkeep and staff are paid at 06:00.
- **Loan:** one at a time. $5,000 / 15,000 / 60,000 / 200,000 / 400,000 by stage. You pay back 120% in 10 daily parts.
- **You cannot lose.** There is an overdraft of one day's costs plus $500, and costs beyond it become debt. If you have no boat and cannot afford one, the harbor authority lends you a motorboat for 5 days, at a cost of 5 reputation.
- **Reputation** runs from 5 to 100. It rises through trips, contracts, guests and stories. Above 50 it grows more slowly and fades by 5% of the excess each day. It is shown as stars. Tomas explains them after the first finished contract, a message says when and why reputation is lost, and a press on the stars lists what raises and lowers it.

## 15. People and surprises

- Seven people have stories told in cards with choices. A finished story helps for good:

| Person | Lasting help |
|---|---|
| Tomas | 1 more inshore trip a day |
| Mia | boats in port gain 5% condition every morning |
| Ingrid | lighthouse trips pay 8% more |
| The Vales | one more guest asks each morning |
| Bruno | guests spend 25% more |
| Vivian | she brings one boat less |
| Rosa | deep-sea fishing brings 8% more |

- Everyday events offer a choice, at most about one a day. Examples: a big shoal, a festival, a school trip, a rescue, cheap fuel, a journalist.
- Rare events are for fun: a stowaway cat, a seal on the pier, a ring in a fish, a film crew.
- **Only you**: from stage 2 on, about every 4 days somebody asks for you in person at the wheel, for one trip on a small boat. Her skipper has the day off. It pays the trip and, by your hearts, 0.4, 0.8, 1.3 or 2 times a small gift of the stage, and up to 1.5 reputation. It stays open for 34 hours and costs nothing to refuse.
- The answers in stories name only their price. What they bring is said afterwards.
- Who has a story walks to the quay, between the first two docks or in front of the dock of the boat she came with, and waits there with a mark over the head. The card says who it is and leads there, and a press on the person opens the story; you can also press the person without the card. Calls on the radio, letters and stories out at sea open from the card itself.
- A story can be put off until tomorrow or for 3 days without any cost, and heard earlier from the page of the locals.
- Fishing finds, rare sights, what people leave behind and gifts from friends fill a collection of 35 items. Each complete set pays a prize.
- **What the skippers hear**: before every chapter a skipper has something to say about whoever comes next. About 5 hours after the last story it is settled who that is (`s.lead`), and the next boat with a skipper that is back from a trip brings the word. In two of three chapters it is a rumor: at least 5 hours later, between 08:00 and 19:00, and not sooner than 16 hours after the last story, the person comes. In 12 of 36 the person is on board and gets off at once, between 07:00 and 20:00. When no boat brings the word within 6 hours (12 for a passenger) of the time at which the chapter could begin, the person comes without it, so nothing ever gets stuck. A story that was put off comes back without a second rumor.
- **What stays**: eleven chapters leave a thing behind for the collection.
- **The evening**: at 20:00 a message names the best thing of the day and what tomorrow brings. From then until 06:00 the page of the day has the whole list.
- Cards without an urgent mark can be ignored safely.

## 16. Difficulty

| | Pay from trips | Vivian's daily strength gain | Goals needed from stage 3 on |
|---|---|---|---|
| Relaxed | +15% | 1 | 3 |
| Standard | normal | 1.5 | 3 |
| Hard | -10% | 2 | 4 |

## 17. What the tests show

Automatic test players on Standard, average day the last stage was reached, 24 harbors each, 29 December 2026:

| Player | Day |
|---|---|
| Plans all day | 27.1 |
| Plans once each morning | 30.8 |
| The same, only friends as clients | 31.4 |
| The same, always stands guard | 31.5 |
| The same, only regulars | 32.0 |
| The same, only clients in a hurry | 32.5 |
| The same, a deal whenever possible | 32.5 |
| The same, always lets Vivian come | 35.3 |
| Never thinks | 39.1 |

In a separate builder's test, well-placed buildings paid for themselves in about 4 to 12 days. These players are programs, not people.

**Known weak points**
- Choosing the trips every morning, heeding the weather and leaving the last good trip each gain almost nothing over setting Repeat once.
- Always standing guard against Vivian is still nearly as fast as judging each visit, because the cheapest boats can do it. Most of her weight comes from the goal.
- Sending boats by hand all day is about 16% faster than planning once each morning.
- Stage 4 is the longest stage and brings little that is new.
- A second tug never pays for itself.
- The Grand Harbor has not been balance-tested.
- Speed on a real graphics card and sound have not been tested by a person. Touch control was tested with simulated fingers only.

## 18. Questions for the reviewer

1. Which rules are hard to understand for a new player, and how could they be simpler?
2. Which decisions are not real decisions, because one answer is nearly always best?
3. Is there too much for a light game? What would you remove or combine first?
4. Is the "good trips" system interesting for 30 or more game days, or does it become routine?
5. Is Vivian a satisfying rival? What would make judging each visit matter more?
6. Does the step from steering in the beginning to managing afterwards work?
7. Since you cannot lose, is there enough tension?
8. What would make a player come back the next day?
9. What are the three most valuable changes, in order? Please give concrete rules and numbers.

Please name the section you are commenting on, and separate problems in the rules from matters of taste.
