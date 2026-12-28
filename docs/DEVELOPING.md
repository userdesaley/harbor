# Working on Harbor

Three.js and plain ES modules. There is no build step: change a file, reload the page.

## Files

| File | Content |
|---|---|
| `js/data.js` | All prices, pay, limits and tier goals |
| `js/content.js` | Events, contracts, guide, texts, weather and traits |
| `js/begin.js`, `js/wheel.js` | "From nothing": the first days, and you at the wheel |
| `js/people.js` | The locals and their stories, rare events, sights, the collection |
| `js/faces.js`, `js/sights.js` | Portraits and pictures; whale, balloon, fireworks and other sights in 3D |
| `js/sim.js` | The rules and the save. Runs without a browser |
| `js/layout.js`, `js/nav.js` | Where everything is, boat paths and harbor control |
| `js/world.js` with `sky`, `water`, `terrain`, `country`, `plants`, `buildings`, `buoys`, `life`, `folk` | The world |
| `js/fleet.js` with `ships`, `effects` | Vessels, wakes and smoke |
| `js/today.js`, `today.css` | The page of the morning |
| `js/phone.js`, `phone.css` | Everything for small and touch screens: levers, full screen, Back button, panels in both directions |
| `js/main.js`, `ui.js`, `dom.js`, `camera.js`, `input.js`, `audio.js` | Frame loop, panels, drawing of panels, camera, input, sound |
| `js/lang.js`, `js/he.js` | The language switch and the Hebrew texts. Every new English text needs a line in `he.js` |
| `js/gfx.js`, `js/waves.js` | Shared drawing helpers and the shape of the waves |
| [`docs/DESIGN.md`](DESIGN.md) | How the game works, and why |
| [`docs/RULES.md`](RULES.md) | All rules and numbers |

`window.harbor` holds `sim`, `world`, `fleet`, `cam` and `app` for the browser console.

## Tuning

Change numbers in `js/data.js`, never the keys. The screen reads them from there. Change how many good trips come back (`grow`) before the pay of a trip. Event prices and the weather table are in `js/content.js`. Then run, from this folder:

```sh
node tools/app.mjs                 # the app: every file the game loads must be listed in sw.js
node tools/bots.mjs check          # rules, saves, refused actions, traffic
node tools/bots.mjs 60 1,2,3 all   # days, seeds, styles: the day each tier is reached
node tools/pairs.mjs               # what one building, boat or choice is worth
node tools/stories.mjs             # every story with every answer
node tools/begin.mjs               # the whole beginning with every answer
node tools/traffic.mjs             # no hulls may overlap; needed after changes to layout.js or nav.js
```
