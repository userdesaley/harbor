# Harbor: how it works

A 3D harbor game for the browser. You start with a debt, a broken dock and one bad boat, and work up to the Grand Harbor. Every morning brings a handful of choices, and each of them shows what it brings and what it costs.

This page says what the rules are and why. The numbers are in `js/data.js`, the words and event prices in `js/content.js`. When this page and the code disagree, the code is right.

## The morning page

The day begins in the harbor, not on a page. The clock runs on at 06:00, a short message says what yesterday brought, and the guests lie outside the breakwater with their name and fee over them (`js/offshore.js`). The page "Today" is a summary: Y or the button opens it, and Settings can make it open every morning.

Nothing is decided on this page. It has one button, which closes it ("Start the day" also starts the clock).

| Part | What it says |
|---|---|
| Yesterday | The day's result, where the money came from and went, and what your choices led to: Vivian turned back or stayed, a guest got her wish, a storm caught a boat |
| Today | The weather for 48 hours and what it means for your trips, Vivian's plans, contracts that are due, how many guests ask and lie here, good trips at sea, busy places, the wish of the town, the next stage |
| Tomorrow | In the evening and at night: what the next day brings |

What waits for an answer is under **Contracts**: clients, guests (with Vivian on top when she is coming), services, the town and the log. The button opens the tab where somebody waits (`ui.requests()`, `ui.asksNew()`). A press on a guest or on Vivian in the picture still opens her own panel.

## Building time

A building should feel like something that grows, not like a purchase, but nobody should have to wait for it. So the time rises with the size of the work (`hours`), while nothing closes for it: older levels go on working, other work can begin at the same time, and each paid trip shortens it (`BUILDING.trip`). What the player does anyway is what gets it done. The first fuel station stays quick, because the guide needs it. Measured with the players of `tools/bots.mjs`, the harbor reaches stage 5 as fast as before.

## Good trips

- Every place has a number of good trips. Each trip uses one. A few come back every morning, up to a limit (`ROUTES.grow`, `SEA`).
- When none is left, a trip pays half.
- The more is left in a place, the more comes back in the morning (`SEA.back`, `SEA.more`). An emptied place recovers a little slower. The earlier rule, one trip had to stay or only one came back, was a trap with a switch to explain; measured over twelve harbors the speed of the game stayed the same.
- Trips under a contract always pay in full.
- Yellow buoys at sea show the same number. A black one with a flag shows where Vivian is or will be.
- **Busy place** (`BUSY`, from stage 2): every trip that leaves there pays 50% more for two days. Tomas names it at 06:00 the day before, and the Today page names it and the place carries a yellow label on the map. Then comes a quiet day, and the next one is named the morning after. It is a place one of your boats can sail to, never the same twice in a row, and never where Vivian is or will be. Repeat does not react to it: sparing trips the day before and moving boats there is the player's choice.
- **Wishes of the town** (`TOWN`, from stage 3): each week three people ask, one is chosen, and the thanks helps for a week. The size is the player's own last 7 days plus a tenth, so it fits every harbor and an ordinary week falls just short. The purpose is a plan for the week: which thanks do I want, and what do I give up for it. Which thanks is worth most changes with the stage. No penalty, because it should tempt and not press.
- "Either trip" lets a boat with two trips take the first while there is a good one to spare, otherwise the second.

## Weather

- Four kinds: calm, rough, storm, fog. "Maybe" means the forecast can be wrong. How far it reaches depends on the management office.
- Rough sea and storms wait for stages 3 and 4 (`SKY`), so a new harbor learns its boats first.
- Rough sea changes the pay on far trips: passengers and freight pay less, deep-sea fishing pays more (`ROUGH`).
- A storm keeps passenger boats in port and catches the others at sea: they bring home a part of their pay and are badly worn (`STORM`). Fishing boats work through it for more pay than usual, and one in three is damaged: a choice, not a fine. Boats on Repeat do not leave when a sure storm would catch them. A boat out at sea can be recalled.
- A hull refit, a skipper with a storm hand or the harbor light protect a boat from storms. With the light, rough sea also costs passenger trips and freight only half as much.
- Fog makes every trip longer.

## Boats and skippers

- Six kinds. Small ones need a small berth, tugs and yachts a large one, ferries and cargo ships a deep one.
- A boat is sent once, or set on Repeat: then she sails, refuels and repairs by herself.
- Passengers sail by day only. Fishing and freight go on at night.
- Trips use fuel and wear the boat. A worn boat breaks down more often. A breakdown stops the clock and asks: your own tug, a hired tug, or limp home. Fleet has a standing answer.
- Skippers learn with every trip: a little more pay, faster, fewer breakdowns. Each has one trait. Every boat can have one refit.

## In front of what

Docks lie in front of plots (`FRONT`). A building helps the whole harbor a little and the docks right in front of it a lot (`HELP`, by level).

| Building | For the whole harbor | For the dock in front |
|---|---|---|
| Fuel station | Cheaper fuel, guests buy there | No fuel costs |
| Repair workshop | Cheaper and faster repairs | Condition every morning |
| Management office | More clients to choose from, a longer forecast | More pay for trips a contract asks for |
| Restaurant | More charters, guests spend | More pay for day trips and charters |
| Warehouse | Keeps fish for a good price, more freight | More pay for fish and freight |
| Passenger terminal | Ferries may sail, cruise ships ask for a berth | More pay for island crossings |

Harbor light, boatyard and beach club are special: you can have one of them, and they help the whole harbor. Moving a boat is free, moving a building costs a part of its price. The shop says in one line why your harbor would want a building now, and on which plot it helps most.

## Guests

- From tier 2 on, boats ask for a berth every morning. A better reputation brings more of them. You may welcome one a day, later two (`GUESTS`).
- A guest pays once for all nights and keeps the berth that long, so it is not free for a boat of yours.
- A wish is a dock in front of a certain building, or a dock without other guests. A guest who gets it pays more and counts as a happy guest.
- Every guest brings something: more good trips at one place, better pay for one kind of trip, a mechanic, lessons for your skippers, or a good word.
- "Let Tomas choose" is the light way: he takes the first on the list, into the first free berth.

## Choosing on screen

- Vivian's black yacht comes in from the sea when she has a plan, lies off the harbor, and sails to the place at noon. Press her: tick boats to meet her, call her for a deal, or do nothing. Doing nothing is an answer too.
- A click on a plot only chooses it. The button below builds, and one plot is marked "Best now".
- A contract shows its pay and its button first. A new job is marked and scrolled to.
- The guide says how much money is missing, ends the contract step when a boat works on the job, and asks before it is skipped.

## Vivian's flag

Vivian Black of Blackwater Marine wants your good trips. Every few days she says in the morning what she wants and comes for it at noon the next day (`RIVAL`): a place, the fish market, one of your guests or the client of a job. What a visit costs depends on what your harbor lives on.

- Stand guard: tick as many boats as she brings. A tug counts for more. They sail there and come home by themselves, and earn nothing that morning. Vivian turns back, gets weaker, it counts as a goal, and trips to that place pay a little more for good.
- Let her have it: no good trips at that place for some days, trips there pay half. The day after she comes, one of her own guests asks you for a berth, on three mornings. The guest pays clearly less or clearly more than guarding would bring, so read both sides before you answer. A guest with a lot of money comes in a large boat, so you may have to make room first.
- Make a deal: the place stays yours without guards, she keeps away for some days and it counts half for the same goal. It costs money, more with every deal. But she gets much stronger. A strong Vivian makes no deal (`RIVAL.deal`).
- With too few boats she stays, and the guards come home with nothing.
- Nothing chosen is the same as letting her have it.
- Her strength is weak, normal or strong, and her page says which. A weak Vivian comes later and with one boat less. A strong one comes sooner, with one boat more, and takes one of your guests every morning. She grows a little every day, faster on Hard. When she is weak enough and you are a Maritime Empire, you can buy her company.

## Contracts

From stage 2 clients ask every morning (`PAIR`, `ASKS`): two, more with an office. You take one and the others are gone. Each has a character: one in a hurry pays best and is dear when late, a regular comes three times and pays more each time, a friend brings a guest and a good name. So the choice depends on your berths, your boats and the numbers of the day. The choice stands first under Contracts while it is open. In stage 1 the offers are simple and both can be taken.

A contract asks for a number of trips or lots of fish by a time. It pays on top of the trips, and brings reputation. "Send boats on this job" sends the boats that can do it and sets them on Repeat. After the first few jobs, dropping or missing one costs some money and reputation.

Then every client can be promised more speed (`BOLD`): twice the pay, a time that is only a little longer than your boats need, and a penalty as high as the safe pay. The card shows both versions side by side, with how long your boats need for it, so it is a risk one can judge and not a lottery.

## The look of the pages

`look.css`, loaded last, holds only colours, lines and textures: a painted name board with a rope under it over every page, chart paper behind, labels with a hole for contracts, enamel signs for the main buttons, the planks of the quay for the four buttons at the bottom. The numbers and texts keep their plain ground. The stripe at the side of a label is its state on every page: blue is yours, yellow waits, green is done, red is trouble, a dashed edge cannot be had yet. It is the same on a computer and on a phone held either way. The fleet is a card for every boat, one, two or more beside each other; a button that could not be pressed is left out, and the repeated trip is chosen from a list inside the card, not from a list of the browser.

On a phone only what is needed all the time stays in sight: money, the clock, speed, the menu, four buttons and the boat that waits. After 9 seconds without a touch the stars, the way to the next stage and the button for the view fade (`Ui.rest`); a touch or a change brings them back, and never while somebody learns the game. The weather shows when it is not calm or will change within 12 hours. The way home shows when the view has moved; "From above" is on the map.

## The diary

`js/diary.js` notes what a player does, opens, waits for and is refused, and the notes he writes (menu, "Write a note"). It stays in the browser, at most 2,600 lines, can be switched off and deleted, and is only given on by the player himself (Settings, Save). What is typed into other fields is never kept. `node tools/diary.mjs harbor-diary.txt` reads it.

## What success looks and sounds like

- The money is seen on its way (`js/till.js`). While a boat works, what is on board grows beside her name (`Sim.aboard`); a boat that is called home brings just that. At the dock the sum rises over her, flies to the sum at the top, and only when it lands does the sum there climb. The rules book the money at once; only the number at the top waits.
- Three strengths: a boat that is sent (her horn, a short tremble of the phone), a contract that is done (large, in gold, with sparks and its own tune), a new stage (paper in the air, music, and the horns of your boats). Nothing else may use the strongest one.
- Five events have a sound of their own: money, a contract, a bold contract, an accident, a contract that failed. Boats that come home one after the other let the coin climb, at most four steps; an accident or 25 quiet seconds take it back down. Contracts in a row do the same with their tune.
- Praise says what was good: a whole storm without a scratch, hours to spare, the dearest trip ever, the best day so far, so many contracts in a row. At most one of a kind a day, never while somebody learns the game.
- With "less motion" nothing flies and nothing falls: the sum stands over the boat, and the number at the top changes at once.

## Goals

There are five tiers. To reach the next one you need any three of the goals on the list, on Hard any four from the third stage on (`TIERS`, `DIFFICULTY.goals`): money earned, fish, contracts, happy guests, big trips, Vivian turned back. So you choose your own way up. Guests and Vivian together are the fastest way. Leaving one of them out costs about 10 to 20% more time. Every tier pays a grant and opens new docks, buildings, boats and trips. After tier 5 the Grand Harbor is built in stages, and it ends the story. Play goes on.

## Money

- Wages, upkeep and the staff of the buildings are paid at 06:00.
- Loan: one at a time. You get the offer of your tier and pay back a fifth more, in equal parts, one every morning (`LOAN`).
- Nobody can get stuck: there is an overdraft, and the harbor authority lends a boat when you have none that can work.

## From nothing: the beginning

A new harbor starts with the first days, before anybody works for you (`js/begin.js`). Aunt Marta has left you a harbor and a debt. You pump out the boat, nail down a plank, and take Mia to the lighthouse yourself. This is the only part where you steer. The steps are: pump, plank, Mia, earn, lamp, dock, bank, hire. When Nell is hired, she sails for you, and the harbor game begins with eight guided steps. The beginning can be skipped: then you start with a small harbor and no debt.

While somebody learns the game a thin amber ring, without blinking, marks what to press now, from the pump on the first morning to the last step of the guide, with a few words that say why (`js/guide.js`). It helps with the choices too: the plot in front of the boat, a trip there is fuel for, a job the boat can do, a boat that earns. The first time something is meant that lies further down, the panel scrolls to it slowly; a touch stops that, and later an arrow shows the way. Test: a player who presses only what is marked must reach the end of the guide.

**Nobody waits for a lesson, and no lesson makes anybody wait.** While the first boats are out there is nothing to press. That time belongs to what can only be looked at (`LOOKS` in `content.js`): following a boat, the clock, the map, looking around, the weather, the goals. One short sentence, one button, "Got it" closes it for good, and a boat that is back always comes first. At most two for each trip, then a button runs the clock until there is something to do. The second boat is never more than one night away. With this the guide takes about 4 minutes, and less than one of them is waiting; before it was 25 to 50.

Everything else is told when it first matters, in one line from somebody who would say it (`INTROS`), with a button that leads there and marks the thing. `tools/words.mjs` shows on which day each of them comes. All of it can be read again under Settings, Help (`HELP_PAGES`). A new feature needs three things: a line in `INTROS` or `LOOKS`, a topic in `HELP_PAGES`, and the way there in `SHOW` (`ui.js`).

## One continuous day

The game must never feel like a row of screens, waits and messages. Six rules keep it together:

1. **One voice.** The rules may have ten things to say in the same minute. `news.js` turns them into messages and gives each a rank, `teller.js` lets one come after the other, and `tools/flow.mjs` measures the result: before it 38% of the messages came within 4 seconds of another one and 64% of the time lay in silences of more than a minute; now 1% to 3% and none, counted from the end of the guide on. New messages go through `ui.tell()`, never straight to `ui.notice()`, unless they answer the player.
2. **Stay in the harbor.** What is done often is done in the line at the bottom, with the boat herself in sight (`turn.js`). A page is a sheet, and the harbor goes on above it or beside it. After an order the view moves on to what comes next, never away from what the player looks at by himself: a touch always wins.
3. **Silence is filled with life, not with cards.** `murmur.js` holds what people say, `small.js`, `life.js` and `folk.js` what can be seen. A line fits what is in sight at that moment, or it is not said. And the harbor answers a touch that chooses nothing (`touch.js`): the water gives a ring and a note of the music, the church rings, people look up.
4. **The clock stops only for a talk and for what cannot wait.** And a night in which no boat waits for you runs four times as fast; a touch or a new card slows it down for a while.
5. **Today leads into tomorrow.** What skippers tell is never idle: it always starts or carries on the story of somebody from the town (`leads.js`). A skipper who is back says what she has heard or seen, and some hours later or the next morning that person stands on the quay; or the person is on board and gets off. At 20:00 one message says what was best today and what tomorrow brings (`sim.tomorrow()`: only what is certain, the thing most worth staying for first), the page of the day shows the whole list, and the line at the bottom keeps it in sight until the night is skipped.
6. **One key.** The music (`tunes.js`, `music.js`) has a mood for each part of the day, for fog and for storms, and it rests between two tunes, so the sea is heard too. When the hour changes a tune ends with its part and the next one follows. When the clock stands it goes on softer, as if from the next room. More instruments join as the harbor grows, and the harbor's own tune comes back in the evening. Horns, bells, coins and messages stay in the same key and take their notes from the chord that is being played.

## People, sights and finds

Tomas, Mia, Vivian and four others have stories in five chapters. First a skipper brings a word of them. Then they come to the quay themselves, as figures that look like their portraits (`residents.js`); a press on them begins a conversation, and the clock stands still meanwhile. After four chapters a friend helps the harbor for good. The fifth chapters belong together: they tell what happened on the night the lamp went out, and end with a letter from Aunt Marta. Rare events and sights turn up on their own days. Fishing nets, sights and what people leave behind when they have told a chapter fill a collection. The stories are in `js/tales.js`, the rest in `js/people.js`, and Locals shows it. See [the people of Harbor](PEOPLE.md).

A card with a red edge stops the clock until it is answered. All others can wait: without an answer the harmless last option is taken, or they come back another day. A story can be put off until tomorrow or for 3 days, on its card or in the middle of the talk, at no cost, and called back at any time on the page of the locals. Rare things and small moments can be closed.

Every message has a button that closes it. One about a sight stays 12 seconds; the sight itself stays for hours and can be looked at from the page of the locals.

## Screen

- Top, in three groups with room between them: what you have (money, stars), the day (clock, weather, speed) and where it goes (the way to the next stage, the menu). Each part is two short lines; what does not fit on a smaller screen (income a day, the coming weather, the names) is left out there, and on a phone one button goes through the speeds. Money, stars (a press says what raises and lowers them), a meter of the way to the next stage (a press shows its goals; it is the mean of the nearest goals, as many as the stage asks for), day and clock, weather, speed. Left: cards and messages. Right: what you have selected. Bottom: Build, Fleet, Contracts, Map, the four pages used all the time. Today, Locals, Money and Settings are in the menu at the top; a dot on it tells that something is new, and a press on the weather or the money opens Today and Money directly. Contracts has a tab for each kind, with a number where something waits: Clients (jobs), Services (fuel, repair, sea cleaning), Town (who asks for you at the wheel, and the weekly wish), and the harbor log. A card shows only what is needed to choose; "More" shows the rest.
- One dialog at a time. Another waits underneath and is shown when the first is closed. The clock stands still while a dialog is open and goes on when it is closed.
- Everything works with mouse, touch and keyboard, on a computer, a tablet and a phone from 640 x 360 up.

### On a phone

- It can be held either way. Sideways a panel stands beside the harbor, upright it comes up from below. Either way what is selected stays in sight: the view centres on the part that no panel covers.
- The four buttons at the bottom have an icon, a word and a number or a mark. Build, Fleet and the other pages are sheets: upright they leave the harbor in sight above them until their list is read further down, sideways beside them. A tap on the harbor closes them, and so does pulling them down. Only the map takes the whole screen.
- The arrow in the head of a panel makes it short. Following a boat does so by itself. Upright the panel can also be pulled down and up.
- Fingers work as on a map: one moves, two zoom, turn and tilt. A tap chooses, two taps go there, a long press on a place sends the chosen boat. A tap on the name of a boat counts as the boat. Two round buttons show the whole harbor and the view from above.
- At the wheel there are two levers. The left one turns the boat and goes back to the middle. The right one is the engine and stays where it is left. No speed limit anywhere: the lever alone decides. A fast boat turns wider and needs longer to stop, and pulling the lever back brakes.
- The game asks for full screen when it starts, and the screen stays on while the clock runs. Back closes what is open, and leaves the game only when pressed twice.
- The picture begins at a middle quality and gets better when there is time for it. The phone remembers where it ended.

### Words

- Plain short English that somebody new understands at once. Sentence case, no idioms, no exclamation marks except in speech.
- Ships are "she". People whose pronoun is not given are "they".
- A choice shows what it brings and what it costs, with at most about four numbers.
- A button that cannot be used says why.
- No number is written into the screen by hand. It is read from the rules.

## Code

`sim.js` holds the rules and the save and knows nothing of the page. The interface asks it (`whyNot...` returns a reason or an empty text) and tells it (`send`, `setOrder`, `welcome`, `guard`, `letGo`, `setStrip` and so on). Changes come back as events through `sim.on`.

- The page of the morning is drawn from `sim.today()`: `yesterday`, `weather`, `sea`, `asks`, `picks`, `tomas`, `flag`, `words`, `jobs`. The tab of the guests is `guestsTab` in `today.js`; what is open on it lives in `ui.guestState`.
- Panels are small trees made with `h()` and patched into the page (`dom.js`). A button is `ui.btn(label, what it does, { why, key, cls, pressed })`.
- The state is `sim.s`, plain JSON, saved under `harbor-save-v2`. Every field is checked when a save is loaded, and older saves are brought up to date.
- `nav.js` works out where every ship is as a pure function of time, so a save needs no positions.
- `window.harbor` holds `sim`, `world`, `fleet`, `cam` and `app` for the browser console.

## Checks

| Command | What it shows |
|---|---|
| `node tools/bots.mjs` | Test players in several styles, and the day each tier is reached |
| `node tools/bots.mjs check` | Same seed gives the same game, saves, refused actions, damaged saves, traffic |
| `node tools/pairs.mjs` | What one building, boat or choice is worth: the same harbor with and without it |
| `node tools/contracts.mjs` | How many contracts a beginner finishes |
| `node tools/begin.mjs` | The whole beginning with every answer |
| `node tools/quiet.mjs` | From the first morning to the end of the guide nothing comes up that does not belong to it |
| `node tools/words.mjs` | On which day each first word comes, and that there are never too many at once |
| `node tools/stories.mjs` | Every story, moment and rare event with every answer, and what the skippers say before every chapter |
| `node tools/flow.mjs` | How long the gaps between two things are, and how many messages a day |
| `node tools/tunes.mjs` | The music on paper: full bars, one key, no notes that rub, not too many at once |
| `node tools/offshore.mjs` | Nothing lies in a lane: guests and Vivian |
| `node tools/traffic.mjs` | No hulls overlap. Needed after a change to `layout.js` or `nav.js` |

## When the clock stands still

A harbor that is opened again waits. "Look around first" leaves the clock stopped, so a line says that it is, and why no boat sails, with the button "Open the harbor". It stands alone until the clock runs, in the guide too. After an ordinary pause a shorter line with "Go on" stands above the usual one, because boats can be made ready while the clock is stopped (`ui.halted()`, `ui.looking`).
