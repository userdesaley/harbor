# Working on Harbor

Three.js and plain ES modules. There is no build step: change a file, reload the page.

## Files

| File | Content |
|---|---|
| `js/data.js` | All prices, pay, limits and tier goals |
| `js/content.js` | Events, contracts, guide, texts, weather and traits |
| `js/begin.js`, `js/wheel.js` | "From nothing": the first days, and you at the wheel |
| `js/tales.js` | The people of the harbor and their stories, see [`docs/PEOPLE.md`](PEOPLE.md) |
| `js/people.js` | How stories are dealt and answered; small moments, rare events, sights, the collection |
| `js/faces.js`, `faces/` | Portraits, and the drawings of the collection |
| `js/bodies.js`, `js/folk.js`, `models/people.bin` | The figures: people on the quay, on the docks and on board |
| `js/guide.js` | The dark screen, the ring and the arrow that show what to press while somebody learns the game |
| `js/offshore.js` | Guests outside the breakwater, and Vivian's yacht on her way; only where they are |
| `js/sights.js` | Whale, balloon, fireworks and other sights in 3D |
| `js/leads.js` | What the skippers say about somebody before that person comes: one line for every chapter |
| `js/residents.js`, `models/cast/` | The residents who wait on the quay with a story, each a figure of her own |
| `js/news.js`, `js/teller.js` | Turns events into messages, and lets one come after the other |
| `js/turn.js` | The line at the bottom: one boat after the other, and the way of the view |
| `js/lights.js`, `js/lightspage.js`, `tools/lights.mjs` | The Night of Lights, the opening of the Grand Harbor: its rules, its page and the ending |
| `js/gale.js`, `js/galepage.js`, `tools/gale.mjs` | The Great Storm: its rules, and the page before it and after it |
| `js/convoy.js`, `js/beacons.js` | The Night of Lights: where the lights and the ships are, and how the fog and the glow look. They change no rule |
| `js/tempest.js` | How the Great Storm looks: the waves, the teams, the old lamp and a broken building. It changes no rule |
| `js/diary.js`, `tools/diary.mjs` | The diary of a player, and what can be read in it |
| `look.css` | How the pages look: boards, rope, chart paper, planks |
| `js/till.js` | The money on its way from a boat to the sum at the top |
| `js/murmur.js`, `js/small.js` | Small talk and small things for quiet moments |
| `js/touch.js` | What answers a touch of the water, the people and the church |
| `js/tunes.js`, `js/music.js` | The tunes, written as notes, and the five small instruments that play them. `node tools/tunes.mjs` checks them on paper |
| `js/sim.js` | The rules and the save. Runs without a browser |
| `js/layout.js`, `js/nav.js` | Where everything is, boat paths and harbor control |
| `js/world.js` with `sky`, `water`, `terrain`, `country`, `plants`, `buildings`, `buoys`, `life` | The world |
| `js/fleet.js` with `ships`, `effects` | Vessels, wakes and smoke |
| `js/today.js`, `today.css` | The page of the morning |
| `js/phone.js`, `phone.css` | Everything for small and touch screens: levers, full screen, Back button, panels in both directions |
| `js/main.js`, `ui.js`, `dom.js`, `camera.js`, `input.js`, `audio.js` | Frame loop, panels, drawing of panels, camera, input, sound |
| `js/lang.js`, `js/he.js` | The language switch and the Hebrew texts. Every new English text needs a line in `he.js` |
| `js/gfx.js`, `js/waves.js` | Shared drawing helpers and the shape of the waves |
| [`docs/DESIGN.md`](DESIGN.md) | How the game works, and why |
| [`docs/RULES.md`](RULES.md) | All rules and numbers |
| [`docs/PEOPLE.md`](PEOPLE.md) | The stories, the portraits and the figures, and how to make new ones |

`window.harbor` holds `sim`, `world`, `fleet`, `cam` and `app` for the browser console.

## Tuning

Change numbers in `js/data.js`, never the keys. The screen reads them from there. Change how many good trips come back (`grow`) before the pay of a trip. Event prices and the weather table are in `js/content.js`. Then run, from this folder:

```sh
node tools/app.mjs                 # the app: every file the game loads must be listed in sw.js
node tools/bots.mjs check          # rules, saves, refused actions, traffic
node tools/bots.mjs 60 1,2,3 all   # days, seeds, styles: the day each tier is reached
node tools/flow.mjs                # the pace: how evenly the harbor speaks, and how long it is silent
node tools/pairs.mjs               # what one building, boat or choice is worth
node tools/gale.mjs                # the Great Storm: when it comes, what it takes, and every choice
node tools/lights.mjs              # the Night of Lights: when it comes, every choice, old saves
node tools/stories.mjs             # every story with every answer
node tools/begin.mjs               # the whole beginning with every answer
node tools/traffic.mjs             # no hulls may overlap; needed after changes to layout.js or nav.js
```
