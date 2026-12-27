# Review of the Harbor interface

27 December 2026. This is a review only. No game file was changed.

## Verdict: 7 out of 10

Harbor is friendly to the player, and it looks good. It explains itself in short, warm sentences, and almost every grey button says why it is grey. The beginning is the best part. The game loses points when a player has to **choose or plan**: the Contracts panel hides its most important button, one click on a building place spends the money at once, the goals are hard to find, and the Today page no longer fits on a normal laptop. Most of these problems need a new order on the screen, not new rules. With the first five fixes below I would give it 8.5.

## What works well (please keep)

- **The 3D view.** Day, night, fog and storm are easy to recognise. A selected boat shows her path on the sea.
- **The beginning.** A letter, faces, funny lines, big text, and one main button at a time. You see the dock being repaired. Steering is clear: arrow, rings, hearts.
- **The boat panel.** It says what the boat does and why she waits: "Waiting for the storm to pass", "She has no orders". It shows the pay after fuel and wear. Sending her takes 2 clicks.
- **The boat shop.** "Would earn about $800 a day here. Pays for herself in 10 days." This is a very good help for a decision.
- **Urgent cards.** They are red, the clock stops, and each answer shows its cost and result.
- **Vivian's choice.** The answers have + and − lines with dollars. The chosen answer turns green.
- **Welcoming a guest.** You see the berths with the pay, and a heart marks her wish.
- **"Put boats on this job".** One click gives the right orders.
- **Undo.** Building work can be undone with full money back for the first 30 game minutes.
- **Keyboard and click size.** The Tab key works, the yellow frame is easy to see, and no button I measured on the laptop size was too small to click.

## How many clicks each task needs

| Task | Clicks | Where a new player stops to think |
|---|---|---|
| Send a boat | 2 | Nowhere |
| See why a boat waits | 1 | In the Fleet list the reason is cut off |
| Build in a good place | 3 | Which place is good? The last click builds at once |
| Welcome a guest | 2 (1 in the guide) | "No small berth is free", with no button to build a dock |
| Answer Vivian | 1, or one per guard boat | The third answer is below the edge of the screen |
| Take a contract and start it | 3, plus scrolling down and up | After "Take the job" nothing seems to happen |
| Find out what to do next | 1 (the line at the top) | The goals are behind the reputation stars |

## Problems, the worst first

"Set-up" means I saw it in a saved later harbor that I loaded, not in my own game from the start. "Laptop" means 1366x768. A browser with its bars leaves about 1366x650, and there everything is tighter.

### Big problems

**1. Contracts: the button and the pay are hidden**
- *Where:* Contracts panel, laptop.
- *What happens:* An offer shows about 45 words first. The pay and "Take the job" come last, below the visible part. After you take a job, the panel stays scrolled down. Your new job and its button "Put boats on this job" are above, out of sight. The other offer's "Take the job" is now under the mouse. In stage 5 only a third of the panel is visible (set-up).
- *Why it matters:* The player thinks nothing happened, or takes a second job by mistake. This panel has confused before.
- *Fix:* Put title, pay, time left and the button in the first two lines of each card. Put the explanation below, in one sentence. After "Take the job", scroll to the new job and mark it for a moment.
- *Effort:* small to medium.

**2. Choosing a place spends the money at once**
- *Where:* Build, "Choose place".
- *What happens:* I clicked "Plot 5" to look at it. It was built at once, and $2,500 was gone ($2,811 became $311). There is a "Build here" button, but the mouse does not need it. A click in the 3D view also builds at once. The list does not say which plot is best, and the 3D view shows no plot numbers.
- *Why it matters:* For a new player it is most of the money. Undo helps only if you see it in time.
- *Fix:* The first click only selects and shows what the place gives. "Build here, $2,500" builds. Mark one plot as "Best now", in the list and in 3D.
- *Effort:* small for the click, medium for the mark.

**3. The goals are hard to find**
- *Where:* Everywhere.
- *What happens:* There is no Goals button and no key. You open the goals with the reputation stars, and nothing visible says so. The Today page does not show them. The line at the top shows them only when there is nothing else to do. On a phone the stars are not shown at all.
- *Why it matters:* The goals answer the question "why am I doing this?".
- *Fix:* Add a "Goals" button at the bottom with the state, for example "1 of 3". Add one line to the Today page: "Next stage: Marina. Contracts 6 of 13."
- *Effort:* small.

**4. The Today page is too full, and Vivian's third answer is cut off**
- *Where:* Today page in stage 3 and later, laptop (set-up, checked with the newest version).
- *What happens:* The page has about 450 words, and 525 in stage 5. The new answer "Make a deal" is partly below the edge, and its button is not visible. The page shows 618 of 709 pixels in stage 3 and 597 of 854 in stage 5. The smallest text is 12 pixels. On 1920x1080 the stage 3 page fits well.
- *Why it matters:* The player can miss a whole choice, and this page comes every morning.
- *Fix:* Show the three answers side by side over the full width, each with one + line, one − line and a button. Show the boats only after a click on "Stand guard". Move the explanation of the dots behind a small "?".
- *Effort:* medium.

**5. The guide sometimes leads to a dead end**
- *Where:* The eight guided steps.
- *What happens:*
  - The step "Buy a second boat": after the full beginning I had $2,701, and the cheapest boat costs $4,500. Nothing says how much is missing or what to do meanwhile.
  - The step about contracts ends when you take the job. Nobody tells you to put a boat on it.
  - The step about Repeat was ticked off before I saw it, so Repeat was never explained.
  - The guide says "build a fuel station". The card says "there is no hurry".
  - "Skip guide" works at once, without a question. Before the contract step you also lose the $1,500 reward, and nothing tells you (seen in the code).
- *Why it matters:* A new player trusts the guide completely.
- *Fix:* Show "You need $1,799 more. Send Sandpiper while you wait." End the contract step only when a boat is on the job, and explain Repeat there. Hide "no hurry" during that step. Ask before skipping, and name the $1,500.
- *Effort:* medium.

### Medium problems

**6. Money disappears in the morning without a reason**
- *Where:* 06:00 and the Today page.
- *What happens:* Between day 3 and day 4 about $860 went away (loan, wages, upkeep). The Today page only said "Yesterday you earned $1,610". The top bar said "+$800/day". These are three numbers that do not fit together.
- *Fix:* Add one line: "Paid this morning: loan $700, wages and upkeep $160." Call the number at the top "average a day".
- *Effort:* small.

**7. Too many words in Build**
- *Where:* Build, mainly Buildings, laptop.
- *What happens:* The Buildings page has almost 400 words, and you see one row of cards. The reason and the button are often below the edge.
- *Fix:* On each card show the name, the price, one sentence and the button. Show the rest after a click.
- *Effort:* medium.

**8. Too many boxes at the same time**
- *Where:* Main view, laptop.
- *What happens:* After I bought a boat and another one broke down, I had a red card, a story card, the guide, the shop, the boat panel and a message on the screen together. Almost nothing of the harbor was left.
- *Fix:* When an urgent card comes, close the open panel and fold the other cards. Close the shop after a purchase.
- *Effort:* medium.

**9. The Today page talks about things but does not take you there**
- *Where:* Bottom line and guest cards.
- *What happens:* "Vivian waits for your answer" and "You can still welcome 1 guest" are plain text, but "2 contracts on offer" is a link. "No small berth is free" has no way to build a dock. When all the guests say this, the page still says "You may welcome 1 today".
- *Fix:* Make all of them links. Add a small "Build a dock" button. Say "No free berth for today's guests".
- *Effort:* small.

**10. The Fleet list cuts off the most useful words**
- *Where:* Fleet.
- *What happens:* You read "Waiting for the stor…" and "Stands guard at no…", while the column "Send once" beside it is almost empty. With 15 boats you see fewer than 6 (set-up).
- *Fix:* Make "Doing" wider and "Send once" narrower.
- *Effort:* small.

**11. Costs and pay look the same in the beginning**
- *Where:* The first jobs.
- *What happens:* "Repair the lamp $150" (you pay) looks like "Bay tour about $240" (you earn).
- *Fix:* Write "costs $150" and "earns about $240", with green for earning.
- *Effort:* small.

### Small problems

**12. Small things, all small effort**
- The step where the station is being built takes almost 2 minutes at normal speed. Nobody mentions the 2x and 4x buttons. Add one sentence.
- A waiting fishing boat says "Passenger boats stay in port in a storm". She is not a passenger boat. Say "Boats on Repeat wait for the storm to end".
- The condition of a boat is called "State" in Fleet and "Condition" in her panel. Use "Condition".
- A contract says "No boat is out on this job", but its button says "Put **more** boats on this job".
- A contract asks for "lighthouse trips", but the trip is called "Lighthouse sights". Use one name.
- A card with 21 minutes left was folded, while a card with 11 hours left was open (set-up). Open the one with the least time.
- On the Today page everything moves by about 18 pixels after you tick the first guard boat. One of my clicks missed because of this. Keep the page at the top instead of in the middle.
- After you use Tab, Space presses the marked button and does not pause the game. Give the pause a second key that always works.
- The orange text on cream is a little weak (contrast 4.4, and 4.5 is the usual minimum). Make it slightly darker.

### On a phone (844x390)

It works, but it is not comfortable. The Today page shows a quarter of its content at a time, a panel covers more than half of the screen, and the goals button is missing. Many buttons are 36 pixels high, and 44 is better for fingers. I would fix the goals now and leave the rest until phones are important to you.

## My taste, not a fault

- The bottom bar has seven buttons. With Goals it has eight. Money and Map are used less, so they could become smaller.
- The line at the top could show the goal and the next step together.

## Do these five first

1. **Contracts:** pay and button at the top of each card, and scroll to the job you took.
2. **Building:** the first click selects, "Build here" builds, and the best plot is marked.
3. **Goals:** a button at the bottom, and one line on the Today page.
4. **Today page:** make it fit on a laptop, with all three answers to Vivian visible.
5. **The guide:** say how much money is missing, finish the contract step properly, explain Repeat, and ask before skipping.

Number 6, the morning bills, is a small job and could go with number 4.

## How I checked, and what I could not check

- I played the beginning, the guide and the first days with real clicks and keys, in a private copy from the evening of 27 December. The contracts, building, goals and guide parts of the interface did not change in the later update of the same evening. I checked the Today page, Fleet, the screen sizes and the keyboard again with that update.
- The steering trip was sailed by a small helper script, because my tool cannot hold a key down. I skipped forward over some later trips in the beginning.
- Stages 2 to 5 are set-up: a test player made those saves. I did not play up to them myself.
- I did not test the sound, a real phone with fingers, the speed on your graphics card, the "Welcome back" window, or the end of the game.
- I am not a real new player. Watching one friend play for 15 minutes, without helping, would show more than this list.

---

# Second part: the Map and the Settings

27 December 2026, later the same evening, with the version that has the Goals button. Seen in a set-up harbor of stage 5, on a laptop size (1366x768) and a phone size (844x390).

**Verdict: the colours and the drawing style are good, but the layout is weak in both.** Map: 5 out of 10. Settings: 6 out of 10. The Map needs the most work.

## Map

**Keep:** the look of an old sea chart, the island shapes, the red flag for Vivian, and the click that flies to a place and opens its panel.

**M1. The map is too small and too crowded** (big, medium effort)
- *What happens:* The chart is only about 460x275 pixels, while the 3D view above it stays mostly empty. "Quarry Rock" runs into "Ocean ports". Names and dots lie on top of the islands. On a phone the chart is 146 pixels high, and Harbor Bay, Fisher Bank and Deep Grounds have dots but no names.
- *Fix:* Open the map large, about 80% of the screen, like the Today page. Put each name under its island, and the dots under the name.

**M2. The map and the list do not agree** (big, small effort)
- *What happens:* The map shows 6 dots at Deep Grounds. The list says "Deep-sea fishing" has 2. The map adds the salvage trips to the fishing trips, but nothing says so. The map uses names of places ("Fisher Bank") and the list uses names of trips ("Inshore fishing"), so the player must guess which belong together.
- *Fix:* Write both in the list: "Inshore fishing, Fisher Bank". Mark the place on the map when the mouse is on its line, and the other way round. Show two rows of dots where a place has two kinds of trips.

**M3. Your boats are hard to see** (medium, medium effort)
- *What happens:* Boats are tiny triangles without names. In the harbor they become one black spot together with the docks. Nothing explains that dark means yours and light means a guest.
- *Fix:* Show only the boats at sea, larger, with their names. In the harbor write a number, for example "9 boats in port". Add a small legend.

**M4. Too many dashed lines** (medium, small effort)
- *What happens:* All routes are drawn all the time, also those that no boat uses now. In stage 5 they form a knot in front of the harbor.
- *Fix:* Draw only the route of the place or boat under the mouse, or of the selected boat.

**M5. Small** (small effort)
- The button says "Map" and the title says "Chart of the bay". Use "Map".
- With a note such as "Vivian, noon today" the dots break into a second line. Put the note beside the name.

## Settings

**Keep:** the clear groups, the short explanations, "Fast nights", and the safe questions before "Start over" and "Import".

**S1. One long page for everything** (medium, medium effort)
- *What happens:* The page is twice as high as the screen (1455 pixels, 736 visible). Sound, saves, deleting the harbor and the key list are all in one column. The way back to the title screen is at the very end.
- *Fix:* Four tabs like in Build: Picture and sound, Play, Save, Keys. Keep "Close" and "Save and leave" always visible at the bottom.

**S2. It opens where you left it** (medium, small effort)
- *What happens:* I scrolled down, closed Settings and opened it again. It opened at the bottom, with "Settings" and "Picture" out of sight. The keyboard also starts on the last "Close" button.
- *Fix:* Always open at the top, with the keyboard on the first setting.

**S3. The Save part is hard to understand** (medium, small effort)
- *What happens:* A large empty text field and four similar buttons: Export, Save as a file, Import, Open a file. Most players need only two of them.
- *Fix:* Show "Save a copy" and "Load a copy", both with files. Put the text field behind "Use text instead".

**S4. The styles do not match** (small, small effort)
- On and off is a checkbox here, but a switch on the Today page. Use the switch in both.
- The setting is called "Morning page", but the page is called "Today". Say "Today page".
- "Photo mode" is an action, not a setting, and it is the widest button. Make it a normal button in the bottom row.
- "Now 20 frames a second, high, resolution 100%" is for technicians. Show it only with F3.

**S5. The new key is missing** (small, small effort)
- G opens Goals, but the key list still says "B F C M N L".

## Do these first

1. M2: make the map and the list agree.
2. S2 and S5: two very small repairs.
3. M1: a large map with readable names.
4. S1: tabs in Settings.

---

# Third part: all the other panels and cards

27 December 2026, late evening, with the newest version. Seen in a set-up harbor of stage 3 on a laptop size (1366x768).

Three fixes from the first part are already in the game, and they work: the Today page fits this screen with all three answers to Vivian, Contracts shows the pay and the button at the top, and Goals has its own button.

| Panel | Score | In one sentence |
|---|---|---|
| Event cards | 8.5 | Short, funny, with clear answers |
| Locals | 8 | Warm and pretty, only long |
| Boat, guest, dock and berth panels | 8 | They answer the question you have when you click |
| Today | 8 | Much better than before |
| Contracts | 7.5 | Good now, one wrong word left |
| Empty plot | 7 | Honest warnings, but no price on the button |
| Goals | 6 | The log takes the place of the goals |
| Money | 6 | The result is hidden, and the numbers confuse |
| Fleet | 6 | The important words are cut off |
| Build | 5.5 | Too much text, and two misleading numbers |

## The main cause: the panels are too low

Every bottom panel shows only 295 pixels of content on this screen, while the 3D view above stays free.

| Panel | Visible | Full length |
|---|---|---|
| Goals | 295 | 1479 |
| Locals | 295 | 994 |
| Buildings | 295 | 863 |
| Contracts | 295 | 621 |
| Money | 295 | 525 |

**P1. Make the panels higher** (big, small to medium effort). Let them use about 60% of the height instead of 45%, or let the player pull them up. This one change helps every panel.

## Wrong or misleading numbers (fix these first)

**P2. The Grand Harbor looks four times cheaper than it is** (big, small effort)
- *Where:* Build, Projects.
- *What happens:* The card says "$300,000" and "in 4 stages". But $300,000 is the price of **one** stage. All four cost $1,200,000.
- *Fix:* "$300,000 for each stage, 4 stages".

**P3. The Warehouse text contradicts itself** (medium, small effort)
- *Where:* Build, Buildings.
- *What happens:* It says fish sells "for $172 today, and for up to $117 on a good day". Today's price includes a guest's bonus, and the other number does not.
- *Fix:* Count the bonus in both numbers, or say "$172 today, thanks to a guest. Without a guest, $117 at most."

**P4. Three different results for the same days** (medium, small effort)
- *Where:* Top bar, Today page and Money.
- *What happens:* The top bar says +$32,056 a day. The Today page says you earned $41,691 yesterday. The Money table says −$91,109 for yesterday and −$4,607 on average, in red. The difference is that Money also counts the boats and buildings you bought. A player who does well thinks something is wrong.
- *Fix:* In Money show "Earned" first, then "Spent on boats and buildings" as its own line below. Use the word "earned" for the same thing everywhere.

## Goals

**P5. The log pushes the goals away** (medium, small effort)
- *What happens:* The log is very long and sits beside the goals, with the same space. When you scroll down, the goal side is empty. Two of the six goals and the reward ("What it brings") are below the edge.
- *Fix:* Show the goals in two columns over the full width. Put the reward at the top. Move the log to its own tab.

**P6. The finished goal is out of sight** (small, small effort)
- *What happens:* The button says "1 of 3", but the four goals you see first are all unfinished.
- *Fix:* Put finished goals first, with a green tick. Let a click on a goal open the right panel, for example Contracts.

## Money

**P7. The total is the last line** (medium, small effort)
- *What happens:* You must scroll to see it. There are also two lines with the name "Other", and "Top line $53,024" above the chart is hard to understand.
- *Fix:* Put the total at the top. Use "Other income" and "Other costs". Remove "Top line", or write "Highest day".

## Fleet

**P8. In a storm the list says almost nothing** (medium, small effort)
- *What happens:* Each boat I could see said "Waiting for the stor…". The column "Send once" beside it was empty. "State" is still not called "Condition".
- *Fix:* Give the free space to "Doing". Use short words: "Waits for storm".

## Build

**P9. The Buildings page is still a wall of text** (medium, medium effort)
- *What happens:* 422 words. The four buildings you already have come first, so you must scroll to find what you can build new. Empty space inside the cards makes the page longer.
- *Fix:* Two groups: "New" first, then "Yours". One sentence for each card, and the rest after a click.

**P10. Projects starts with something you cannot buy** (small, small effort)
- *What happens:* The first card is Vivian's company for $400,000, which opens only in the last stage.
- *Fix:* Show what is possible now first. Show locked projects as one short line.

## Side panels

**P11. Empty plot: the button does not show the price** (small, small effort)
- *What happens:* "Build here" starts at once. The price is above the text, not on the button. The panel says "in front of large dock 2", but not that this dock does not exist yet.
- *Fix:* "Build here, $28,000". Write "large dock 2 (not built yet)".

**P12. Boat panel: it could give the tip** (small, small effort)
- *What happens:* Skipjack waits for the storm because her Repeat trip is too long. The bay tour, just below, would bring her home in time. The player must find that alone.
- *Fix:* Add one sentence to the reason: "A bay tour would be home in time."

**P13. Contracts: one wrong word** (small, small effort)
- "No boat is out on this job", but the button says "Put **more** boats on this job". Say "Put boats on this job".

## Locals

Nice as it is. With higher panels (P1) it needs no other change. The many "Not found yet" boxes could be only the question mark, without the words.

## Do these first

1. P2 and P3: the misleading prices. They are only text.
2. P1: higher panels.
3. P4 and P7: one clear result in Money.
4. P5: goals without the log beside them.
5. P8: a Fleet list you can read.

Not checked in this part: the last building stage, the cards of rare events, and the phone size of these panels.

---

# Fourth part: second look after the new contracts

27 December 2026, about 21:30. Checked with real screens in stages 3 and 5 (set-up), at 1366x768 and 844x390.

## What changed since the third part

**Contracts is now one of the best panels: 8.5 out of 10** (before 7.5). From stage 2 on you choose one client each morning. The cards stand side by side, with a label ("Pays more" or "Brings a guest"), the pay and the button at the top. It says how many berths are free and what a guest pays. After you take a job, the panel goes to the top and your new job is green for a moment. The button at the bottom says "choose 1", and the Today page says "4 clients ask, choose one".

Three points from the first part are fixed: the contracts panel, the goals button (also on the phone), and the click that built at once (seen in the code: the first click now only selects, and the best plot is marked).

## New problems

**N1. The Today page is too long again on some mornings** (big, medium effort)
- *What happens:* It fits on a quiet day. When Tomas has news and Vivian comes, only four of the six places at sea are visible in stage 3. In stage 5 it shows 598 of 649 pixels, even without Vivian.
- *Why:* Each message from Tomas takes one or two lines over the full width. The weather, Vivian and the guests come on top.
- *Fix:* Show one message, and "1 more" for the rest. Or put the messages in the empty space under the guest cards.

**N2. "Take the job" cannot be undone** (medium, small effort)
- *What happens:* One click takes the job, and the other clients are gone. Dropping the job costs money and reputation, and the others do not come back. Before the change, a wrong click was less serious.
- *Fix:* Show "Undo" for about 10 seconds after the click.

**N3. The choice hides your running jobs** (small, small effort)
- *What happens:* Until you choose, your running jobs are below the edge, and the badge shows "choose 1" instead of the progress.
- *Fix:* One line at the top: "Running: Sail 3 deep-sea fishing trips, 1 of 3".

**N4. The button text and the job do not match** (small, small effort)
- *What happens:* A job says "1 boat out on this job now", and its button says "Put boats on this job". Another says "No boat is out on this job", and its button says "Put more boats".
- *Fix:* Use one text for both cases: "Send boats on this job".

**N5. Two texts** (small, small effort)
- The last stage has the goal "Contracts since tier 5". Everywhere else the game says "stage". Say "Contracts as a Maritime Empire".
- The line at the top is cut: "Stand guard with 3 boats, or let h…". Say "Vivian comes to Lighthouse Isle at noon. Give your answer."

## Still open from the earlier parts

| Point | State |
|---|---|
| P1 Panels too low (295 pixels) | Open. It is now the most important one |
| P2 Grand Harbor shows the price of one stage | Open |
| P3 Warehouse: "$172 today, up to $117 on a good day" | Open |
| P4, P7 Money: different results, total at the bottom | Open |
| P5, P6 Goals: the log takes half of the space | Open |
| P8 Fleet: cut words | Open |
| P9 to P12 Build, empty plot, boat tip | Open |
| M1 to M5 Map | Open |
| S1 to S5 Settings | Open. G is still missing in the key list |

## The panels on a phone size (new)

All eight buttons fit at the bottom. But an open panel shows only **164 pixels** of content: two boats in Fleet, two and a half goals, one row of buildings, and no line of the Money table. The new contract cards have their buttons cut at the lower edge.

*Fix:* On a phone let a panel use the full screen, like the Today page. This belongs to P1.

## Do these first

1. P2, P3, N4, N5 and S5: only texts.
2. P1: higher panels, and full screen on a phone.
3. N1: a Today page that always fits.
4. N2: Undo after "Take the job".
5. P4, P5 and P7: Money and Goals.

---

# Fifth part: check after the big update

27 December 2026, late evening. Checked on real screens at 1366x768, on day 19 (stage 3) and day 39 (stage 5). This list replaces the "Still open" table in the fourth part.

**The interface is now clearly better. Almost every point is fixed.**

| Panel | Before | Now | Why |
|---|---|---|---|
| Money | 6 | 9 | One clear number, days to click, and the bill for tomorrow |
| Locals | 8 | 9 | Three tabs, and every person has a purpose |
| Contracts | 8.5 | 9 | Undo, and running jobs in one line at the top |
| Map | 5 | 8.5 | Large and calm, and the list agrees with the map |
| Goals | 6 | 8.5 | All goals visible at once, and the log has its own tab |
| Settings | 6 | 8.5 | Four short tabs |
| Build | 5.5 | 8.5 | "New" first, short cards, locked projects as one line |
| Fleet | 6 | 7 | Higher and clearer, but some words are still cut |

## Status of all points

| Points | Status |
|---|---|
| P1 to P7, P9 to P11, P13 | Fixed, seen on screen. P3 was only read in the code |
| P8 Fleet | Partly fixed, see F1 |
| P12 Boat panel in a storm | The main session reports it as done. Not seen here, there was no storm |
| M1 to M5 Map | Fixed, seen on screen |
| S1, S2, S5 Settings | Fixed. S5 was only read in the code |
| S3, S4 Settings | The main session reports them as done. I opened only the first tab |
| N1 Today page | Almost fixed, see F2 |
| N2 to N4 | Fixed, seen on screen |
| N5 | The goal text is fixed. The cut line about Vivian was not seen again |
| Locals opened at its old scroll position | Fixed, seen on screen |

## Small things that are left

**F1. Fleet still cuts "Doing"** (small, small effort)
- *What happens:* "Sailing out, 1 h 1…", "Coming home, 22…". The time is the useful part, and it is cut. Beside it, there is free space between "Send once" and "Repeat".
- *Fix:* Give that space to "Doing".

**F2. The Today page is a few pixels too long** (small, small effort)
- *What happens:* On day 19 it shows 613 of 628 pixels, on day 39 it shows 598 of 608. The last line of a guest card can be cut.
- *Fix:* Save about 20 pixels, for example with a little less space around the guest cards.

**F3. A day with a loss points up** (small, small effort)
- *What happens:* In Money, day 15 has "-$10k", but its bar goes up like a profit. Only the colour and the minus sign show the loss.
- *Fix:* Let the bar go down from the line.

**Phone:** the owner wants the PC version first, so the phone layout waits.

---

# Sixth part: checked once more

27 December 2026, late evening. Real screens at 1366x768 in stages 2, 3, 4 and 5, with a storm, and all four Settings tabs. This part replaces the list "Small things that are left" in the fifth part.

## Fixed since the fifth part

- **F1 Fleet:** no word under "Doing" is cut any more. The time left has its own place. Fleet: 8.5 out of 10 (before 7).
- **F2 Today:** day 19 and day 39 fit now. Some other mornings do not, see G1.
- **F3 Money:** a day with a loss goes down from the line, and the big number is red.
- **S3, S4, S5 Settings:** seen on screen, all good. Settings: 9 out of 10.

## What is left

**G1. Today is still too long on some late mornings with Vivian** (medium, medium effort)
- *What happens:* 15 of 17 mornings fit, and all 9 in stages 2 and 3. Too long are day 23 in stage 4 (643 of 692 pixels) and day 38 in stage 5 (603 of 717). On day 38 a boat is already chosen as guard. Then the row of boats comes on top, and three places at sea and two guests are cut.
- *Fix:* When the player has chosen an answer, show Vivian as one line: "You stand guard with Bulldog. Change". That gives back more than 100 pixels. For day 23, put "1 more message" beside the Guests heading.

**G2. The storm texts are not right for every boat** (small, small effort)
- *What happens:* A fishing boat on Repeat says "Passenger boats stay in port in a storm". She is not a passenger boat. She waits because she is on Repeat. "Send" still works for her.
- *Fix:* For boats without passengers: "Boats on Repeat wait in port in a storm. It is over at 00:00 tomorrow."

**G3. The storm time is the time now** (small, small effort)
- *What happens:* During the storm, a trip says "The storm at 16:43 catches her", and 16:43 is the time on the clock. The storm began at 12:00.
- *Fix:* When the storm is already here: "She sails into the storm".

**G4. "Waits for storm" can be read the wrong way** (small, small effort)
- *What happens:* It sounds as if the boat wants the storm to come. This short text was my own idea in P8, and it was not a good one.
- *Fix:* "Storm: in port".

## Not seen on screen

- The tip in the boat panel ("A bay tour would bring her home in time"). It is in the code. In my storm no short trip was home in time when I looked, so it was right not to show it.
- The phone size. The PC version comes first.

---

# Seventh part: the four last points, and Hebrew

27 December 2026, late evening. Real screens at 1366x768.

## G1 to G4

| Point | Status |
|---|---|
| G1 Today | Fixed for a chosen answer: day 38 went from 717 to 476 pixels and fits. 15 of 16 English mornings fit. Day 23 is still 10 pixels too long (643 of 653): Vivian is not answered and Tomas has a message |
| G2 Reason in a storm | Fixed, seen on screen |
| G3 "She sails into the storm" | Fixed, seen on screen |
| G4 "Storm: in port" | Fixed, seen on screen |

## Hebrew: first look

Seen: Today, Contracts, Money, Fleet, Locals (Town), Goals, Map and the boat panel. Build was only searched for English words.

**Good:** everything is mirrored correctly, the map itself stays as it is, no English words are left in these places, and nothing is cut. All 9 mornings I checked fit.

**H1. The plus sign stands on the wrong side** (medium, small effort)
- *What happens:* "+3 tomorrow" shows as "3+", which means "3 or more". The same happens to the reputation in Contracts ("1+") and to the money a day at the top ("$54,234+").
- *Fix:* Keep the sign and the number together, left to right. The minus in Money is already right.

**H2. The word for "Repeat" can be misunderstood** (medium, small effort)
- *What happens:* "חזרה אוטומטית" can also mean "automatic return", as if the boat comes home by itself. But Repeat means that she sails the same trip again and again. The word is also long: on the button it needs two or three lines.
- *Fix:* For example "הפלגה חוזרת", or on the button "שוב ושוב". The owner should choose the word.
